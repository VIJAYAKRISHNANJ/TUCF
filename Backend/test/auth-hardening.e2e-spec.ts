import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

type LoginBody = { access_token: string; user: { id: string; email: string } };
type MeBody = Record<string, unknown> & { id: string; email: string };

// Phase 7: /auth/me, case-insensitive emails, token checks, login rate limit.
describe('Auth hardening (e2e)', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;
  const stamp = Date.now();
  const password = 'testpass123';
  let token = '';
  let userId = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  describe('emails are case-insensitive', () => {
    const mixed = `Case.User-${stamp}@Test.LOCAL`;
    const lower = mixed.toLowerCase();

    it('stores a mixed-case sign-up in lower case', async () => {
      await http()
        .post('/auth/register')
        .send({ name: 'Case User', email: mixed, password })
        .expect(201);
    });

    it('logs in with any letter case', async () => {
      const res = await http()
        .post('/auth/login')
        .send({ email: lower.toUpperCase(), password })
        .expect(201);
      const body = res.body as LoginBody;
      expect(body.user.email).toBe(lower);
      token = body.access_token;
      userId = body.user.id;
    });

    it('refuses the same email in different case (409)', async () => {
      await http()
        .post('/auth/register')
        .send({ name: 'Copy', email: lower, password })
        .expect(409);
    });
  });

  describe('GET /auth/me', () => {
    it('returns the logged-in user without the password', async () => {
      const res = await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const body = res.body as MeBody;
      expect(body).toMatchObject({ id: userId, name: 'Case User' });
      expect(body).toHaveProperty('subscriptionEnd');
      expect(body).not.toHaveProperty('password');
    });

    it('needs a token (401)', async () => {
      await http().get('/auth/me').expect(401);
    });

    it('rejects a tampered token (401)', async () => {
      const [header, payload, signature] = token.split('.');
      const forged = Buffer.from(
        JSON.stringify({ sub: userId, role: 'PRO' }),
      ).toString('base64url');
      for (const bad of [
        `${header}.${forged}.${signature}`, // payload changed, old signature
        `${header}.${payload}.${signature.slice(0, -4)}AAAA`, // signature changed
      ]) {
        await http()
          .get('/auth/me')
          .set('Authorization', `Bearer ${bad}`)
          .expect(401);
      }
    });

    it('rejects an expired token (401)', async () => {
      const expired = jwt.sign({ sub: userId }, { expiresIn: -60 });
      await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
    });

    it("rejects a valid token for a user that doesn't exist (401)", async () => {
      const ghost = jwt.sign({ sub: '00000000-0000-0000-0000-000000000000' });
      await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${ghost}`)
        .expect(401);
    });
  });

  describe('login rate limit', () => {
    it('returns 429 after 5 attempts in a minute', async () => {
      // This file already used 1 login above, so 4 more reach the limit of 5.
      const wrong = { email: `nobody-${stamp}@test.local`, password: 'nope' };
      for (let i = 0; i < 4; i++) {
        await http().post('/auth/login').send(wrong).expect(401);
      }
      await http().post('/auth/login').send(wrong).expect(429);
      // Even the right password is refused while the limit lasts.
      await http()
        .post('/auth/login')
        .send({ email: `case.user-${stamp}@test.local`, password })
        .expect(429);
    });
  });
});
