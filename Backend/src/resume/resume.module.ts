import { Module } from '@nestjs/common';
import { ResumeController } from './resume.controller';
import { ResumesController } from './resumes.controller';
import { ResumeService } from './resume.service';

@Module({
  controllers: [ResumesController, ResumeController],
  providers: [ResumeService],
})
export class ResumeModule {}
