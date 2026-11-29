import React, { useState } from 'react';
import { Bell, BrainCircuit, Menu, Search, ShieldCheck } from 'lucide-react';

export default function Header({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  systemHealth,
  pendingActionsCount,
  recentActivities = [],
  reviewerName,
  onToggleMobileMenu,
  onNavigateRetention,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const isOnline = Boolean(systemHealth?.model_loaded && systemHealth?.database_connected);

  const initials = (reviewerName || 'Admin')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="mobile-menu-btn"
          onClick={onToggleMobileMenu}
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              display: 'inline-grid',
              placeItems: 'center',
              width: 26,
              height: 26,
              borderRadius: 7,
              background: 'var(--accent-gradient)',
              color: '#fff',
            }}
          >
            <BrainCircuit size={15} />
          </span>
          <span style={{ fontWeight: 700, fontSize: '0.92rem', letterSpacing: '0.03em' }}>
            LOYALTYIQ
          </span>
        </div>

        <form
          className="topbar-search"
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit?.();
          }}
        >
          <Search size={15} color="#64748b" />
          <input
            type="text"
            placeholder="Search customer ID, name, contract, or payment..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </form>
      </div>

      <div className="topbar-right">
        <div className="status-pill" title="FastAPI ML & SQLite status">
          <span className={`status-dot ${isOnline ? 'online' : 'offline'}`} />
          <span>{isOnline ? 'ML Engine Online' : 'Backend Offline'}</span>
        </div>

        <div style={{ position: 'relative' }}>
          <button
            className="icon-button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
          >
            <Bell size={17} />
            {pendingActionsCount > 0 && <span className="notif-count">{pendingActionsCount}</span>}
          </button>

          {notifOpen && (
            <div className="popover-menu">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                  Retention Review Queue ({pendingActionsCount} pending)
                </span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigateRetention?.();
                  }}
                >
                  Open Queue
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                {recentActivities.slice(0, 5).map((act) => (
                  <div
                    key={act.id}
                    style={{
                      padding: 9,
                      borderRadius: 8,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {act.customer_name} ({act.customer_id})
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                      {act.event_type.toUpperCase()} · {act.actor_name}
                    </div>
                  </div>
                ))}
                {recentActivities.length === 0 && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    No recent retention events.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="profile-chip">
          <div className="profile-avatar">{initials || 'AR'}</div>
          <div>
            <div className="profile-name">{reviewerName || 'Admin Reviewer'}</div>
            <div className="profile-role" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={11} color="#10b981" />
              Authorized Reviewer
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

