import { useContext } from 'react';
import { SubscriptionContext } from './SubscriptionContext';

export function useSubscription() {
  const value = useContext(SubscriptionContext);
  if (!value) throw new Error('useSubscription must be used inside <SubscriptionProvider>');
  return value;
}
