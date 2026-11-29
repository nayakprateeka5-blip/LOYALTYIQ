# LOYALTYIQ — Predict. Explain. Retain.

### AI-Powered Customer Churn Prediction & Retention Platform

LOYALTYIQ is an intelligent customer retention platform that predicts customer churn risk, explains AI predictions using Explainable AI (SHAP), and recommends retention strategies through a human-in-the-loop decision system.

🔗 **Live Demo:** https://loyaltyiq-frontend.onrender.com

💻 **GitHub Repository:** https://github.com/nayakprateeka5-blip/LOYALTYIQ

---

## 🚀 Overview

LOYALTYIQ helps businesses identify customers who may be at risk of leaving, understand the factors behind churn predictions, and take informed retention actions.

The platform combines machine learning, explainability, analytics, and human decision-making into one interactive dashboard.

## ✨ Features

- **Customer Churn Prediction** — Predict customer churn probability using a machine learning model.
- **Risk Classification** — Categorize customers into Low, Medium, and High churn-risk levels.
- **Explainable AI (SHAP)** — Understand the factors influencing individual predictions and overall model behavior.
- **Customer Management** — Explore customer profiles, subscriptions, and risk information.
- **AI Retention Recommendations** — Generate personalized retention suggestions.
- **Human-in-the-Loop Workflow** — Review, approve, or reject AI-generated retention recommendations.
- **Analytics Dashboard** — Visualize customer trends, churn distribution, and model insights.
- **Model Performance Monitoring** — View model performance information.
- **Responsive Interface** — Dashboard designed for desktop and mobile-screen testing.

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

- Data preprocessing with Scikit-learn
- `StandardScaler` for numerical features
- `OneHotEncoder` for categorical features
- `ColumnTransformer` for preprocessing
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
2. The ML model generates churn probability.
3. The customer receives a risk classification.
4. LOYALTYIQ generates a recommended retention strategy.
5. A human reviewer evaluates the recommendation.
6. The reviewer approves or rejects the action.
7. The decision is recorded for tracking and audit purposes.

## 🏗️ Architecture

```text
                 ┌──────────────────────┐
                 │    React Frontend    │
                 │    Vite Dashboard    │
                 └──────────┬───────────┘
                            │ API Requests
                            ▼
                 ┌──────────────────────┐
                 │    FastAPI Backend   │
                 │     REST API         │
                 └──────────┬───────────┘
                            │
             ┌──────────────┼───────────────┐
             ▼              ▼               ▼
      ┌────────────┐ ┌─────────────┐ ┌──────────────┐
      │ ML Model   │ │ SHAP Engine │ │ Retention    │
      │ XGBoost    │ │ Explanations│ │ Recommender  │
      └────────────┘ └─────────────┘ └──────────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │    SQLite Database   │
                 │ Customers, Predictions│
                 │ Actions & Audit Logs │
                 └──────────────────────┘
```

## 🛠️ Tech Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| UI & Charts | Recharts, Lucide React |
| API Communication | Axios |
| Backend | Python, FastAPI, Pydantic |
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
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── schemas.py
│   │   └── seed.py
│   ├── artifacts/
│   ├── tests/
│   ├── requirements.txt
│   └── pytest.ini
│
├── frontend/
│   ├── src/
│   ├── public/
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
| AI Predictions | Customer churn predictions |
| Explainable AI | SHAP-based model explanations |
| Retention Center | Review and manage retention recommendations |
| Analytics | Charts and customer risk breakdowns |
| Settings | Application settings |

## 🎯 Project Objective

The objective of LOYALTYIQ is to demonstrate how AI-powered churn prediction, Explainable AI, and human-reviewed retention strategies can be integrated into a single application to support customer retention decision-making.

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

