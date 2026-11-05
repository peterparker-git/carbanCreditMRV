import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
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
      <div className="login-container">
        <div className="state-message">Checking authentication...</div>
      </div>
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
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <h1 className="login-title">MRV Carbon Credit</h1>
          <p className="login-subtitle">AI-Assisted Blockchain Framework for MRV-Based Carbon Credit Issuance</p>
        </div>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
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
            <div className="alert-message alert-error">{error}</div>
          )}

          <button type="submit" className="btn login-btn" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="demo-accounts-section">
          <div className="demo-accounts-label">Demo Accounts</div>
          <div className="demo-accounts-grid">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.label}
                className="btn btn-secondary btn-small demo-account-btn"
                onClick={() => handleDemoLogin(account)}
                disabled={submitting}
              >
                {account.label}
              </button>
            ))}
          </div>
          <div className="demo-accounts-hint">
            Click a button above to sign in instantly with a demo account.
          </div>
        </div>
      </div>
    </div>
  );
}

