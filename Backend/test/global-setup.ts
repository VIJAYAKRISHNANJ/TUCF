import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';
import { assertTestDatabase } from './test-db';

/**
 * Runs once before all e2e tests:
 *  1. loads .env.test (the tucf_test database),
 *  2. refuses to continue unless the database name ends in "_test",
 *  3. applies all migrations and the seed (roadmap templates),
 *  4. empties the user tables, so each run starts from a clean database.
 */
export default async function globalSetup() {
  const root = join(__dirname, '..');
  const envFile = join(root, '.env.test');
  if (!existsSync(envFile)) {
    throw new Error(
      'Missing Backend/.env.test. Copy .env.test.example and create the tucf_test database.',
    );
  }
  config({ path: envFile, override: true, quiet: true });

  const url = process.env.DATABASE_URL ?? '';
  assertTestDatabase(url);

  execSync('npx prisma migrate deploy', {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'ignore',
  });
  execSync('npx prisma db seed', {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'ignore',
  });

  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query(
    'TRUNCATE TABLE "AppliedJob", "SavedJob", "User" RESTART IDENTITY CASCADE',
  );
  await client.end();
}
