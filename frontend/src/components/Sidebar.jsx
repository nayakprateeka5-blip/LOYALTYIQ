import React from 'react';
import {
  BarChart3,
  BrainCircuit,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'predictions', label: 'AI Churn Prediction', icon: Sparkles },
  { id: 'xai', label: 'Explainable AI', icon: BrainCircuit },
  { id: 'retention', label: 'Retention Center', icon: ShieldCheck },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  pendingCount = 0,
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) {
  return (
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="sidebar-brand" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark">
            <BrainCircuit size={21} />
          </div>
          <div>
            <div className="brand-title">LOYALTYIQ</div>
            <div className="brand-tagline">Predict. Explain. Retain.</div>
          </div>
        </div>
        {mobileOpen && (
          <button className="icon-button" onClick={onCloseMobile} aria-label="Close navigation">
            <X size={16} />
          </button>
        )}
      </div>

      <div className="nav-section-label">Intelligence Suite</div>

      <nav className="nav-list">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile?.();
              }}
            >
              <span className="nav-item-left">
                <Icon size={17} />
                <span>{item.label}</span>
              </span>
              {item.id === 'retention' && pendingCount > 0 && (
                <span className="nav-badge">{pendingCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-footer-title">Human-in-the-Loop Policy</div>
        <div className="sidebar-footer-sub">
          AI recommends actions. Only authorized human reviewers can approve or reject customer outreach.
        </div>
        {onLogout && (
          <button
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', marginTop: 12 }}
            onClick={onLogout}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        )}
      </div>
    </aside>
  );
}
