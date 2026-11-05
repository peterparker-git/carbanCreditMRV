import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('mrv_token'));
  const [loading, setLoading] = useState(true);

  // Build auth headers helper
  const authHeaders = useCallback((extra = {}) => {
    const headers = { ...extra };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }, [token]);

  // Authenticated fetch helper
  const authFetch = useCallback(async (url, options = {}) => {
    const headers = authHeaders(options.headers || {});
    // Don't set Content-Type for FormData (let browser set multipart boundary)
    if (options.body instanceof FormData) {
      delete headers['Content-Type'];
    }
    const res = await fetch(url, { ...options, headers });
    // Auto-logout on 401
    if (res.status === 401 && token) {
      setToken(null);
      setUser(null);
      localStorage.removeItem('mrv_token');
    }
    return res;
  }, [token, authHeaders]);

  // Verify stored token on mount
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    const verifyToken = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          setToken(null);
          setUser(null);
          localStorage.removeItem('mrv_token');
        }
      } catch {
        // Network error — keep token, user will re-verify on next load
      } finally {
        setLoading(false);
      }
    };

    verifyToken();
  }, [token]);

  const login = async (email, password) => {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('mrv_token', data.token);
    return data.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('mrv_token');
  };

  const value = {
    user,
    token,
    loading,
    login,
    logout,
    authFetch,
    authHeaders,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

