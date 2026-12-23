import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse } from '@nestjs/swagger';
import type { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { PlanGuard, REQUIRED_PLAN_KEY } from './guard/plan.guard';

/**
 * Marks a route as paid: the caller must be logged in (401 otherwise) and
 * have at least `plan` right now (403 otherwise). Trial users count as STARTER.
 *
 *   @RequirePlan('STARTER')
 *   @Post('analyze')
 */
export function RequirePlan(plan: Exclude<Role, 'FREE'>) {
  return applyDecorators(
    SetMetadata(REQUIRED_PLAN_KEY, plan),
    UseGuards(JwtAuthGuard, PlanGuard),
    ApiBearerAuth(),
    ApiForbiddenResponse({ description: `Needs the ${plan} plan or higher` }),
  );
}
