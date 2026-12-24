import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AllExceptionsFilter, type ErrorBody } from './all-exceptions.filter';

function run(exception: unknown) {
  const json = jest.fn();
  const res = { status: jest.fn().mockReturnValue({ json }) };
  const req = { method: 'GET', path: '/jobs/saved', id: 'req-12345678' };
  const host = {
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return {
    status: (res.status.mock.calls as number[][])[0][0],
    body: (json.mock.calls as ErrorBody[][])[0][0],
  };
}

describe('AllExceptionsFilter', () => {
  const logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();

  beforeEach(() => {
    logError.mockClear();
  });

  it('keeps an HTTP error’s status and message in the common shape', () => {
    const { status, body } = run(new NotFoundException('No such resume'));
    expect(status).toBe(404);
    expect(body).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'No such resume',
      path: '/jobs/saved',
      timestamp: expect.any(String) as string,
      requestId: 'req-12345678',
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it('keeps the list of validation messages', () => {
    const { body } = run(
      new BadRequestException(['email must be valid', 'name is required']),
    );
    expect(body.message).toEqual(['email must be valid', 'name is required']);
    expect(body.error).toBe('Bad Request');
  });

  it('hides the details of an unexpected error and logs them instead', () => {
    const { status, body } = run(
      new Error('connect ECONNREFUSED 10.0.0.5:5432 password=hunter2'),
    );
    expect(status).toBe(500);
    expect(body.message).toBe('Something went wrong on our side.');
    expect(JSON.stringify(body)).not.toContain('ECONNREFUSED');
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('turns a Prisma "record not found" into 404', () => {
    const error = new Prisma.PrismaClientKnownRequestError('not found', {
      code: 'P2025',
      clientVersion: 'test',
    });
    expect(run(error).status).toBe(404);
  });

  it('keeps a 4xx from Express middleware (e.g. malformed JSON) without its details', () => {
    const parseError = Object.assign(
      new SyntaxError('Unexpected token } in JSON at position 9'),
      {
        status: 400,
        type: 'entity.parse.failed',
      },
    );
    const { status, body } = run(parseError);
    expect(status).toBe(400);
    expect(body.message).toBe('The request body is not valid');
  });
});
