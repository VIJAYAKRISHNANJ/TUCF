import { Controller, Post } from '@nestjs/common';
import { RequirePlan } from '../common/require-plan.decorator';

@Controller('ats')
export class AtsController {
  @RequirePlan('STARTER')
  @Post('analyze')
  analyze() {
    return {
      message: 'ATS analysis completed',
    };
  }
}
