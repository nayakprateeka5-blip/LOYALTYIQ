# LOYALTYIQ — Predict. Explain. Retain.

### AI-Powered Customer Churn Prediction & Retention Platform

LOYALTYIQ is an intelligent customer retention platform that predicts customer churn risk, explains AI predictions using Explainable AI (SHAP), quantifies revenue at risk, and governs retention strategies through role-protected, email-verified human-in-the-loop review.

🔗 **Live Demo:** https://loyaltyiq-frontend.onrender.com

💻 **GitHub Repository:** https://github.com/nayakprateeka5-blip/LOYALTYIQ

---

## 🚀 Overview

LOYALTYIQ helps businesses identify customers who may be at risk of leaving, understand the factors behind churn predictions, and take informed retention actions.

The platform combines machine learning, explainability, analytics, role-based authentication, and human decision-making into one interactive dashboard.

## ✨ Features

- **Protected Access & Gmail/SMTP 6-Digit OTP Verification** — Secure registration, sign-in, remember me, password reset, logout token revocation, `Admin` & `Authorized Reviewer` roles, and 2-step email OTP verification.
- **Streamlined Customer Churn Prediction** — Simplified 13-field intake automatically mapped and normalized to all 19 XGBoost model features, returning churn probability, risk classification, and **Revenue at Risk**.
- **Risk Classification** — Categorize customers into Low, Medium, and High churn-risk levels.
- **Explainable AI (SHAP)** — Understand the factors influencing individual predictions and overall model behavior with plain-English driver summaries.
- **Customer Management** — Explore customer profiles, subscriptions, prediction history, and risk information.
- **AI Retention Recommendations** — Generate personalized retention suggestions.
- **Human-in-the-Loop Workflow** — Review, approve, or reject AI-generated retention recommendations with full audit trails.
- **Analytics Dashboard** — Visualize customer trends, churn distribution, and cohort insights.
- **Model Performance Monitoring** — View model performance metrics and system health diagnostics.
- **Responsive Interface** — Dark-navy enterprise dashboard designed for desktop and mobile screens.

### Seeded Demo Accounts (Local Development)
- **Admin:** `admin@loyaltyiq.ai` / `Admin@1234`
- **Authorized Reviewer:** `reviewer@loyaltyiq.ai` / `Reviewer@1234`

## 🖥️ Live Demo

**Try LOYALTYIQ here:**

https://loyaltyiq-frontend.onrender.com

> This is an academic/portfolio prototype using synthetic demo customer data. It is not intended for real-world production decisions.

## 📸 Screenshots

### Overview Dashboard
![LOYALTYIQ Dashboard](dashboard.png)

### AI Predictions
![AI Predictions](predictions.png)

### Explainable AI — SHAP
![Explainable AI](explainable-ai.png)

### Retention Center
![Retention Center](retention-center.png)

### Analytics
![Analytics](analytics.png)

## 🧠 Machine Learning

LOYALTYIQ uses a machine learning pipeline for customer churn prediction.

- Data preprocessing with Scikit-learn (`StandardScaler` + `OneHotEncoder` via `ColumnTransformer`)
- `XGBClassifier` for churn classification
- Model trained on 3,500 synthetic Telco-style customer records

### Model Performance

The deployed dashboard displays a model ROC-AUC score of approximately **0.8646** on its current evaluation/demo setup.

Performance metrics depend on the dataset and evaluation process. Synthetic data results should not be interpreted as real-world business performance.

## 🔍 Explainable AI

LOYALTYIQ integrates SHAP to explain machine learning predictions.

The Explainable AI module provides:

- Global feature importance
- Individual customer feature contributions
- Factors that increase or decrease predicted churn risk
- Business-friendly explanations to support decision-making

SHAP explanations describe model behavior and associations; they do not establish causation.

## 🔄 Human-in-the-Loop Retention Workflow

1. The system analyzes customer information.
2. The ML model generates churn probability and Revenue at Risk.
3. The customer receives a risk classification.
4. LOYALTYIQ generates a recommended retention strategy.
5. An authenticated human reviewer evaluates the recommendation.
6. The reviewer approves or rejects the action.
7. The decision is recorded for tracking and audit purposes.

## 🏗️ Architecture

```text
                 ┌──────────────────────┐
                 │    React Frontend    │
                 │    Vite Dashboard    │
                 └──────────┬───────────┘
                            │ Protected API Requests (Bearer JWT)
                            ▼
                 ┌──────────────────────┐
                 │    FastAPI Backend   │
                 │   Auth + REST API    │
                 └──────────┬───────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
 ┌────────────┐      ┌─────────────┐     ┌──────────────┐
 │ ML Model   │      │ SHAP Engine │     │ Gmail / SMTP │
 │ XGBoost    │      │ Explanations│     │ 6-Digit OTP  │
 └────────────┘      └─────────────┘     └──────────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │    SQLite Database   │
                 │ Users, Customers,    │
                 │ Predictions & Audits │
                 └──────────────────────┘
```

## 🛠️ Tech Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| UI & Charts | Recharts, Lucide React |
| API Communication | Axios |
| Backend | Python, FastAPI, Pydantic |
| Auth & Email OTP | PBKDF2-HMAC-SHA256, HS256 Tokens, Gmail SMTP (`STARTTLS`) |
| Machine Learning | Scikit-learn, XGBoost |
| Explainable AI | SHAP |
| Database | SQLite |
| Deployment | Render |
| Version Control | Git, GitHub |

## 📂 Project Structure

```text
LOYALTYIQ/
├── backend/
│   ├── app/
│   │   ├── ml/
│   │   ├── routers/
│   │   ├── auth.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── email_service.py
│   │   ├── main.py
│   │   ├── schemas.py
│   │   └── seed.py
│   ├── artifacts/
│   ├── tests/
│   ├── .env.example
│   ├── requirements.txt
│   └── pytest.ini
│
├── frontend/
│   ├── src/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── dashboard.png
├── predictions.png
├── explainable-ai.png
├── retention-center.png
├── analytics.png
└── README.md
```

## ⚙️ Run Locally

### Prerequisites

- Python 3.10+
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/nayakprateeka5-blip/LOYALTYIQ.git
cd LOYALTYIQ
```

### 2. Set up the Backend

```bash
cd backend
python -m pip install -r requirements.txt
python -m app.ml.train
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Backend API:

http://127.0.0.1:8000

API documentation:

http://127.0.0.1:8000/docs

### 3. Set up the Frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend:

http://127.0.0.1:5173

### 4. Run Automated Tests

From the backend directory:

```bash
python -m pytest -v
```

## 📊 Dashboard Modules

| Module | Description |
|---|---|
| Overview | Summary metrics and churn insights |
| Customers | Customer profiles and information |
| AI Churn Prediction | Simplified 13-input churn & revenue-at-risk predictor |
| Explainable AI | SHAP-based model explanations |
| Retention Center | Review and manage retention recommendations |
| Analytics | Charts and customer risk breakdowns |
| Settings | User profile, Admin role management, and model diagnostics |

## 🎯 Project Objective

The objective of LOYALTYIQ is to demonstrate how AI-powered churn prediction, Explainable AI, role-protected authentication, and human-reviewed retention strategies can be integrated into a single application to support customer retention decision-making.

## 🔮 Future Enhancements

- Integration with real-time customer data sources
- More advanced model monitoring
- Persistent production-grade database
- Automated model retraining pipelines
- Advanced customer segmentation
- Additional retention campaign analytics

## 👩‍💻 Author

**Prateeka Chandrahas Nayak**

B.E. Artificial Intelligence & Machine Learning Student

GitHub: https://github.com/nayakprateeka5-blip

---

⭐ If you find this project interesting, feel free to explore the repository and try the live demo!
