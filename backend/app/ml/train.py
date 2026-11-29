"""ML training pipeline for LOYALTYIQ Telco Customer Churn + SHAP explainability."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.compose import ColumnTransformer
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBClassifier

from app.config import (
    ARTIFACTS_DIR,
    DATASET_PATH,
    HIGH_RISK_THRESHOLD,
    MEDIUM_RISK_THRESHOLD,
    METRICS_PATH,
    MODEL_PATH,
    PREPROCESSOR_PATH,
)

NUMERIC_FEATURES = ["senior_citizen", "tenure", "monthly_charges", "total_charges"]
CATEGORICAL_FEATURES = [
    "gender",
    "partner",
    "dependents",
    "phone_service",
    "multiple_lines",
    "internet_service",
    "online_security",
    "online_backup",
    "device_protection",
    "tech_support",
    "streaming_tv",
    "streaming_movies",
    "contract",
    "paperless_billing",
    "payment_method",
]
ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

FEATURE_DISPLAY_NAMES = {
    "gender": "Gender",
    "senior_citizen": "Senior Citizen",
    "partner": "Partner Status",
    "dependents": "Dependents",
    "tenure": "Tenure (Months)",
    "phone_service": "Phone Service",
    "multiple_lines": "Multiple Lines",
    "internet_service": "Internet Service",
    "online_security": "Online Security",
    "online_backup": "Online Backup",
    "device_protection": "Device Protection",
    "tech_support": "Tech Support",
    "streaming_tv": "Streaming TV",
    "streaming_movies": "Streaming Movies",
    "contract": "Contract Type",
    "paperless_billing": "Paperless Billing",
    "payment_method": "Payment Method",
    "monthly_charges": "Monthly Charges",
    "total_charges": "Total Charges",
}

FIRST_NAMES = [
    "Aarav", "Olivia", "Liam", "Sophia", "Noah", "Maya", "Ethan", "Zoe",
    "Lucas", "Aria", "Mason", "Elena", "Caleb", "Nadia", "Julian", "Hannah",
    "Owen", "Priya", "Marcus", "Clara", "Isaac", "Leila", "Nathan", "Sienna",
    "Daniel", "Amara", "Gabriel", "Chloe", "Victor", "Ananya", "Leo", "Eva",
]
LAST_NAMES = [
    "Patel", "Mercer", "Kowalski", "Rivera", "Thornton", "Chen", "Alvarez", "Brooks",
    "Nair", "Foster", "Bennett", "Kim", "Morrison", "Sato", "Delgado", "Hayes",
    "Kapoor", "Vance", "Okafor", "Lindqvist", "Reyes", "Sinha", "Gallagher", "Park",
]


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-x))


def generate_telco_dataset(n_samples: int = 3500, seed: int = 42) -> pd.DataFrame:
    """Generate a realistic Telco Customer Churn training dataset with domain-faithful relationships."""
    rng = np.random.default_rng(seed)

    gender = rng.choice(["Male", "Female"], size=n_samples)
    senior_citizen = rng.choice([0, 1], size=n_samples, p=[0.84, 0.16])
    partner = rng.choice(["Yes", "No"], size=n_samples, p=[0.48, 0.52])
    dependents = np.where(
        partner == "Yes",
        rng.choice(["Yes", "No"], size=n_samples, p=[0.50, 0.50]),
        rng.choice(["Yes", "No"], size=n_samples, p=[0.12, 0.88]),
    )

    contract = rng.choice(
        ["Month-to-month", "One year", "Two year"],
        size=n_samples,
        p=[0.55, 0.21, 0.24],
    )

    tenure = np.zeros(n_samples, dtype=int)
    for i, c in enumerate(contract):
        if c == "Month-to-month":
            tenure[i] = int(np.clip(rng.exponential(scale=16), 1, 72))
        elif c == "One year":
            tenure[i] = int(np.clip(rng.normal(loc=40, scale=17), 6, 72))
        else:
            tenure[i] = int(np.clip(rng.normal(loc=56, scale=14), 12, 72))

    phone_service = rng.choice(["Yes", "No"], size=n_samples, p=[0.90, 0.10])
    multiple_lines = np.where(
        phone_service == "No",
        "No phone service",
        rng.choice(["Yes", "No"], size=n_samples, p=[0.47, 0.53]),
    )

    internet_service = rng.choice(
        ["Fiber optic", "DSL", "No"],
        size=n_samples,
        p=[0.44, 0.34, 0.22],
    )

    def _net_addon(p_yes_fiber: float, p_yes_dsl: float) -> np.ndarray:
        vals = np.empty(n_samples, dtype=object)
        for idx, net in enumerate(internet_service):
            if net == "No":
                vals[idx] = "No internet service"
            elif net == "Fiber optic":
                vals[idx] = "Yes" if rng.random() < p_yes_fiber else "No"
            else:
                vals[idx] = "Yes" if rng.random() < p_yes_dsl else "No"
        return vals

    online_security = _net_addon(0.28, 0.45)
    online_backup = _net_addon(0.42, 0.44)
    device_protection = _net_addon(0.44, 0.43)
    tech_support = _net_addon(0.27, 0.47)
    streaming_tv = _net_addon(0.58, 0.38)
    streaming_movies = _net_addon(0.59, 0.39)

    paperless_billing = np.where(
        internet_service == "No",
        rng.choice(["Yes", "No"], size=n_samples, p=[0.30, 0.70]),
        rng.choice(["Yes", "No"], size=n_samples, p=[0.66, 0.34]),
    )

    payment_method = rng.choice(
        [
            "Electronic check",
            "Mailed check",
            "Bank transfer (automatic)",
            "Credit card (automatic)",
        ],
        size=n_samples,
        p=[0.34, 0.22, 0.22, 0.22],
    )

    base_charge = np.where(phone_service == "Yes", 20.0, 0.0)
    base_charge += np.where(multiple_lines == "Yes", 8.0, 0.0)
    base_charge += np.where(internet_service == "Fiber optic", 46.0, 0.0)
    base_charge += np.where(internet_service == "DSL", 24.0, 0.0)
    base_charge += np.where(online_security == "Yes", 6.0, 0.0)
    base_charge += np.where(online_backup == "Yes", 5.5, 0.0)
    base_charge += np.where(device_protection == "Yes", 5.5, 0.0)
    base_charge += np.where(tech_support == "Yes", 6.5, 0.0)
    base_charge += np.where(streaming_tv == "Yes", 10.0, 0.0)
    base_charge += np.where(streaming_movies == "Yes", 10.0, 0.0)
    monthly_charges = np.round(np.clip(base_charge + rng.normal(0, 3.2, n_samples), 18.5, 128.5), 2)
    total_charges = np.round(np.maximum(monthly_charges, tenure * monthly_charges * rng.uniform(0.95, 1.05, n_samples)), 2)

    # Realistic log-odds churn propensity
    logit = (
        -1.35
        + np.where(contract == "Month-to-month", 1.25, np.where(contract == "One year", -0.35, -1.25))
        - 0.036 * tenure
        + np.where(internet_service == "Fiber optic", 0.78, np.where(internet_service == "No", -0.85, 0.0))
        + np.where(payment_method == "Electronic check", 0.62, np.where(payment_method == "Mailed check", 0.08, -0.25))
        + np.where(online_security == "Yes", -0.58, 0.0)
        + np.where(tech_support == "Yes", -0.56, 0.0)
        + np.where(online_backup == "Yes", -0.22, 0.0)
        + np.where(device_protection == "Yes", -0.18, 0.0)
        + np.where(paperless_billing == "Yes", 0.34, 0.0)
        + 0.018 * (monthly_charges - 55.0)
        + 0.32 * senior_citizen
        + np.where(partner == "Yes", -0.18, 0.0)
        + np.where(dependents == "Yes", -0.26, 0.0)
        + np.where(streaming_tv == "Yes", 0.14, 0.0)
        + np.where(streaming_movies == "Yes", 0.14, 0.0)
        + rng.normal(0, 0.35, n_samples)
    )
    churn_prob = _sigmoid(logit)
    churn = (rng.random(n_samples) < churn_prob).astype(int)

    customer_ids = [f"CUST-{1001 + i:04d}" for i in range(n_samples)]
    customer_names = [
        f"{FIRST_NAMES[(i * 7 + 3) % len(FIRST_NAMES)]} {LAST_NAMES[(i * 11 + 5) % len(LAST_NAMES)]}"
        for i in range(n_samples)
    ]

    df = pd.DataFrame(
        {
            "customer_id": customer_ids,
            "customer_name": customer_names,
            "gender": gender,
            "senior_citizen": senior_citizen,
            "partner": partner,
            "dependents": dependents,
            "tenure": tenure,
            "phone_service": phone_service,
            "multiple_lines": multiple_lines,
            "internet_service": internet_service,
            "online_security": online_security,
            "online_backup": online_backup,
            "device_protection": device_protection,
            "tech_support": tech_support,
            "streaming_tv": streaming_tv,
            "streaming_movies": streaming_movies,
            "contract": contract,
            "paperless_billing": paperless_billing,
            "payment_method": payment_method,
            "monthly_charges": monthly_charges,
            "total_charges": total_charges,
            "churn": churn,
        }
    )
    return df


def map_transformed_feature_to_original(transformed_name: str) -> str:
    """Map ColumnTransformer feature name back to the original business column."""
    if transformed_name.startswith("num__"):
        return transformed_name.removeprefix("num__")
    if transformed_name.startswith("cat__"):
        raw = transformed_name.removeprefix("cat__")
        # Match longest prefix among categorical features
        for feat in sorted(CATEGORICAL_FEATURES, key=len, reverse=True):
            if raw.startswith(f"{feat}_"):
                return feat
    return transformed_name


def train_and_save_artifacts(force_retrain: bool = False) -> dict[str, Any]:
    """Train preprocessing pipeline + XGBoost model + compute global SHAP metrics."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    if (
        not force_retrain
        and MODEL_PATH.exists()
        and PREPROCESSOR_PATH.exists()
        and METRICS_PATH.exists()
        and DATASET_PATH.exists()
    ):
        with open(METRICS_PATH, "r", encoding="utf-8") as fh:
            return json.load(fh)

    df = generate_telco_dataset(n_samples=3500, seed=42)
    df.to_csv(DATASET_PATH, index=False)

    X = df[ALL_FEATURES]
    y = df["churn"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERIC_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
        ],
        verbose_feature_names_out=True,
    )

    X_train_t = preprocessor.fit_transform(X_train)
    X_test_t = preprocessor.transform(X_test)
    transformed_feature_names = list(preprocessor.get_feature_names_out())

    model = XGBClassifier(
        n_estimators=220,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        reg_lambda=1.5,
        random_state=42,
        eval_metric="logloss",
        base_score=0.5,
    )
    model.fit(X_train_t, y_train)

    y_prob = model.predict_proba(X_test_t)[:, 1]
    y_pred = (y_prob >= 0.5).astype(int)

    # Compute SHAP values on test sample for global feature importance
    shap_sample = X_test_t[:250]
    explainer = shap.TreeExplainer(model)
    raw_shap = explainer.shap_values(shap_sample)
    if isinstance(raw_shap, list):
        raw_shap = raw_shap[1]

    # Aggregate |SHAP| per original business feature
    grouped_abs_shap: dict[str, np.ndarray] = {f: np.zeros(len(shap_sample)) for f in ALL_FEATURES}
    for col_idx, t_name in enumerate(transformed_feature_names):
        orig = map_transformed_feature_to_original(t_name)
        if orig in grouped_abs_shap:
            grouped_abs_shap[orig] += raw_shap[:, col_idx]

    global_importance = []
    for feat in ALL_FEATURES:
        mean_abs = float(np.mean(np.abs(grouped_abs_shap[feat])))
        mean_signed = float(np.mean(grouped_abs_shap[feat]))
        global_importance.append(
            {
                "feature": feat,
                "label": FEATURE_DISPLAY_NAMES.get(feat, feat),
                "mean_abs_shap": round(mean_abs, 4),
                "mean_signed_shap": round(mean_signed, 4),
            }
        )
    global_importance.sort(key=lambda item: item["mean_abs_shap"], reverse=True)

    metrics = {
        "model_type": "XGBClassifier",
        "explainer_type": "SHAP TreeExplainer",
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "churn_rate_pct": round(float(y.mean() * 100), 2),
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred)), 4),
        "recall": round(float(recall_score(y_test, y_pred)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "thresholds": {
            "high_risk": HIGH_RISK_THRESHOLD,
            "medium_risk": MEDIUM_RISK_THRESHOLD,
        },
        "global_feature_importance": global_importance,
    }

    joblib.dump(model, MODEL_PATH)
    joblib.dump(preprocessor, PREPROCESSOR_PATH)
    with open(METRICS_PATH, "w", encoding="utf-8") as fh:
        json.dump(metrics, fh, indent=2)

    return metrics


if __name__ == "__main__":
    result = train_and_save_artifacts(force_retrain=True)
    print(json.dumps(result, indent=2))

