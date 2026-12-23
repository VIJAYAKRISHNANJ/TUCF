import type { Role } from '../auth/types';

/** What GET /subscription/status returns. */
export type SubscriptionStatus = {
  role: Role;
  /** What the user can use now: a trial counts as STARTER. */
  plan: Role;
  isTrial: boolean;
  isActive: boolean;
  subscriptionStart: string | null;
  subscriptionEnd: string | null;
};

const RANK: Record<Role, number> = { FREE: 0, STARTER: 1, PRO: 2 };

/** Same rule as the server's PlanGuard. The server still checks every request; this only hides things. */
export function hasPlan(plan: Role, required: Role) {
  return RANK[plan] >= RANK[required];
}

/** Whole days left, counting a part day as a day; 0 when ended or unknown. */
export function daysLeft(end: string | null, now = new Date()) {
  if (!end) return 0;
  const ms = new Date(end).getTime() - now.getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

export const PLAN_LABEL: Record<Role, string> = { FREE: 'Free', STARTER: 'Starter', PRO: 'Pro' };

/** Paid features and the plan each needs (FRD section 4). */
export const FEATURES = {
  resumePdf: { label: 'Resume PDF export', plan: 'STARTER' },
  ats: { label: 'ATS keyword scoring', plan: 'STARTER' },
  atsSemantic: { label: 'ATS semantic matching', plan: 'PRO' },
  portfolio: { label: 'Portfolio page', plan: 'STARTER' },
  roadmaps: { label: 'Career roadmaps', plan: 'STARTER' },
} as const satisfies Record<string, { label: string; plan: Role }>;

export type FeatureKey = keyof typeof FEATURES;

/** The pricing table (FRD section 4). Prices are not decided yet (FRD section 10). */
export const PLAN_ROWS: { label: string; values: Record<Role, string | boolean> }[] = [
  { label: 'Search jobs', values: { FREE: true, STARTER: true, PRO: true } },
  { label: 'Save and track jobs', values: { FREE: true, STARTER: true, PRO: true } },
  { label: 'Dashboard', values: { FREE: 'Basic counts', STARTER: 'Full', PRO: 'Full' } },
  { label: 'Resume builder', values: { FREE: '1 resume', STARTER: '3 resumes', PRO: 'Unlimited' } },
  { label: 'Resume PDF export', values: { FREE: false, STARTER: true, PRO: true } },
  { label: 'ATS keyword scoring', values: { FREE: false, STARTER: true, PRO: true } },
  { label: 'ATS semantic matching', values: { FREE: false, STARTER: false, PRO: true } },
  { label: 'Portfolio page', values: { FREE: false, STARTER: true, PRO: true } },
  { label: 'Career roadmaps', values: { FREE: false, STARTER: '1 active', PRO: 'Unlimited' } },
];
