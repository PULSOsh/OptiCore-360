import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import * as authApi from './authApi';
import type { AuthUser } from './authApi';

export const AUTH_STATUS = {
  AUTHENTICATED: 'AUTHENTICATED',
  CHECKING: 'CHECKING',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
} as const;

type AuthStatus = (typeof AUTH_STATUS)[keyof typeof AUTH_STATUS];

interface AuthContextValue {
  error: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  status: AuthStatus;
  updatePassword: (password: string) => Promise<void>;
  user: AuthUser | null;
}

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>(AUTH_STATUS.CHECKING);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const restoredUser = await authApi.getCurrentUser();
      if (restoredUser === null) {
        setUser(null);
        setStatus(AUTH_STATUS.UNAUTHENTICATED);
        return;
      }
      await authApi.refreshCsrfToken();
      setUser(restoredUser);
      setStatus(AUTH_STATUS.AUTHENTICATED);
    } catch (cause) {
      setUser(null);
      setStatus(AUTH_STATUS.UNAUTHENTICATED);
      setError(cause instanceof Error ? cause.message : 'Não foi possível restaurar a sessão.');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo<AuthContextValue>(() => ({
    error,
    login: async (email, password) => {
      setError(null);
      const authenticatedUser = await authApi.login(email, password);
      setUser(authenticatedUser);
      setStatus(AUTH_STATUS.AUTHENTICATED);
      return authenticatedUser;
    },
    logout: async () => {
      try { await authApi.logout(); } finally {
        setUser(null);
        setStatus(AUTH_STATUS.UNAUTHENTICATED);
      }
    },
    refresh,
    status,
    updatePassword: async (password) => {
      await authApi.changePassword(password);
      setUser((currentUser) => currentUser === null ? null : { ...currentUser, mustChangePassword: false });
    },
    user,
  }), [error, refresh, status, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return context;
}
