import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Role } from '../auth/types';
import { PLAN_LABEL } from './plans';

/** Shown instead of a paid feature, or when the API answers 403. */
export function UpgradeRequired({ feature, plan = 'STARTER' }: { feature: string; plan?: Role }) {
  return (
    <div role="region" aria-label="Upgrade required" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/40">
      <p className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
        <Lock size={18} aria-hidden /> Upgrade required
      </p>
      <p className="text-sm text-amber-900/80 dark:text-amber-200/80">
        {feature} needs the {PLAN_LABEL[plan]} plan or higher.
      </p>
      <Link
        to="/pricing"
        className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
      >
        See plans
      </Link>
    </div>
  );
}
