import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

// Shapes of the JSON bodies these tests read (supertest types res.body as any).
type ErrorBody = { message: string | string[] };
type LoginBody = {
  access_token: string;
  user: { name: string; role: string };
};
const errorOf = (res: request.Response) => res.body as ErrorBody;
const loginOf = (res: request.Response) => res.body as LoginBody;

// Phase 5: bad input gets a clear 400 before it reaches any service.
// Needs the Docker database running (docker compose up -d).
describe('Input validation (e2e)', () => {
  let app: INestApplication<App>;
  const unique = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const email = `validation-${unique}@test.local`;
  const password = 'testpass123';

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

  describe('POST /auth/register', () => {
    it('rejects an invalid email with a clear message', async () => {
      const res = await http()
        .post('/auth/register')
        .send({ name: 'Bad Email', email: 'abc', password })
        .expect(400);
      expect(errorOf(res).message).toContain(
        'email must be a valid email address',
      );
    });

    it('rejects a short password', async () => {
      const res = await http()
        .post('/auth/register')
        .send({
          name: 'Short',
          email: `short-${unique}@test.local`,
          password: '1',
        })
        .expect(400);
      expect(errorOf(res).message).toContain(
        'password must be at least 8 characters',
      );
    });

    it('rejects a missing name', async () => {
      await http()
        .post('/auth/register')
        .send({ email: `noname-${unique}@test.local`, password })
        .expect(400);
    });

    it('accepts a valid body, trimming spaces around the email', async () => {
      await http()
        .post('/auth/register')
        .send({
          name: '  Valid User ',
          email: `  ${email}  `,
          password,
          role: 'PRO',
        })
        .expect(201);
    });

    it('ignored the extra "role" field: the new user is FREE, not PRO', async () => {
      const res = await http()
        .post('/auth/login')
        .send({ email, password })
        .expect(201);
      expect(loginOf(res).user.role).toBe('FREE');
      expect(loginOf(res).user.name).toBe('Valid User');
    });
  });

  describe('POST /auth/login', () => {
    it('rejects a missing password', async () => {
      await http().post('/auth/login').send({ email }).expect(400);
    });
  });

  describe('protected bodies', () => {
    let token: string;

    beforeAll(async () => {
      const res = await http().post('/auth/login').send({ email, password });
      token = loginOf(res).access_token;
    });

    it('POST /jobs/apply rejects blank title and company', async () => {
      const res = await http()
        .post('/jobs/apply')
        .set('Authorization', `Bearer ${token}`)
        .send({ jobId: '123', title: ' ', company: '' })
        .expect(400);
      expect(errorOf(res).message).toEqual(
        expect.arrayContaining(['title is required', 'company is required']),
      );
    });

    it('POST /subscription/upgrade rejects an unknown plan', async () => {
      const res = await http()
        .post('/subscription/upgrade')
        .set('Authorization', `Bearer ${token}`)
        .send({ plan: 'gold' })
        .expect(400);
      expect(errorOf(res).message).toContain('plan must be STARTER or PRO');
    });
  });
});
