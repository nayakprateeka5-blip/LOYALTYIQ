"""Customer directory, detail, and individual analysis endpoints."""

from __future__ import annotations

import json
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import get_current_user
from app.database import db_session
from app.ml.train import ALL_FEATURES
from app.routers.analyze import run_and_persist_analysis

router = APIRouter(prefix="/customers", tags=["Customers"])

ALLOWED_SORT_FIELDS = {
    "customer_id",
    "customer_name",
    "tenure",
    "monthly_charges",
    "churn_probability",
    "contract",
    "last_analyzed_at",
}


@router.get("")
def list_customers(
    search: Optional[str] = Query(None, max_length=100),
    risk_level: Optional[str] = Query(None),
    contract: Optional[str] = Query(None),
    sort_by: str = Query("churn_probability"),
    sort_dir: str = Query("desc"),
    limit: int = Query(50, ge=1, le=300),
    offset: int = Query(0, ge=0),
    _: dict[str, Any] = Depends(get_current_user),
) -> dict:
    order_col = sort_by if sort_by in ALLOWED_SORT_FIELDS else "churn_probability"
    order_dir = "ASC" if sort_dir.lower() == "asc" else "DESC"

    clauses = []
    params: list = []
    if search and search.strip():
        q = f"%{search.strip()}%"
        clauses.append("(customer_id LIKE ? OR customer_name LIKE ? OR payment_method LIKE ? OR internet_service LIKE ?)")
        params.extend([q, q, q, q])
    if risk_level and risk_level.lower() != "all":
        clauses.append("LOWER(risk_level) = LOWER(?)")
        params.append(risk_level.strip())
    if contract and contract.lower() != "all":
        clauses.append("LOWER(contract) = LOWER(?)")
        params.append(contract.strip())

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_session() as conn:
        total = conn.execute(f"SELECT COUNT(*) FROM customers {where_sql}", params).fetchone()[0]
        rows = conn.execute(
            f"""
            SELECT customer_id, customer_name, gender, senior_citizen, partner, dependents,
                   tenure, phone_service, multiple_lines, internet_service, online_security,
                   online_backup, device_protection, tech_support, streaming_tv, streaming_movies,
                   contract, paperless_billing, payment_method, monthly_charges, total_charges,
                   churn_probability, risk_level, prediction_label, last_analyzed_at
            FROM customers
            {where_sql}
            ORDER BY {order_col} {order_dir}
            LIMIT ? OFFSET ?
            """,
            [*params, limit, offset],
        ).fetchall()

    items = []
    for row in rows:
        item = dict(row)
        item["churn_probability_pct"] = round(item["churn_probability"] * 100, 2)
        items.append(item)

    return {
        "status": "ok",
        "data": items,
        "meta": {"total": total, "limit": limit, "offset": offset},
    }


@router.get("/{customer_id}")
def get_customer_detail(
    customer_id: str,
    _: dict[str, Any] = Depends(get_current_user),
) -> dict:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM customers WHERE customer_id = ?",
            (customer_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Customer {customer_id} not found.")

        history_rows = conn.execute(
            """
            SELECT id, churn_probability, risk_level, prediction_label,
                   top_drivers_json, explanation_summary, created_at
            FROM predictions
            WHERE customer_id = ?
            ORDER BY id DESC
            LIMIT 10
            """,
            (customer_id,),
        ).fetchall()

        action_rows = conn.execute(
            """
            SELECT id, strategy_code, recommended_action, status, churn_probability,
                   risk_level, reviewer_name, reviewed_at, created_at
            FROM retention_actions
            WHERE customer_id = ?
            ORDER BY id DESC
            LIMIT 10
            """,
            (customer_id,),
        ).fetchall()

    customer = dict(row)
    customer["churn_probability_pct"] = round(customer["churn_probability"] * 100, 2)

    prediction_history = [
        {
            "id": h["id"],
            "churn_probability": h["churn_probability"],
            "churn_probability_pct": round(h["churn_probability"] * 100, 2),
            "risk_level": h["risk_level"],
            "prediction_label": h["prediction_label"],
            "top_drivers": json.loads(h["top_drivers_json"]),
            "explanation_summary": h["explanation_summary"],
            "created_at": h["created_at"],
        }
        for h in history_rows
    ]

    retention_history = [dict(a) for a in action_rows]

    return {
        "status": "ok",
        "data": {
            "customer": customer,
            "prediction_history": prediction_history,
            "retention_history": retention_history,
        },
    }


@router.post("/{customer_id}/analyze")
def analyze_existing_customer(
    customer_id: str,
    save_recommendation: bool = False,
    _: dict[str, Any] = Depends(get_current_user),
) -> dict:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM customers WHERE customer_id = ?",
            (customer_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Customer {customer_id} not found.")

    payload = {f: row[f] for f in ALL_FEATURES}
    payload["customer_id"] = row["customer_id"]
    payload["customer_name"] = row["customer_name"]

    result = run_and_persist_analysis(
        payload,
        save_prediction=True,
        save_recommendation=save_recommendation,
    )
    return {"status": "ok", "data": result}

