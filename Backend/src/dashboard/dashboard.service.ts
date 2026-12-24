import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { getEffectivePlan } from '../common/plans';
import { RoadmapService } from '../roadmap/roadmap.service';

const DAY_MS = 24 * 60 * 60 * 1000;

export type DashboardData = {
  userName: string;
  plan: string;
  isTrial: boolean;
  /** Whole days until the plan or trial ends; 0 when on Free. */
  daysLeft: number;
  jobsSaved: number;
  jobsApplied: number;
  appliedLast7Days: number;
  /** Top companies the user applied to, most applications first (groupBy). */
  topCompanies: { company: string; applications: number }[];
  recentApplications: {
    jobId: string;
    title: string;
    company: string;
    appliedAt: Date;
  }[];
  /** Score of the latest ATS analysis; null before the first one. */
  atsScore: number | null;
  /** Views of the public portfolio page; 0 when there is none. */
  portfolioViews: number;
  /** Done steps / all steps over the started roadmaps, 0 to 100. */
  roadmapProgress: number;
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roadmaps: RoadmapService,
  ) {}

  async getDashboard(
    user: AuthenticatedUser,
    now = new Date(),
  ): Promise<DashboardData> {
    const userId = user.id;
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);

    // The simple queries run in one transaction (one consistent snapshot).
    const [
      jobsSaved,
      jobsApplied,
      appliedLast7Days,
      recent,
      latestAts,
      portfolio,
    ] = await this.prisma.$transaction([
      this.prisma.savedJob.count({ where: { userId } }),
      this.prisma.appliedJob.count({ where: { userId } }),
      this.prisma.appliedJob.count({
        where: { userId, appliedAt: { gte: weekAgo } },
      }),
      this.prisma.appliedJob.findMany({
        where: { userId },
        orderBy: { appliedAt: 'desc' },
        take: 5,
        select: { jobId: true, title: true, company: true, appliedAt: true },
      }),
      this.prisma.atsResult.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { score: true },
      }),
      this.prisma.portfolio.findUnique({
        where: { userId },
        select: { views: true },
      }),
    ]);

    // groupBy runs on its own: Prisma keeps its result type that way.
    const byCompany = await this.prisma.appliedJob.groupBy({
      by: ['company'],
      where: { userId },
      _count: { _all: true },
      orderBy: { _count: { company: 'desc' } },
      take: 3,
    });

    const roadmapProgress = await this.roadmaps.overallProgress(userId);

    const { plan, isTrial } = getEffectivePlan(user, now);
    const end = user.subscriptionEnd
      ? new Date(user.subscriptionEnd).getTime()
      : 0;
    const daysLeft =
      plan === 'FREE'
        ? 0
        : Math.max(0, Math.ceil((end - now.getTime()) / DAY_MS));

    return {
      userName: user.name,
      plan,
      isTrial,
      daysLeft,
      jobsSaved,
      jobsApplied,
      appliedLast7Days,
      topCompanies: byCompany.map((row) => ({
        company: row.company,
        applications: row._count._all,
      })),
      recentApplications: recent,
      atsScore: latestAts?.score ?? null,
      portfolioViews: portfolio?.views ?? 0,
      roadmapProgress,
    };
  }
}
