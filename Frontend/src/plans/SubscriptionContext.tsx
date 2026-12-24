import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/useAuth';
import type { Role } from '../auth/types';
import { api } from '../lib/api';
import { payWithCheckout, type CheckoutOrder } from './checkout';
import { PLAN_LABEL, type SubscriptionStatus } from './plans';

export type SubscriptionValue = {
  status: SubscriptionStatus | null;
  /** The plan to use for showing or hiding things; FREE while unknown or logged out. */
  plan: Role;
  refresh: () => Promise<void>;
  /**
   * Buys a plan: order on the server, pay in Razorpay Checkout, then the
   * server checks the signature and upgrades. Rejects with PaymentCancelled
   * if the window is closed.
   */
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
      const { data: order } = await api.post<CheckoutOrder>('/payments/order', { plan });
      const result = await payWithCheckout(order, `${PLAN_LABEL[plan]} plan, 30 days`);
      await api.post('/payments/verify', result);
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
