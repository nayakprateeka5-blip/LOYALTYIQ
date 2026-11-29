"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

APP_NAME = "LOYALTYIQ"
APP_TAGLINE = "Predict. Explain. Retain."
APP_VERSION = "1.0.0"

ENV = os.getenv("LOYALTYIQ_ENV", "development")
DB_PATH = Path(os.getenv("LOYALTYIQ_DB_PATH", str(BASE_DIR / "data" / "loyaltyiq.db")))
if not DB_PATH.is_absolute():
    DB_PATH = BASE_DIR / DB_PATH

ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "churn_model.joblib"
PREPROCESSOR_PATH = ARTIFACTS_DIR / "preprocessor.joblib"
METRICS_PATH = ARTIFACTS_DIR / "training_metrics.json"
DATASET_PATH = ARTIFACTS_DIR / "telco_customers.csv"

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "LOYALTYIQ_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if origin.strip()
]

AUTHORIZED_REVIEWERS = [
    r.strip()
    for r in os.getenv(
        "LOYALTYIQ_AUTHORIZED_REVIEWERS",
        "Elena Vance (Retention Lead),Marcus Chen (VP Customer Success),Priya Nair (Senior Risk Analyst),Admin Reviewer",
    ).split(",")
    if r.strip()
]

HIGH_RISK_THRESHOLD = float(os.getenv("LOYALTYIQ_HIGH_RISK_THRESHOLD", "0.65"))
MEDIUM_RISK_THRESHOLD = float(os.getenv("LOYALTYIQ_MEDIUM_RISK_THRESHOLD", "0.35"))

