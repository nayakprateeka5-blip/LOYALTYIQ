import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { extractErrorMessage, loyaltyApi } from '../services/api';
import { RiskBadge, StatusBadge } from '../components/RiskBadge';

export default function RetentionCenterPage({
  reviewerName,
  reviewerRole,
  onDataChanged,
}) {
  const [actions, setActions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [detailAction, setDetailAction] = useState(null);
  const [decisionModal, setDecisionModal] = useState(null); // { action, decision }
  const [decisionNotes, setDecisionNotes] = useState('');
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [actionsRes, summaryRes] = await Promise.all([
        loyaltyApi.getRetentionActions({
          status: statusFilter,
          search: search || undefined,
        }),
        loyaltyApi.getRetentionSummary(),
      ]);
      setActions(actionsRes.data || []);
      setSummary(summaryRes);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadData, 150);
    return () => clearTimeout(timer);
  }, [statusFilter, search]);

  const submitDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    const { action, decision } = decisionModal;
    setSubmittingId(action.id);
    setError('');
    setBanner('');
    try {
      const updated = await loyaltyApi.decideRetentionAction(action.id, {
        decision,
        reviewer_name: reviewerName || 'Admin Reviewer',
        reviewer_role: reviewerRole || 'Retention Lead',
        reviewer_notes: decisionNotes,
      });
      setDecisionModal(null);
      setDecisionNotes('');
      setBanner(
        `Action #${updated.id} for ${updated.customer_name} marked as ${updated.status.toUpperCase()} by ${updated.reviewer_name}.`,
      );
      if (detailAction?.id === updated.id) {
        setDetailAction(updated);
      }
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Retention Center</h1>
          <p className="page-subtitle">
            Human-in-the-loop governance for AI-recommended retention interventions. No messages or discounts are sent automatically.
          </p>
        </div>
        <div className="badge badge-low" style={{ padding: '7px 12px' }}>
          <UserCheck size={14} />
          Reviewer: {reviewerName || 'Admin Reviewer'}
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {banner && (
        <div className="success-banner">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            {banner}
          </span>
        </div>
      )}

      {summary && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Actions</div>
            <div className="kpi-value">{summary.total_actions}</div>
            <div className="kpi-foot">All queued strategies</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Pending Approval</div>
            <div className="kpi-value" style={{ color: '#fbbf24' }}>{summary.pending_actions}</div>
            <div className="kpi-foot">${Number(summary.pending_mrr_at_risk || 0).toLocaleString()} MRR awaiting review</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Approved Actions</div>
            <div className="kpi-value" style={{ color: '#6ee7b7' }}>{summary.approved_actions}</div>
            <div className="kpi-foot">${Number(summary.approved_mrr_protected || 0).toLocaleString()} MRR under active retention</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Rejected Actions</div>
            <div className="kpi-value" style={{ color: '#fca5a5' }}>{summary.rejected_actions}</div>
            <div className="kpi-foot">Approval rate: {summary.approval_rate_pct}%</div>
          </div>
        </div>
      )}

      <div className="panel">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="tabs-row">
            {[
              { id: 'all', label: 'All Actions' },
              { id: 'pending', label: 'Pending' },
              { id: 'approved', label: 'Approved' },
              { id: 'rejected', label: 'Rejected' },
            ].map((tab) => (
              <button
                key={tab.id}
                className={`tab-btn ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            className="input"
            style={{ width: 280 }}
            placeholder="Filter by customer or strategy..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Churn Risk</th>
                <th>Prediction Drivers</th>
                <th>Recommended Action</th>
                <th>Created</th>
                <th>Status</th>
                <th>Controls</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 26 }}>
                    Loading retention actions...
                  </td>
                </tr>
              ) : actions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 26 }}>
                    No retention actions found for this filter.
                  </td>
                </tr>
              ) : (
                actions.map((act) => (
                  <tr key={act.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{act.customer_name}</div>
                      <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {act.customer_id}
                      </div>
                    </td>
                    <td>
                      <RiskBadge riskLevel={act.risk_level} probabilityPct={act.churn_probability_pct} />
                    </td>
                    <td style={{ maxWidth: 230, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {act.prediction_drivers?.slice(0, 2).join(' · ') || 'Model risk profile'}
                    </td>
                    <td style={{ maxWidth: 260 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.83rem' }}>{act.recommended_action}</div>
                      <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {act.strategy_code}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(act.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <StatusBadge status={act.status} />
                      {act.reviewer_name && (
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: 3 }}>
                          by {act.reviewer_name}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setDetailAction(act)}
                        >
                          <Eye size={13} />
                          Details
                        </button>
                        {act.status === 'pending' && (
                          <>
                            <button
                              className="btn btn-approve btn-sm"
                              disabled={submittingId === act.id}
                              onClick={() => {
                                setDecisionNotes('');
                                setDecisionModal({ action: act, decision: 'approved' });
                              }}
                            >
                              <ShieldCheck size={13} />
                              Approve
                            </button>
                            <button
                              className="btn btn-reject btn-sm"
                              disabled={submittingId === act.id}
                              onClick={() => {
                                setDecisionNotes('');
                                setDecisionModal({ action: act, decision: 'rejected' });
                              }}
                            >
                              <XCircle size={13} />
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {decisionModal && (
        <div className="modal-backdrop" onClick={() => setDecisionModal(null)}>
          <div className="modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  {decisionModal.decision === 'approved' ? 'Approve Retention Action' : 'Reject Retention Action'}
                </div>
                <div className="panel-subtitle">
                  {decisionModal.action.customer_name} ({decisionModal.action.customer_id})
                </div>
              </div>
              <button className="icon-button" onClick={() => setDecisionModal(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={submitDecision} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Strategy: <strong style={{ color: 'var(--text-primary)' }}>{decisionModal.action.recommended_action}</strong>
              </div>
              <div className="field">
                <label>Authorized Human Reviewer</label>
                <input className="input" value={`${reviewerName} (${reviewerRole})`} disabled />
              </div>
              <div className="field">
                <label>Reviewer Decision Notes (recorded in audit log)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Enter reason or execution guidance for the retention team..."
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDecisionModal(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`btn ${decisionModal.decision === 'approved' ? 'btn-approve' : 'btn-reject'}`}
                  disabled={submittingId !== null}
                >
                  Confirm {decisionModal.decision === 'approved' ? 'Approval' : 'Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailAction && (
        <div className="modal-backdrop" onClick={() => setDetailAction(null)}>
          <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <div>
                <div className="panel-title">
                  Action #{detailAction.id} · {detailAction.customer_name}
                </div>
                <div className="panel-subtitle">
                  {detailAction.strategy_code} · Created {new Date(detailAction.created_at).toLocaleString()}
                </div>
              </div>
              <button className="icon-button" onClick={() => setDetailAction(null)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <RiskBadge riskLevel={detailAction.risk_level} probabilityPct={detailAction.churn_probability_pct} />
                <StatusBadge status={detailAction.status} />
                <span className="badge badge-neutral">
                  MRR: ${Number(detailAction.estimated_monthly_revenue || 0).toFixed(2)}
                </span>
              </div>

              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{detailAction.recommended_action}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 6 }}>
                  {detailAction.rationale}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 8 }}>
                  Drivers: {detailAction.prediction_drivers?.join(' · ')}
                </div>
              </div>

              <div>
                <div className="panel-title" style={{ fontSize: '0.9rem', marginBottom: 10 }}>
                  <Clock size={15} />
                  Reviewer Audit Trail ({detailAction.audit_trail?.length || 0})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(detailAction.audit_trail || []).map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '0.8rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                        <span>
                          {entry.event_type.toUpperCase()} · {entry.actor_name} ({entry.actor_role})
                        </span>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                          {new Date(entry.created_at).toLocaleString()}
                        </span>
                      </div>
                      {entry.notes && (
                        <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{entry.notes}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

