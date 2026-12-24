import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';

type LoginBody = { access_token: string; user: { id: string } };
type StatusBody = { role: string; plan: string; isTrial: boolean };
type DashboardBody = { data: { plan: string; isTrial: boolean } };

// Phase 8: one plan rule (trial = STARTER) enforced by @RequirePlan on every paid route.
describe('Plans and guards (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const password = 'testpass123';

  // 'METHOD /path' of every paid route.
  const paidRoutes = [
    'POST /ats/analyze',
    'PUT /portfolio',
    'POST /roadmaps/frontend-developer/start',
  ];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function newUser(label: string) {
    const email = `plan-${label}-${stamp}@test.local`;
    await http()
      .post('/auth/register')
      .send({ name: label, email, password })
      .expect(201);
    const res = await http()
      .post('/auth/login')
      .send({ email, password })
      .expect(201);
    const body = res.body as LoginBody;
    return { token: body.access_token, id: body.user.id };
  }

  // The plan guard let the request through: whatever the route answers next
  // (an empty request is a 400 for some), it is not 401 or 403.
  function call(route: string) {
    const [method, path] = route.split(' ');
    const agent = http();
    return method === 'PUT'
      ? agent.put(path)
      : method === 'GET'
        ? agent.get(path)
        : agent.post(path);
  }

  async function expectOpen(route: string, token: string) {
    const res = await call(route).set('Authorization', `Bearer ${token}`);
    expect([401, 403]).not.toContain(res.status);
  }

  describe('a new user on the 2-day trial', () => {
    let token = '';
    beforeAll(async () => {
      ({ token } = await newUser('trial'));
    });

    it('sees plan STARTER and isTrial in /subscription/status', async () => {
      const res = await http()
        .get('/subscription/status')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const body = res.body as StatusBody;
      expect(body.role).toBe('FREE');
      expect(body.plan).toBe('STARTER');
      expect(body.isTrial).toBe(true);
    });

    it('opens the dashboard (200) — this was the Phase 3 bug', async () => {
      const res = await http()
        .get('/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect((res.body as DashboardBody).data.plan).toBe('STARTER');
    });

    it.each(paidRoutes)('can use %s (not 401 or 403)', async (route) => {
      await expectOpen(route, token);
    });
  });

  describe('a user whose trial has ended', () => {
    let token = '';
    beforeAll(async () => {
      const user = await newUser('expired');
      token = user.token;
      await prisma.user.update({
        where: { id: user.id },
        data: { subscriptionEnd: new Date(Date.now() - 60_000) },
      });
    });

    it('still opens the dashboard (200) as FREE', async () => {
      const res = await http()
        .get('/dashboard')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect((res.body as DashboardBody).data).toMatchObject({
        plan: 'FREE',
        isTrial: false,
      });
    });

    it.each(paidRoutes)('is refused %s (403)', async (route) => {
      await call(route).set('Authorization', `Bearer ${token}`).expect(403);
    });

    it('gets the paid routes back once a paid STARTER plan is active', async () => {
      // A verified payment does this (test/payments.e2e-spec.ts); here the
      // plan is set directly so this file only tests the guard.
      const user = await prisma.user.findFirstOrThrow({
        where: { email: `plan-expired-${stamp}@test.local` },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: {
          role: 'STARTER',
          subscriptionEnd: new Date(Date.now() + 30 * 86_400_000),
        },
      });
      await expectOpen('POST /ats/analyze', token);
    });
  });

  it.each(paidRoutes)('refuses %s without a token (401)', async (route) => {
    await call(route).expect(401);
  });
});
