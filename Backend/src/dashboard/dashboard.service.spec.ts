import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import type { RoadmapService } from '../roadmap/roadmap.service';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const user: AuthenticatedUser = {
    id: 'u1',
    name: 'Asha',
    email: 'asha@test.local',
    role: Role.FREE,
    subscriptionStart: new Date('2026-12-22T12:00:00Z'),
    subscriptionEnd: new Date('2026-12-24T11:00:00Z'), // trial, 23 h left
  };

  function serviceWith(results: unknown[], byCompany: unknown[] = []) {
    const prisma = {
      savedJob: { count: jest.fn() },
      appliedJob: {
        count: jest.fn(),
        groupBy: jest.fn().mockResolvedValue(byCompany),
        findMany: jest.fn(),
      },
      atsResult: { findFirst: jest.fn() },
      portfolio: { findUnique: jest.fn() },
      $transaction: jest.fn().mockResolvedValue(results),
    };
    return {
      service: new DashboardService(
        prisma as unknown as PrismaService,
        {
          overallProgress: jest.fn().mockResolvedValue(30),
        } as unknown as RoadmapService,
      ),
      prisma,
    };
  }

  it('returns real counts, top companies and recent applications', async () => {
    const recent = [
      { jobId: 'j2', title: 'B', company: 'Beta', appliedAt: now },
      { jobId: 'j1', title: 'A', company: 'Acme', appliedAt: now },
    ];
    const { service } = serviceWith(
      [4, 2, 1, recent, { score: 72 }, { views: 9 }],
      [
        { company: 'Acme', _count: { _all: 1 } },
        { company: 'Beta', _count: { _all: 1 } },
      ],
    );

    const data = await service.getDashboard(user, now);

    expect(data).toMatchObject({
      userName: 'Asha',
      plan: 'STARTER',
      isTrial: true,
      daysLeft: 1,
      jobsSaved: 4,
      jobsApplied: 2,
      appliedLast7Days: 1,
      topCompanies: [
        { company: 'Acme', applications: 1 },
        { company: 'Beta', applications: 1 },
      ],
      recentApplications: recent,
      atsScore: 72,
      portfolioViews: 9,
      roadmapProgress: 30,
    });
  });

  it('counts only this user, and "last 7 days" from now', async () => {
    const { service, prisma } = serviceWith([0, 0, 0, [], null, null]);
    await service.getDashboard(user, now);

    expect(prisma.savedJob.count).toHaveBeenCalledWith({
      where: { userId: 'u1' },
    });
    expect(prisma.appliedJob.count).toHaveBeenCalledWith({
      where: {
        userId: 'u1',
        appliedAt: { gte: new Date('2026-12-16T12:00:00Z') },
      },
    });
  });

  it('shows 0 days left once the plan has ended', async () => {
    const { service } = serviceWith([0, 0, 0, [], null, null]);
    const data = await service.getDashboard(
      { ...user, subscriptionEnd: new Date('2026-12-01T00:00:00Z') },
      now,
    );
    expect(data).toMatchObject({
      plan: 'FREE',
      isTrial: false,
      daysLeft: 0,
      atsScore: null, // no analysis yet
    });
  });
});
