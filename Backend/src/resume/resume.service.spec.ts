import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { normalizeSections, ResumeService } from './resume.service';

const DAY = 86_400_000;

function user(role: Role, endsInDays: number | null): AuthenticatedUser {
  return {
    id: 'u1',
    name: 'Asha Rao',
    email: 'asha@test.local',
    role,
    subscriptionStart: null,
    subscriptionEnd:
      endsInDays === null ? null : new Date(Date.now() + endsInDays * DAY),
  };
}

function setup(existing: number) {
  const prisma = {
    resume: {
      count: jest.fn().mockResolvedValue(existing),
      create: jest.fn((args: unknown) => Promise.resolve(args)),
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  return {
    prisma,
    service: new ResumeService(prisma as unknown as PrismaService),
  };
}

describe('normalizeSections', () => {
  it('fills every section and takes the name and email from the account', () => {
    expect(normalizeSections({}, { name: 'Asha', email: 'a@b.co' })).toEqual({
      personal: {
        fullName: 'Asha',
        headline: '',
        email: 'a@b.co',
        phone: '',
        location: '',
        website: '',
      },
      summary: '',
      education: [],
      experience: [],
      skills: [],
      projects: [],
    });
  });

  it('keeps what was sent', () => {
    const s = normalizeSections({
      summary: 'Hi',
      skills: ['React'],
      personal: { fullName: 'A. Rao' },
    });
    expect(s.summary).toBe('Hi');
    expect(s.skills).toEqual(['React']);
    expect(s.personal.fullName).toBe('A. Rao');
  });
});

describe('ResumeService plan limits', () => {
  it('lets a Free user keep 1 resume', async () => {
    await expect(
      setup(0).service.create(user(Role.FREE, null), { title: 'CV' }),
    ).resolves.toBeDefined();
    await expect(
      setup(1).service.create(user(Role.FREE, null), { title: 'CV 2' }),
    ).rejects.toThrow(
      new ForbiddenException(
        'Your plan allows 1 resume. Delete one or upgrade.',
      ),
    );
  });

  it('lets a trial user (Starter) keep 3', async () => {
    await expect(
      setup(2).service.create(user(Role.FREE, 2), { title: 'CV 3' }),
    ).resolves.toBeDefined();
    await expect(
      setup(3).service.create(user(Role.FREE, 2), { title: 'CV 4' }),
    ).rejects.toThrow('Your plan allows 3 resumes');
  });

  it('gives Pro no limit and does not even count', async () => {
    const { service, prisma } = setup(500);
    await expect(
      service.create(user(Role.PRO, 30), { title: 'CV' }),
    ).resolves.toBeDefined();
    expect(prisma.resume.count).not.toHaveBeenCalled();
  });

  it('treats an expired Pro as Free', async () => {
    await expect(
      setup(1).service.create(user(Role.PRO, -1), { title: 'CV' }),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('ResumeService ownership', () => {
  it('answers 404 for a resume that is not the caller’s', async () => {
    const { service, prisma } = setup(0);
    await expect(service.get('u1', 'r-of-someone-else')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.resume.findFirst).toHaveBeenCalledWith({
      where: { id: 'r-of-someone-else', userId: 'u1' },
    });
  });
});
