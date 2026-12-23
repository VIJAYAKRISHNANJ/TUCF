import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';
import { pdfInfo } from './pdf-info';

type LoginBody = { access_token: string; user: { id: string } };
type ResumeBody = {
  id: string;
  title: string;
  updatedAt: string;
  sections: {
    personal: { fullName: string; email: string };
    summary: string;
    experience: { company?: string; role?: string }[];
    skills: string[];
  };
};

// Phase 18: resume CRUD, ownership and plan limits.
describe('Resumes (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  let alice = { token: '', id: '' };
  let bob = { token: '', id: '' };
  let resumeId = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    alice = await login('alice');
    bob = await login('bob');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function login(name: string) {
    const email = `resume-${name}-${stamp}@test.local`;
    const password = 'testpass123';
    await http().post('/auth/register').send({ name, email, password });
    const res = await http().post('/auth/login').send({ email, password });
    const body = res.body as LoginBody;
    return { token: body.access_token, id: body.user.id };
  }

  const as = (who: { token: string }) => ({
    Authorization: `Bearer ${who.token}`,
  });

  it('creates a resume with every section filled in from the account', async () => {
    const res = await http()
      .post('/resumes')
      .set(as(alice))
      .send({ title: '  Frontend CV  ' })
      .expect(201);
    const body = res.body as ResumeBody;
    resumeId = body.id;
    expect(body.title).toBe('Frontend CV');
    expect(body.sections.personal).toMatchObject({
      fullName: 'alice',
      email: `resume-alice-${stamp}@test.local`,
    });
    expect(body.sections.experience).toEqual([]);
  });

  it('updates the title and the sections', async () => {
    const res = await http()
      .patch(`/resumes/${resumeId}`)
      .set(as(alice))
      .send({
        title: 'React CV',
        sections: {
          summary: 'Frontend developer',
          experience: [{ company: 'Acme', role: 'Intern' }],
          skills: ['React', 'TypeScript'],
        },
      })
      .expect(200);
    const body = res.body as ResumeBody;
    expect(body.title).toBe('React CV');
    expect(body.sections.summary).toBe('Frontend developer');
    expect(body.sections.experience).toEqual([
      { company: 'Acme', role: 'Intern' },
    ]);
  });

  it('lists only the caller’s resumes, without the sections', async () => {
    const res = await http().get('/resumes').set(as(alice)).expect(200);
    const list = res.body as ResumeBody[];
    expect(list.map((r) => r.title)).toEqual(['React CV']);
    expect(list[0]).not.toHaveProperty('sections');

    const bobs = await http().get('/resumes').set(as(bob)).expect(200);
    expect(bobs.body).toEqual([]);
  });

  it("can't read, change or delete another user's resume (404)", async () => {
    await http().get(`/resumes/${resumeId}`).set(as(bob)).expect(404);
    await http()
      .patch(`/resumes/${resumeId}`)
      .set(as(bob))
      .send({ title: 'Hacked' })
      .expect(404);
    await http().delete(`/resumes/${resumeId}`).set(as(bob)).expect(404);

    const res = await http()
      .get(`/resumes/${resumeId}`)
      .set(as(alice))
      .expect(200);
    expect((res.body as ResumeBody).title).toBe('React CV');
  });

  it('refuses bad input (400)', async () => {
    await http()
      .post('/resumes')
      .set(as(alice))
      .send({ title: '' })
      .expect(400);
    await http()
      .patch(`/resumes/${resumeId}`)
      .set(as(alice))
      .send({ sections: { skills: 'React' } })
      .expect(400);
    await http()
      .patch(`/resumes/${resumeId}`)
      .set(as(alice))
      .send({ sections: { summary: 'x'.repeat(2001) } })
      .expect(400);
    await http().get('/resumes/not-a-uuid').set(as(alice)).expect(400);
  });

  describe('PDF download (Phase 20)', () => {
    /** supertest: keep the body as raw bytes. */
    const binary = (
      res: request.Response,
      done: (err: Error | null, body: Buffer) => void,
    ) => {
      // At run time supertest hands us the raw response stream.
      const stream = res as unknown as NodeJS.ReadableStream;
      const chunks: Buffer[] = [];
      stream.on('data', (c: Buffer) => chunks.push(c));
      stream.on('end', () => done(null, Buffer.concat(chunks)));
    };

    it('lets a Starter (trial) user download a valid PDF with their name', async () => {
      await http()
        .patch(`/resumes/${resumeId}`)
        .set(as(alice))
        .send({ sections: { personal: { fullName: 'Alice Rao' } } })
        .expect(200);

      const res = await http()
        .get(`/resumes/${resumeId}/pdf`)
        .set(as(alice))
        .buffer(true)
        .parse(binary)
        .expect(200);

      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toBe(
        'attachment; filename="react-cv.pdf"',
      );
      const pdf = (res.body as Buffer).toString('latin1');
      expect(pdf.startsWith('%PDF-')).toBe(true);
      expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
      expect(pdfInfo(pdf, 'Author')).toBe('Alice Rao');
    });

    it("answers 404 for another user's resume, even on a paid plan", async () => {
      await http().get(`/resumes/${resumeId}/pdf`).set(as(bob)).expect(404);
    });

    it('needs a login (401)', async () => {
      await http().get(`/resumes/${resumeId}/pdf`).expect(401);
    });
  });

  it('deletes a resume, then 404', async () => {
    await http().delete(`/resumes/${resumeId}`).set(as(alice)).expect(200);
    await http().get(`/resumes/${resumeId}`).set(as(alice)).expect(404);
  });

  it('keeps a trial user to 3 resumes and a Free user to 1 (403)', async () => {
    for (const n of [1, 2, 3]) {
      await http()
        .post('/resumes')
        .set(as(bob))
        .send({ title: `CV ${n}` })
        .expect(201);
    }
    await http()
      .post('/resumes')
      .set(as(bob))
      .send({ title: 'CV 4' })
      .expect(403);

    // Alice's trial ends: Free allows 1 resume.
    await prisma.user.update({
      where: { id: alice.id },
      data: { subscriptionEnd: new Date(Date.now() - 60_000) },
    });
    await http()
      .post('/resumes')
      .set(as(alice))
      .send({ title: 'A' })
      .expect(201);
    await http()
      .post('/resumes')
      .set(as(alice))
      .send({ title: 'B' })
      .expect(403);
  });

  it('needs a login (401)', async () => {
    await http().get('/resumes').expect(401);
  });
});
