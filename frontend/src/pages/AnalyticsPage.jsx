import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { extractErrorMessage, loyaltyApi } from '../services/api';

export default function AnalyticsPage() {
  const [riskFilter, setRiskFilter] = useState('all');
  const [contractFilter, setContractFilter] = useState('all');
  const [internetFilter, setInternetFilter] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loyaltyApi
      .getAnalyticsBreakdown({
        risk_level: riskFilter,
        contract: contractFilter,
        internet_service: internetFilter,
      })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [riskFilter, contractFilter, internetFilter]);

  const summary = data?.summary || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Cohort & Business Analytics</h1>
          <p className="page-subtitle">
            Interactive segmentation across contract types, payment methods, tenure bands, monthly charges, and retention strategies.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select className="select" value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
            <option value="all">All Risk Tiers</option>
            <option value="High">High Risk</option>
            <option value="Medium">Medium Risk</option>
            <option value="Low">Low Risk</option>
          </select>
          <select className="select" value={contractFilter} onChange={(e) => setContractFilter(e.target.value)}>
            <option value="all">All Contracts</option>
            <option value="Month-to-month">Month-to-month</option>
            <option value="One year">One year</option>
            <option value="Two year">Two year</option>
          </select>
          <select className="select" value={internetFilter} onChange={(e) => setInternetFilter(e.target.value)}>
            <option value="all">All Internet Tiers</option>
            <option value="Fiber optic">Fiber optic</option>
            <option value="DSL">DSL</option>
            <option value="No">No Internet</option>
          </select>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Filtered Customers</div>
          <div className="kpi-value">{summary.matched_customers ?? '—'}</div>
          <div className="kpi-foot">Matching active segment filters</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Segment Avg Churn</div>
          <div className="kpi-value">{summary.avg_churn_pct !== undefined ? `${summary.avg_churn_pct}%` : '—'}</div>
          <div className="kpi-foot">Mean predicted probability</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Monthly Charges</div>
          <div className="kpi-value">
            {summary.avg_monthly_charges !== undefined ? `$${summary.avg_monthly_charges}` : '—'}
          </div>
          <div className="kpi-foot">ARPU across selected cohort</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Tenure</div>
          <div className="kpi-value">
            {summary.avg_tenure_months !== undefined ? `${summary.avg_tenure_months} mo` : '—'}
          </div>
          <div className="kpi-foot">Customer lifecycle length</div>
        </div>
      </div>

      {loading && !data ? (
        <div className="panel">Computing cohort analytics...</div>
      ) : (
        <>
          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Contract-Wise Churn Analysis</div>
                  <div className="panel-subtitle">Average predicted churn % by contract commitment</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.contract_analysis || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="segment" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} unit="%" />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(139,92,246,0.4)', borderRadius: 10 }} />
                    <Bar dataKey="avg_churn_pct" name="Avg Churn %" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Payment-Method Churn Analysis</div>
                  <div className="panel-subtitle">Predicted churn propensity across billing channels</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.payment_analysis || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="segment" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} unit="%" />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(139,92,246,0.4)', borderRadius: 10 }} />
                    <Bar dataKey="avg_churn_pct" name="Avg Churn %" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Tenure-Based Churn Trajectory</div>
                  <div className="panel-subtitle">Early-lifecycle churn risk vs tenured cohorts</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data?.tenure_analysis || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="band" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} unit="%" />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(139,92,246,0.4)', borderRadius: 10 }} />
                    <Line type="monotone" dataKey="avg_churn_pct" name="Avg Churn %" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Monthly Charges Analysis</div>
                  <div className="panel-subtitle">Churn rate across ARPU pricing tiers</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.monthly_charges_analysis || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="tier" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} unit="%" />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(139,92,246,0.4)', borderRadius: 10 }} />
                    <Bar dataKey="avg_churn_pct" name="Avg Churn %" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Customer Segmentation by Internet Service & Risk</div>
                  <div className="panel-subtitle">Stacked risk count per broadband segment</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.customer_segmentation || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="segment" stroke="#94a3b8" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                    <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <Tooltip contentStyle={{ background: '#0b1124', border: '1px solid rgba(139,92,246,0.4)', borderRadius: 10 }} />
                    <Legend />
                    <Bar dataKey="High" stackId="a" fill="#ef4444" />
                    <Bar dataKey="Medium" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="Low" stackId="a" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Retention Action Statistics</div>
                  <div className="panel-subtitle">Volume and reviewer outcomes by strategy code</div>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Strategy</th>
                      <th>Total</th>
                      <th>Approved</th>
                      <th>Pending</th>
                      <th>Rejected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.retention_statistics || []).map((row) => (
                      <tr key={row.strategy_code}>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '0.81rem' }}>{row.recommended_action}</div>
                          <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {row.strategy_code}
                          </div>
                        </td>
                        <td>{row.total}</td>
                        <td style={{ color: '#6ee7b7', fontWeight: 600 }}>{row.approved}</td>
                        <td style={{ color: '#fbbf24', fontWeight: 600 }}>{row.pending}</td>
                        <td style={{ color: '#fca5a5', fontWeight: 600 }}>{row.rejected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

