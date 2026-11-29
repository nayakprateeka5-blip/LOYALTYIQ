"""Churn predictor and SHAP TreeExplainer service for LOYALTYIQ."""

from __future__ import annotations

import json
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap

from app.config import (
    HIGH_RISK_THRESHOLD,
    MEDIUM_RISK_THRESHOLD,
    METRICS_PATH,
    MODEL_PATH,
    PREPROCESSOR_PATH,
)
from app.ml.train import (
    ALL_FEATURES,
    FEATURE_DISPLAY_NAMES,
    map_transformed_feature_to_original,
    train_and_save_artifacts,
)

EXPLANATION_DISCLAIMER = (
    "SHAP values quantify each feature's statistical contribution to this model's "
    "prediction relative to the baseline customer cohort; they are associative model "
    "explanations and do not establish proven causal causes of churn."
)


def classify_risk(probability: float) -> str:
    if probability >= HIGH_RISK_THRESHOLD:
        return "High"
    if probability >= MEDIUM_RISK_THRESHOLD:
        return "Medium"
    return "Low"


def _format_customer_value(feature: str, raw_value: Any) -> str:
    if feature == "senior_citizen":
        return "Yes" if int(raw_value) == 1 else "No"
    if feature == "tenure":
        return f"{int(raw_value)} months"
    if feature in ("monthly_charges", "total_charges"):
        return f"${float(raw_value):,.2f}"
    return str(raw_value)


def _build_business_explanation(feature: str, value_str: str, shap_val: float) -> str:
    label = FEATURE_DISPLAY_NAMES.get(feature, feature)
    if shap_val > 0.02:
        strength = "strongly associated with higher" if shap_val >= 0.25 else "associated with elevated"
        return f"{label} ({value_str}) is {strength} predicted churn risk (+{shap_val:.3f} model contribution)."
    if shap_val < -0.02:
        strength = "strongly associated with lower" if shap_val <= -0.25 else "associated with reduced"
        return f"{label} ({value_str}) is {strength} predicted churn risk ({shap_val:.3f} model contribution)."
    return f"{label} ({value_str}) has a minimal statistical contribution ({shap_val:+.3f}) to this prediction."


class ChurnPredictorService:
    """Singleton-style service holding the trained pipeline and SHAP explainer."""

    def __init__(self) -> None:
        self.model = None
        self.preprocessor = None
        self.explainer = None
        self.metrics: dict[str, Any] = {}
        self.transformed_feature_names: list[str] = []

    def ensure_loaded(self) -> None:
        if self.model is not None and self.preprocessor is not None and self.explainer is not None:
            return

        if not MODEL_PATH.exists() or not PREPROCESSOR_PATH.exists() or not METRICS_PATH.exists():
            train_and_save_artifacts(force_retrain=True)

        self.model = joblib.load(MODEL_PATH)
        self.preprocessor = joblib.load(PREPROCESSOR_PATH)
        self.transformed_feature_names = list(self.preprocessor.get_feature_names_out())
        self.explainer = shap.TreeExplainer(self.model)
        with open(METRICS_PATH, "r", encoding="utf-8") as fh:
            self.metrics = json.load(fh)

    def predict_batch(self, records: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Predict churn probabilities and risk levels for multiple customer dicts efficiently."""
        self.ensure_loaded()
        df = pd.DataFrame([{f: rec[f] for f in ALL_FEATURES} for rec in records])
        X_t = self.preprocessor.transform(df)
        probs = self.model.predict_proba(X_t)[:, 1]
        results = []
        for prob in probs:
            p = float(np.clip(prob, 0.0, 1.0))
            results.append(
                {
                    "churn_probability": round(p, 4),
                    "churn_probability_pct": round(p * 100.0, 2),
                    "risk_level": classify_risk(p),
                    "prediction_label": "Likely to Churn" if p >= 0.5 else "Likely to Retain",
                }
            )
        return results

    def analyze_customer(self, features: dict[str, Any]) -> dict[str, Any]:
        """Run full prediction + SHAP TreeExplainer breakdown for a single customer."""
        self.ensure_loaded()
        row = {f: features[f] for f in ALL_FEATURES}
        df = pd.DataFrame([row])
        X_t = self.preprocessor.transform(df)
        prob = float(np.clip(self.model.predict_proba(X_t)[0, 1], 0.0, 1.0))

        shap_vals = self.explainer.shap_values(X_t)
        if isinstance(shap_vals, list):
            shap_row = np.asarray(shap_vals[1][0], dtype=float)
        else:
            shap_row = np.asarray(shap_vals[0], dtype=float)

        expected_val = self.explainer.expected_value
        if isinstance(expected_val, (list, np.ndarray)):
            base_val = float(np.asarray(expected_val).ravel()[-1])
        else:
            base_val = float(expected_val)

        grouped: dict[str, float] = {f: 0.0 for f in ALL_FEATURES}
        for idx, t_name in enumerate(self.transformed_feature_names):
            orig = map_transformed_feature_to_original(t_name)
            if orig in grouped:
                grouped[orig] += float(shap_row[idx])

        total_abs = sum(abs(v) for v in grouped.values()) or 1.0
        contributions = []
        for feat in ALL_FEATURES:
            s_val = round(grouped[feat], 4)
            abs_val = round(abs(s_val), 4)
            val_str = _format_customer_value(feat, row[feat])
            direction = "positive" if s_val > 0.005 else ("negative" if s_val < -0.005 else "neutral")
            contributions.append(
                {
                    "feature": feat,
                    "label": FEATURE_DISPLAY_NAMES.get(feat, feat),
                    "customer_value": val_str,
                    "shap_value": s_val,
                    "abs_shap_value": abs_val,
                    "direction": direction,
                    "impact_pct": round((abs_val / total_abs) * 100.0, 1),
                    "business_explanation": _build_business_explanation(feat, val_str, s_val),
                }
            )

        contributions.sort(key=lambda item: item["abs_shap_value"], reverse=True)
        top_positive = [c for c in contributions if c["shap_value"] > 0.005][:5]
        top_negative = [c for c in contributions if c["shap_value"] < -0.005][:5]

        risk_level = classify_risk(prob)
        prob_pct = round(prob * 100.0, 2)
        pred_label = "Likely to Churn" if prob >= 0.5 else "Likely to Retain"

        pos_names = ", ".join(f"{c['label']} ({c['customer_value']})" for c in top_positive[:3])
        neg_names = ", ".join(f"{c['label']} ({c['customer_value']})" for c in top_negative[:2])
        summary_parts = [f"Estimated churn probability is {prob_pct}% ({risk_level} Risk)."]
        if pos_names:
            summary_parts.append(f"Primary upward risk contributors in the model: {pos_names}.")
        if neg_names:
            summary_parts.append(f"Key stabilizing contributors: {neg_names}.")

        return {
            "churn_probability": round(prob, 4),
            "churn_probability_pct": prob_pct,
            "risk_level": risk_level,
            "prediction_label": pred_label,
            "base_value": round(base_val, 4),
            "shap_contributions": contributions,
            "top_positive_contributors": top_positive,
            "top_negative_contributors": top_negative,
            "explanation_summary": " ".join(summary_parts),
            "explanation_disclaimer": EXPLANATION_DISCLAIMER,
        }


predictor_service = ChurnPredictorService()

