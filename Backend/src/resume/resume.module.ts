import { Module } from '@nestjs/common';
import { ResumePdfService } from './resume-pdf.service';
import { ResumesController } from './resumes.controller';
import { ResumeService } from './resume.service';

@Module({
  controllers: [ResumesController],
  providers: [ResumeService, ResumePdfService],
})
export class ResumeModule {}
