"""Automated end-to-end API tests for LOYALTYIQ FastAPI backend."""

from __future__ import annotations

import asyncio
import sys
import tempfile
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import config
from app.main import app


async def _run_all_api_checks(db_file: Path) -> None:
    orig_db_path = config.DB_PATH
    config.DB_PATH = db_file
    try:
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
                # 1. Health & Model Info
                res = await client.get("/health")
                assert res.status_code == 200
                body = res.json()
                assert body["status"] == "ok"
                assert body["data"]["model_loaded"] is True
                assert body["data"]["explainer_loaded"] is True
                assert body["data"]["customers_count"] > 0

                info = await client.get("/model/info")
                assert info.status_code == 200
                assert info.json()["data"]["metrics"]["roc_auc"] > 0.75

                # 2. Analyze + Save Recommendation + Retention Center Approve + Summary
                payload = {
                    "customer_id": "CUST-TEST-9001",
                    "customer_name": "Jordan Mercer",
                    "gender": "Female",
                    "senior_citizen": 0,
                    "partner": "No",
                    "dependents": "No",
                    "tenure": 2,
                    "phone_service": "Yes",
                    "multiple_lines": "No",
                    "internet_service": "Fiber optic",
                    "online_security": "No",
                    "online_backup": "No",
                    "device_protection": "No",
                    "tech_support": "No",
                    "streaming_tv": "Yes",
                    "streaming_movies": "Yes",
                    "contract": "Month-to-month",
                    "paperless_billing": "Yes",
                    "payment_method": "Electronic check",
                    "monthly_charges": 96.5,
                    "total_charges": 193.0,
                    "save_prediction": True,
                    "save_recommendation": True,
                }
                res = await client.post("/analyze", json=payload)
                assert res.status_code == 200
                data = res.json()["data"]
                assert data["risk_level"] == "High"
                assert data["churn_probability"] >= 0.65
                assert len(data["shap_contributions"]) == 19
                assert len(data["top_positive_contributors"]) > 0
                assert "do not establish proven causal" in data["explanation_disclaimer"].lower()
                assert data["saved_action_id"] is not None

                action_id = data["saved_action_id"]

                actions_res = await client.get("/retention/actions?status=pending")
                assert actions_res.status_code == 200
                ids = [a["id"] for a in actions_res.json()["data"]]
                assert action_id in ids

                decision_res = await client.patch(
                    f"/retention/actions/{action_id}/decision",
                    json={
                        "decision": "approved",
                        "reviewer_name": "Elena Vance",
                        "reviewer_role": "Retention Lead",
                        "reviewer_notes": "Approved annual rate-lock outreach.",
                    },
                )
                assert decision_res.status_code == 200
                updated = decision_res.json()["data"]
                assert updated["status"] == "approved"
                assert updated["reviewer_name"] == "Elena Vance"
                assert len(updated["audit_trail"]) >= 2

                summary_res = await client.get("/retention/summary")
                assert summary_res.status_code == 200
                summary = summary_res.json()["data"]
                assert summary["approved_actions"] >= 1
                assert summary["human_approval_required"] is True

                # 3. Customers & Analytics Endpoints
                cust_res = await client.get("/customers?risk_level=High&limit=10")
                assert cust_res.status_code == 200
                customers = cust_res.json()["data"]
                assert len(customers) > 0
                first_id = customers[0]["customer_id"]

                detail_res = await client.get(f"/customers/{first_id}")
                assert detail_res.status_code == 200
                assert detail_res.json()["data"]["customer"]["customer_id"] == first_id

                reanalyze_res = await client.post(f"/customers/{first_id}/analyze")
                assert reanalyze_res.status_code == 200
                assert reanalyze_res.json()["data"]["customer_id"] == first_id

                overview_res = await client.get("/analytics/overview")
                assert overview_res.status_code == 200
                overview = overview_res.json()["data"]
                assert overview["kpis"]["total_customers"] >= 200
                assert overview["monthly_trend_is_sample_baseline"] is True

                breakdown_res = await client.get("/analytics/breakdown")
                assert breakdown_res.status_code == 200
                breakdown = breakdown_res.json()["data"]
                assert len(breakdown["contract_analysis"]) == 3
                assert len(breakdown["payment_analysis"]) == 4

                # 4. Input Validation (422) & 404 Checks
                bad_res = await client.post("/analyze", json={"tenure": -5, "monthly_charges": 50, "total_charges": 100})
                assert bad_res.status_code == 422

                missing_res = await client.get("/customers/DOES-NOT-EXIST")
                assert missing_res.status_code == 404
    finally:
        config.DB_PATH = orig_db_path


def test_full_api_workflow():
    with tempfile.TemporaryDirectory() as tmpdir:
        asyncio.run(_run_all_api_checks(Path(tmpdir) / "test_loyaltyiq.db"))


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    test_full_api_workflow()
    print("ALL_API_CHECKS_PASSED")
