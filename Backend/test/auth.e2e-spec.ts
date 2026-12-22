import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

type LoginBody = {
  access_token: string;
  user: { id: string; name: string; email: string; role: string };
};
type StatusBody = { role: string; isActive: boolean };

// Full sign-up and login journey against the tucf_test database.
describe('Auth flow (e2e)', () => {
  let app: INestApplication<App>;
  const email = `flow-${Date.now()}@test.local`;
  const password = 'testpass123';
  let token = '';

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

  it('registers a new user', async () => {
    await http()
      .post('/auth/register')
      .send({ name: 'Flow User', email, password })
      .expect(201);
  });

  it('refuses the same email twice (409)', async () => {
    await http()
      .post('/auth/register')
      .send({ name: 'Again', email, password })
      .expect(409);
  });

  it('logs in and returns a token without the password', async () => {
    const res = await http()
      .post('/auth/login')
      .send({ email, password })
      .expect(201);
    const body = res.body as LoginBody;
    expect(body.access_token).toEqual(expect.any(String));
    expect(body.user).toMatchObject({ name: 'Flow User', email, role: 'FREE' });
    expect(body.user).not.toHaveProperty('password');
    token = body.access_token;
  });

  it('rejects a wrong password with 401', async () => {
    await http()
      .post('/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
  });

  it('uses the token on a protected route', async () => {
    const res = await http()
      .get('/subscription/status')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body as StatusBody).toMatchObject({ isActive: true });
  });

  it('rejects a protected route without a token (401)', async () => {
    await http().get('/subscription/status').expect(401);
  });
});
