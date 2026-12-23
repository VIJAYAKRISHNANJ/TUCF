import { Role } from '@prisma/client';

/** Plans in order: a higher plan includes everything a lower one has. */
export const PLAN_RANK: Record<Role, number> = {
  [Role.FREE]: 0,
  [Role.STARTER]: 1,
  [Role.PRO]: 2,
};

export type PlanUser = {
  role: Role;
  subscriptionEnd: Date | string | null;
};

export type EffectivePlan = {
  /** The plan the user gets right now, after expiry and trial rules. */
  plan: Role;
  /** True while a FREE user is inside the 2-day sign-up trial. */
  isTrial: boolean;
  /** True while subscriptionEnd is in the future. */
  isActive: boolean;
};

/**
 * The one rule for "what can this user use right now" (FRD PLAN-01, PLAN-03, PLAN-07):
 * - STARTER or PRO with a future subscriptionEnd keeps that plan.
 * - FREE with a future subscriptionEnd is a trial and gets STARTER.
 * - Anything else (no end date, expired, bad date) is FREE.
 */
export function getEffectivePlan(
  user: PlanUser,
  now: Date = new Date(),
): EffectivePlan {
  const end = user.subscriptionEnd ? new Date(user.subscriptionEnd) : null;
  const isActive = !!end && !Number.isNaN(end.getTime()) && end > now;

  if (!isActive) {
    return { plan: Role.FREE, isTrial: false, isActive: false };
  }
  if (user.role === Role.FREE) {
    return { plan: Role.STARTER, isTrial: true, isActive: true };
  }
  return { plan: user.role, isTrial: false, isActive: true };
}

/** True when the user's effective plan is at least `required`. */
export function hasPlan(
  user: PlanUser,
  required: Role,
  now: Date = new Date(),
): boolean {
  return PLAN_RANK[getEffectivePlan(user, now).plan] >= PLAN_RANK[required];
}
