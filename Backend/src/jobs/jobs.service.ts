import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdzunaService } from './adzuna.service';
import { JobRefDto } from './dto/apply-job.dto';

/** Prisma's code for "a unique constraint would be broken". */
const UNIQUE_VIOLATION = 'P2002';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_VIOLATION
  );
}

/** How long one search answer is reused before Adzuna is asked again. */
export const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;

export type JobSearchResponse = {
  jobs: {
    id: string;
    title: string;
    company: string;
    location: string;
    redirectUrl: string;
  }[];
  page: number;
  hasMore: boolean;
  total: number;
  usedFallbackWithoutWhere: boolean;
};

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private adzuna: AdzunaService,
    private prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cache: Cache,
  ) {}

  /** Same query, place and page (any letter case) = same cache entry. */
  static searchCacheKey(query: string, location: string, page: number) {
    return `jobs:search:${query.toLowerCase()}|${location.toLowerCase()}|${page}`;
  }

  async search(
    query: string,
    location = '',
    page = 1,
  ): Promise<JobSearchResponse> {
    const key = JobsService.searchCacheKey(query, location, page);
    const cached = await this.cache.get<JobSearchResponse>(key);
    if (cached) {
      this.logger.debug('job search served from cache'); // no search words: they are user data
      return cached;
    }

    const fresh = await this.searchAdzuna(query, location, page);
    await this.cache.set(key, fresh, SEARCH_CACHE_TTL_MS);
    return fresh;
  }

  private async searchAdzuna(
    query: string,
    location: string,
    page: number,
  ): Promise<JobSearchResponse> {
    const { results, total, perPage, usedFallbackWithoutWhere } =
      await this.adzuna.searchJobs(query, location, page);

    const jobs = results.map((job) => ({
      id: job.id ?? '',
      title: job.title ?? 'Untitled Job',
      company: job.company?.display_name ?? 'Unknown Company',
      location: job.location?.display_name ?? 'Unknown Location',
      redirectUrl: job.redirect_url ?? '',
    }));

    return {
      jobs,
      page,
      hasMore: page * perPage < total,
      total,
      usedFallbackWithoutWhere,
    };
  }

  async saveJob(userId: string, job: JobRefDto) {
    try {
      return await this.prisma.savedJob.create({
        data: { userId, ...this.jobFields(job) },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Job already saved');
      }
      throw error;
    }
  }

  getSavedJobs(userId: string) {
    return this.prisma.savedJob.findMany({
      where: { userId },
      orderBy: { savedAt: 'desc' },
    });
  }

  /** Deletes only the caller's own row; another user's job looks the same as a missing one (404). */
  async unsaveJob(userId: string, jobId: string) {
    const { count } = await this.prisma.savedJob.deleteMany({
      where: { userId, jobId },
    });
    if (count === 0) {
      throw new NotFoundException('Saved job not found');
    }
    return { message: 'Job removed from saved jobs' };
  }

  async applyJob(userId: string, job: JobRefDto) {
    try {
      const application = await this.prisma.appliedJob.create({
        data: { userId, ...this.jobFields(job) },
      });
      return { message: 'Job applied successfully', application };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Already applied');
      }
      throw error;
    }
  }

  getAppliedJobs(userId: string) {
    return this.prisma.appliedJob.findMany({
      where: { userId },
      orderBy: { appliedAt: 'desc' },
    });
  }

  private jobFields(job: JobRefDto) {
    return {
      jobId: job.jobId,
      title: job.title,
      company: job.company,
      location: job.location ?? null,
      redirectUrl: job.redirectUrl ?? null,
    };
  }
}
