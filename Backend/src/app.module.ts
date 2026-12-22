import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { JobsModule } from './jobs/jobs.module';
import { SubscriptionModule } from './subscription/subscription.module';

import { PrismaModule } from '../prisma/prisma.module';
import { ResumeModule } from './resume/resume.module';
import { PortfolioModule } from './portfolio/portfolio.module';
import { AtsModule } from './ats/ats.module';
import { RoadmapModule } from './roadmap/roadmap.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // makes env available everywhere
      // Jest sets NODE_ENV=test, so tests read .env.test first (separate tucf_test
      // database); the first file that defines a variable wins.
      envFilePath:
        process.env.NODE_ENV === 'test' ? ['.env.test', '.env'] : ['.env'],
    }),
    PrismaModule, // one shared database connection for the whole app

    AuthModule,
    UserModule,
    JobsModule,
    SubscriptionModule,
    ResumeModule,
    PortfolioModule,
    AtsModule,
    RoadmapModule,
    DashboardModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Validate every request body against its DTO class.
    // Registered here (not in main.ts) so e2e tests get the same rules as the real server.
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true, // drop any field the DTO does not declare
        transform: true, // turn plain JSON into DTO instances, so @Transform runs
      }),
    },
  ],
})
export class AppModule {}
