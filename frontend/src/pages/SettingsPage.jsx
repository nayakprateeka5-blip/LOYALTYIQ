import React from 'react';
import { CheckCircle2, Cpu, Database, RefreshCw, ShieldCheck } from 'lucide-react';

export default function SettingsPage({
  systemHealth,
  modelInfo,
  reviewerName,
  reviewerRole,
  onReviewerChange,
  onRefreshHealth,
}) {
  const metrics = modelInfo?.metrics || {};
  const reviewers = modelInfo?.authorized_reviewers || [
    'Elena Vance (Retention Lead)',
    'Marcus Chen (VP Customer Success)',
    'Priya Nair (Senior Risk Analyst)',
    'Admin Reviewer',
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Platform Settings & Model Governance</h1>
          <p className="page-subtitle">
            Manage authorized reviewer identity, inspect XGBoost + SHAP diagnostics, and verify backend connectivity.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={onRefreshHealth}>
          <RefreshCw size={15} />
          Verify Backend Health
        </button>
      </div>

      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <ShieldCheck size={17} color="#10b981" />
              Authorized Human Reviewer Profile
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Active Reviewer Identity (Audit Trail Attribution)</label>
              <select
                className="select"
                value={reviewerName}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = val.match(/^(.*?)\s*\((.*?)\)$/);
                  if (match) {
                    onReviewerChange(match[1].trim(), match[2].trim());
                  } else {
                    onReviewerChange(val, 'Authorized Retention Reviewer');
                  }
                }}
              >
                {reviewers.map((r) => {
                  const cleanName = r.split('(')[0].trim();
                  return (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="field">
              <label>Reviewer Role</label>
              <input className="input" value={reviewerRole} readOnly />
            </div>
            <div className="notice-banner">
              Only authorized human reviewers selected here can approve or reject queued retention strategies in the Retention Center. All decisions are persisted to the SQLite audit log.
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <Database size={17} color="#3b82f6" />
              System Health & Runtime Diagnostics
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>FastAPI Service</span>
              <span style={{ color: '#6ee7b7', display: 'flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={14} /> {systemHealth?.service || 'LOYALTYIQ'} v{systemHealth?.version || '1.0.0'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Model Pipeline Loaded</span>
              <strong>{systemHealth?.model_loaded ? 'Yes (XGBoost)' : 'Unavailable'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>SHAP TreeExplainer Loaded</span>
              <strong>{systemHealth?.explainer_loaded ? 'Yes' : 'Unavailable'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>SQLite Customers Indexed</span>
              <strong>{systemHealth?.customers_count ?? '—'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Retention Queue Records</span>
              <strong>{systemHealth?.retention_actions_count ?? '—'}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Cpu size={17} color="#a78bfa" />
            Trained Model Evaluation Metrics & Risk Thresholds
          </div>
        </div>
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">ROC-AUC</div>
            <div className="kpi-value">{metrics.roc_auc ?? '—'}</div>
            <div className="kpi-foot">Holdout test discrimination</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Accuracy</div>
            <div className="kpi-value">{metrics.accuracy ? `${(metrics.accuracy * 100).toFixed(1)}%` : '—'}</div>
            <div className="kpi-foot">{metrics.test_rows ?? 0} test accounts</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">F1 Score</div>
            <div className="kpi-value">{metrics.f1_score ?? '—'}</div>
            <div className="kpi-foot">Precision {metrics.precision ?? '—'} · Recall {metrics.recall ?? '—'}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Risk Cutoffs</div>
            <div className="kpi-value" style={{ fontSize: '1.25rem' }}>
              ≥{Math.round((metrics.thresholds?.high_risk ?? 0.65) * 100)}% High
            </div>
            <div className="kpi-foot">
              Medium ≥{Math.round((metrics.thresholds?.medium_risk ?? 0.35) * 100)}% · Low &lt;35%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

