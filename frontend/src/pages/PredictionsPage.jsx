import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { extractErrorMessage, loyaltyApi } from '../services/api';
import { RiskBadge } from '../components/RiskBadge';
import ShapChart from '../components/ShapChart';

const DEFAULT_FORM = {
  customer_id: '',
  customer_name: '',
  gender: 'Female',
  senior_citizen: 0,
  partner: 'No',
  dependents: 'No',
  tenure: 4,
  phone_service: 'Yes',
  multiple_lines: 'No',
  internet_service: 'Fiber optic',
  online_security: 'No',
  online_backup: 'No',
  device_protection: 'No',
  tech_support: 'No',
  streaming_tv: 'Yes',
  streaming_movies: 'Yes',
  contract: 'Month-to-month',
  paperless_billing: 'Yes',
  payment_method: 'Electronic check',
  monthly_charges: 94.5,
  total_charges: 378.0,
};

const PRESETS = {
  high: {
    ...DEFAULT_FORM,
    customer_id: '',
    customer_name: 'Maya Thornton (High-Risk Profile)',
    tenure: 2,
    internet_service: 'Fiber optic',
    online_security: 'No',
    tech_support: 'No',
    contract: 'Month-to-month',
    payment_method: 'Electronic check',
    monthly_charges: 98.4,
    total_charges: 196.8,
  },
  medium: {
    ...DEFAULT_FORM,
    customer_id: '',
    customer_name: 'Noah Alvarez (Medium-Risk Profile)',
    tenure: 18,
    partner: 'Yes',
    internet_service: 'DSL',
    online_security: 'Yes',
    tech_support: 'No',
    contract: 'Month-to-month',
    payment_method: 'Mailed check',
    monthly_charges: 62.5,
    total_charges: 1125.0,
  },
  low: {
    ...DEFAULT_FORM,
    customer_id: '',
    customer_name: 'Sophia Patel (Low-Risk Profile)',
    tenure: 58,
    partner: 'Yes',
    dependents: 'Yes',
    internet_service: 'DSL',
    online_security: 'Yes',
    online_backup: 'Yes',
    device_protection: 'Yes',
    tech_support: 'Yes',
    streaming_tv: 'No',
    streaming_movies: 'No',
    contract: 'Two year',
    paperless_billing: 'No',
    payment_method: 'Credit card (automatic)',
    monthly_charges: 59.0,
    total_charges: 3422.0,
  },
};

export default function PredictionsPage({
  prefillCustomer,
  latestAnalysis,
  onAnalysisResult,
  onSavedRecommendation,
  onOpenExplainableAI,
  onOpenRetentionCenter,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [result, setResult] = useState(latestAnalysis || null);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (prefillCustomer) {
      setForm({
        customer_id: prefillCustomer.customer_id || '',
        customer_name: prefillCustomer.customer_name || '',
        gender: prefillCustomer.gender || 'Female',
        senior_citizen: Number(prefillCustomer.senior_citizen || 0),
        partner: prefillCustomer.partner || 'No',
        dependents: prefillCustomer.dependents || 'No',
        tenure: Number(prefillCustomer.tenure ?? 1),
        phone_service: prefillCustomer.phone_service || 'Yes',
        multiple_lines: prefillCustomer.multiple_lines || 'No',
        internet_service: prefillCustomer.internet_service || 'Fiber optic',
        online_security: prefillCustomer.online_security || 'No',
        online_backup: prefillCustomer.online_backup || 'No',
        device_protection: prefillCustomer.device_protection || 'No',
        tech_support: prefillCustomer.tech_support || 'No',
        streaming_tv: prefillCustomer.streaming_tv || 'No',
        streaming_movies: prefillCustomer.streaming_movies || 'No',
        contract: prefillCustomer.contract || 'Month-to-month',
        paperless_billing: prefillCustomer.paperless_billing || 'Yes',
        payment_method: prefillCustomer.payment_method || 'Electronic check',
        monthly_charges: Number(prefillCustomer.monthly_charges ?? 70),
        total_charges: Number(prefillCustomer.total_charges ?? 70),
      });
    }
  }, [prefillCustomer]);

  const updateField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'phone_service' && value === 'No') {
        next.multiple_lines = 'No phone service';
      } else if (key === 'phone_service' && value === 'Yes' && prev.multiple_lines === 'No phone service') {
        next.multiple_lines = 'No';
      }
      if (key === 'internet_service' && value === 'No') {
        next.online_security = 'No internet service';
        next.online_backup = 'No internet service';
        next.device_protection = 'No internet service';
        next.tech_support = 'No internet service';
        next.streaming_tv = 'No internet service';
        next.streaming_movies = 'No internet service';
      } else if (key === 'internet_service' && value !== 'No' && prev.internet_service === 'No') {
        next.online_security = 'No';
        next.online_backup = 'No';
        next.device_protection = 'No';
        next.tech_support = 'No';
        next.streaming_tv = 'No';
        next.streaming_movies = 'No';
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSavedNotice('');
    try {
      const payload = {
        ...form,
        customer_id: form.customer_id?.trim() || null,
        customer_name: form.customer_name?.trim() || null,
        senior_citizen: Number(form.senior_citizen),
        tenure: Number(form.tenure),
        monthly_charges: Number(form.monthly_charges),
        total_charges: Number(form.total_charges),
        save_prediction: true,
        save_recommendation: false,
      };
      const res = await loyaltyApi.analyzeCustomer(payload);
      setResult(res);
      onAnalysisResult?.(res);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRecommendation = async (rec) => {
    if (!result) return;
    setSavingId(rec.strategy_code);
    setError('');
    setSavedNotice('');
    try {
      const saved = await loyaltyApi.createRetentionAction({
        customer_id: result.customer_id || `PRED-${result.prediction_id || Date.now()}`,
        customer_name: result.customer_name || form.customer_name || 'Analyzed Prospect',
        prediction_id: result.prediction_id,
        churn_probability: result.churn_probability,
        risk_level: result.risk_level,
        prediction_drivers: result.top_positive_contributors.map(
          (c) => `${c.label}: ${c.customer_value}`,
        ),
        recommended_action: rec.title,
        strategy_code: rec.strategy_code,
        rationale: rec.summary,
        estimated_monthly_revenue: Number(form.monthly_charges),
      });
      setSavedNotice(
        `Saved Action #${saved.id} ("${rec.title}") to Retention Center with status Pending Review.`,
      );
      onSavedRecommendation?.();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const noInternet = form.internet_service === 'No';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Churn Prediction Workbench</h1>
          <p className="page-subtitle">
            Score any customer profile with the trained XGBoost pipeline, inspect SHAP feature contributions, and queue human-reviewed retention strategies.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setForm(PRESETS.high)}>
            Load High-Risk Sample
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setForm(PRESETS.medium)}>
            Load Medium-Risk Sample
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setForm(PRESETS.low)}>
            Load Low-Risk Sample
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setForm(DEFAULT_FORM);
              setSavedNotice('');
              setError('');
            }}
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {savedNotice && (
        <div className="success-banner">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            {savedNotice}
          </span>
          <button className="btn btn-secondary btn-sm" onClick={onOpenRetentionCenter}>
            Open Retention Center
          </button>
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">Customer Profile Parameters</div>
            <div className="panel-subtitle">All 19 model features routed directly to POST /analyze</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-grid">
            <div className="field">
              <label>Customer Name (optional)</label>
              <input
                className="input"
                type="text"
                placeholder="e.g. Jordan Mercer"
                value={form.customer_name}
                onChange={(e) => updateField('customer_name', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Customer ID (optional)</label>
              <input
                className="input"
                type="text"
                placeholder="e.g. CUST-1001"
                value={form.customer_id}
                onChange={(e) => updateField('customer_id', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Gender</label>
              <select className="select" value={form.gender} onChange={(e) => updateField('gender', e.target.value)}>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>

            <div className="field">
              <label>Senior Citizen</label>
              <select
                className="select"
                value={form.senior_citizen}
                onChange={(e) => updateField('senior_citizen', Number(e.target.value))}
              >
                <option value={0}>No (0)</option>
                <option value={1}>Yes (1)</option>
              </select>
            </div>
            <div className="field">
              <label>Partner</label>
              <select className="select" value={form.partner} onChange={(e) => updateField('partner', e.target.value)}>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>
            <div className="field">
              <label>Dependents</label>
              <select className="select" value={form.dependents} onChange={(e) => updateField('dependents', e.target.value)}>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>

            <div className="field">
              <label>Tenure (Months)</label>
              <input
                className="input"
                type="number"
                min={0}
                max={120}
                required
                value={form.tenure}
                onChange={(e) => updateField('tenure', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Phone Service</label>
              <select
                className="select"
                value={form.phone_service}
                onChange={(e) => updateField('phone_service', e.target.value)}
              >
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>
            <div className="field">
              <label>Multiple Lines</label>
              <select
                className="select"
                value={form.multiple_lines}
                disabled={form.phone_service === 'No'}
                onChange={(e) => updateField('multiple_lines', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No phone service">No phone service</option>
              </select>
            </div>

            <div className="field">
              <label>Internet Service</label>
              <select
                className="select"
                value={form.internet_service}
                onChange={(e) => updateField('internet_service', e.target.value)}
              >
                <option value="Fiber optic">Fiber optic</option>
                <option value="DSL">DSL</option>
                <option value="No">No</option>
              </select>
            </div>
            <div className="field">
              <label>Online Security</label>
              <select
                className="select"
                value={form.online_security}
                disabled={noInternet}
                onChange={(e) => updateField('online_security', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No internet service">No internet service</option>
              </select>
            </div>
            <div className="field">
              <label>Online Backup</label>
              <select
                className="select"
                value={form.online_backup}
                disabled={noInternet}
                onChange={(e) => updateField('online_backup', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No internet service">No internet service</option>
              </select>
            </div>

            <div className="field">
              <label>Device Protection</label>
              <select
                className="select"
                value={form.device_protection}
                disabled={noInternet}
                onChange={(e) => updateField('device_protection', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No internet service">No internet service</option>
              </select>
            </div>
            <div className="field">
              <label>Tech Support</label>
              <select
                className="select"
                value={form.tech_support}
                disabled={noInternet}
                onChange={(e) => updateField('tech_support', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No internet service">No internet service</option>
              </select>
            </div>
            <div className="field">
              <label>Streaming TV</label>
              <select
                className="select"
                value={form.streaming_tv}
                disabled={noInternet}
                onChange={(e) => updateField('streaming_tv', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No internet service">No internet service</option>
              </select>
            </div>

            <div className="field">
              <label>Streaming Movies</label>
              <select
                className="select"
                value={form.streaming_movies}
                disabled={noInternet}
                onChange={(e) => updateField('streaming_movies', e.target.value)}
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
                <option value="No internet service">No internet service</option>
              </select>
            </div>
            <div className="field">
              <label>Contract</label>
              <select
                className="select"
                value={form.contract}
                onChange={(e) => updateField('contract', e.target.value)}
              >
                <option value="Month-to-month">Month-to-month</option>
                <option value="One year">One year</option>
                <option value="Two year">Two year</option>
              </select>
            </div>
            <div className="field">
              <label>Paperless Billing</label>
              <select
                className="select"
                value={form.paperless_billing}
                onChange={(e) => updateField('paperless_billing', e.target.value)}
              >
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>

            <div className="field">
              <label>Payment Method</label>
              <select
                className="select"
                value={form.payment_method}
                onChange={(e) => updateField('payment_method', e.target.value)}
              >
                <option value="Electronic check">Electronic check</option>
                <option value="Mailed check">Mailed check</option>
                <option value="Bank transfer (automatic)">Bank transfer (automatic)</option>
                <option value="Credit card (automatic)">Credit card (automatic)</option>
              </select>
            </div>
            <div className="field">
              <label>Monthly Charges ($)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min={1}
                max={500}
                required
                value={form.monthly_charges}
                onChange={(e) => updateField('monthly_charges', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>Total Charges ($)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min={0}
                max={50000}
                required
                value={form.total_charges}
                onChange={(e) => updateField('total_charges', Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              <Sparkles size={16} />
              {loading ? 'Running XGBoost + SHAP...' : 'Predict Churn & Explain'}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">Prediction Result</div>
                <div className="panel-subtitle">
                  {result.customer_name || 'Analyzed Profile'} · Prediction ID #{result.prediction_id}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <RiskBadge riskLevel={result.risk_level} probabilityPct={result.churn_probability_pct} />
                <button className="btn btn-secondary btn-sm" onClick={onOpenExplainableAI}>
                  View Full XAI Breakdown
                </button>
              </div>
            </div>

            <div className="grid-3">
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Churn Probability</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: 4 }}>
                  {result.churn_probability_pct}%
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Classification: <strong>{result.prediction_label}</strong>
                </div>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={15} />
                  Top Positive Risk Contributors
                </div>
                <ul style={{ marginTop: 8, paddingLeft: 16, fontSize: '0.8rem', lineHeight: 1.55 }}>
                  {result.top_positive_contributors.slice(0, 3).map((c) => (
                    <li key={c.feature}>
                      <strong>{c.label}</strong> ({c.customer_value}): +{c.shap_value.toFixed(3)}
                    </li>
                  ))}
                  {result.top_positive_contributors.length === 0 && (
                    <li style={{ color: 'var(--text-muted)' }}>No strong upward risk drivers.</li>
                  )}
                </ul>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: '#6ee7b7', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TrendingDown size={15} />
                  Top Negative (Protective) Contributors
                </div>
                <ul style={{ marginTop: 8, paddingLeft: 16, fontSize: '0.8rem', lineHeight: 1.55 }}>
                  {result.top_negative_contributors.slice(0, 3).map((c) => (
                    <li key={c.feature}>
                      <strong>{c.label}</strong> ({c.customer_value}): {c.shap_value.toFixed(3)}
                    </li>
                  ))}
                  {result.top_negative_contributors.length === 0 && (
                    <li style={{ color: 'var(--text-muted)' }}>No strong stabilizing drivers.</li>
                  )}
                </ul>
              </div>
            </div>

            <div style={{ marginTop: 18 }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: 6 }}>
                SHAP Feature Contribution Chart
              </div>
              <ShapChart contributions={result.shap_contributions} maxItems={10} height={310} />
            </div>

            <div className="notice-banner" style={{ marginTop: 12 }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{result.explanation_disclaimer}</span>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  <ShieldAlert size={17} color="#a78bfa" />
                  Personalized Retention Recommendations
                </div>
                <div className="panel-subtitle">
                  Save any recommendation to the Retention Center for authorized human reviewer approval (nothing is auto-sent).
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {result.recommendations.map((rec) => (
                <div
                  key={rec.strategy_code}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 260 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-neutral mono">{rec.strategy_code}</span>
                      <span
                        className={`badge ${
                          rec.priority === 'Urgent'
                            ? 'badge-high'
                            : rec.priority === 'High'
                              ? 'badge-medium'
                              : 'badge-low'
                        }`}
                      >
                        {rec.priority} Priority
                      </span>
                      <strong style={{ fontSize: '0.94rem' }}>{rec.title}</strong>
                    </div>
                    <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.5 }}>
                      {rec.summary}
                    </p>
                    <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
                      {rec.suggested_steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleSaveRecommendation(rec)}
                    disabled={savingId === rec.strategy_code}
                  >
                    <BookmarkPlus size={14} />
                    {savingId === rec.strategy_code ? 'Saving...' : 'Save to Retention Center'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

