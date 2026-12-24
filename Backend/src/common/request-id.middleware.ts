import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

/** A caller may pass its own id (a proxy, a test); anything odd is replaced. */
const SAFE_ID = /^[\w-]{8,64}$/;

/**
 * Gives every request an id (X-Request-Id, in the response too) and logs one
 * line when it finishes: method, path, status, time, id. No bodies, no query
 * strings and no headers, so no passwords, tokens or search words.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request & { id?: string }, res: Response, next: NextFunction) {
    const given = req.header('x-request-id');
    req.id = given && SAFE_ID.test(given) ? given : randomUUID();
    res.setHeader('X-Request-Id', req.id);

    if (process.env.NODE_ENV !== 'test') {
      const started = process.hrtime.bigint();
      res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - started) / 1e6;
        const line = {
          msg: 'request',
          method: req.method,
          path: req.baseUrl + req.path,
          status: res.statusCode,
          ms: Math.round(ms),
          requestId: req.id,
        };
        if (res.statusCode >= 500) this.logger.error(line);
        else if (res.statusCode >= 400) this.logger.warn(line);
        else this.logger.log(line);
      });
    }
    next();
  }
}
