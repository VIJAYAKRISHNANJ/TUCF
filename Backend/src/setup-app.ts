import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { corsOrigins } from './common/env';

/**
 * HTTP settings shared by main.ts and the e2e tests, so tests check the same
 * headers and CORS rules the real server sends.
 */
export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);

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
