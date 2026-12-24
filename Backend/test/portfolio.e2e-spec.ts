import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';

type LoginBody = { access_token: string; user: { id: string } };
type PortfolioBody = {
  slug: string;
  displayName: string;
  views?: number;
  projects: { name: string }[];
  links: { label: string; url: string }[];
};
type ErrorBody = { message: string | string[] };
type DashboardBody = { data: { portfolioViews: number } };

// Phase 23: one portfolio per user, public at /portfolio/public/:slug.
describe('Portfolio (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const slug = `asha-${stamp}`;
  let asha = { token: '', id: '' };
  let bob = { token: '', id: '' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    asha = await login('asha');
    bob = await login('bob');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (who: { token: string }) => ({
    Authorization: `Bearer ${who.token}`,
  });

  async function login(name: string) {
    const email = `portfolio-${name}-${stamp}@test.local`;
    const password = 'testpass123';
    await http().post('/auth/register').send({ name, email, password });
    const res = await http().post('/auth/login').send({ email, password });
    const body = res.body as LoginBody;
    return { token: body.access_token, id: body.user.id };
  }

  it('has no portfolio before the first save (404)', async () => {
    await http().get('/portfolio').set(as(asha)).expect(404);
  });

  it('creates a portfolio (trial user)', async () => {
    const res = await http()
      .put('/portfolio')
      .set(as(asha))
      .send({
        slug: slug.toUpperCase(),
        displayName: 'Asha Rao',
        headline: 'Frontend developer',
        projects: [{ name: 'TUCF', url: 'https://github.com/example/tucf' }],
        links: [{ label: 'GitHub', url: 'https://github.com/example' }],
      })
      .expect(200);
    const body = res.body as PortfolioBody;
    expect(body).toMatchObject({ slug, displayName: 'Asha Rao', views: 0 });
  });

  it('shows the public page without a login, without private fields', async () => {
    const res = await http().get(`/portfolio/public/${slug}`).expect(200);
    const body = res.body as Record<string, unknown>;
    expect(body).toMatchObject({ slug, displayName: 'Asha Rao' });
    expect(body).not.toHaveProperty('id');
    expect(body).not.toHaveProperty('userId');
    expect(body).not.toHaveProperty('views');
  });

  it('counts every view and shows the count on the dashboard', async () => {
    await http().get(`/portfolio/public/${slug}`).expect(200);
    await http().get(`/portfolio/public/${slug.toUpperCase()}`).expect(200);
    // 3 views in all, counting the one in the test above.
    const mine = await http().get('/portfolio').set(as(asha)).expect(200);
    expect((mine.body as PortfolioBody).views).toBe(3);
    const dash = await http().get('/dashboard').set(as(asha)).expect(200);
    expect((dash.body as DashboardBody).data.portfolioViews).toBe(3);
  });

  it('counts views sent at the same moment without losing any', async () => {
    await Promise.all(
      Array.from({ length: 5 }, () =>
        http().get(`/portfolio/public/${slug}`).expect(200),
      ),
    );
    const mine = await http().get('/portfolio').set(as(asha)).expect(200);
    expect((mine.body as PortfolioBody).views).toBe(8);
  });

  it('rejects a slug someone else has (409)', async () => {
    const res = await http()
      .put('/portfolio')
      .set(as(bob))
      .send({ slug, displayName: 'Bob' })
      .expect(409);
    expect((res.body as ErrorBody).message).toBe(
      'That address is already taken',
    );
  });

  it('lets the owner save again with the same slug (an update, not a duplicate)', async () => {
    const res = await http()
      .put('/portfolio')
      .set(as(asha))
      .send({ slug, displayName: 'Asha R.' })
      .expect(200);
    expect((res.body as PortfolioBody).displayName).toBe('Asha R.');
    expect((res.body as PortfolioBody).views).toBe(8); // views kept
  });

  it('rejects bad slugs and non-http links (400)', async () => {
    const res = await http()
      .put('/portfolio')
      .set(as(bob))
      .send({
        slug: 'login',
        displayName: 'Bob',
        links: [{ label: 'x', url: 'javascript:alert(1)' }],
      })
      .expect(400);
    expect((res.body as ErrorBody).message).toEqual(
      expect.arrayContaining([
        'That address is reserved',
        'links.0.A link must start with http:// or https://',
      ]),
    );
  });

  it('gives 404 for an unknown slug', async () => {
    await http().get('/portfolio/public/nobody-here-123').expect(404);
  });

  it('hides the page while the owner is on Free, and keeps the data', async () => {
    await prisma.user.update({
      where: { id: asha.id },
      data: { subscriptionEnd: new Date(Date.now() - 60_000) },
    });
    await http().get(`/portfolio/public/${slug}`).expect(404);
    await http()
      .put('/portfolio')
      .set(as(asha))
      .send({ slug, displayName: 'Asha' })
      .expect(403);
    // still theirs to see in the editor
    await http().get('/portfolio').set(as(asha)).expect(200);
  });

  it('deletes the portfolio, which frees the slug', async () => {
    await http().delete('/portfolio').set(as(asha)).expect(204);
    await http().get(`/portfolio/public/${slug}`).expect(404);
    await http()
      .put('/portfolio')
      .set(as(bob))
      .send({ slug, displayName: 'Bob' })
      .expect(200);
  });

  it('needs a login to edit (401)', async () => {
    await http().get('/portfolio').expect(401);
    await http().put('/portfolio').send({}).expect(401);
  });
});
