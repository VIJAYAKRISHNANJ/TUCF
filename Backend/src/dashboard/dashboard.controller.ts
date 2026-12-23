import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  // Every logged-in user gets a dashboard (FRD plan matrix: Free = basic counts).
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get()
  async getDashboard(@Req() req: AuthenticatedRequest) {
    return {
      message: 'Dashboard data fetched successfully',
      data: await this.dashboard.getDashboard(req.user),
    };
  }
}
