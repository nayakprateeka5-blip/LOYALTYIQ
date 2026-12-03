"""Initial database seeding from the trained ML cohort and live model scoring."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

import pandas as pd

from app.auth import hash_password
from app.config import DATASET_PATH
from app.database import db_session
from app.ml.predictor import predictor_service
from app.ml.recommendations import generate_recommendations
from app.ml.train import ALL_FEATURES, train_and_save_artifacts


def seed_default_users() -> None:
    """Ensure initial Admin and Authorized Reviewer accounts exist for login."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if user_count > 0:
            return
        defaults = [
            ("Marcus Chen", "admin@loyaltyiq.ai", hash_password("Admin@1234"), "Admin"),
            ("Elena Vance", "reviewer@loyaltyiq.ai", hash_password("Reviewer@1234"), "Authorized Reviewer"),
        ]
        conn.executemany(
            """
            INSERT INTO users (full_name, email, password_hash, role, is_active, is_verified, created_at)
            VALUES (?, ?, ?, ?, 1, 1, ?)
            """,
            [(name, email, pw_hash, role, now_iso) for name, email, pw_hash, role in defaults],
        )


def seed_database_if_empty() -> None:
    """Populate SQLite with scored customers, initial predictions, sample trend snapshots, and retention actions."""
    seed_default_users()
    predictor_service.ensure_loaded()
    if not DATASET_PATH.exists():
        train_and_save_artifacts(force_retrain=True)

    with db_session() as conn:
        existing_count = conn.execute("SELECT COUNT(*) FROM customers").fetchone()[0]
        if existing_count > 0:
            return

        df = pd.read_csv(DATASET_PATH).head(240).copy()
        records = df.to_dict(orient="records")
        batch_preds = predictor_service.predict_batch(records)

        now = datetime.now(timezone.utc)
        customer_rows = []
        for idx, (rec, pred) in enumerate(zip(records, batch_preds)):
            analyzed_at = (now - timedelta(hours=(idx % 72) + 1)).isoformat()
            customer_rows.append(
                (
                    rec["customer_id"],
                    rec["customer_name"],
                    rec["gender"],
                    int(rec["senior_citizen"]),
                    rec["partner"],
                    rec["dependents"],
                    int(rec["tenure"]),
                    rec["phone_service"],
                    rec["multiple_lines"],
                    rec["internet_service"],
                    rec["online_security"],
                    rec["online_backup"],
                    rec["device_protection"],
                    rec["tech_support"],
                    rec["streaming_tv"],
                    rec["streaming_movies"],
                    rec["contract"],
                    rec["paperless_billing"],
                    rec["payment_method"],
                    float(rec["monthly_charges"]),
                    float(rec["total_charges"]),
                    float(pred["churn_probability"]),
                    pred["risk_level"],
                    pred["prediction_label"],
                    analyzed_at,
                    analyzed_at,
                )
            )

        conn.executemany(
            """
            INSERT INTO customers (
                customer_id, customer_name, gender, senior_citizen, partner, dependents,
                tenure, phone_service, multiple_lines, internet_service, online_security,
                online_backup, device_protection, tech_support, streaming_tv, streaming_movies,
                contract, paperless_billing, payment_method, monthly_charges, total_charges,
                churn_probability, risk_level, prediction_label, last_analyzed_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            customer_rows,
        )

        # Run full SHAP analysis on top high/medium/low representatives to seed predictions & retention queue
        high_risk_candidates = [
            (r, p) for r, p in zip(records, batch_preds) if p["risk_level"] == "High"
        ][:8]
        med_risk_candidates = [
            (r, p) for r, p in zip(records, batch_preds) if p["risk_level"] == "Medium"
        ][:4]
        low_risk_candidates = [
            (r, p) for r, p in zip(records, batch_preds) if p["risk_level"] == "Low"
        ][:2]

        seed_samples = high_risk_candidates + med_risk_candidates + low_risk_candidates
        reviewers = [
            ("Elena Vance", "Retention Lead"),
            ("Marcus Chen", "VP Customer Success"),
            ("Priya Nair", "Senior Risk Analyst"),
        ]

        for idx, (rec, _) in enumerate(seed_samples):
            created_at = (now - timedelta(hours=36 - idx * 2)).isoformat()
            features = {f: rec[f] for f in ALL_FEATURES}
            analysis = predictor_service.analyze_customer(features)
            recs = generate_recommendations(
                features,
                analysis["churn_probability"],
                analysis["risk_level"],
                analysis["top_positive_contributors"],
            )
            top_drivers = [
                f"{c['label']}: {c['customer_value']}"
                for c in analysis["top_positive_contributors"][:3]
            ]

            cur = conn.execute(
                """
                INSERT INTO predictions (
                    customer_id, customer_name, churn_probability, risk_level,
                    prediction_label, top_drivers_json, shap_contributions_json,
                    explanation_summary, recommendations_json, features_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rec["customer_id"],
                    rec["customer_name"],
                    analysis["churn_probability"],
                    analysis["risk_level"],
                    analysis["prediction_label"],
                    json.dumps(top_drivers),
                    json.dumps(analysis["shap_contributions"]),
                    analysis["explanation_summary"],
                    json.dumps(recs),
                    json.dumps(features),
                    created_at,
                ),
            )
            pred_id = cur.lastrowid

            # Create retention queue entries for High & Medium customers
            if analysis["risk_level"] in ("High", "Medium"):
                primary = recs[0]
                if idx < 4:
                    status = "approved"
                elif idx == 4:
                    status = "rejected"
                else:
                    status = "pending"

                rev_name, rev_role = reviewers[idx % len(reviewers)]
                reviewed_at = (
                    (now - timedelta(hours=max(1, 20 - idx * 2))).isoformat()
                    if status != "pending"
                    else None
                )
                notes = (
                    "Verified account eligibility and approved outreach workflow."
                    if status == "approved"
                    else (
                        "Customer recently upgraded bundle; hold discount intervention."
                        if status == "rejected"
                        else None
                    )
                )

                act_cur = conn.execute(
                    """
                    INSERT INTO retention_actions (
                        customer_id, customer_name, prediction_id, churn_probability,
                        risk_level, prediction_drivers_json, recommended_action,
                        strategy_code, rationale, estimated_monthly_revenue,
                        status, reviewer_name, reviewer_role, reviewer_notes,
                        reviewed_at, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        rec["customer_id"],
                        rec["customer_name"],
                        pred_id,
                        analysis["churn_probability"],
                        analysis["risk_level"],
                        json.dumps(top_drivers),
                        primary["title"],
                        primary["strategy_code"],
                        primary["summary"],
                        float(rec["monthly_charges"]),
                        status,
                        rev_name if status != "pending" else None,
                        rev_role if status != "pending" else None,
                        notes,
                        reviewed_at,
                        created_at,
                    ),
                )
                action_id = act_cur.lastrowid

                conn.execute(
                    """
                    INSERT INTO retention_audit_log (
                        action_id, customer_id, customer_name, event_type,
                        previous_status, new_status, actor_name, actor_role, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        action_id,
                        rec["customer_id"],
                        rec["customer_name"],
                        "created",
                        None,
                        "pending",
                        "LOYALTYIQ Recommendation Engine",
                        "AI Decision Support",
                        f"Queued {primary['strategy_code']} for human review.",
                        created_at,
                    ),
                )

                if status in ("approved", "rejected"):
                    conn.execute(
                        """
                        INSERT INTO retention_audit_log (
                            action_id, customer_id, customer_name, event_type,
                            previous_status, new_status, actor_name, actor_role, notes, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            action_id,
                            rec["customer_id"],
                            rec["customer_name"],
                            status,
                            "pending",
                            status,
                            rev_name,
                            rev_role,
                            notes,
                            reviewed_at,
                        ),
                    )

        # Sample historical baseline snapshots (clearly flagged is_sample_baseline=1)
        snapshots = [
            ("Jun", 1, 29.4, 71, 169, 58.0),
            ("Jul", 2, 28.1, 67, 173, 61.5),
            ("Aug", 3, 27.3, 65, 175, 64.2),
            ("Sep", 4, 25.8, 62, 178, 68.4),
            ("Oct", 5, 24.6, 59, 181, 71.0),
            ("Nov", 6, 23.2, 56, 184, 74.8),
        ]
        conn.executemany(
            """
            INSERT INTO monthly_trend_snapshots (
                month_label, month_order, churn_rate_pct, high_risk_count,
                retained_count, retention_success_pct, is_sample_baseline
            ) VALUES (?, ?, ?, ?, ?, ?, 1)
            """,
            snapshots,
        )

