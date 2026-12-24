import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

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
import { PaymentsModule } from './payments/payments.module';
import { validateEnv } from './common/env';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { RequestIdMiddleware } from './common/request-id.middleware';
import { HealthController, HealthService } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // makes env available everywhere
      // Jest sets NODE_ENV=test, so tests read .env.test first (separate tucf_test
      // database); the first file that defines a variable wins.
      envFilePath:
        process.env.NODE_ENV === 'test' ? ['.env.test', '.env'] : ['.env'],
      // Stop at startup if a required setting is missing or unsafe (Phase 26).
      validate: validateEnv,
    }),
    PrismaModule, // one shared database connection for the whole app

    // Rate limit for every route: THROTTLE_LIMIT requests per THROTTLE_TTL_MS
    // from one address (default 100 per minute). Login sets a stricter limit.
    // Counts live in memory, so they reset when the server restarts.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: Number(config.get('THROTTLE_TTL_MS')) || 60_000,
          limit: Number(config.get('THROTTLE_LIMIT')) || 100,
        },
      ],
    }),

    // In-memory cache shared by the app (job search results, Phase 11).
    CacheModule.register({ isGlobal: true }),

    AuthModule,
    UserModule,
    JobsModule,
    SubscriptionModule,
    ResumeModule,
    PortfolioModule,
    AtsModule,
    RoadmapModule,
    DashboardModule,
    PaymentsModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    HealthService,
    // One error shape for every response (Phase 27).
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // Apply the rate limit above to every route.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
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
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Request id + one log line per request, on every route.
    consumer
      .apply(RequestIdMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL }); // '/' included
  }
}
