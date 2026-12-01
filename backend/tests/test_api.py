"""Automated end-to-end API & auth tests for LOYALTYIQ FastAPI backend."""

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
                # 1. Public health check & protected route enforcement
                health_res = await client.get("/health")
                assert health_res.status_code == 200
                body = health_res.json()
                assert body["status"] == "ok"
                assert body["data"]["model_loaded"] is True
                assert body["data"]["explainer_loaded"] is True
                assert body["data"]["customers_count"] > 0

                for protected_path in (
                    "/model/info",
                    "/auth/me",
                    "/auth/users",
                    "/customers",
                    "/retention/actions",
                    "/analytics/overview",
                ):
                    unauth = await client.get(protected_path)
                    assert unauth.status_code == 401, f"Expected 401 on {protected_path}, got {unauth.status_code}"

                unauth_post = await client.post("/analyze", json={})
                assert unauth_post.status_code == 401

                # 2. Registration validation, duplicate check, and login
                bad_reg = await client.post(
                    "/auth/register",
                    json={
                        "full_name": "Priya Nair",
                        "email": "priya@loyaltyiq.ai",
                        "password": "Password1",
                        "confirm_password": "Password2",
                    },
                )
                assert bad_reg.status_code == 422

                reg_res = await client.post(
                    "/auth/register",
                    json={
                        "full_name": "Priya Nair",
                        "email": "priya@loyaltyiq.ai",
                        "password": "Password1",
                        "confirm_password": "Password1",
                    },
                )
                assert reg_res.status_code == 201
                reg_data = reg_res.json()["data"]
                assert reg_data["user"]["role"] == "Authorized Reviewer"
                priya_token = reg_data["access_token"]

                dup_reg = await client.post(
                    "/auth/register",
                    json={
                        "full_name": "Priya Nair",
                        "email": "priya@loyaltyiq.ai",
                        "password": "Password1",
                        "confirm_password": "Password1",
                    },
                )
                assert dup_reg.status_code == 409

                bad_login = await client.post(
                    "/auth/login",
                    json={"email": "priya@loyaltyiq.ai", "password": "WrongPassword1"},
                )
                assert bad_login.status_code == 401

                # 3. Forgot Password -> Reset Password -> Login with new password
                forgot_res = await client.post(
                    "/auth/forgot-password",
                    json={"email": "priya@loyaltyiq.ai"},
                )
                assert forgot_res.status_code == 200
                reset_code = forgot_res.json()["data"]["dev_reset_code"]
                assert reset_code

                reset_res = await client.post(
                    "/auth/reset-password",
                    json={
                        "email": "priya@loyaltyiq.ai",
                        "reset_code": reset_code,
                        "new_password": "NewPassword9",
                        "confirm_password": "NewPassword9",
                    },
                )
                assert reset_res.status_code == 200

                login_res = await client.post(
                    "/auth/login",
                    json={"email": "priya@loyaltyiq.ai", "password": "NewPassword9", "remember_me": True},
                )
                assert login_res.status_code == 200
                priya_token = login_res.json()["data"]["access_token"]
                priya_headers = {"Authorization": f"Bearer {priya_token}"}

                # 4. Role Guards: Reviewer cannot access Admin endpoints; Seeded Admin can
                forbidden_users = await client.get("/auth/users", headers=priya_headers)
                assert forbidden_users.status_code == 403

                admin_login = await client.post(
                    "/auth/login",
                    json={"email": "admin@loyaltyiq.ai", "password": "Admin@1234", "remember_me": False},
                )
                assert admin_login.status_code == 200
                admin_data = admin_login.json()["data"]
                assert admin_data["user"]["role"] == "Admin"
                admin_headers = {"Authorization": f"Bearer {admin_data['access_token']}"}

                users_res = await client.get("/auth/users", headers=admin_headers)
                assert users_res.status_code == 200
                assert len(users_res.json()["data"]) >= 3

                info = await client.get("/model/info", headers=priya_headers)
                assert info.status_code == 200
                assert info.json()["data"]["metrics"]["roc_auc"] > 0.75

                # 5. Simplified 13-field Analyze Payload (hidden fields defaulted & normalized) + Revenue at Risk
                simplified_payload = {
                    "customer_id": "CUST-TEST-9001",
                    "customer_name": "Jordan Mercer",
                    "tenure": 2,
                    "phone_service": "Yes",
                    "multiple_lines": "No",
                    "internet_service": "Fiber optic",
                    "online_security": "No",
                    "contract": "Month-to-month",
                    "paperless_billing": "Yes",
                    "payment_method": "Electronic check",
                    "tech_support": "No",
                    "monthly_charges": 96.5,
                    "total_charges": 193.0,
                    "save_prediction": True,
                    "save_recommendation": True,
                }
                res = await client.post("/analyze", json=simplified_payload, headers=priya_headers)
                assert res.status_code == 200
                data = res.json()["data"]
                assert data["risk_level"] == "High"
                assert data["churn_probability"] >= 0.65
                assert data["monthly_charges"] == 96.5
                assert data["monthly_revenue_at_risk"] == round(96.5 * data["churn_probability"], 2)
                assert data["annual_revenue_at_risk"] == round(96.5 * 12 * data["churn_probability"], 2)
                assert len(data["shap_contributions"]) == 19
                assert len(data["top_positive_contributors"]) > 0
                assert "do not establish proven causal" in data["explanation_disclaimer"].lower()
                assert data["saved_action_id"] is not None

                # Verify dependent field normalization when internet_service == "No" and phone_service == "No"
                no_net_res = await client.post(
                    "/analyze",
                    json={
                        "customer_name": "Basic Plan User",
                        "tenure": 36,
                        "phone_service": "No",
                        "multiple_lines": "Yes",
                        "internet_service": "No",
                        "online_security": "Yes",
                        "contract": "Two year",
                        "paperless_billing": "No",
                        "payment_method": "Bank transfer (automatic)",
                        "tech_support": "Yes",
                        "monthly_charges": 25.0,
                        "total_charges": 900.0,
                    },
                    headers=priya_headers,
                )
                assert no_net_res.status_code == 200

                action_id = data["saved_action_id"]

                # 6. Retention Center approval attributed to authenticated user
                actions_res = await client.get("/retention/actions?status=pending", headers=priya_headers)
                assert actions_res.status_code == 200
                ids = [a["id"] for a in actions_res.json()["data"]]
                assert action_id in ids

                decision_res = await client.patch(
                    f"/retention/actions/{action_id}/decision",
                    json={
                        "decision": "approved",
                        "reviewer_notes": "Approved annual rate-lock outreach.",
                    },
                    headers=priya_headers,
                )
                assert decision_res.status_code == 200
                updated = decision_res.json()["data"]
                assert updated["status"] == "approved"
                assert updated["reviewer_name"] == "Priya Nair"
                assert updated["reviewer_role"] == "Authorized Reviewer"
                assert len(updated["audit_trail"]) >= 2

                summary_res = await client.get("/retention/summary", headers=priya_headers)
                assert summary_res.status_code == 200
                summary = summary_res.json()["data"]
                assert summary["approved_actions"] >= 1
                assert summary["human_approval_required"] is True

                # 7. Customers & Analytics Endpoints
                cust_res = await client.get("/customers?risk_level=High&limit=10", headers=priya_headers)
                assert cust_res.status_code == 200
                customers = cust_res.json()["data"]
                assert len(customers) > 0
                first_id = customers[0]["customer_id"]

                detail_res = await client.get(f"/customers/{first_id}", headers=priya_headers)
                assert detail_res.status_code == 200
                assert detail_res.json()["data"]["customer"]["customer_id"] == first_id

                reanalyze_res = await client.post(f"/customers/{first_id}/analyze", headers=priya_headers)
                assert reanalyze_res.status_code == 200
                assert reanalyze_res.json()["data"]["customer_id"] == first_id

                overview_res = await client.get("/analytics/overview", headers=priya_headers)
                assert overview_res.status_code == 200
                overview = overview_res.json()["data"]
                assert overview["kpis"]["total_customers"] >= 200
                assert overview["monthly_trend_is_sample_baseline"] is True

                breakdown_res = await client.get("/analytics/breakdown", headers=priya_headers)
                assert breakdown_res.status_code == 200
                breakdown = breakdown_res.json()["data"]
                assert len(breakdown["contract_analysis"]) == 3
                assert len(breakdown["payment_analysis"]) == 4

                # 8. Input Validation (422) & 404 Checks
                bad_res = await client.post(
                    "/analyze",
                    json={"tenure": -5, "monthly_charges": 50, "total_charges": 100},
                    headers=priya_headers,
                )
                assert bad_res.status_code == 422

                missing_res = await client.get("/customers/DOES-NOT-EXIST", headers=priya_headers)
                assert missing_res.status_code == 404

                # 9. Logout revokes bearer token
                logout_res = await client.post("/auth/logout", headers=priya_headers)
                assert logout_res.status_code == 200
                after_logout = await client.get("/auth/me", headers=priya_headers)
                assert after_logout.status_code == 401
    finally:
        config.DB_PATH = orig_db_path


def test_full_api_workflow():
    with tempfile.TemporaryDirectory() as tmpdir:
        asyncio.run(_run_all_api_checks(Path(tmpdir) / "test_loyaltyiq.db"))


if __name__ == "__main__":
    test_full_api_workflow()
    print("ALL_API_CHECKS_PASSED")
