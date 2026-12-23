import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/auth.guard';
import { SubscriptionService } from './subscription.service';
import { UpgradeSubscriptionDto } from './dto/upgrade-subscription.dto';
import type { AuthenticatedRequest } from '../auth/authenticated-user';

@Controller('subscription')
@UseGuards(JwtAuthGuard)
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Post('upgrade')
  upgradeSubscription(
    @Req() req: AuthenticatedRequest,
    @Body() body: UpgradeSubscriptionDto,
  ) {
    const userId = req.user.id;
    return this.subscriptionService.upgradeSubscription(userId, body.plan);
  }

  @Post('upgrade/starter')
  upgradeToStarter(@Req() req: AuthenticatedRequest) {
    const userId = req.user.id;
    return this.subscriptionService.upgradeToStarter(userId);
  }

  @Post('upgrade/pro')
  upgradeToPro(@Req() req: AuthenticatedRequest) {
    const userId = req.user.id;
    return this.subscriptionService.upgradeToPro(userId);
  }

  @Get('status')
  getSubscriptionStatus(@Req() req: AuthenticatedRequest) {
    const userId = req.user.id;
    return this.subscriptionService.getSubscriptionStatus(userId);
  }
}
