import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { ROADMAP_TEMPLATES } from '../../prisma/seed-roadmaps';
import { percent, RoadmapService } from './roadmap.service';

const inAMonth = new Date(Date.now() + 30 * 86_400_000);
const user = (role: Role): AuthenticatedUser => ({
  id: 'u1',
  name: 'Asha',
  email: 'asha@test.local',
  role,
  subscriptionStart: new Date(),
  subscriptionEnd: inAMonth,
});

function setup() {
  const prisma = {
    roadmap: { findUnique: jest.fn(), findMany: jest.fn() },
    roadmapStep: { findFirst: jest.fn() },
    userRoadmap: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
    stepProgress: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(),
  };
  const service = new RoadmapService(prisma as unknown as PrismaService);
  // get() is tested through e2e; here it only needs to return something.
  jest.spyOn(service, 'get').mockResolvedValue({} as never);
  prisma.roadmap.findUnique.mockResolvedValue({ id: 'r1' });
  return { prisma, service };
}

describe('percent', () => {
  it.each([
    [3, 10, 30],
    [1, 3, 33],
    [2, 3, 67],
    [0, 0, 0],
    [10, 10, 100],
  ])('%d of %d is %d%%', (done, total, expected) => {
    expect(percent(done, total)).toBe(expected);
  });
});

describe('RoadmapService', () => {
  describe('start', () => {
    it('lets a Starter (or trial) user start one roadmap', async () => {
      const { prisma, service } = setup();
      prisma.userRoadmap.findUnique.mockResolvedValue(null);
      prisma.userRoadmap.count.mockResolvedValue(0);
      await service.start(user(Role.STARTER), 'frontend-developer');
      expect(prisma.userRoadmap.upsert).toHaveBeenCalled();
    });

    it('refuses a second roadmap on Starter (403)', async () => {
      const { prisma, service } = setup();
      prisma.userRoadmap.findUnique.mockResolvedValue(null);
      prisma.userRoadmap.count.mockResolvedValue(1);
      await expect(
        service.start(user(Role.STARTER), 'data-analyst'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.userRoadmap.upsert).not.toHaveBeenCalled();
    });

    it('has no limit on Pro', async () => {
      const { prisma, service } = setup();
      prisma.userRoadmap.findUnique.mockResolvedValue(null);
      await service.start(user(Role.PRO), 'data-analyst');
      expect(prisma.userRoadmap.count).not.toHaveBeenCalled();
      expect(prisma.userRoadmap.upsert).toHaveBeenCalled();
    });

    it('treats starting the same roadmap again as fine, not as a second one', async () => {
      const { prisma, service } = setup();
      prisma.userRoadmap.findUnique.mockResolvedValue({ id: 'ur1' });
      await service.start(user(Role.STARTER), 'frontend-developer');
      expect(prisma.userRoadmap.count).not.toHaveBeenCalled();
    });

    it('gives 404 for an unknown roadmap', async () => {
      const { prisma, service } = setup();
      prisma.roadmap.findUnique.mockResolvedValue(null);
      await expect(service.start(user(Role.PRO), 'astronaut')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('setStep', () => {
    it('refuses a step from another roadmap (404)', async () => {
      const { prisma, service } = setup();
      prisma.roadmapStep.findFirst.mockResolvedValue(null);
      await expect(
        service.setStep('u1', 'frontend-developer', 's9', true),
      ).rejects.toThrow('No such step in this roadmap');
    });

    it('asks to start the roadmap first (409)', async () => {
      const { prisma, service } = setup();
      prisma.roadmapStep.findFirst.mockResolvedValue({ id: 's1' });
      prisma.userRoadmap.count.mockResolvedValue(0);
      await expect(
        service.setStep('u1', 'frontend-developer', 's1', true),
      ).rejects.toThrow(ConflictException);
    });

    it('ticks with an upsert (twice is still once) and un-ticks with deleteMany', async () => {
      const { prisma, service } = setup();
      prisma.roadmapStep.findFirst.mockResolvedValue({ id: 's1' });
      prisma.userRoadmap.count.mockResolvedValue(1);

      await service.setStep('u1', 'frontend-developer', 's1', true);
      expect(prisma.stepProgress.upsert).toHaveBeenCalledWith({
        where: { userId_stepId: { userId: 'u1', stepId: 's1' } },
        create: { userId: 'u1', stepId: 's1' },
        update: {},
      });

      await service.setStep('u1', 'frontend-developer', 's1', false);
      expect(prisma.stepProgress.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'u1', stepId: 's1' },
      });
    });
  });

  describe('overallProgress', () => {
    it('is 0 with no started roadmap', async () => {
      const { prisma, service } = setup();
      prisma.userRoadmap.findMany.mockResolvedValue([]);
      await expect(service.overallProgress('u1')).resolves.toBe(0);
    });

    it('counts done steps over all steps of the started roadmaps', async () => {
      const { prisma, service } = setup();
      prisma.userRoadmap.findMany.mockResolvedValue([
        { roadmapId: 'r1', roadmap: { _count: { steps: 10 } } },
        { roadmapId: 'r2', roadmap: { _count: { steps: 10 } } },
      ]);
      prisma.stepProgress.count.mockResolvedValue(5);
      await expect(service.overallProgress('u1')).resolves.toBe(25);
    });
  });
});

describe('roadmap templates', () => {
  it('has at least the two the FRD names, each with 10 steps', () => {
    const slugs = ROADMAP_TEMPLATES.map((t) => t.slug);
    expect(slugs).toEqual(
      expect.arrayContaining(['frontend-developer', 'data-analyst']),
    );
    for (const t of ROADMAP_TEMPLATES) expect(t.steps).toHaveLength(10);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
