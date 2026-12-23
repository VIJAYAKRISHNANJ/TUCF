import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

// Phase 11: a global rate limit on every route (default 100 requests per minute).
describe('Global rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows 100 requests a minute, then answers 429 with Retry-After', async () => {
    const server = app.getHttpServer();
    for (let i = 1; i <= 100; i++) {
      await request(server).get('/').expect(200);
    }

    const res = await request(server).get('/').expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('counts each route separately', async () => {
    // GET / is used up, but another route still answers.
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });
});
