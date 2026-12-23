import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { PlanGuard, REQUIRED_PLAN_KEY } from './plan.guard';
import { getEffectivePlan, hasPlan } from '../plans';

const DAY = 24 * 60 * 60 * 1000;
const future = () => new Date(Date.now() + DAY);
const past = () => new Date(Date.now() - DAY);

type TestUser = { role: Role; subscriptionEnd: Date | null } | undefined;

/** A fake route: `required` is what @RequirePlan() would have stored. */
function contextFor(user: TestUser, required?: Role): ExecutionContext {
  const handler = () => undefined;
  class Ctrl {}
  if (required) {
    Reflect.defineMetadata(REQUIRED_PLAN_KEY, required, handler);
  }
  return {
    getHandler: () => handler,
    getClass: () => Ctrl,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('getEffectivePlan', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const before = new Date('2026-12-22T12:00:00Z');
  const after = new Date('2026-12-24T12:00:00Z');

  it.each([
    [Role.FREE, after, Role.STARTER, true, true],
    [Role.FREE, before, Role.FREE, false, false],
    [Role.FREE, null, Role.FREE, false, false],
    [Role.STARTER, after, Role.STARTER, false, true],
    [Role.STARTER, before, Role.FREE, false, false],
    [Role.PRO, after, Role.PRO, false, true],
    [Role.PRO, before, Role.FREE, false, false],
  ])(
    '%s ending %s → plan %s, trial %s, active %s',
    (role, end, plan, isTrial, isActive) => {
      expect(getEffectivePlan({ role, subscriptionEnd: end }, now)).toEqual({
        plan,
        isTrial,
        isActive,
      });
    },
  );

  it('treats an unreadable date as expired', () => {
    expect(
      getEffectivePlan({ role: Role.PRO, subscriptionEnd: 'not a date' }, now)
        .plan,
    ).toBe(Role.FREE);
  });

  it('treats the exact end moment as expired', () => {
    expect(
      getEffectivePlan({ role: Role.PRO, subscriptionEnd: now }, now).plan,
    ).toBe(Role.FREE);
  });

  it('ranks plans so PRO includes STARTER', () => {
    const pro = { role: Role.PRO, subscriptionEnd: after };
    expect(hasPlan(pro, Role.STARTER, now)).toBe(true);
    expect(hasPlan(pro, Role.PRO, now)).toBe(true);
  });
});

describe('PlanGuard', () => {
  const guard = new PlanGuard(new Reflector());
  const allowed = (user: TestUser, required?: Role) =>
    guard.canActivate(contextFor(user, required));

  it('lets any route without @RequirePlan through', () => {
    expect(allowed({ role: Role.FREE, subscriptionEnd: null })).toBe(true);
  });

  describe('@RequirePlan(STARTER)', () => {
    it('allows a trial user (FREE, end date in the future)', () => {
      expect(
        allowed({ role: Role.FREE, subscriptionEnd: future() }, Role.STARTER),
      ).toBe(true);
    });

    it('refuses a FREE user whose trial ended (403)', () => {
      expect(() =>
        allowed({ role: Role.FREE, subscriptionEnd: past() }, Role.STARTER),
      ).toThrow(ForbiddenException);
    });

    it('refuses a FREE user with no end date (403)', () => {
      expect(() =>
        allowed({ role: Role.FREE, subscriptionEnd: null }, Role.STARTER),
      ).toThrow(ForbiddenException);
    });

    it('allows an active STARTER', () => {
      expect(
        allowed(
          { role: Role.STARTER, subscriptionEnd: future() },
          Role.STARTER,
        ),
      ).toBe(true);
    });

    it('allows an active PRO', () => {
      expect(
        allowed({ role: Role.PRO, subscriptionEnd: future() }, Role.STARTER),
      ).toBe(true);
    });

    it('refuses an expired STARTER even before the role is reset (403)', () => {
      expect(() =>
        allowed({ role: Role.STARTER, subscriptionEnd: past() }, Role.STARTER),
      ).toThrow(ForbiddenException);
    });

    it('refuses when there is no user on the request (403)', () => {
      expect(() => allowed(undefined, Role.STARTER)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('@RequirePlan(PRO)', () => {
    it('refuses a trial user, because the trial is Starter level (403)', () => {
      expect(() =>
        allowed({ role: Role.FREE, subscriptionEnd: future() }, Role.PRO),
      ).toThrow(ForbiddenException);
    });

    it('refuses an active STARTER (403)', () => {
      expect(() =>
        allowed({ role: Role.STARTER, subscriptionEnd: future() }, Role.PRO),
      ).toThrow(ForbiddenException);
    });

    it('allows an active PRO', () => {
      expect(
        allowed({ role: Role.PRO, subscriptionEnd: future() }, Role.PRO),
      ).toBe(true);
    });

    it('refuses an expired PRO (403)', () => {
      expect(() =>
        allowed({ role: Role.PRO, subscriptionEnd: past() }, Role.PRO),
      ).toThrow(ForbiddenException);
    });
  });

  it('names the plan needed in the error', () => {
    expect(() =>
      allowed({ role: Role.FREE, subscriptionEnd: null }, Role.PRO),
    ).toThrow('This feature needs the PRO plan or higher');
  });
});
