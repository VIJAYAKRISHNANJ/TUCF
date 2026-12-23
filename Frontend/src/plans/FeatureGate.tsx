import type { ReactNode } from 'react';
import { FEATURES, hasPlan, type FeatureKey } from './plans';
import { UpgradeRequired } from './UpgradeRequired';
import { useSubscription } from './useSubscription';

/** Shows `children` when the user's plan includes `feature`, otherwise the upgrade screen. */
export function FeatureGate({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  const { plan } = useSubscription();
  const { label, plan: required } = FEATURES[feature];
  return hasPlan(plan, required) ? <>{children}</> : <UpgradeRequired feature={label} plan={required} />;
}
