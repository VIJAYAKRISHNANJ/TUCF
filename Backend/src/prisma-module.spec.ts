import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { JobsModule } from './jobs/jobs.module';
import { JobsService } from './jobs/jobs.service';
import { SubscriptionModule } from './subscription/subscription.module';
import { SubscriptionService } from './subscription/subscription.service';

// Phase 4: every module must share ONE PrismaService (one connection pool).
describe('PrismaModule', () => {
  it('gives every module the same PrismaService instance', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        // A fake URL is enough: compile() builds the objects but never connects.
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({ DATABASE_URL: 'postgresql://test@localhost:1/test' }),
          ],
        }),
        CacheModule.register({ isGlobal: true }), // JobsService caches searches
        PrismaModule,
        JobsModule,
        SubscriptionModule,
      ],
    }).compile();

    const shared = moduleRef.get(PrismaService);
    const jobs = moduleRef.get(JobsService);
    const subscription = moduleRef.get(SubscriptionService);

    // Bracket access reads a private field in a test.
    expect(jobs['prisma']).toBe(shared);
    expect(subscription['prisma']).toBe(shared);
  });
});
