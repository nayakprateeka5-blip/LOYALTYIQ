# LOYALTYIQ — Intelligent Customer Retention Platform

**Tagline:** *Predict. Explain. Retain.*

LOYALTYIQ is an enterprise AI-powered customer churn prediction, Explainable AI (SHAP), and human-in-the-loop retention management platform.

## Architecture

- **Machine Learning (`backend/app/ml/`)**
  - Scikit-learn `ColumnTransformer` (`StandardScaler` + `OneHotEncoder`) + `XGBClassifier` trained on 3,500 Telco-style customer records (`backend/artifacts/`).
  - Exact `shap.TreeExplainer` feature contribution breakdown aggregated to the 19 business attributes with plain-English explanations and non-causal statistical disclaimers.
  - Personalized retention strategy engine generating non-automated recommendations queued for human approval.
- **Backend (`backend/app/`)**
  - Python + FastAPI + Pydantic + SQLite (`backend/data/loyaltyiq.db`) with persistent tables for customers, predictions, retention actions, reviewer audit trail (`retention_audit_log`), and historical baseline snapshots.
  - Endpoints: `/health`, `/model/info`, `/analyze`, `/predictions/recent`, `/customers`, `/customers/{id}`, `/customers/{id}/analyze`, `/retention/actions`, `/retention/summary`, `/retention/actions/{action_id}/decision`, `/analytics/overview`, `/analytics/breakdown`.
- **Frontend (`frontend/src/`)**
  - React + Vite + Axios + Recharts + Lucide React dark-navy enterprise dashboard with 7 modules:
    1. Overview
    2. Customers
    3. AI Predictions
    4. Explainable AI
    5. Retention Center
    6. Analytics
    7. Settings

## Setup & Run Commands

### 1. Backend (FastAPI + ML + SQLite)
```powershell
cd backend
python -m pip install -r requirements.txt
python -m app.ml.train
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in your browser.

### 3. Automated Tests
```powershell
cd backend
python -m pytest -v
```

