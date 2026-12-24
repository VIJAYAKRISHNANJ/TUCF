import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { getEffectivePlan } from '../common/plans';

/** Roadmaps a user can have started at once; null = no limit (FRD section 4). */
export const ACTIVE_ROADMAP_LIMITS: Record<Role, number | null> = {
  FREE: 0,
  STARTER: 1,
  PRO: null,
};

/** Whole-number percentage; 0 when there is nothing to do. */
export const percent = (done: number, total: number) =>
  total ? Math.round((done / total) * 100) : 0;

@Injectable()
export class RoadmapService {
  constructor(private readonly prisma: PrismaService) {}

  /** Every template, with this user's progress on it. */
  async list(userId: string) {
    const roadmaps = await this.prisma.roadmap.findMany({
      orderBy: { title: 'asc' },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        _count: { select: { steps: true } },
        enrollments: { where: { userId }, select: { startedAt: true } },
      },
    });
    const doneByRoadmap = await this.doneCounts(userId);

    return roadmaps.map((r) => {
      const done = doneByRoadmap.get(r.id) ?? 0;
      return {
        slug: r.slug,
        title: r.title,
        description: r.description,
        totalSteps: r._count.steps,
        doneSteps: done,
        progress: percent(done, r._count.steps),
        started: r.enrollments.length > 0,
      };
    });
  }

  /** One roadmap with its steps in order, each marked done or not. */
  async get(userId: string, slug: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { slug },
      select: {
        slug: true,
        title: true,
        description: true,
        steps: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            position: true,
            title: true,
            description: true,
            progress: { where: { userId }, select: { doneAt: true } },
          },
        },
        enrollments: { where: { userId }, select: { startedAt: true } },
      },
    });
    if (!roadmap) throw new NotFoundException('No such roadmap');

    const steps = roadmap.steps.map(({ progress, ...step }) => ({
      ...step,
      done: progress.length > 0,
    }));
    const done = steps.filter((s) => s.done).length;
    return {
      slug: roadmap.slug,
      title: roadmap.title,
      description: roadmap.description,
      started: roadmap.enrollments.length > 0,
      startedAt: roadmap.enrollments[0]?.startedAt ?? null,
      totalSteps: steps.length,
      doneSteps: done,
      progress: percent(done, steps.length),
      steps,
    };
  }

  /** Starts a roadmap. Starting it again is fine; a new one obeys the plan limit. */
  async start(user: AuthenticatedUser, slug: string) {
    const roadmap = await this.findRoadmap(slug);
    const existing = await this.prisma.userRoadmap.findUnique({
      where: { userId_roadmapId: { userId: user.id, roadmapId: roadmap.id } },
    });
    if (!existing) {
      const limit = ACTIVE_ROADMAP_LIMITS[getEffectivePlan(user).plan];
      if (limit !== null) {
        const active = await this.prisma.userRoadmap.count({
          where: { userId: user.id },
        });
        if (active >= limit) {
          throw new ForbiddenException(
            `Your plan allows ${limit} active roadmap${limit === 1 ? '' : 's'}. Stop one or upgrade to Pro.`,
          );
        }
      }
      await this.prisma.userRoadmap.upsert({
        where: { userId_roadmapId: { userId: user.id, roadmapId: roadmap.id } },
        create: { userId: user.id, roadmapId: roadmap.id },
        update: {},
      });
    }
    return this.get(user.id, slug);
  }

  /** Stops a roadmap and forgets its ticks, which frees the plan slot. */
  async stop(userId: string, slug: string) {
    const roadmap = await this.findRoadmap(slug);
    await this.prisma.$transaction([
      this.prisma.stepProgress.deleteMany({
        where: { userId, step: { roadmapId: roadmap.id } },
      }),
      this.prisma.userRoadmap.deleteMany({
        where: { userId, roadmapId: roadmap.id },
      }),
    ]);
  }

  /** Ticks a step off (done: true) or un-ticks it. Same answer if repeated. */
  async setStep(userId: string, slug: string, stepId: string, done: boolean) {
    const roadmap = await this.findRoadmap(slug);
    const step = await this.prisma.roadmapStep.findFirst({
      where: { id: stepId, roadmapId: roadmap.id },
      select: { id: true },
    });
    if (!step) throw new NotFoundException('No such step in this roadmap');

    const started = await this.prisma.userRoadmap.count({
      where: { userId, roadmapId: roadmap.id },
    });
    if (!started) throw new ConflictException('Start this roadmap first');

    if (done) {
      await this.prisma.stepProgress.upsert({
        where: { userId_stepId: { userId, stepId } },
        create: { userId, stepId },
        update: {},
      });
    } else {
      await this.prisma.stepProgress.deleteMany({ where: { userId, stepId } });
    }
    return this.get(userId, slug);
  }

  /**
   * Progress over all the user's started roadmaps, as one percentage
   * (dashboard): done steps / all steps in those roadmaps.
   */
  async overallProgress(userId: string) {
    const active = await this.prisma.userRoadmap.findMany({
      where: { userId },
      select: {
        roadmapId: true,
        roadmap: { select: { _count: { select: { steps: true } } } },
      },
    });
    if (active.length === 0) return 0;
    const total = active.reduce((sum, a) => sum + a.roadmap._count.steps, 0);
    const done = await this.prisma.stepProgress.count({
      where: {
        userId,
        step: { roadmapId: { in: active.map((a) => a.roadmapId) } },
      },
    });
    return percent(done, total);
  }

  /** Ticked steps per roadmap for one user (one query, counted here). */
  private async doneCounts(userId: string) {
    const rows = await this.prisma.stepProgress.findMany({
      where: { userId },
      select: { step: { select: { roadmapId: true } } },
    });
    const counts = new Map<string, number>();
    for (const row of rows) {
      counts.set(row.step.roadmapId, (counts.get(row.step.roadmapId) ?? 0) + 1);
    }
    return counts;
  }

  private async findRoadmap(slug: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!roadmap) throw new NotFoundException('No such roadmap');
    return roadmap;
  }
}
