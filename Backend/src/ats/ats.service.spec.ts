import {
  BadRequestException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { AtsService, HISTORY_SIZE, jobTitleOf } from './ats.service';
import { PdfTextService } from './pdf-text.service';

const JOB = 'Looking for a React developer who knows TypeScript and Docker.';
const pdf = (body = 'rest of the file') => {
  const buffer = Buffer.from(`%PDF-1.4\n${body}`);
  return { buffer, size: buffer.length };
};
const inAMonth = new Date(Date.now() + 30 * 86_400_000);
const starter: AuthenticatedUser = {
  id: 'u1',
  name: 'Asha',
  email: 'asha@test.local',
  role: Role.STARTER,
  subscriptionStart: new Date(),
  subscriptionEnd: inAMonth,
};
const pro: AuthenticatedUser = { ...starter, role: Role.PRO };

describe('AtsService', () => {
  const extract = jest.fn<Promise<string>, [Buffer]>();
  const create = jest.fn();
  const findMany = jest.fn();
  const service = new AtsService(
    { extract } as unknown as PdfTextService,
    { atsResult: { create, findMany } } as unknown as PrismaService,
  );

  beforeEach(() => {
    extract.mockReset();
    create.mockReset();
    create.mockResolvedValue({
      id: 'r1',
      jobTitle: JOB,
      createdAt: new Date(),
    });
  });

  it('scores the text read from the PDF and saves the result', async () => {
    extract.mockResolvedValue('Senior React developer, TypeScript everywhere.');
    const result = await service.analyze(starter, pdf(), JOB);

    expect(result).toMatchObject({
      id: 'r1',
      score: 75,
      matched: ['react', 'developer', 'typescript'],
      missing: ['docker'],
      semantic: false,
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u1',
          score: 75,
          missing: ['docker'],
          semantic: false,
        }) as unknown,
      }),
    );
  });

  it('turns on semantic matching only for Pro', async () => {
    extract.mockResolvedValue('Built dockerized React services.');
    const result = await service.analyze(pro, pdf(), JOB);
    expect(result.semantic).toBe(true);
    expect(result.related).toEqual([
      { keyword: 'docker', foundAs: 'dockerized' },
    ]);
  });

  it('asks for a file when none was sent (400)', async () => {
    await expect(service.analyze(starter, undefined, JOB)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses a file that only claims to be a PDF (415)', async () => {
    const fake = Buffer.from('<html>not a pdf</html>');
    await expect(
      service.analyze(starter, { buffer: fake, size: fake.length }, JOB),
    ).rejects.toThrow(UnsupportedMediaTypeException);
    expect(extract).not.toHaveBeenCalled();
  });

  it('reports a broken PDF as 400 and saves nothing', async () => {
    extract.mockRejectedValue(new Error('bad XRef'));
    await expect(service.analyze(starter, pdf(), JOB)).rejects.toThrow(
      'Could not read that PDF',
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('reports a PDF with no text (a scan) as 422', async () => {
    extract.mockResolvedValue('   \n ');
    await expect(service.analyze(starter, pdf(), JOB)).rejects.toThrow(
      UnprocessableEntityException,
    );
  });

  it('lists only this user’s latest results, newest first', async () => {
    findMany.mockResolvedValue([]);
    await service.history('u1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        orderBy: { createdAt: 'desc' },
        take: HISTORY_SIZE,
      }),
    );
  });
});

describe('jobTitleOf', () => {
  it('uses the first non-empty line', () => {
    expect(jobTitleOf('\n  Frontend Developer at Acme \nWe need...')).toBe(
      'Frontend Developer at Acme',
    );
  });

  it('shortens a long first line to 80 characters', () => {
    const title = jobTitleOf('x'.repeat(200));
    expect(title).toHaveLength(80);
    expect(title.endsWith('...')).toBe(true);
  });
});
