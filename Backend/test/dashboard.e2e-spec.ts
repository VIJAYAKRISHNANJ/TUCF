import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

type LoginBody = { access_token: string };
type DashboardBody = {
  data: {
    userName: string;
    jobsSaved: number;
    jobsApplied: number;
    appliedLast7Days: number;
    topCompanies: { company: string; applications: number }[];
    recentApplications: { jobId: string }[];
  };
};

// Phase 17: the dashboard shows real counts from the database.
describe('Dashboard (e2e)', () => {
  let app: INestApplication<App>;
  const stamp = Date.now();
  let token = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    const email = `dash-${stamp}@test.local`;
    const password = 'testpass123';
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Dash User', email, password });
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password });
    token = (res.body as LoginBody).access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  const dashboard = async () =>
    (
      await request(app.getHttpServer())
        .get('/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
    ).body as DashboardBody;

  it('starts at zero for a new user', async () => {
    const { data } = await dashboard();
    expect(data).toMatchObject({
      userName: 'Dash User',
      jobsSaved: 0,
      jobsApplied: 0,
      recentApplications: [],
    });
  });

  it('shows jobsApplied: 2 after applying to 2 jobs', async () => {
    for (const [i, company] of ['Acme', 'Acme'].entries()) {
      await request(app.getHttpServer())
        .post('/jobs/apply')
        .set('Authorization', `Bearer ${token}`)
        .send({ jobId: `dash-${stamp}-${i}`, title: `Role ${i}`, company })
        .expect(201);
    }
    await request(app.getHttpServer())
      .post('/jobs/save')
      .set('Authorization', `Bearer ${token}`)
      .send({ jobId: `dash-${stamp}-s`, title: 'Saved role', company: 'Beta' })
      .expect(201);

    const { data } = await dashboard();
    expect(data.jobsApplied).toBe(2);
    expect(data.appliedLast7Days).toBe(2);
    expect(data.jobsSaved).toBe(1);
    expect(data.topCompanies).toEqual([{ company: 'Acme', applications: 2 }]);
    expect(data.recentApplications.map((r) => r.jobId)).toEqual([
      `dash-${stamp}-1`,
      `dash-${stamp}-0`,
    ]);
  });

  it('needs a login (401)', async () => {
    await request(app.getHttpServer()).get('/dashboard').expect(401);
  });
});
