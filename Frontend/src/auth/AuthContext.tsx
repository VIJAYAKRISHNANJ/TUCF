import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { statusOf } from '../lib/errors';
import { LOGOUT_EVENT, tokenStore } from '../lib/token';
import type { User } from './types';

/** offline = we have a token but cannot reach the API; we keep the token and retry. */
type Status = 'loading' | 'authenticated' | 'anonymous' | 'offline';

const RETRY_MS = 5_000;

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
    } catch (error) {
      // Only a 401 means the token is bad. A network error or a 5xx (server
      // restarting, database down) must not log the user out.
      if (statusOf(error) === 401) logout();
      else setStatus('offline');
    }
  }, [logout]);

  // On first load, a saved token is checked with the API before we trust it.
  useEffect(() => {
    if (tokenStore.get()) void refreshUser();
  }, [refreshUser]);

  // While offline, try again every few seconds until the API answers.
  // (An interval, not a timeout: a failed retry leaves status 'offline' unchanged,
  // so an effect keyed on status would not run again.)
  useEffect(() => {
    if (status !== 'offline') return;
    const timer = setInterval(() => void refreshUser(), RETRY_MS);
    return () => clearInterval(timer);
  }, [status, refreshUser]);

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
