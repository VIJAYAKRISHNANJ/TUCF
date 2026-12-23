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
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user';
import { RequirePlan } from '../common/require-plan.decorator';
import { CreateResumeDto, UpdateResumeDto } from './dto/resume.dto';
import { pdfFileName, ResumePdfService } from './resume-pdf.service';
import { normalizeSections, ResumeService } from './resume.service';
import type { ResumeSectionsDto } from './dto/resume.dto';

/** The resume builder's API (FRD RES-01). Every route works on the caller's own resumes only. */
@Controller('resumes')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ResumesController {
  constructor(
    private readonly resumes: ResumeService,
    private readonly pdf: ResumePdfService,
  ) {}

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

  /** Download as PDF (FRD RES-03): Starter, Pro and trial users only. */
  @RequirePlan('STARTER')
  @Get(':id/pdf')
  async downloadPdf(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const resume = await this.resumes.get(req.user.id, id);
    const sections = normalizeSections(
      resume.sections as ResumeSectionsDto,
      req.user,
    );
    const doc = this.pdf.render(resume.title, sections);
    return new StreamableFile(doc, {
      type: 'application/pdf',
      disposition: `attachment; filename="${pdfFileName(resume.title)}"`,
    });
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
