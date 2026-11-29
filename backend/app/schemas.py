"""Pydantic schemas for LOYALTYIQ API requests and responses."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class CustomerFeatures(BaseModel):
    gender: Literal["Male", "Female"] = "Female"
    senior_citizen: int = Field(0, ge=0, le=1)
    partner: Literal["Yes", "No"] = "No"
    dependents: Literal["Yes", "No"] = "No"
    tenure: int = Field(..., ge=0, le=120, description="Months with company")
    phone_service: Literal["Yes", "No"] = "Yes"
    multiple_lines: Literal["Yes", "No", "No phone service"] = "No"
    internet_service: Literal["Fiber optic", "DSL", "No"] = "Fiber optic"
    online_security: Literal["Yes", "No", "No internet service"] = "No"
    online_backup: Literal["Yes", "No", "No internet service"] = "No"
    device_protection: Literal["Yes", "No", "No internet service"] = "No"
    tech_support: Literal["Yes", "No", "No internet service"] = "No"
    streaming_tv: Literal["Yes", "No", "No internet service"] = "No"
    streaming_movies: Literal["Yes", "No", "No internet service"] = "No"
    contract: Literal["Month-to-month", "One year", "Two year"] = "Month-to-month"
    paperless_billing: Literal["Yes", "No"] = "Yes"
    payment_method: Literal[
        "Electronic check",
        "Mailed check",
        "Bank transfer (automatic)",
        "Credit card (automatic)",
    ] = "Electronic check"
    monthly_charges: float = Field(..., gt=0, le=500.0)
    total_charges: float = Field(..., ge=0, le=50000.0)


class AnalyzeRequest(CustomerFeatures):
    customer_id: Optional[str] = Field(None, max_length=64)
    customer_name: Optional[str] = Field(None, max_length=120)
    save_prediction: bool = True
    save_recommendation: bool = False


class ShapFeatureContribution(BaseModel):
    feature: str
    label: str
    customer_value: str
    shap_value: float
    abs_shap_value: float
    direction: Literal["positive", "negative", "neutral"]
    impact_pct: float
    business_explanation: str


class RetentionRecommendation(BaseModel):
    strategy_code: str
    title: str
    priority: Literal["Urgent", "High", "Standard", "Monitor"]
    summary: str
    suggested_steps: list[str]
    target_drivers: list[str]
    estimated_impact: str
    requires_human_approval: bool = True


class AnalyzeResponse(BaseModel):
    prediction_id: Optional[int] = None
    customer_id: Optional[str] = None
    customer_name: Optional[str] = None
    churn_probability: float
    churn_probability_pct: float
    risk_level: Literal["High", "Medium", "Low"]
    prediction_label: Literal["Likely to Churn", "Likely to Retain"]
    base_value: float
    shap_contributions: list[ShapFeatureContribution]
    top_positive_contributors: list[ShapFeatureContribution]
    top_negative_contributors: list[ShapFeatureContribution]
    explanation_summary: str
    explanation_disclaimer: str
    recommendations: list[RetentionRecommendation]
    primary_recommendation: RetentionRecommendation
    saved_action_id: Optional[int] = None
    analyzed_at: str


class RetentionActionCreate(BaseModel):
    customer_id: str = Field(..., min_length=2, max_length=64)
    customer_name: str = Field(..., min_length=1, max_length=120)
    churn_probability: float = Field(..., ge=0.0, le=1.0)
    risk_level: Literal["High", "Medium", "Low"]
    prediction_drivers: list[str] = Field(default_factory=list)
    recommended_action: str = Field(..., min_length=3, max_length=500)
    strategy_code: str = Field("RET-CUSTOM", max_length=64)
    rationale: Optional[str] = Field(None, max_length=1000)
    estimated_monthly_revenue: float = Field(0.0, ge=0.0)
    prediction_id: Optional[int] = None


class RetentionDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    reviewer_name: str = Field(..., min_length=2, max_length=120)
    reviewer_role: str = Field("Authorized Retention Reviewer", min_length=2, max_length=100)
    reviewer_notes: Optional[str] = Field("", max_length=500)

    @field_validator("reviewer_name")
    @classmethod
    def validate_reviewer_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Authorized human reviewer name is required.")
        return cleaned


class ApiResponse(BaseModel):
    status: str = "ok"
    data: Any
    meta: Optional[dict[str, Any]] = None

