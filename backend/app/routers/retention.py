"""Human-in-the-loop Retention Center endpoints with audit trail."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import get_current_user, require_reviewer
from app.config import AUTHORIZED_REVIEWERS
from app.database import db_session
from app.schemas import RetentionActionCreate, RetentionDecisionRequest

router = APIRouter(prefix="/retention", tags=["Retention Center"])


def _serialize_action(row, audit_rows=None) -> dict:
    item = {
        "id": row["id"],
        "customer_id": row["customer_id"],
        "customer_name": row["customer_name"],
        "prediction_id": row["prediction_id"],
        "churn_probability": row["churn_probability"],
        "churn_probability_pct": round(row["churn_probability"] * 100, 2),
        "risk_level": row["risk_level"],
        "prediction_drivers": json.loads(row["prediction_drivers_json"]),
        "recommended_action": row["recommended_action"],
        "strategy_code": row["strategy_code"],
        "rationale": row["rationale"],
        "estimated_monthly_revenue": row["estimated_monthly_revenue"],
        "status": row["status"],
        "reviewer_name": row["reviewer_name"],
        "reviewer_role": row["reviewer_role"],
        "reviewer_notes": row["reviewer_notes"],
        "reviewed_at": row["reviewed_at"],
        "created_at": row["created_at"],
    }
    if audit_rows is not None:
        item["audit_trail"] = [dict(a) for a in audit_rows]
    return item


@router.get("/actions")
def list_retention_actions(
    status: Optional[str] = Query("all"),
    risk_level: Optional[str] = Query("all"),
    search: Optional[str] = Query(None, max_length=100),
    _: dict[str, Any] = Depends(get_current_user),
) -> dict:
    clauses = []
    params: list = []

    if status and status.lower() in ("pending", "approved", "rejected"):
        clauses.append("LOWER(status) = LOWER(?)")
        params.append(status.strip())
    if risk_level and risk_level.lower() in ("high", "medium", "low"):
        clauses.append("LOWER(risk_level) = LOWER(?)")
        params.append(risk_level.strip())
    if search and search.strip():
        q = f"%{search.strip()}%"
        clauses.append("(customer_id LIKE ? OR customer_name LIKE ? OR recommended_action LIKE ?)")
        params.extend([q, q, q])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_session() as conn:
        rows = conn.execute(
            f"""
            SELECT * FROM retention_actions
            {where_sql}
            ORDER BY
                CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
                id DESC
            """,
            params,
        ).fetchall()

        action_ids = [r["id"] for r in rows]
        audits_by_action: dict[int, list] = {aid: [] for aid in action_ids}
        if action_ids:
            placeholders = ",".join("?" for _ in action_ids)
            audit_rows = conn.execute(
                f"""
                SELECT * FROM retention_audit_log
                WHERE action_id IN ({placeholders})
                ORDER BY id DESC
                """,
                action_ids,
            ).fetchall()
            for a in audit_rows:
                audits_by_action[a["action_id"]].append(a)

    items = [_serialize_action(r, audits_by_action.get(r["id"], [])) for r in rows]
    return {
        "status": "ok",
        "data": items,
        "meta": {"authorized_reviewers": AUTHORIZED_REVIEWERS},
    }


@router.post("/actions", status_code=201)
def create_retention_action(
    payload: RetentionActionCreate,
    _: dict[str, Any] = Depends(get_current_user),
) -> dict:
    created_at = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO retention_actions (
                customer_id, customer_name, prediction_id, churn_probability,
                risk_level, prediction_drivers_json, recommended_action,
                strategy_code, rationale, estimated_monthly_revenue,
                status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (
                payload.customer_id,
                payload.customer_name,
                payload.prediction_id,
                payload.churn_probability,
                payload.risk_level,
                json.dumps(payload.prediction_drivers),
                payload.recommended_action,
                payload.strategy_code,
                payload.rationale,
                payload.estimated_monthly_revenue,
                created_at,
            ),
        )
        action_id = cur.lastrowid
        conn.execute(
            """
            INSERT INTO retention_audit_log (
                action_id, customer_id, customer_name, event_type,
                previous_status, new_status, actor_name, actor_role, notes, created_at
            ) VALUES (?, ?, ?, 'created', NULL, 'pending', 'LOYALTYIQ Recommendation Engine', 'AI Decision Support', ?, ?)
            """,
            (
                action_id,
                payload.customer_id,
                payload.customer_name,
                f"Queued {payload.strategy_code} for authorized human approval (no automated outreach sent).",
                created_at,
            ),
        )
        row = conn.execute("SELECT * FROM retention_actions WHERE id = ?", (action_id,)).fetchone()
        audits = conn.execute(
            "SELECT * FROM retention_audit_log WHERE action_id = ? ORDER BY id DESC",
            (action_id,),
        ).fetchall()

    return {"status": "ok", "data": _serialize_action(row, audits)}


@router.get("/summary")
def get_retention_summary(_: dict[str, Any] = Depends(get_current_user)) -> dict:
    with db_session() as conn:
        counts = conn.execute(
            """
            SELECT
                COUNT(*) AS total_actions,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_actions,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_actions,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_actions,
                COALESCE(SUM(CASE WHEN status = 'approved' THEN estimated_monthly_revenue ELSE 0 END), 0) AS approved_mrr_protected,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN estimated_monthly_revenue ELSE 0 END), 0) AS pending_mrr_at_risk
            FROM retention_actions
            """
        ).fetchone()

        recent_activities = conn.execute(
            """
            SELECT id, action_id, customer_id, customer_name, event_type,
                   previous_status, new_status, actor_name, actor_role, notes, created_at
            FROM retention_audit_log
            ORDER BY id DESC
            LIMIT 12
            """
        ).fetchall()

        strategy_rows = conn.execute(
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

    total = counts["total_actions"] or 0
    approved = counts["approved_actions"] or 0
    rejected = counts["rejected_actions"] or 0
    reviewed = approved + rejected
    approval_rate_pct = round((approved / reviewed) * 100, 1) if reviewed > 0 else 0.0

    return {
        "status": "ok",
        "data": {
            "total_actions": total,
            "pending_actions": counts["pending_actions"] or 0,
            "approved_actions": approved,
            "rejected_actions": rejected,
            "approval_rate_pct": approval_rate_pct,
            "approved_mrr_protected": round(float(counts["approved_mrr_protected"] or 0.0), 2),
            "pending_mrr_at_risk": round(float(counts["pending_mrr_at_risk"] or 0.0), 2),
            "recent_activities": [dict(a) for a in recent_activities],
            "strategy_breakdown": [dict(s) for s in strategy_rows],
            "human_approval_required": True,
        },
    }


@router.patch("/actions/{action_id}/decision")
def decide_retention_action(
    action_id: int,
    decision_req: RetentionDecisionRequest,
    current_user: dict[str, Any] = Depends(require_reviewer),
) -> dict:
    """Record an authorized human reviewer's approval or rejection with full audit logging."""
    reviewed_at = datetime.now(timezone.utc).isoformat()
    actor_name = current_user["full_name"]
    actor_role = current_user["role"]
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM retention_actions WHERE id = ?",
            (action_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Retention action {action_id} not found.")

        previous_status = row["status"]
        conn.execute(
            """
            UPDATE retention_actions
            SET status = ?, reviewer_name = ?, reviewer_role = ?,
                reviewer_notes = ?, reviewed_at = ?
            WHERE id = ?
            """,
            (
                decision_req.decision,
                actor_name,
                actor_role,
                decision_req.reviewer_notes or "",
                reviewed_at,
                action_id,
            ),
        )

        conn.execute(
            """
            INSERT INTO retention_audit_log (
                action_id, customer_id, customer_name, event_type,
                previous_status, new_status, actor_name, actor_role, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                action_id,
                row["customer_id"],
                row["customer_name"],
                decision_req.decision,
                previous_status,
                decision_req.decision,
                actor_name,
                actor_role,
                decision_req.reviewer_notes or f"Decision recorded as {decision_req.decision}.",
                reviewed_at,
            ),
        )

        updated = conn.execute("SELECT * FROM retention_actions WHERE id = ?", (action_id,)).fetchone()
        audits = conn.execute(
            "SELECT * FROM retention_audit_log WHERE action_id = ? ORDER BY id DESC",
            (action_id,),
        ).fetchall()

    return {"status": "ok", "data": _serialize_action(updated, audits)}

