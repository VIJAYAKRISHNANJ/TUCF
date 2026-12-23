import { Controller, Post } from '@nestjs/common';
import { RequirePlan } from '../common/require-plan.decorator';

@Controller('portfolio')
export class PortfolioController {
  @RequirePlan('STARTER')
  @Post('generate')
  generatePortfolio() {
    return {
      message: 'Portfolio generated successfully',
    };
  }
}
