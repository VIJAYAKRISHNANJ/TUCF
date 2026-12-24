import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { corsOrigins } from './common/env';

/**
 * HTTP settings shared by main.ts and the e2e tests, so tests check the same
 * headers and CORS rules the real server sends.
 */
export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);

  // Behind a proxy (nginx, a load balancer) every request comes from the
  // proxy's address. TRUST_PROXY=1 makes req.ip the visitor's address from
  // X-Forwarded-For, so the rate limit counts visitors, not the proxy.
  // Only set it when a proxy really is in front: otherwise anyone could fake
  // the header to dodge the limit.
  const trustProxy = config.get<string>('TRUST_PROXY');
  if (trustProxy) {
    const hops = Number(trustProxy);
    (app as NestExpressApplication).set(
      'trust proxy',
      Number.isInteger(hops) ? hops : trustProxy,
    );
  }

  // Security headers: no MIME sniffing, no framing (clickjacking), HSTS,
  // no Referer leaking to other sites, a default Content-Security-Policy...
  app.use(helmet());

  app.enableCors({
    // Only these sites may call the API from a browser (CORS_ORIGINS in .env).
    origin: corsOrigins(config.get<string>('CORS_ORIGINS')),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  });
}
