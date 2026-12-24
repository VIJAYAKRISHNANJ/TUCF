import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';

/** The one shape every error response has (Phase 27). */
export type ErrorBody = {
  statusCode: number;
  /** The status name, e.g. "Not Found". */
  error: string;
  /** For people: one message, or a list for validation errors. */
  message: string | string[];
  path: string;
  timestamp: string;
  /** Same as the X-Request-Id header; quote it when reporting a problem. */
  requestId?: string;
};

type WithId = Request & { id?: string };

/** Errors thrown by body-parser and similar Express middleware carry a status. */
function middlewareStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown; statusCode?: unknown } | null)
    ?.status;
  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : undefined;
}

/**
 * Turns every error into ErrorBody. Expected errors (4xx) keep their message;
 * anything unexpected becomes a plain 500 whose details go to the log, never
 * to the client (stack traces and SQL help attackers, not users).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<WithId>();
    const res = http.getResponse<Response>();
    // Errors raised before the request-id middleware ran (e.g. malformed JSON
    // in the body parser) get their id here.
    if (!req.id) {
      req.id = randomUUID();
      res.setHeader('X-Request-Id', req.id);
    }

    let status = 500;
    let message: string | string[] = 'Something went wrong on our side.';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message ??
            exception.message);
    } else if (
      exception instanceof Prisma.PrismaClientKnownRequestError &&
      exception.code === 'P2025'
    ) {
      status = 404; // "record to update/delete not found"
      message = 'Not found';
    } else if (middlewareStatus(exception)) {
      status = middlewareStatus(exception) as number;
      message =
        status === 413
          ? 'The request is too large'
          : 'The request body is not valid';
    }

    // Nest's unknown-route message repeats the query string; keep the path only.
    if (
      status === 404 &&
      typeof message === 'string' &&
      message.startsWith('Cannot ')
    ) {
      message = `Cannot ${req.method} ${req.path}`;
    }

    if (status >= 500) {
      this.logger.error(
        `${req.method} ${req.path} failed (request ${req.id ?? '-'})`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorBody = {
      statusCode: status,
      error: STATUS_CODES[status] ?? 'Error',
      message,
      path: req.path, // without the query string, which may hold personal data
      timestamp: new Date().toISOString(),
      requestId: req.id,
    };
    res.status(status).json(body);
  }
}
