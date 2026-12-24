import { Module } from '@nestjs/common';
import { RoadmapService } from './roadmap.service';
import { RoadmapsController } from './roadmaps.controller';

@Module({
  controllers: [RoadmapsController],
  providers: [RoadmapService],
  exports: [RoadmapService], // the dashboard shows overall progress
})
export class RoadmapModule {}
