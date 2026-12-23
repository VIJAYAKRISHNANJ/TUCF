import { Controller, Post } from '@nestjs/common';
import { RequirePlan } from '../common/require-plan.decorator';

@Controller('roadmap')
export class RoadmapController {
  @RequirePlan('STARTER')
  @Post('generate')
  generate() {
    return {
      message: 'Roadmap generated successfully',
    };
  }
}
