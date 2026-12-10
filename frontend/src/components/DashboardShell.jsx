import React, { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

export function LoadingSkeleton({ label }) {
  return <div className="loading-skeleton" role="status" aria-label={label}>
    <span className="sr-only">{label}</span>
    {[0, 1, 2].map(row => <div className="skeleton-row" aria-hidden="true" key={row}>
      <div className="skeleton-line skeleton-short" /><div className="skeleton-line" /><div className="skeleton-line skeleton-medium" />
    </div>)}
  </div>;
}

export function MetricCard({ label, value, tone = 'neutral', loading }) {
  return <div className={`metric-card metric-${tone}`}>
    <span className="metric-label">{label}</span>
    <strong className="metric-value">{loading ? <span className="skeleton-number" aria-label="Loading" /> : value}</strong>
    <span className="metric-scope">Loaded records</span>
  </div>;
}

export default function DashboardShell({ children, navigation, user }) {
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef(null);
  const menuButton = useRef(null);
  const location = useLocation();
  const title = location.pathname.endsWith('/demo') ? 'Demo scenarios'
    : user.role === 'ADMIN' ? 'Project management' : user.role === 'CONTRIBUTOR' ? 'Field contributions' : 'Evidence review';

  return <div className={`mrv-workspace ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <a className="skip-link" href="#workspace-main">Skip to content</a>
    <aside className="workspace-sidebar" aria-label="Workspace navigation">
      {navigation}
      <button className="sidebar-toggle" type="button" onClick={() => setCollapsed(!collapsed)}
        aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
        <span aria-hidden="true">{collapsed ? '→' : '←'}</span><span className="collapse-label">Collapse navigation</span>
      </button>
    </aside>
    <div className="workspace-body">
      <header className="context-bar">
        <button className="mobile-menu" type="button" ref={menuButton} aria-label="Open navigation"
          onClick={() => drawer.current.showModal()}>Menu</button>
        <div className="context-title">Carbon Credit MRV <span aria-hidden="true">/</span> <strong>{title}</strong></div>
      </header>
      <main id="workspace-main" tabIndex={-1} className="workspace-content">
        <div className="workspace-heading"><div><p className="eyebrow">{user.role === 'ADMIN' ? 'Administration' : user.role === 'CONTRIBUTOR' ? 'Contributor workspace' : 'NGO workspace'}</p>
          <h1>{title}</h1><p>{location.pathname.endsWith('/demo') ? 'Explore the evidence workflow with clearly identified demonstration records.' : user.role === 'ADMIN' ? 'Configure restoration projects and manage their lifecycle.' : user.role === 'CONTRIBUTOR' ? 'Find a restoration project, document your work, and follow its review.' : 'Inspect field evidence and record a verification decision.'}</p></div>
          <span className="prototype-label">Demonstration workspace</span>
        </div>
        {children}
      </main>
    </div>
    <dialog ref={drawer} className="workspace-drawer" aria-label="Workspace navigation"
      onClose={() => menuButton.current?.focus()}
      onClick={(event) => { if (event.target.closest('.navbar-link')) drawer.current.close(); }}>
      <button className="drawer-close" type="button" onClick={() => drawer.current.close()}>Close navigation</button>
      {navigation}
    </dialog>
  </div>;
}
