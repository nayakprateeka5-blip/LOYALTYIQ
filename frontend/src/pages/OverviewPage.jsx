import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Percent,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';

export default function OverviewPage({
  overview,
  recentPredictions = [],
  recentActivities = [],
  loading,
  onNavigate,
  onInspectPrediction,
}) {
  const kpis = overview?.kpis || {};
  const churnDist = overview?.churn_distribution || [];
  const riskDist = overview?.risk_distribution || [];
  const monthlyTrend = overview?.monthly_churn_trend || [];
  const retentionPerf = overview?.retention_performance || [];

  const kpiCards = [
    {
      label: 'Total Customers',
      value: kpis.total_customers ?? '—',
      foot: 'Scored in SQLite directory',
      icon: Users,
      accent: '#8b5cf6',
    },
    {
      label: 'Customers at High Risk',
      value: kpis.high_risk_customers ?? '—',
      foot: `MRR exposure $${Number(kpis.high_risk_mrr || 0).toLocaleString()}`,
      icon: ShieldAlert,
      accent: '#ef4444',
    },
    {
      label: 'Customers at Medium Risk',
      value: kpis.medium_risk_customers ?? '—',
      foot: 'Probability 35% – 64.9%',
      icon: AlertTriangle,
      accent: '#f59e0b',
    },
    {
      label: 'Customers at Low Risk',
      value: kpis.low_risk_customers ?? '—',
      foot: 'Stable cohort (<35% risk)',
      icon: CheckCircle2,
      accent: '#10b981',
    },
    {
      label: 'Avg Churn Probability',
      value: kpis.avg_churn_probability_pct !== undefined ? `${kpis.avg_churn_probability_pct}%` : '—',
      foot: `XGBoost ROC-AUC ${overview?.model_metrics?.roc_auc ?? '—'}`,
      icon: Percent,
      accent: '#3b82f6',
    },
    {
      label: 'Retention Actions',
      value: kpis.retention_actions ?? '—',
      foot: 'Total queued recommendations',
      icon: ShieldCheck,
      accent: '#8b5cf6',
    },
    {
      label: 'Approved Actions',
      value: kpis.approved_actions ?? '—',
      foot: 'Human-reviewer authorized',
      icon: CheckCircle2,
      accent: '#10b981',
    },
    {
      label: 'Pending Actions',
      value: kpis.pending_actions ?? '—',
      foot: 'Awaiting reviewer decision',
      icon: Clock,
      accent: '#f59e0b',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Executive Retention Overview</h1>
          <p className="page-subtitle">
            Live XGBoost churn scoring, SHAP explainability telemetry, and human-approved retention operations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={() => onNavigate('retention')}>
            <ShieldCheck size={16} />
            Review Retention Queue ({kpis.pending_actions ?? 0})
          </button>
          <button className="btn btn-primary" onClick={() => onNavigate('predictions')}>
            <Sparkles size={16} />
            Run New AI Prediction
          </button>
        </div>
      </div>

      {loading && !overview ? (
        <div className="panel">Loading live dashboard metrics...</div>
      ) : (
        <>
          <div className="kpi-grid">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div className="kpi-card" key={card.label}>
                  <div className="kpi-top">
                    <span className="kpi-label">{card.label}</span>
                    <div className="kpi-icon" style={{ color: card.accent, background: `${card.accent}22` }}>
                      <Icon size={17} />
                    </div>
                  </div>
                  <div className="kpi-value">{card.value}</div>
                  <div className="kpi-foot">{card.foot}</div>
                </div>
              );
            })}
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Customer Churn Probability Distribution</div>
                  <div className="panel-subtitle">Live distribution across all scored accounts</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={churnDist}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="range" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        background: '#0b1124',
                        border: '1px solid rgba(139,92,246,0.4)',
                        borderRadius: 10,
                      }}
                    />
                    <Bar dataKey="customers" name="Customers" radius={[6, 6, 0, 0]} fill="#8b5cf6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Monthly Churn & Retention Trend</div>
                  <div className="panel-subtitle">6-month cohort trajectory vs retention completion</div>
                </div>
                <span className="badge badge-sample">
                  <Info size={12} />
                  Sample Historical Baseline
                </span>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyTrend}>
                    <defs>
                      <linearGradient id="churnGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="retGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="month_label" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} unit="%" />
                    <Tooltip
                      contentStyle={{
                        background: '#0b1124',
                        border: '1px solid rgba(139,92,246,0.4)',
                        borderRadius: 10,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="churn_rate_pct"
                      name="Churn Rate %"
                      stroke="#ef4444"
                      fill="url(#churnGrad)"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="retention_success_pct"
                      name="Retention Save %"
                      stroke="#3b82f6"
                      fill="url(#retGrad)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Customer Risk Distribution</div>
                  <div className="panel-subtitle">Segmentation by High / Medium / Low risk thresholds</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 250, display: 'flex', alignItems: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={riskDist}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={92}
                      paddingAngle={4}
                    >
                      {riskDist.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: '#0b1124',
                        border: '1px solid rgba(139,92,246,0.4)',
                        borderRadius: 10,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 18, flexWrap: 'wrap', marginTop: 4 }}>
                {riskDist.map((r) => (
                  <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.82rem' }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: r.color }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{r.name}:</span>
                    <strong>{r.value}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Retention Action Governance</div>
                  <div className="panel-subtitle">Live status breakdown across human-reviewed recommendations</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={retentionPerf}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="status" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis allowDecimals={false} stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        background: '#0b1124',
                        border: '1px solid rgba(139,92,246,0.4)',
                        borderRadius: 10,
                      }}
                    />
                    <Bar dataKey="count" name="Actions" radius={[6, 6, 0, 0]}>
                      {retentionPerf.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">
                    <Sparkles size={16} color="#a78bfa" />
                    Recent AI Predictions
                  </div>
                  <div className="panel-subtitle">Latest model & SHAP evaluations persisted in database</div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('xai')}>
                  Open Explainable AI
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentPredictions.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    onClick={() => onInspectPrediction?.(p)}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {p.customer_name || 'Ad-Hoc Analysis'}{' '}
                        {p.customer_id && <span className="mono" style={{ color: 'var(--text-muted)' }}>({p.customer_id})</span>}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                        {p.top_drivers?.slice(0, 2).join(' · ') || p.prediction_label}
                      </div>
                    </div>
                    <RiskBadge riskLevel={p.risk_level} probabilityPct={p.churn_probability_pct} />
                  </div>
                ))}
                {recentPredictions.length === 0 && (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No predictions recorded yet.</div>
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">
                    <Activity size={16} color="#3b82f6" />
                    Recent Retention Activities
                  </div>
                  <div className="panel-subtitle">Audited queue creation & reviewer decisions</div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('retention')}>
                  Retention Center
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentActivities.slice(0, 6).map((act) => (
                  <div
                    key={act.id}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {act.customer_name} <span className="mono" style={{ color: 'var(--text-muted)' }}>({act.customer_id})</span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                        {act.actor_name} · {act.notes}
                      </div>
                    </div>
                    <StatusBadge status={act.new_status} />
                  </div>
                ))}
                {recentActivities.length === 0 && (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No retention activities yet.</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

