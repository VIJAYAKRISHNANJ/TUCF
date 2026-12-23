import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-user';
import { hasPlan } from '../plans';

export const REQUIRED_PLAN_KEY = 'requiredPlan';

/**
 * Reads the plan set by @RequirePlan() on the handler or controller and
 * refuses the request (403) when the user's effective plan is lower.
 * Runs after JwtAuthGuard, so req.user is already loaded from the database.
 */
@Injectable()
export class PlanGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role | undefined>(
      REQUIRED_PLAN_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user || !hasPlan(user, required)) {
      throw new ForbiddenException(
        `This feature needs the ${required} plan or higher`,
      );
    }
    return true;
  }
}
