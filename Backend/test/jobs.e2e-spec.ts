import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import {
  AdzunaSearchResult,
  AdzunaService,
} from './../src/jobs/adzuna.service';

type LoginBody = { access_token: string };
type SearchBody = {
  jobs: { id: string; title: string; company: string; location: string }[];
  page: number;
  hasMore: boolean;
  total: number;
};
type SavedRow = { jobId: string; location: string | null };
type ErrorBody = { message: string | string[] };

/** Stands in for Adzuna so tests never use the real API or its quota. */
class FakeAdzuna {
  calls: { query: string; location: string; page: number }[] = [];

  searchJobs(
    query: string,
    location: string,
    page: number,
  ): Promise<AdzunaSearchResult> {
    this.calls.push({ query, location, page });
    return Promise.resolve({
      results: [
        {
          id: `job-${page}`,
          title: `${query} engineer`,
          company: { display_name: 'Acme' },
          location: { display_name: location || 'India' },
          redirect_url: 'https://example.com/job',
        },
        { id: 'bare' },
      ],
      total: 25,
      perPage: 10,
      usedFallbackWithoutWhere: false,
    });
  }
}

// Phases 9–10: search input rules, saved / applied jobs without duplicates.
describe('Jobs (e2e)', () => {
  let app: INestApplication<App>;
  const fake = new FakeAdzuna();
  const stamp = Date.now();
  let alice = '';
  let bob = '';

  const job = {
    jobId: `e2e-${stamp}`,
    title: 'React Developer',
    company: 'Acme',
    location: 'Chennai',
    redirectUrl: 'https://example.com/job',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AdzunaService)
      .useValue(fake)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();

    alice = await login('alice');
    bob = await login('bob');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function login(name: string) {
    const email = `jobs-${name}-${stamp}@test.local`;
    const password = 'testpass123';
    await http().post('/auth/register').send({ name, email, password });
    const res = await http().post('/auth/login').send({ email, password });
    return (res.body as LoginBody).access_token;
  }

  describe('GET /jobs/search', () => {
    it('maps Adzuna jobs and fills in missing fields', async () => {
      const res = await http()
        .get('/jobs/search')
        .query({ q: ' react ', location: 'chennai', page: 2 })
        .expect(200);
      const body = res.body as SearchBody;
      expect(body.page).toBe(2);
      expect(body.total).toBe(25);
      expect(body.hasMore).toBe(true); // 2 × 10 < 25
      expect(body.jobs[0]).toMatchObject({
        id: 'job-2',
        title: 'react engineer',
        company: 'Acme',
        location: 'chennai',
      });
      expect(body.jobs[1]).toMatchObject({
        title: 'Untitled Job',
        company: 'Unknown Company',
      });
      expect(fake.calls.at(-1)).toEqual({
        query: 'react',
        location: 'chennai',
        page: 2,
      });
    });

    it('answers a repeat search from the cache, without calling Adzuna', async () => {
      const before = fake.calls.length;
      await http()
        .get('/jobs/search')
        .query({ q: 'REACT', location: 'Chennai', page: 2 })
        .expect(200);
      expect(fake.calls.length).toBe(before);
    });

    it('needs q (400)', async () => {
      await http().get('/jobs/search').expect(400);
      await http().get('/jobs/search').query({ q: '   ' }).expect(400);
    });

    it('refuses a page that is not a whole number from 1 to 100 (400)', async () => {
      for (const page of ['abc', '0', '1.5', '101']) {
        await http()
          .get('/jobs/search')
          .query({ q: 'react', page })
          .expect(400);
      }
    });

    it('no longer has the public /jobs/debug route (404)', async () => {
      await http().get('/jobs/debug').query({ q: 'react' }).expect(404);
    });
  });

  describe('saved jobs', () => {
    it('saves a job with its location and link (201)', async () => {
      await http()
        .post('/jobs/save')
        .set('Authorization', `Bearer ${alice}`)
        .send(job)
        .expect(201);
    });

    it('refuses the same job twice (409), leaving one row', async () => {
      const res = await http()
        .post('/jobs/save')
        .set('Authorization', `Bearer ${alice}`)
        .send(job)
        .expect(409);
      expect((res.body as ErrorBody).message).toBe('Job already saved');

      const list = await http()
        .get('/jobs/saved')
        .set('Authorization', `Bearer ${alice}`)
        .expect(200);
      const rows = (list.body as SavedRow[]).filter(
        (r) => r.jobId === job.jobId,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].location).toBe('Chennai');
    });

    it('lets another user save the same job', async () => {
      await http()
        .post('/jobs/save')
        .set('Authorization', `Bearer ${bob}`)
        .send({ ...job, jobId: `${job.jobId}-bob` })
        .expect(201);
    });

    it("never shows one user's saved jobs to another", async () => {
      const res = await http()
        .get('/jobs/saved')
        .set('Authorization', `Bearer ${bob}`)
        .expect(200);
      const ids = (res.body as SavedRow[]).map((r) => r.jobId);
      expect(ids).toEqual([`${job.jobId}-bob`]);
    });

    it("can't delete another user's saved job (404) and it stays", async () => {
      await http()
        .delete(`/jobs/saved/${job.jobId}`)
        .set('Authorization', `Bearer ${bob}`)
        .expect(404);
      const res = await http()
        .get('/jobs/saved')
        .set('Authorization', `Bearer ${alice}`);
      expect((res.body as SavedRow[]).map((r) => r.jobId)).toContain(job.jobId);
    });

    it('deletes your own saved job, then 404 the second time', async () => {
      await http()
        .delete(`/jobs/saved/${job.jobId}`)
        .set('Authorization', `Bearer ${alice}`)
        .expect(200);
      await http()
        .delete(`/jobs/saved/${job.jobId}`)
        .set('Authorization', `Bearer ${alice}`)
        .expect(404);
    });

    it('refuses a redirectUrl that is not an http(s) link (400)', async () => {
      await http()
        .post('/jobs/save')
        .set('Authorization', `Bearer ${alice}`)
        .send({ ...job, redirectUrl: 'javascript:alert(1)' })
        .expect(400);
    });

    it('needs a login (401)', async () => {
      await http().post('/jobs/save').send(job).expect(401);
      await http().get('/jobs/saved').expect(401);
      await http().delete(`/jobs/saved/${job.jobId}`).expect(401);
    });
  });

  describe('applied jobs', () => {
    it('applies once (201), then refuses the same job (409)', async () => {
      await http()
        .post('/jobs/apply')
        .set('Authorization', `Bearer ${alice}`)
        .send(job)
        .expect(201);
      const res = await http()
        .post('/jobs/apply')
        .set('Authorization', `Bearer ${alice}`)
        .send(job)
        .expect(409);
      expect((res.body as ErrorBody).message).toBe('Already applied');
    });

    it('lists only your own applications', async () => {
      const res = await http()
        .get('/jobs/applied')
        .set('Authorization', `Bearer ${bob}`)
        .expect(200);
      expect(res.body).toEqual([]);
    });
  });
});
