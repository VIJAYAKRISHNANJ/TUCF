import { defineConfig, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Browser end-to-end tests (Phase 30): a real browser drives the real web app
 * against a real API and the tucf_test database. Only Adzuna (job search) and
 * Razorpay's payment window are faked, in the test itself.
 *
 *   npx playwright test            (starts both servers itself)
 *   npx playwright test --headed   (watch it)
 */

const API_PORT = 3100;
const WEB_PORT = 5180;
const here = dirname(fileURLToPath(import.meta.url));
const backendDir = join(here, '..', 'Backend');

/** Reads Backend/.env.test (KEY="value" lines). */
function testEnv(): Record<string, string> {
  const text = readFileSync(join(backendDir, '.env.test'), 'utf8');
  return Object.fromEntries(
    text
      .split(/\r?\n/)
      .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/))
      .filter((m): m is RegExpMatchArray => m !== null)
      .map((m) => [m[1], m[2]]),
  );
}

const env = testEnv();
// Same guard as the Jest e2e tests: never run against a real database.
if (!new URL(env.DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('Browser e2e tests only run on a *_test database (Backend/.env.test).');
}

/** Test-mode payment settings shared with the test, which signs the fake payment. */
export const E2E_RAZORPAY = { keyId: 'rzp_test_e2e', keySecret: 'e2e-only-key-secret' };

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000, // one long journey; slower on a busy machine
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // Locally: the Microsoft Edge already on Windows (no browser download).
      // In CI: Playwright's own Chromium (`npx playwright install chromium`).
      use: { ...devices['Desktop Chrome'], channel: process.env.CI ? undefined : 'msedge' },
    },
  ],
  webServer: [
    {
      // Build, apply migrations and the seed to tucf_test, then start the API.
      command:
        'npm run build && npx prisma migrate deploy && node dist/prisma/seed.js && node dist/src/main.js',
      cwd: backendDir,
      url: `http://localhost:${API_PORT}/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
      env: {
        NODE_ENV: 'test',
        PORT: String(API_PORT),
        DATABASE_URL: env.DATABASE_URL,
        JWT_SECRET: env.JWT_SECRET,
        RAZORPAY_KEY_ID: E2E_RAZORPAY.keyId,
        RAZORPAY_KEY_SECRET: E2E_RAZORPAY.keySecret,
        RAZORPAY_WEBHOOK_SECRET: 'e2e-only-webhook-secret',
        RAZORPAY_FAKE_ORDERS: 'true', // orders without calling Razorpay
        THROTTLE_LIMIT: '1000',
      },
    },
    {
      command: 'npm run dev',
      url: `http://localhost:${WEB_PORT}`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { WEB_PORT: String(WEB_PORT), API_PROXY_TARGET: `http://localhost:${API_PORT}` },
    },
  ],
});
