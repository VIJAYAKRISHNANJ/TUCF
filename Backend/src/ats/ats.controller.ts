import {
  Body,
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { RequirePlan } from '../common/require-plan.decorator';
import { AtsService } from './ats.service';
import { AnalyzeResumeDto } from './dto/analyze.dto';
import { resumeUploadOptions } from './upload';

@Controller('ats')
export class AtsController {
  constructor(private readonly ats: AtsService) {}

  /**
   * multipart/form-data: `resume` (PDF, 2 MB max) and `jobDescription`.
   * Guards run before interceptors, so a request without a login or plan is
   * refused before its file is read.
   */
  @RequirePlan('STARTER')
  @Post('analyze')
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        resume: { type: 'string', format: 'binary' },
        jobDescription: { type: 'string' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('resume', resumeUploadOptions))
  analyze(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: AnalyzeResumeDto,
  ) {
    return this.ats.analyze(file, body.jobDescription);
  }
}
