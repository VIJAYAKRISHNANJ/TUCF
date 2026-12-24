import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';
import { ROADMAP_TEMPLATES } from './../prisma/seed-roadmaps';

type LoginBody = { access_token: string; user: { id: string } };
type ListBody = {
  slug: string;
  totalSteps: number;
  progress: number;
  started: boolean;
}[];
type RoadmapBody = {
  slug: string;
  started: boolean;
  progress: number;
  doneSteps: number;
  steps: { id: string; position: number; done: boolean }[];
};
type DashboardBody = { data: { roadmapProgress: number } };

// Phase 24: seeded templates, ticking steps, plan limits, dashboard progress.
describe('Roadmaps (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  let asha = { token: '', id: '' };
  let steps: RoadmapBody['steps'] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    asha = await login('asha');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (who: { token: string }) => ({
    Authorization: `Bearer ${who.token}`,
  });

  async function login(name: string) {
    const email = `roadmap-${name}-${stamp}@test.local`;
    const password = 'testpass123';
    await http().post('/auth/register').send({ name, email, password });
    const res = await http().post('/auth/login').send({ email, password });
    const body = res.body as LoginBody;
    return { token: body.access_token, id: body.user.id };
  }

  const tick = (stepId: string, done = true) =>
    http()
      .put(`/roadmaps/frontend-developer/steps/${stepId}`)
      .set(as(asha))
      .send({ done });

  it('lists the seeded templates, none started', async () => {
    expect(await prisma.roadmap.count()).toBe(ROADMAP_TEMPLATES.length);
    const res = await http().get('/roadmaps').set(as(asha)).expect(200);
    const list = res.body as ListBody;
    expect(list.map((r) => r.slug)).toEqual(
      expect.arrayContaining(['frontend-developer', 'data-analyst']),
    );
    expect(list.every((r) => r.totalSteps === 10 && !r.started)).toBe(true);
  });

  it('asks to start a roadmap before ticking (409)', async () => {
    const res = await http()
      .get('/roadmaps/frontend-developer')
      .set(as(asha))
      .expect(200);
    steps = (res.body as RoadmapBody).steps;
    expect(steps.map((s) => s.position)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    await tick(steps[0].id).expect(409);
  });

  it('starts a roadmap (trial user = Starter)', async () => {
    const res = await http()
      .post('/roadmaps/frontend-developer/start')
      .set(as(asha))
      .expect(201);
    expect((res.body as RoadmapBody).started).toBe(true);
  });

  it('ticking 3 of 10 steps shows 30% on the roadmap and the dashboard', async () => {
    for (const step of steps.slice(0, 3)) await tick(step.id).expect(200);
    const res = await tick(steps[2].id).expect(200); // again: still 3
    expect((res.body as RoadmapBody).doneSteps).toBe(3);
    expect((res.body as RoadmapBody).progress).toBe(30);

    const dash = await http().get('/dashboard').set(as(asha)).expect(200);
    expect((dash.body as DashboardBody).data.roadmapProgress).toBe(30);
  });

  it('un-ticks a step', async () => {
    const res = await tick(steps[2].id, false).expect(200);
    expect((res.body as RoadmapBody).progress).toBe(20);
    expect((res.body as RoadmapBody).steps[2].done).toBe(false);
  });

  it('refuses a second roadmap on Starter (403), and allows it after stopping', async () => {
    await http().post('/roadmaps/data-analyst/start').set(as(asha)).expect(403);
    await http()
      .delete('/roadmaps/frontend-developer/start')
      .set(as(asha))
      .expect(204);
    const dash = await http().get('/dashboard').set(as(asha)).expect(200);
    expect((dash.body as DashboardBody).data.roadmapProgress).toBe(0);
    await http().post('/roadmaps/data-analyst/start').set(as(asha)).expect(201);
  });

  it('lets Pro run several roadmaps at once', async () => {
    await prisma.user.update({
      where: { id: asha.id },
      data: { role: 'PRO', subscriptionEnd: new Date(Date.now() + 86_400_000) },
    });
    await http()
      .post('/roadmaps/frontend-developer/start')
      .set(as(asha))
      .expect(201);
    const list = (await http().get('/roadmaps').set(as(asha))).body as ListBody;
    expect(list.filter((r) => r.started)).toHaveLength(2);
  });

  it('rejects a step from another roadmap, a bad id and a bad body', async () => {
    const other = await http()
      .get('/roadmaps/data-analyst')
      .set(as(asha))
      .expect(200);
    const foreignStep = (other.body as RoadmapBody).steps[0].id;
    await tick(foreignStep).expect(404);
    await tick('not-a-uuid').expect(400);
    await http()
      .put(`/roadmaps/frontend-developer/steps/${steps[0].id}`)
      .set(as(asha))
      .send({ done: 'yes' })
      .expect(400);
  });

  it('gives 404 for an unknown roadmap and 401 without a login', async () => {
    await http().get('/roadmaps/astronaut').set(as(asha)).expect(404);
    await http().get('/roadmaps').expect(401);
  });
});
