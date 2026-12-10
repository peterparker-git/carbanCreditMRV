import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Navbar from './components/Navbar.jsx';
import DashboardShell from './components/DashboardShell.jsx';
import './workspace.css';
import LoginPage from './pages/LoginPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import NgoDashboard from './pages/NgoDashboard.jsx';
import ContributorDashboard from './pages/ContributorDashboard.jsx';
import DemoScenariosPage from './pages/DemoScenariosPage.jsx';

function Layout({ children }) {
  const { user } = useAuth();
  if (user && ['ADMIN', 'NGO', 'CONTRIBUTOR'].includes(user.role)) {
    return <DashboardShell user={user} navigation={<Navbar />}>{children}</DashboardShell>;
  }
  return (
    <div className="container">
      <header className="header">
        <h1 className="title">AI-Assisted Blockchain Framework for MRV-Based Carbon Credit Issuance</h1>
        <p className="tagline">
          Day 7A Prototype: Role-Based Authentication &amp; Separate Dashboards
        </p>
      </header>
      {user && <Navbar />}
      <main style={{ marginTop: user ? '1.5rem' : '0' }}>
        {children}
      </main>
    </div>
  );
}

function RoleRootRedirect() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="state-message">Loading session...</div>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const rolePaths = {
    ADMIN: '/admin',
    NGO: '/ngo',
    CONTRIBUTOR: '/contributor'
  };

  return <Navigate to={rolePaths[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* ADMIN Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <AdminDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/projects"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <AdminDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/demo"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Layout>
                  <DemoScenariosPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* NGO Routes */}
          <Route
            path="/ngo"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <Layout>
                  <NgoDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo/submissions"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <Layout>
                  <NgoDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* CONTRIBUTOR Routes */}
          <Route
            path="/contributor"
            element={
              <ProtectedRoute allowedRoles={['CONTRIBUTOR']}>
                <Layout>
                  <ContributorDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/contributor/projects"
            element={
              <ProtectedRoute allowedRoles={['CONTRIBUTOR']}>
                <Layout>
                  <ContributorDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/contributor/submissions"
            element={
              <ProtectedRoute allowedRoles={['CONTRIBUTOR']}>
                <Layout>
                  <ContributorDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Root redirect */}
          <Route path="/" element={<RoleRootRedirect />} />

          {/* Catch-all redirect */}
          <Route path="*" element={<RoleRootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
