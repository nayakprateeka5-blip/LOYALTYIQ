import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

export function RiskBadge({ riskLevel, probabilityPct }) {
  const normalized = (riskLevel || 'Low').toLowerCase();
  let cls = 'badge badge-low';
  let Icon = CheckCircle2;

  if (normalized === 'high') {
    cls = 'badge badge-high';
    Icon = ShieldAlert;
  } else if (normalized === 'medium') {
    cls = 'badge badge-medium';
    Icon = AlertTriangle;
  }

  return (
    <span className={cls}>
      <Icon size={13} />
      <span>{riskLevel} Risk</span>
      {probabilityPct !== undefined && probabilityPct !== null && (
        <span style={{ opacity: 0.9 }}>· {Number(probabilityPct).toFixed(1)}%</span>
      )}
    </span>
  );
}

export function StatusBadge({ status }) {
  const normalized = (status || 'pending').toLowerCase();
  if (normalized === 'approved') {
    return <span className="badge badge-low">Approved</span>;
  }
  if (normalized === 'rejected') {
    return <span className="badge badge-high">Rejected</span>;
  }
  return <span className="badge badge-medium">Pending Review</span>;
}

