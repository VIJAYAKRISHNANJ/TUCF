import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { createCache } from 'cache-manager';
import type { Cache } from 'cache-manager';
import { PrismaService } from '../../prisma/prisma.service';
import { AdzunaSearchResult, AdzunaService } from './adzuna.service';
import { JobsService, SEARCH_CACHE_TTL_MS } from './jobs.service';

function answer(id: string): AdzunaSearchResult {
  return {
    results: [{ id, title: 'React dev' }],
    total: 1,
    perPage: 10,
    usedFallbackWithoutWhere: false,
  };
}

describe('JobsService search cache', () => {
  let cache: Cache;
  let searchJobs: jest.Mock<
    Promise<AdzunaSearchResult>,
    [string, string, number]
  >;
  let service: JobsService;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    cache = createCache(); // a real in-memory cache, like the app uses
    searchJobs = jest.fn((_q: string, _l: string, page: number) =>
      Promise.resolve(answer(`job-${page}`)),
    );
    service = new JobsService(
      { searchJobs } as unknown as AdzunaService,
      {} as PrismaService,
      cache,
    );
  });

  it('calls Adzuna once for the same search twice', async () => {
    const first = await service.search('react', 'chennai', 1);
    const second = await service.search('react', 'chennai', 1);

    expect(searchJobs).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it('treats different letter case as the same search', async () => {
    await service.search('React', 'Chennai', 1);
    await service.search('react', 'CHENNAI', 1);
    expect(searchJobs).toHaveBeenCalledTimes(1);
  });

  it('asks Adzuna again for another page, place or query', async () => {
    await service.search('react', 'chennai', 1);
    await service.search('react', 'chennai', 2);
    await service.search('react', 'pune', 1);
    await service.search('angular', 'chennai', 1);
    expect(searchJobs).toHaveBeenCalledTimes(4);
  });

  it('keeps an answer for 10 minutes', async () => {
    const set = jest.spyOn(cache, 'set');
    await service.search('react', '', 1);
    expect(set).toHaveBeenCalledWith(
      JobsService.searchCacheKey('react', '', 1),
      expect.anything(),
      SEARCH_CACHE_TTL_MS,
    );
    expect(SEARCH_CACHE_TTL_MS).toBe(600_000);
  });

  it('asks Adzuna again once the entry has expired', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-23T10:00:00Z') });
    try {
      await service.search('react', '', 1);
      jest.setSystemTime(new Date('2026-12-23T10:10:01Z')); // 10 min 1 s later
      await service.search('react', '', 1);
      expect(searchJobs).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not cache a failure', async () => {
    searchJobs.mockRejectedValueOnce(new ServiceUnavailableException());
    await expect(service.search('react', '', 1)).rejects.toThrow();

    await service.search('react', '', 1);
    expect(searchJobs).toHaveBeenCalledTimes(2);
  });
});
