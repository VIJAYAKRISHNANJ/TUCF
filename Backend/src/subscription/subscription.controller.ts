import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { SubscriptionService } from './subscription.service';
import type { AuthenticatedRequest } from '../auth/authenticated-user';

/**
 * Read-only since Phase 25: plans are bought through /payments, and only a
 * verified payment changes them. The old free POST /subscription/upgrade
 * routes are gone.
 */
@Controller('subscription')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Get('status')
  getSubscriptionStatus(@Req() req: AuthenticatedRequest) {
    return this.subscriptionService.getSubscriptionStatus(req.user.id);
  }
}
