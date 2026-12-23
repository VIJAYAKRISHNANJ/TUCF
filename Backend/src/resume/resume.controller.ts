import { Controller, Post } from '@nestjs/common';
import { RequirePlan } from '../common/require-plan.decorator';

@Controller('resume')
export class ResumeController {
  @RequirePlan('STARTER')
  @Post('export')
  exportResume() {
    return {
      message: 'Resume exported successfully',
    };
  }
}
