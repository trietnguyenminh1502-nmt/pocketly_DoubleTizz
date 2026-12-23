import React, { createContext, useContext, useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { refreshAccess, setSession } from '@/api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    const initAuth = async () => {
      if (localStorage.getItem('pocketly_user')) {
        localStorage.setItem('pocketly_session', 'active');
      }
      localStorage.removeItem('pocketly_access_token');
      localStorage.removeItem('pocketly_refresh_token');
      localStorage.removeItem('pocketly_user');
      try {
        if (localStorage.getItem('pocketly_session')) {
          await refreshAccess();
          if (!active) return;
          const res = await authApi.getMe();
          if (active) {
            localStorage.setItem('pocketly_account_id', res.data.user.id);
            setUser(res.data.user);
          }
        }
      } catch (error) {
        if (active && [401, 403].includes(error.response?.status)) setSession(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    initAuth();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const onSessionChange = (event) => {
      const loggedOut = event.key === 'pocketly_session' && event.newValue === null;
      const accountChanged = event.key === 'pocketly_account_id' && event.newValue !== user.id;
      if (event.key === null || loggedOut || accountChanged) {
        // Clear this tab without removing the new account's shared session.
        setSession(null, { persist: false });
        setUser(null);
        queryClient.clear();
      }
    };
    window.addEventListener('storage', onSessionChange);
    return () => window.removeEventListener('storage', onSessionChange);
  }, [user?.id, queryClient]);

  const handleAuthSuccess = ({ user: userData, accessToken }) => {
    queryClient.clear();
    setSession(accessToken);
    localStorage.setItem('pocketly_account_id', userData.id);
    setUser(userData);
    return userData;
  };

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    return handleAuthSuccess(res.data);
  };

  const register = (formData) => authApi.register(formData);

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.warn('Logout API error:', err.message);
    } finally {
      setSession(null);
      setUser(null);
      queryClient.clear();
      window.location.href = '/login';
    }
  };

  const updateUserState = (newUserData) => {
    setUser((prev) => ({ ...prev, ...newUserData }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'ADMIN',
        login,
        register,
        logout,
        updateUserState,
        handleAuthSuccess
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
