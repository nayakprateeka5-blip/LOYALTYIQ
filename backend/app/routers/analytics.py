"""Dashboard KPIs and business analytics endpoints powered by SQLite."""

from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, Depends, Query

from app.auth import get_current_user
from app.database import db_session
from app.ml.predictor import predictor_service

router = APIRouter(prefix="/analytics", tags=["Dashboard & Analytics"])


@router.get("/overview")
def get_dashboard_overview(_: dict[str, Any] = Depends(get_current_user)) -> dict:
    """Return live dashboard KPIs, risk distribution, trend snapshots, and retention performance."""
    predictor_service.ensure_loaded()
    with db_session() as conn:
        cust_stats = conn.execute(
            """
            SELECT
                COUNT(*) AS total_customers,
                SUM(CASE WHEN risk_level = 'High' THEN 1 ELSE 0 END) AS high_risk_customers,
                SUM(CASE WHEN risk_level = 'Medium' THEN 1 ELSE 0 END) AS medium_risk_customers,
                SUM(CASE WHEN risk_level = 'Low' THEN 1 ELSE 0 END) AS low_risk_customers,
                COALESCE(AVG(churn_probability), 0) AS avg_churn_probability,
                COALESCE(SUM(CASE WHEN risk_level = 'High' THEN monthly_charges ELSE 0 END), 0) AS high_risk_mrr
            FROM customers
            """
        ).fetchone()

        ret_stats = conn.execute(
            """
            SELECT
                COUNT(*) AS retention_actions,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_actions,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_actions,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_actions
            FROM retention_actions
            """
        ).fetchone()

        prob_buckets = conn.execute(
            """
            SELECT
                CASE
                    WHEN churn_probability < 0.20 THEN '0-20%'
                    WHEN churn_probability < 0.35 THEN '20-35%'
                    WHEN churn_probability < 0.50 THEN '35-50%'
                    WHEN churn_probability < 0.65 THEN '50-65%'
                    WHEN churn_probability < 0.80 THEN '65-80%'
                    ELSE '80-100%'
                END AS bucket,
                COUNT(*) AS customers
            FROM customers
            GROUP BY bucket
            """
        ).fetchall()

        trend_rows = conn.execute(
            """
            SELECT month_label, churn_rate_pct, high_risk_count, retained_count,
                   retention_success_pct, is_sample_baseline
            FROM monthly_trend_snapshots
            ORDER BY month_order ASC
            """
        ).fetchall()

    bucket_order = ["0-20%", "20-35%", "35-50%", "50-65%", "65-80%", "80-100%"]
    bucket_map = {r["bucket"]: r["customers"] for r in prob_buckets}
    churn_distribution = [{"range": b, "customers": bucket_map.get(b, 0)} for b in bucket_order]

    high = cust_stats["high_risk_customers"] or 0
    medium = cust_stats["medium_risk_customers"] or 0
    low = cust_stats["low_risk_customers"] or 0

    risk_distribution = [
        {"name": "High Risk", "value": high, "color": "#ef4444"},
        {"name": "Medium Risk", "value": medium, "color": "#f59e0b"},
        {"name": "Low Risk", "value": low, "color": "#10b981"},
    ]

    retention_performance = [
        {"status": "Approved", "count": ret_stats["approved_actions"] or 0, "color": "#10b981"},
        {"status": "Pending", "count": ret_stats["pending_actions"] or 0, "color": "#f59e0b"},
        {"status": "Rejected", "count": ret_stats["rejected_actions"] or 0, "color": "#ef4444"},
    ]

    return {
        "status": "ok",
        "data": {
            "kpis": {
                "total_customers": cust_stats["total_customers"] or 0,
                "high_risk_customers": high,
                "medium_risk_customers": medium,
                "low_risk_customers": low,
                "avg_churn_probability_pct": round(float(cust_stats["avg_churn_probability"] or 0) * 100, 2),
                "high_risk_mrr": round(float(cust_stats["high_risk_mrr"] or 0), 2),
                "retention_actions": ret_stats["retention_actions"] or 0,
                "approved_actions": ret_stats["approved_actions"] or 0,
                "pending_actions": ret_stats["pending_actions"] or 0,
                "rejected_actions": ret_stats["rejected_actions"] or 0,
            },
            "churn_distribution": churn_distribution,
            "risk_distribution": risk_distribution,
            "monthly_churn_trend": [dict(t) for t in trend_rows],
            "monthly_trend_is_sample_baseline": True,
            "retention_performance": retention_performance,
            "model_metrics": {
                "roc_auc": predictor_service.metrics.get("roc_auc"),
                "accuracy": predictor_service.metrics.get("accuracy"),
            },
        },
    }


@router.get("/breakdown")
def get_analytics_breakdown(
    risk_level: Optional[str] = Query("all"),
    contract: Optional[str] = Query("all"),
    internet_service: Optional[str] = Query("all"),
    _: dict[str, Any] = Depends(get_current_user),
) -> dict:
    """Interactive segmentation & cohort analytics computed directly from SQLite customers."""
    clauses = []
    params: list = []

    if risk_level and risk_level.lower() != "all":
        clauses.append("LOWER(risk_level) = LOWER(?)")
        params.append(risk_level.strip())
    if contract and contract.lower() != "all":
        clauses.append("LOWER(contract) = LOWER(?)")
        params.append(contract.strip())
    if internet_service and internet_service.lower() != "all":
        clauses.append("LOWER(internet_service) = LOWER(?)")
        params.append(internet_service.strip())

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_session() as conn:
        summary_row = conn.execute(
            f"""
            SELECT COUNT(*) AS matched_customers,
                   COALESCE(AVG(churn_probability), 0) AS avg_prob,
                   COALESCE(AVG(monthly_charges), 0) AS avg_monthly,
                   COALESCE(AVG(tenure), 0) AS avg_tenure
            FROM customers
            {where_sql}
            """,
            params,
        ).fetchone()

        contract_rows = conn.execute(
            f"""
            SELECT contract AS segment,
                   COUNT(*) AS customers,
                   ROUND(AVG(churn_probability) * 100, 1) AS avg_churn_pct,
                   SUM(CASE WHEN risk_level = 'High' THEN 1 ELSE 0 END) AS high_risk_count
            FROM customers
            {where_sql}
            GROUP BY contract
            ORDER BY avg_churn_pct DESC
            """,
            params,
        ).fetchall()

        payment_rows = conn.execute(
            f"""
            SELECT payment_method AS segment,
                   COUNT(*) AS customers,
                   ROUND(AVG(churn_probability) * 100, 1) AS avg_churn_pct,
                   SUM(CASE WHEN risk_level = 'High' THEN 1 ELSE 0 END) AS high_risk_count
            FROM customers
            {where_sql}
            GROUP BY payment_method
            ORDER BY avg_churn_pct DESC
            """,
            params,
        ).fetchall()

        tenure_rows = conn.execute(
            f"""
            SELECT
                CASE
                    WHEN tenure <= 6 THEN '0-6 mo'
                    WHEN tenure <= 12 THEN '7-12 mo'
                    WHEN tenure <= 24 THEN '13-24 mo'
                    WHEN tenure <= 48 THEN '25-48 mo'
                    ELSE '49+ mo'
                END AS band,
                COUNT(*) AS customers,
                ROUND(AVG(churn_probability) * 100, 1) AS avg_churn_pct
            FROM customers
            {where_sql}
            GROUP BY band
            """,
            params,
        ).fetchall()

        charge_rows = conn.execute(
            f"""
            SELECT
                CASE
                    WHEN monthly_charges < 35 THEN '< $35'
                    WHEN monthly_charges < 65 THEN '$35 - $64'
                    WHEN monthly_charges < 90 THEN '$65 - $89'
                    ELSE '$90+'
                END AS tier,
                COUNT(*) AS customers,
                ROUND(AVG(churn_probability) * 100, 1) AS avg_churn_pct,
                ROUND(SUM(monthly_charges), 2) AS total_mrr
            FROM customers
            {where_sql}
            GROUP BY tier
            """,
            params,
        ).fetchall()

        service_segments = conn.execute(
            f"""
            SELECT internet_service AS segment,
                   risk_level,
                   COUNT(*) AS customers
            FROM customers
            {where_sql}
            GROUP BY internet_service, risk_level
            """,
            params,
        ).fetchall()

        retention_stats = conn.execute(
            """
            SELECT strategy_code, recommended_action,
                   COUNT(*) AS total,
                   SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
                   SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                   SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
            FROM retention_actions
            GROUP BY strategy_code, recommended_action
            ORDER BY total DESC
            """
        ).fetchall()

    tenure_order = ["0-6 mo", "7-12 mo", "13-24 mo", "25-48 mo", "49+ mo"]
    tenure_map = {r["band"]: dict(r) for r in tenure_rows}
    ordered_tenure = [
        tenure_map.get(b, {"band": b, "customers": 0, "avg_churn_pct": 0.0})
        for b in tenure_order
    ]

    charge_order = ["< $35", "$35 - $64", "$65 - $89", "$90+"]
    charge_map = {r["tier"]: dict(r) for r in charge_rows}
    ordered_charges = [
        charge_map.get(t, {"tier": t, "customers": 0, "avg_churn_pct": 0.0, "total_mrr": 0.0})
        for t in charge_order
    ]

    seg_pivot: dict[str, dict] = {}
    for r in service_segments:
        seg = r["segment"]
        if seg not in seg_pivot:
            seg_pivot[seg] = {"segment": seg, "High": 0, "Medium": 0, "Low": 0}
        seg_pivot[seg][r["risk_level"]] = r["customers"]

    return {
        "status": "ok",
        "data": {
            "summary": {
                "matched_customers": summary_row["matched_customers"] or 0,
                "avg_churn_pct": round(float(summary_row["avg_prob"] or 0) * 100, 1),
                "avg_monthly_charges": round(float(summary_row["avg_monthly"] or 0), 2),
                "avg_tenure_months": round(float(summary_row["avg_tenure"] or 0), 1),
            },
            "contract_analysis": [dict(r) for r in contract_rows],
            "payment_analysis": [dict(r) for r in payment_rows],
            "tenure_analysis": ordered_tenure,
            "monthly_charges_analysis": ordered_charges,
            "customer_segmentation": list(seg_pivot.values()),
            "retention_statistics": [dict(r) for r in retention_stats],
        },
    }

