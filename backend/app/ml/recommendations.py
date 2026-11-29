"""Personalized, human-reviewed retention strategy recommendations."""

from __future__ import annotations

from typing import Any


def generate_recommendations(
    features: dict[str, Any],
    churn_probability: float,
    risk_level: str,
    top_positive_contributors: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Generate actionable, non-automated retention recommendations for human reviewer approval."""
    driver_features = {c["feature"] for c in top_positive_contributors}
    driver_labels = [f"{c['label']}: {c['customer_value']}" for c in top_positive_contributors[:3]]
    recs: list[dict[str, Any]] = []

    contract = features.get("contract", "")
    payment = features.get("payment_method", "")
    internet = features.get("internet_service", "")
    online_sec = features.get("online_security", "")
    tech_sup = features.get("tech_support", "")
    tenure = int(features.get("tenure", 0))
    monthly = float(features.get("monthly_charges", 0.0))

    if contract == "Month-to-month" and (risk_level in ("High", "Medium") or "contract" in driver_features):
        recs.append(
            {
                "strategy_code": "RET-CONTRACT-MIGRATE",
                "title": "Propose Annual Plan Migration & Loyalty Rate Lock",
                "priority": "Urgent" if risk_level == "High" else "High",
                "summary": (
                    "Customer is on a month-to-month agreement with elevated predicted churn likelihood. "
                    "Recommend human account manager outreach offering a 12-month price-lock option upon review."
                ),
                "suggested_steps": [
                    "Account specialist reviews recent billing and usage history.",
                    "Prepare 1-year contract upgrade proposal with 10% loyalty rate lock.",
                    "Await human reviewer approval before scheduling customer call.",
                ],
                "target_drivers": driver_labels or ["Contract Type: Month-to-month"],
                "estimated_impact": "High retention lift on flexible-term cohorts",
                "requires_human_approval": True,
            }
        )

    if internet == "Fiber optic" and (online_sec == "No" or tech_sup == "No"):
        recs.append(
            {
                "strategy_code": "RET-VALUE-BUNDLE",
                "title": "Offer Complimentary Security & Priority Tech Support Review",
                "priority": "High" if risk_level == "High" else "Standard",
                "summary": (
                    "Fiber optic subscriber lacks Online Security or Tech Support add-ons. "
                    "Bundled support services are associated with stronger multi-quarter retention."
                ),
                "suggested_steps": [
                    "Verify eligible security/tech-support add-on bundle options.",
                    "Draft value-add protection trial proposal (3 months complimentary).",
                    "Log outreach task only after Retention Center manager approval.",
                ],
                "target_drivers": [
                    f"Internet Service: {internet}",
                    f"Online Security: {online_sec}",
                    f"Tech Support: {tech_sup}",
                ],
                "estimated_impact": "Improves perceived service reliability and stickiness",
                "requires_human_approval": True,
            }
        )

    if payment == "Electronic check" and risk_level in ("High", "Medium"):
        recs.append(
            {
                "strategy_code": "RET-AUTOPAY-ENROLL",
                "title": "Guided Auto-Pay Migration & Billing Friction Check",
                "priority": "High" if risk_level == "High" else "Standard",
                "summary": (
                    "Customer pays via Electronic Check, which correlates with higher billing friction. "
                    "Recommend human review of a one-time billing credit for switching to automatic payment."
                ),
                "suggested_steps": [
                    "Check account for past failed payments or invoice disputes.",
                    "Prepare $15 one-time statement credit offer for auto-pay enrollment.",
                    "Require Retention Center approval before sending communication.",
                ],
                "target_drivers": ["Payment Method: Electronic check"],
                "estimated_impact": "Reduces involuntary & payment-friction churn",
                "requires_human_approval": True,
            }
        )

    if tenure <= 12 or monthly >= 80.0:
        recs.append(
            {
                "strategy_code": "RET-CONCIERGE-CHECKIN",
                "title": "Executive Onboarding & Plan Fit Optimization",
                "priority": "Urgent" if risk_level == "High" and tenure <= 6 else "Standard",
                "summary": (
                    f"Customer has {tenure} months tenure and ${monthly:.2f}/mo spend. "
                    "Recommend proactive Customer Success check-in to right-size plan features and confirm satisfaction."
                ),
                "suggested_steps": [
                    "Review streaming/phone utilization against current monthly tier.",
                    "Prepare personalized plan optimization summary.",
                    "Assign to Customer Success Specialist once approved.",
                ],
                "target_drivers": [
                    f"Tenure: {tenure} months",
                    f"Monthly Charges: ${monthly:.2f}",
                ],
                "estimated_impact": "Protects high-MRR early-tenure accounts",
                "requires_human_approval": True,
            }
        )

    if not recs:
        recs.append(
            {
                "strategy_code": "RET-LOYALTY-RECOGNITION",
                "title": "Quarterly Loyalty Check-In & Advocacy Program Invite",
                "priority": "Monitor" if risk_level == "Low" else "Standard",
                "summary": (
                    "Customer shows stable retention indicators. Queue low-touch loyalty appreciation "
                    "or annual service health check for human reviewer sign-off."
                ),
                "suggested_steps": [
                    "Confirm zero open support tickets.",
                    "Queue loyalty appreciation note for periodic customer newsletter.",
                ],
                "target_drivers": driver_labels or [f"Risk Level: {risk_level}"],
                "estimated_impact": "Maintains long-term advocacy and low churn",
                "requires_human_approval": True,
            }
        )

    return recs

