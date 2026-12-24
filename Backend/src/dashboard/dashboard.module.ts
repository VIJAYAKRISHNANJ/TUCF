import { Module } from '@nestjs/common';
import { RoadmapModule } from '../roadmap/roadmap.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [RoadmapModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
