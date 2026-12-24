import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DB_TIMEOUT_MS, HealthService } from './health.controller';

describe('HealthService', () => {
  const service = (queryRaw: () => Promise<unknown>) =>
    new HealthService({ $queryRaw: queryRaw } as unknown as PrismaService);

  it('is ok when the database answers', async () => {
    await expect(
      service(() => Promise.resolve([{ '?column?': 1 }])).check(),
    ).resolves.toMatchObject({
      status: 'ok',
      checks: { database: 'up' },
    });
  });

  it('is 503 when the database refuses', async () => {
    await expect(
      service(() => Promise.reject(new Error('ECONNREFUSED'))).check(),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('is 503 when the database hangs past the timeout', async () => {
    jest.useFakeTimers();
    const pending = service(() => new Promise(() => {})).check();
    jest.advanceTimersByTime(DB_TIMEOUT_MS + 1);
    await expect(pending).rejects.toThrow('Database is not reachable');
    jest.useRealTimers();
  });
});
