import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { LoadingSkeleton } from '../components/DashboardShell.jsx';
import '../login.css';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@demo.local', password: 'admin123' },
  { label: 'NGO', email: 'ngo@demo.local', password: 'ngo123' },
  { label: 'Contributor', email: 'contributor@demo.local', password: 'contributor123' }
];

export default function LoginPage() {
  const { login, isAuthenticated, user, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="mrv-workspace login-workspace login-loading"><div className="login-card"><LoadingSkeleton label="Checking authentication" /></div></div>
    );
  }

  // Already logged in — redirect to dashboard
  if (isAuthenticated && user) {
    const rolePaths = { ADMIN: '/admin', NGO: '/ngo', CONTRIBUTOR: '/contributor' };
    return <Navigate to={rolePaths[user.role] || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const rolePaths = { ADMIN: '/admin', NGO: '/ngo', CONTRIBUTOR: '/contributor' };
      navigate(rolePaths[loggedInUser.role] || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (account) => {
    setError('');
    setEmail(account.email);
    setPassword(account.password);
    setSubmitting(true);
    try {
      const loggedInUser = await login(account.email, account.password);
      const rolePaths = { ADMIN: '/admin', NGO: '/ngo', CONTRIBUTOR: '/contributor' };
      navigate(rolePaths[loggedInUser.role] || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Demo login failed. Make sure demo accounts are seeded.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mrv-workspace login-workspace">
      <header className="login-context"><a className="login-brand" href="/login" aria-label="Carbon Credit MRV sign in"><span aria-hidden="true" className="login-brand-mark">C</span><span>Carbon Credit MRV</span></a><span className="login-demo-label">Demonstration workspace</span></header>
      <main className="login-layout">
        <section className="login-overview" aria-labelledby="login-overview-title">
          <p className="login-eyebrow">Evidence-led climate action</p>
          <h1 id="login-overview-title">From field evidence<br />to informed review.</h1>
          <p className="login-intro">A shared workspace for restoration projects, geospatial evidence, and NGO verification.</p>
          <ol className="login-workflow" aria-label="MRV workflow">
            <li><span className="login-stage-label">Measurement</span><h2>Capture field evidence</h2><p>Document restoration activity with photos and coordinates.</p></li>
            <li><span className="login-stage-label">Reporting</span><h2>Keep the record together</h2><p>Connect each submission to its project and boundary.</p></li>
            <li><span className="login-stage-label">Verification</span><h2>Support a human decision</h2><p>Review evidence and record approval or a field review request.</p></li>
          </ol>
        </section>
        <section className="login-form-panel" aria-labelledby="sign-in-title">
      <div className="login-card">
        <div className="login-header">
          <p className="login-eyebrow">Your project workspace</p><h2 id="sign-in-title" className="login-title">Sign in</h2>
          <p className="login-subtitle">Enter your account details to continue.</p>
        </div>

        <form className="form" onSubmit={handleSubmit} aria-busy={submitting}>
          <div className="form-group">
            <label className="label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              aria-describedby={error ? 'login-error' : undefined}
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              aria-describedby={error ? 'login-error' : undefined}
              type="password"
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div id="login-error" role="alert" className="alert-message alert-error">{error}</div>
          )}

          <button type="submit" className="btn login-btn" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="demo-accounts-section">
          <h3 className="demo-accounts-label">Explore a demo account</h3>
          <div className="demo-accounts-grid">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.label}
                className="btn btn-secondary btn-small demo-account-btn"
                onClick={() => handleDemoLogin(account)}
                disabled={submitting}
              >
                <span className="demo-role-name">{account.label}<span aria-hidden="true">→</span></span><span className="demo-role-description">{account.label === 'Admin' ? 'Manage projects' : account.label === 'NGO' ? 'Review evidence' : 'Submit field reports'}</span>
              </button>
            ))}
          </div>
          <div className="demo-accounts-hint">
            Choose a role to explore the demonstration workspace.
          </div>
        </div>
      </div>
        </section>
      </main>
    </div>
  );
}

