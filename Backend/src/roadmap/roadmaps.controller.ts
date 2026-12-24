import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { RequirePlan } from '../common/require-plan.decorator';
import { SetStepDto } from './dto/set-step.dto';
import { RoadmapService } from './roadmap.service';

/**
 * Career roadmaps (FRD ROAD-01..03). Reading needs only a login, so a user
 * whose plan ended still sees their progress; starting and ticking are paid.
 */
@Controller('roadmaps')
export class RoadmapsController {
  constructor(private readonly roadmaps: RoadmapService) {}

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.roadmaps.list(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get(':slug')
  get(@Req() req: AuthenticatedRequest, @Param('slug') slug: string) {
    return this.roadmaps.get(req.user.id, slug);
  }

  @RequirePlan('STARTER')
  @Post(':slug/start')
  start(@Req() req: AuthenticatedRequest, @Param('slug') slug: string) {
    return this.roadmaps.start(req.user, slug);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Delete(':slug/start')
  @HttpCode(204)
  stop(@Req() req: AuthenticatedRequest, @Param('slug') slug: string) {
    return this.roadmaps.stop(req.user.id, slug);
  }

  @RequirePlan('STARTER')
  @Put(':slug/steps/:stepId')
  setStep(
    @Req() req: AuthenticatedRequest,
    @Param('slug') slug: string,
    @Param('stepId', ParseUUIDPipe) stepId: string,
    @Body() body: SetStepDto,
  ) {
    return this.roadmaps.setStep(req.user.id, slug, stepId, body.done);
  }
}
