import React, { useEffect, useState } from 'react';
import { BrainCircuit, Info, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { extractErrorMessage, loyaltyApi } from '../services/api';
import { RiskBadge } from '../components/RiskBadge';
import ShapChart from '../components/ShapChart';

export default function ExplainableAIPage({ activeAnalysis, recentPredictions = [], modelInfo }) {
  const [selectedId, setSelectedId] = useState(activeAnalysis?.prediction_id || recentPredictions[0]?.id || null);
  const [predictions, setPredictions] = useState(recentPredictions);
  const [error, setError] = useState('');

  useEffect(() => {
    setPredictions(recentPredictions);
  }, [recentPredictions]);

  useEffect(() => {
    if (activeAnalysis?.prediction_id) {
      setSelectedId(activeAnalysis.prediction_id);
    } else if (!selectedId && predictions.length > 0) {
      setSelectedId(predictions[0].id);
    }
  }, [activeAnalysis, predictions]);

  useEffect(() => {
    if (predictions.length === 0) {
      loyaltyApi
        .getRecentPredictions(12)
        .then((res) => {
          setPredictions(res);
          if (res.length > 0 && !selectedId) setSelectedId(res[0].id);
        })
        .catch((err) => setError(extractErrorMessage(err)));
    }
  }, []);

  const current =
    (activeAnalysis && activeAnalysis.prediction_id === selectedId ? activeAnalysis : null) ||
    predictions.find((p) => p.id === selectedId) ||
    activeAnalysis ||
    predictions[0];

  const globalImportance = modelInfo?.metrics?.global_feature_importance || [];
  const contributions = current?.shap_contributions || [];
  const positives = contributions.filter((c) => c.shap_value > 0.005).slice(0, 5);
  const negatives = contributions.filter((c) => c.shap_value < -0.005).slice(0, 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Explainable AI (SHAP) Studio</h1>
          <p className="page-subtitle">
            Inspect global model feature importance and individual customer SHAP contributions in business-friendly language.
          </p>
        </div>

        {predictions.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Analyzed Record:</span>
            <select
              className="select"
              value={current?.id || current?.prediction_id || ''}
              onChange={(e) => setSelectedId(Number(e.target.value))}
            >
              {predictions.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.id} · {p.customer_name || 'Customer'} ({p.churn_probability_pct}% {p.risk_level})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="notice-banner">
        <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Interpreting SHAP Responsibly:</strong> Positive red bars indicate features statistically associated with higher predicted churn risk for this customer; green bars indicate features associated with lower predicted risk. SHAP contributions reflect model associations rather than proven causal factors.
        </span>
      </div>

      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <BrainCircuit size={17} color="#a78bfa" />
                Customer-Specific SHAP Contributions
              </div>
              <div className="panel-subtitle">
                {current
                  ? `${current.customer_name || 'Analyzed Customer'} · ${current.prediction_label}`
                  : 'Run an analysis to inspect SHAP drivers'}
              </div>
            </div>
            {current && (
              <RiskBadge riskLevel={current.risk_level} probabilityPct={current.churn_probability_pct} />
            )}
          </div>

          <ShapChart contributions={contributions} maxItems={12} height={380} />
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Global Model Feature Importance (Mean |SHAP|)</div>
              <div className="panel-subtitle">
                Overall feature impact across the {modelInfo?.metrics?.dataset_rows || 3500}-customer cohort
              </div>
            </div>
          </div>

          <div style={{ width: '100%', height: 380 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={globalImportance.slice(0, 12)}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  stroke="#94a3b8"
                  tick={{ fill: '#e2e8f0', fontSize: 11.5 }}
                />
                <Tooltip
                  contentStyle={{
                    background: '#0b1124',
                    border: '1px solid rgba(139,92,246,0.4)',
                    borderRadius: 10,
                  }}
                />
                <Bar dataKey="mean_abs_shap" name="Mean |SHAP|" fill="#6366f1" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {current && (
        <div className="grid-2">
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title" style={{ color: '#fca5a5' }}>
                <TrendingUp size={17} />
                Upward Risk Contributors (Plain-English View)
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {positives.map((item) => (
                <div
                  key={item.feature}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '0.86rem' }}>
                    <span>{item.label}: {item.customer_value}</span>
                    <span className="mono" style={{ color: '#fca5a5' }}>+{item.shap_value.toFixed(3)}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    {item.business_explanation}
                  </div>
                </div>
              ))}
              {positives.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  No meaningful positive risk contributors for this record.
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="panel-title" style={{ color: '#6ee7b7' }}>
                <TrendingDown size={17} />
                Protective Retention Contributors (Plain-English View)
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {negatives.map((item) => (
                <div
                  key={item.feature}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '0.86rem' }}>
                    <span>{item.label}: {item.customer_value}</span>
                    <span className="mono" style={{ color: '#6ee7b7' }}>{item.shap_value.toFixed(3)}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    {item.business_explanation}
                  </div>
                </div>
              ))}
              {negatives.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  No strong stabilizing contributors for this record.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

