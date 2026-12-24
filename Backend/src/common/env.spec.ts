import { corsOrigins, validateEnv } from './env';

const DB = 'postgresql://u:p@localhost:5433/tucf';

describe('validateEnv', () => {
  it('accepts a long secret and a database URL', () => {
    const env = { JWT_SECRET: 'x'.repeat(32), DATABASE_URL: DB };
    expect(validateEnv(env)).toEqual(env);
  });

  it('stops the app when JWT_SECRET is short or missing, without printing it', () => {
    expect(() =>
      validateEnv({ JWT_SECRET: 'secret123', DATABASE_URL: DB }),
    ).toThrow(/JWT_SECRET must be at least 32 characters/);
    expect(() => validateEnv({ DATABASE_URL: DB })).toThrow(/JWT_SECRET/);
    try {
      validateEnv({ JWT_SECRET: 'my-short-secret', DATABASE_URL: DB });
    } catch (error) {
      expect((error as Error).message).not.toContain('my-short-secret');
    }
  });

  it('drops empty placeholders so real environment values win', () => {
    const env = {
      JWT_SECRET: 'x'.repeat(32),
      DATABASE_URL: DB,
      RAZORPAY_KEY_ID: '',
    };
    expect(validateEnv(env)).not.toHaveProperty('RAZORPAY_KEY_ID');
  });

  it('stops the app without DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET: 'x'.repeat(40) })).toThrow(
      'DATABASE_URL is not set',
    );
  });
});

describe('corsOrigins', () => {
  it('reads a comma-separated list and drops trailing slashes', () => {
    expect(corsOrigins(' https://tucf.app/ , https://www.tucf.app')).toEqual([
      'https://tucf.app',
      'https://www.tucf.app',
    ]);
  });

  it('falls back to the local frontend', () => {
    expect(corsOrigins(undefined)).toEqual(['http://localhost:5173']);
    expect(corsOrigins(' , ')).toEqual(['http://localhost:5173']);
  });
});
