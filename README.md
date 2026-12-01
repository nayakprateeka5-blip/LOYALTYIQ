# LOYALTYIQ — Intelligent Customer Retention Platform

**Tagline:** *Predict. Explain. Retain.*

LOYALTYIQ is an enterprise AI-powered customer churn prediction, Explainable AI (SHAP), and human-in-the-loop retention management platform with role-based authentication.

## Architecture

- **Authentication & Governance (`backend/app/auth.py`, `backend/app/routers/auth.py`)**
  - PBKDF2-HMAC-SHA256 password hashing + signed HS256 bearer tokens with server-side logout revocation.
  - Registration, Login (with Remember Me), Show/Hide Password, Forgot/Reset Password, User Profile, and Role-Based Access (`Admin` & `Authorized Reviewer`).
  - Seeded demo accounts:
    - Admin: `admin@loyaltyiq.ai` / `Admin@1234`
    - Authorized Reviewer: `reviewer@loyaltyiq.ai` / `Reviewer@1234`
- **Machine Learning (`backend/app/ml/`)**
  - Scikit-learn `ColumnTransformer` (`StandardScaler` + `OneHotEncoder`) + `XGBClassifier` trained on 3,500 Telco-style customer records (`backend/artifacts/`).
  - Simplified 13-input prediction intake mapped cleanly to all 19 model features with valid normalized defaults.
  - Exact `shap.TreeExplainer` feature contribution breakdown, plain-English churn drivers, non-causal statistical disclaimers, and **Revenue at Risk** (`monthly_revenue_at_risk` & `annual_revenue_at_risk`).
  - Personalized retention strategy engine generating non-automated recommendations queued for human approval.
- **Backend (`backend/app/`)**
  - Python + FastAPI + Pydantic + SQLite (`backend/data/loyaltyiq.db`) with persistent tables for users, password reset tokens, revoked tokens, customers, predictions, retention actions, reviewer audit trail (`retention_audit_log`), and historical baseline snapshots.
  - Public endpoint: `/health`. Protected endpoints: `/auth/me`, `/auth/logout`, `/auth/users`, `/model/info`, `/analyze`, `/predictions/recent`, `/customers`, `/customers/{id}`, `/customers/{id}/analyze`, `/retention/actions`, `/retention/summary`, `/retention/actions/{action_id}/decision`, `/analytics/overview`, `/analytics/breakdown`.
- **Frontend (`frontend/src/`)**
  - React + Vite + Axios + Recharts + Lucide React dark-navy enterprise dashboard with protected route guards and 7 modules:
    1. Overview
    2. Customers
    3. AI Churn Prediction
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
