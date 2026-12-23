import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { LOGOUT_EVENT, tokenStore } from '../lib/token';
import type { User } from './types';

type Status = 'loading' | 'authenticated' | 'anonymous';

export type AuthValue = {
  user: User | null;
  status: Status;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  /** Reload the user from the API (after an upgrade, for example). */
  refreshUser: () => Promise<void>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>(() => (tokenStore.get() ? 'loading' : 'anonymous'));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get<User>('/auth/me');
      setUser(data);
      setStatus('authenticated');
    } catch {
      logout();
    }
  }, [logout]);

  // On first load, a saved token is checked with the API before we trust it.
  useEffect(() => {
    if (tokenStore.get()) void refreshUser();
  }, [refreshUser]);

  // The API client fires this when a request gets 401.
  useEffect(() => {
    window.addEventListener(LOGOUT_EVENT, logout);
    return () => window.removeEventListener(LOGOUT_EVENT, logout);
  }, [logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<{ access_token: string }>('/auth/login', { email, password });
      tokenStore.set(data.access_token);
      await refreshUser();
    },
    [refreshUser],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await api.post('/auth/register', { name, email, password });
      await login(email, password);
    },
    [login],
  );

  const value = useMemo(
    () => ({ user, status, login, register, logout, refreshUser }),
    [user, status, login, register, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
