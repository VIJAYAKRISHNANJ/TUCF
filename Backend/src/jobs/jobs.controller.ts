import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JobsService } from './jobs.service';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { ApplyJobDto, SaveJobDto } from './dto/apply-job.dto';
import { SearchJobsDto } from './dto/search-jobs.dto';

@Controller('jobs')
export class JobsController {
  constructor(private jobsService: JobsService) {}

  // Public: anyone can look for jobs without logging in (FRD JOB-01).
  @Get('search')
  searchJobs(@Query() { q, location, page }: SearchJobsDto) {
    return this.jobsService.search(q, location ?? '', page ?? 1);
  }

  // Everything below belongs to one user: always filtered by req.user.id.
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('save')
  saveJob(@Req() req: AuthenticatedRequest, @Body() body: SaveJobDto) {
    return this.jobsService.saveJob(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('saved')
  getSavedJobs(@Req() req: AuthenticatedRequest) {
    return this.jobsService.getSavedJobs(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Delete('saved/:jobId')
  unsaveJob(@Req() req: AuthenticatedRequest, @Param('jobId') jobId: string) {
    return this.jobsService.unsaveJob(req.user.id, jobId);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('apply')
  applyJob(@Req() req: AuthenticatedRequest, @Body() body: ApplyJobDto) {
    return this.jobsService.applyJob(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('applied')
  getAppliedJobs(@Req() req: AuthenticatedRequest) {
    return this.jobsService.getAppliedJobs(req.user.id);
  }
}
