"""Health and model metadata endpoints."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, Depends

from app.auth import get_current_user
from app.config import APP_NAME, APP_TAGLINE, APP_VERSION, AUTHORIZED_REVIEWERS, ENV
from app.database import db_session
from app.ml.predictor import predictor_service

router = APIRouter(tags=["System"])


@router.get("/health")
def health_check() -> dict:
    predictor_service.ensure_loaded()
    with db_session() as conn:
        customer_count = conn.execute("SELECT COUNT(*) FROM customers").fetchone()[0]
        action_count = conn.execute("SELECT COUNT(*) FROM retention_actions").fetchone()[0]

    return {
        "status": "ok",
        "data": {
            "service": APP_NAME,
            "tagline": APP_TAGLINE,
            "version": APP_VERSION,
            "environment": ENV,
            "model_loaded": predictor_service.model is not None,
            "explainer_loaded": predictor_service.explainer is not None,
            "database_connected": True,
            "customers_count": customer_count,
            "retention_actions_count": action_count,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }


@router.get("/model/info")
def get_model_info(_: dict[str, Any] = Depends(get_current_user)) -> dict:
    predictor_service.ensure_loaded()
    return {
        "status": "ok",
        "data": {
            "metrics": predictor_service.metrics,
            "authorized_reviewers": AUTHORIZED_REVIEWERS,
        },
    }

