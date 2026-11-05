import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * ProtectedRoute — guards routes by authentication and role.
 * - Unauthenticated → /login
 * - Authenticated with wrong role → redirects to their own dashboard
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="state-message" style={{ margin: '3rem auto', maxWidth: '400px' }}>
        Verifying authentication...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to user's own dashboard
    const rolePaths = {
      ADMIN: '/admin',
      NGO: '/ngo',
      CONTRIBUTOR: '/contributor'
    };
    return <Navigate to={rolePaths[user.role] || '/login'} replace />;
  }

  return children;
}

