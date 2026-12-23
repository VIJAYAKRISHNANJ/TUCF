import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { CreateResumeDto, UpdateResumeDto } from './dto/resume.dto';
import { ResumeService } from './resume.service';

/** The resume builder's API (FRD RES-01). Every route works on the caller's own resumes only. */
@Controller('resumes')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ResumesController {
  constructor(private readonly resumes: ResumeService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.resumes.list(req.user.id);
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: CreateResumeDto) {
    return this.resumes.create(req.user, body);
  }

  @Get(':id')
  get(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.resumes.get(req.user.id, id);
  }

  @Patch(':id')
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateResumeDto,
  ) {
    return this.resumes.update(req.user.id, id, body);
  }

  @Delete(':id')
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.resumes.remove(req.user.id, id);
  }
}
