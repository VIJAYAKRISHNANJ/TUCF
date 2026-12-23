import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { getEffectivePlan } from '../common/plans';

@Controller('dashboard')
export class DashboardController {
  // Every logged-in user gets a dashboard (FRD plan matrix: Free = basic counts).
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get()
  getDashboard(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    const { plan, isTrial } = getEffectivePlan(user);

    // dummy data (real counts arrive in Phase 17)
    return {
      message: 'Dashboard data fetched successfully',
      data: {
        userName: user.name,
        plan,
        isTrial,
        jobsApplied: 12,
        atsScore: 78,
        portfolioViews: 45,
        roadmapProgress: 60,
      },
    };
  }
}
