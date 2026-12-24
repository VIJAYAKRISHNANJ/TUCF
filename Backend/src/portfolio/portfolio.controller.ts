import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { RequirePlan } from '../common/require-plan.decorator';
import { SavePortfolioDto } from './dto/portfolio.dto';
import { PortfolioService } from './portfolio.service';

@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolios: PortfolioService) {}

  /** The caller's own portfolio (404 before the first save). */
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get()
  mine(@Req() req: AuthenticatedRequest) {
    return this.portfolios.getMine(req.user.id);
  }

  /** Create or replace: a paid feature (FRD PORT-01). */
  @RequirePlan('STARTER')
  @Put()
  save(@Req() req: AuthenticatedRequest, @Body() dto: SavePortfolioDto) {
    return this.portfolios.save(req.user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Delete()
  @HttpCode(204)
  remove(@Req() req: AuthenticatedRequest) {
    return this.portfolios.remove(req.user.id);
  }

  /** No login: anyone with the link can see it (FRD PORT-02). Counts a view. */
  @Get('public/:slug')
  viewPublic(@Param('slug') slug: string) {
    return this.portfolios.viewPublic(slug);
  }
}
