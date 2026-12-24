import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';
import { makePdf } from './make-pdf';

type LoginBody = { access_token: string; user: { id: string } };
type ScoreBody = {
  score: number;
  matched: string[];
  missing: string[];
  totalKeywords: number;
};
type ErrorBody = { message: string | string[] };

const JOB = `Frontend developer wanted. You will build React apps in TypeScript,
write tests with Jest and ship them with Docker.`;
const RESUME = `Asha Rao. Frontend developer. Three years building React
and TypeScript apps, tested with Jest.`;

// Phase 21: POST /ats/analyze takes a resume PDF and a job description.
describe('ATS analyzer (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  let trial = { token: '', id: '' };
  let resumePdf: Buffer;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    trial = await login('trial');
    resumePdf = await makePdf(RESUME);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function login(name: string) {
    const email = `ats-${name}-${stamp}@test.local`;
    const password = 'testpass123';
    await http().post('/auth/register').send({ name, email, password });
    const res = await http().post('/auth/login').send({ email, password });
    const body = res.body as LoginBody;
    return { token: body.access_token, id: body.user.id };
  }

  const analyze = (token: string) =>
    http()
      .post('/ats/analyze')
      .set('Authorization', `Bearer ${token}`)
      .field('jobDescription', JOB);

  it('scores a real PDF against the job description', async () => {
    const res = await analyze(trial.token)
      .attach('resume', resumePdf, {
        filename: 'asha.pdf',
        contentType: 'application/pdf',
      })
      .expect(200);
    const body = res.body as ScoreBody;
    expect(body.matched).toEqual(
      expect.arrayContaining([
        'frontend',
        'developer',
        'react',
        'typescript',
        'jest',
      ]),
    );
    expect(body.missing).toEqual(expect.arrayContaining(['docker']));
    expect(body.score).toBeGreaterThan(40);
    expect(body.score).toBeLessThan(100);
  }, 20_000); // the first PDF read loads pdf.js, which can be slow on a cold start

  it('rejects a file that is not a PDF (415)', async () => {
    const res = await analyze(trial.token)
      .attach('resume', Buffer.from('plain text resume'), {
        filename: 'resume.txt',
        contentType: 'text/plain',
      })
      .expect(415);
    expect((res.body as ErrorBody).message).toBe('Only PDF files are accepted');
  });

  it('rejects a file that claims to be a PDF but is not (415)', async () => {
    const res = await analyze(trial.token)
      .attach('resume', Buffer.from('<html>hello</html>'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(415);
    expect((res.body as ErrorBody).message).toBe('That file is not a PDF');
  });

  it('rejects a file over 2 MB (413)', async () => {
    const big = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.alloc(2 * 1024 * 1024, 'a'),
    ]);
    await analyze(trial.token)
      .attach('resume', big, {
        filename: 'big.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);
  });

  it('asks for the file when none is sent (400)', async () => {
    await analyze(trial.token).expect(400);
  });

  it('rejects a job description that is too short (400)', async () => {
    const res = await http()
      .post('/ats/analyze')
      .set('Authorization', `Bearer ${trial.token}`)
      .field('jobDescription', 'React')
      .attach('resume', resumePdf, {
        filename: 'asha.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    expect((res.body as ErrorBody).message).toContain(
      'jobDescription must be 30 to 20000 characters',
    );
  });

  it('refuses a user whose trial has ended (403)', async () => {
    const expired = await login('expired');
    await prisma.user.update({
      where: { id: expired.id },
      data: { subscriptionEnd: new Date(Date.now() - 60_000) },
    });
    await analyze(expired.token)
      .attach('resume', resumePdf, {
        filename: 'asha.pdf',
        contentType: 'application/pdf',
      })
      .expect(403);
  });

  it('refuses a request without a login (401)', async () => {
    await http().post('/ats/analyze').expect(401);
  });
});
