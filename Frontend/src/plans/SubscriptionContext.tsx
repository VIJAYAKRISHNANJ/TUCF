import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/useAuth';
import type { Role } from '../auth/types';
import { api } from '../lib/api';
import type { SubscriptionStatus } from './plans';

export type SubscriptionValue = {
  status: SubscriptionStatus | null;
  /** The plan to use for showing or hiding things; FREE while unknown or logged out. */
  plan: Role;
  refresh: () => Promise<void>;
  /** Test upgrade: no payment yet (payments arrive in Phase 25). */
  upgrade: (plan: 'STARTER' | 'PRO') => Promise<void>;
};

export const SubscriptionContext = createContext<SubscriptionValue | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, refreshUser } = useAuth();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);

  const refresh = useCallback(async () => {
    const { data } = await api.get<SubscriptionStatus>('/subscription/status');
    setStatus(data);
  }, []);

  useEffect(() => {
    if (authStatus === 'authenticated') refresh().catch(() => setStatus(null));
    else setStatus(null);
  }, [authStatus, refresh]);

  const upgrade = useCallback(
    async (plan: 'STARTER' | 'PRO') => {
      await api.post('/subscription/upgrade', { plan });
      // The badge and every locked feature update without logging in again.
      await Promise.all([refresh(), refreshUser()]);
    },
    [refresh, refreshUser],
  );

  const value = useMemo(
    () => ({ status, plan: status?.plan ?? 'FREE', refresh, upgrade }),
    [status, refresh, upgrade],
  );
  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}
