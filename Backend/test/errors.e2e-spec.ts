import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';
import type { ErrorBody } from './../src/common/all-exceptions.filter';

/** Every error response must have exactly these keys. */
function expectErrorShape(body: unknown, statusCode: number, path: string) {
  const b = body as ErrorBody;
  expect(Object.keys(b).sort()).toEqual(
    ['error', 'message', 'path', 'requestId', 'statusCode', 'timestamp'].sort(),
  );
  expect(b.statusCode).toBe(statusCode);
  expect(b.path).toBe(path);
  expect(typeof b.error).toBe('string');
  expect(new Date(b.timestamp).toString()).not.toBe('Invalid Date');
}

// Phase 27: one error shape, request ids, /health.
describe('Errors and health (e2e)', () => {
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

  const http = () => request(app.getHttpServer());

  it.each([
    ['an unknown route', () => http().get('/nope?email=a@b.co'), 404, '/nope'],
    ['no login', () => http().get('/jobs/saved'), 401, '/jobs/saved'],
    [
      'bad input',
      () => http().post('/auth/register').send({}),
      400,
      '/auth/register',
    ],
    [
      'malformed JSON',
      () =>
        http()
          .post('/auth/login')
          .set('Content-Type', 'application/json')
          .send('{"email":'),
      400,
      '/auth/login',
    ],
    [
      'a bad id',
      () => http().get('/resumes/not-a-uuid').set('Authorization', 'Bearer x'),
      401,
      '/resumes/not-a-uuid',
    ],
  ])('%s has the common error shape', async (_label, call, status, path) => {
    const res = await call().expect(status);
    expectErrorShape(res.body, status, path);
    expect(res.headers['x-request-id']).toBe((res.body as ErrorBody).requestId);
  });

  it('does not repeat the query string of an unknown route', async () => {
    const res = await http().get('/nope?email=a@b.co').expect(404);
    expect((res.body as ErrorBody).message).toBe('Cannot GET /nope');
  });

  it('keeps validation messages as a list', async () => {
    const res = await http().post('/auth/register').send({}).expect(400);
    expect(Array.isArray((res.body as ErrorBody).message)).toBe(true);
  });

  it('reuses a safe X-Request-Id from the caller and replaces an unsafe one', async () => {
    const mine = await http().get('/').set('X-Request-Id', 'trace-abc12345');
    expect(mine.headers['x-request-id']).toBe('trace-abc12345');
    const odd = await http().get('/').set('X-Request-Id', '<script>');
    expect(odd.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('GET /health is 200 with the database up', async () => {
    const res = await http().get('/health').expect(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      checks: { database: 'up' },
    });
  });

  it('GET /health is never rate limited', async () => {
    for (let i = 0; i < 5; i++) await http().get('/health').expect(200);
  });
});

describe('Health with the database down (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    // A stand-in database that refuses every query, as a stopped Postgres would.
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: () => Promise.reject(new Error('ECONNREFUSED')) })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 503 in the common error shape', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expectErrorShape(res.body, 503, '/health');
    expect((res.body as ErrorBody).message).toBe('Database is not reachable');
  });
});
