import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PortfolioService } from './portfolio.service';

const now = new Date('2026-12-24T12:00:00Z');
const nextMonth = new Date('2027-01-24T12:00:00Z');

describe('PortfolioService', () => {
  const prisma = {
    portfolio: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const service = new PortfolioService(prisma as unknown as PrismaService);

  beforeEach(() => {
    Object.values(prisma.portfolio).forEach((fn) => fn.mockReset());
  });

  it('saves with defaults for the optional fields', async () => {
    prisma.portfolio.upsert.mockResolvedValue({ slug: 'asha' });
    await service.save('u1', { slug: 'asha', displayName: 'Asha Rao' });
    expect(prisma.portfolio.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        create: expect.objectContaining({
          userId: 'u1',
          slug: 'asha',
          headline: '',
          bio: '',
          projects: [],
          links: [],
        }) as unknown,
      }),
    );
  });

  it('turns a taken slug (unique index) into 409', async () => {
    prisma.portfolio.upsert.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.save('u1', { slug: 'taken', displayName: 'A' }),
    ).rejects.toThrow(ConflictException);
  });

  it('counts a view in the database (increment) on the public page', async () => {
    prisma.portfolio.findUnique.mockResolvedValue({
      id: 'p1',
      user: { role: Role.STARTER, subscriptionEnd: nextMonth },
    });
    prisma.portfolio.update.mockResolvedValue({ slug: 'asha' });

    await service.viewPublic('Asha', now);

    expect(prisma.portfolio.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'asha' } }),
    );
    expect(prisma.portfolio.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: { views: { increment: 1 } },
      }),
    );
  });

  it('hides the page (404, no view counted) while the owner is on Free', async () => {
    prisma.portfolio.findUnique.mockResolvedValue({
      id: 'p1',
      user: { role: Role.FREE, subscriptionEnd: new Date('2026-12-01') },
    });
    await expect(service.viewPublic('asha', now)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.portfolio.update).not.toHaveBeenCalled();
  });

  it('gives 404 for an unknown slug', async () => {
    prisma.portfolio.findUnique.mockResolvedValue(null);
    await expect(service.viewPublic('nobody', now)).rejects.toThrow(
      'No portfolio at this address',
    );
  });

  it('gives 404 when deleting a portfolio that does not exist', async () => {
    prisma.portfolio.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.remove('u1')).rejects.toThrow(NotFoundException);
  });
});
