import React from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useNavigate, useLocation } from 'react-router-dom';

/**
 * Navbar — common navigation header showing user info, role-based nav items, and logout.
 */
export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [];

  if (user.role === 'ADMIN') {
    navItems.push({ label: 'Dashboard', path: '/admin' });
    navItems.push({ label: 'Projects', path: '/admin/projects' });
    navItems.push({ label: 'Demo Scenarios', path: '/admin/demo' });
  } else if (user.role === 'NGO') {
    navItems.push({ label: 'Dashboard', path: '/ngo' });
    navItems.push({ label: 'Submissions', path: '/ngo/submissions' });
  } else if (user.role === 'CONTRIBUTOR') {
    navItems.push({ label: 'Dashboard', path: '/contributor' });
    navItems.push({ label: 'Projects', path: '/contributor/projects' });
    navItems.push({ label: 'My Submissions', path: '/contributor/submissions' });
  }

  return (
    <nav className="app-navbar">
      <div className="navbar-brand">
        <span className="navbar-title">MRV Carbon Credit</span>
      </div>

      <div className="navbar-links">
        {navItems.map((item) => (
          <button
            key={item.path}
            className={`navbar-link ${location.pathname === item.path || location.pathname.startsWith(item.path + '/') ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="navbar-user">
        <span className="navbar-user-info">
          <span className="navbar-user-name">{user.name}</span>
          <span className={`badge badge-role badge-role-${user.role.toLowerCase()}`}>{user.role}</span>
        </span>
        <button className="btn btn-secondary btn-small" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </nav>
  );
}

