import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../prisma/prisma.service';
import { MailService } from './../src/mail/mail.service';
import { configureApp } from './../src/setup-app';
import {
  FORGOT_MESSAGE,
  PasswordResetService,
} from './../src/auth/password-reset.service';

type LoginBody = { access_token: string; user: { id: string } };

/** Keeps the links instead of emailing them. */
class FakeMail {
  links: string[] = [];
  sendPasswordReset(_to: string, link: string) {
    this.links.push(link);
    return Promise.resolve();
  }
  lastToken() {
    return new URL(this.links[this.links.length - 1]).searchParams.get(
      'token',
    ) as string;
  }
}

// Phase 26: security headers, CORS, password reset.
describe('Security (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mail = new FakeMail();
  const stamp = Date.now();
  const email = `security-${stamp}@test.local`;
  const password = 'oldpass123';

  beforeAll(async () => {
    process.env.CORS_ORIGINS = 'https://tucf.example';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue(mail)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app); // the same helmet + CORS setup as main.ts
    await app.init();
    prisma = app.get(PrismaService);
    await http()
      .post('/auth/register')
      .send({ name: 'Sec', email, password })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.CORS_ORIGINS;
  });

  const http = () => request(app.getHttpServer());
  const login = async (pw: string) =>
    (await http().post('/auth/login').send({ email, password: pw }))
      .body as LoginBody;

  describe('headers', () => {
    it('sends the helmet defaults', async () => {
      const res = await http().get('/');
      expect(res.headers).toMatchObject({
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'SAMEORIGIN',
        'referrer-policy': 'no-referrer',
        'strict-transport-security': expect.stringContaining(
          'max-age=',
        ) as unknown,
        'content-security-policy': expect.stringContaining(
          "default-src 'self'",
        ) as unknown,
      });
      expect(res.headers['x-powered-by']).toBeUndefined(); // no "Express" banner
    });

    it('allows the configured origin and nobody else', async () => {
      const ok = await http().get('/').set('Origin', 'https://tucf.example');
      expect(ok.headers['access-control-allow-origin']).toBe(
        'https://tucf.example',
      );
      const other = await http().get('/').set('Origin', 'https://evil.example');
      expect(other.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('password reset', () => {
    let firstToken = '';
    let oldLogin = '';

    it('answers the same for a known and an unknown email', async () => {
      oldLogin = (await login(password)).access_token;
      const known = await http()
        .post('/auth/forgot-password')
        .send({ email })
        .expect(200);
      const unknown = await http()
        .post('/auth/forgot-password')
        .send({ email: `nobody-${stamp}@test.local` })
        .expect(200);
      expect(known.body).toEqual({ message: FORGOT_MESSAGE });
      expect(unknown.body).toEqual(known.body);
      expect(mail.links).toHaveLength(1); // only the real account got a link
      firstToken = mail.lastToken();
    });

    it('stores only a hash of the token', async () => {
      const rows = await prisma.passwordResetToken.findMany({
        where: { user: { email } },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0].tokenHash).not.toBe(firstToken);
    });

    it('works once: the new password logs in, the old one and old tokens do not', async () => {
      await http()
        .post('/auth/reset-password')
        .send({ token: firstToken, password: 'newpass123' })
        .expect(200);

      expect((await login('newpass123')).access_token).toBeTruthy();
      await http().post('/auth/login').send({ email, password }).expect(401);
      // Logged out everywhere: a token from before the reset is refused.
      await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${oldLogin}`)
        .expect(401);

      // The same link a second time: refused.
      const again = await http()
        .post('/auth/reset-password')
        .send({ token: firstToken, password: 'another123' })
        .expect(400);
      expect((again.body as { message: string }).message).toMatch(
        /invalid or has expired/,
      );
    });

    // Setup links below come straight from the service: the HTTP route allows
    // only 3 requests a minute, which the last test checks.
    const requestLink = () => app.get(PasswordResetService).requestReset(email);

    it('refuses a token after it expires', async () => {
      await requestLink();
      const token = mail.lastToken();
      await prisma.passwordResetToken.updateMany({
        where: { user: { email }, usedAt: null },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await http()
        .post('/auth/reset-password')
        .send({ token, password: 'another123' })
        .expect(400);
      expect((await login('newpass123')).access_token).toBeTruthy(); // unchanged
    });

    it('a newer link replaces an older unused one', async () => {
      await requestLink();
      const older = mail.lastToken();
      await requestLink();
      await http()
        .post('/auth/reset-password')
        .send({ token: older, password: 'another123' })
        .expect(400);
      await http()
        .post('/auth/reset-password')
        .send({ token: mail.lastToken(), password: 'another123' })
        .expect(200);
    });

    it('allows 3 reset requests a minute from one address, then 429', async () => {
      // Two were sent in the first test of this block.
      await http().post('/auth/forgot-password').send({ email }).expect(200);
      await http().post('/auth/forgot-password').send({ email }).expect(429);
    });
  });
});
