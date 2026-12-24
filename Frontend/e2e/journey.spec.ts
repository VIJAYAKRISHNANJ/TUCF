import { expect, test, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { E2E_RAZORPAY } from '../playwright.config';

/** SCREENSHOTS=1 npx playwright test: saves the README pictures to docs/screenshots. */
async function shot(page: Page, name: string) {
  if (!process.env.SCREENSHOTS) return;
  await page.screenshot({ path: `../docs/screenshots/${name}.png` });
}

/**
 * The whole journey of a new user, in a real browser (Phase 30):
 * register → search jobs → save one → build a resume → export it as PDF →
 * check that PDF with the ATS analyzer → upgrade to Pro with a test payment.
 *
 * Faked at the network edge only:
 * - Adzuna (GET /api/jobs/search): a fixed list, so the test needs no API key;
 * - Razorpay's checkout.js: a stand-in window that "pays" at once and signs
 *   the result with the test key secret, exactly as Razorpay would. The API
 *   then checks that signature for real before upgrading.
 */

const JOBS = {
  jobs: [
    {
      id: 'e2e-job-1',
      title: 'Frontend Developer (React)',
      company: 'Acme Labs',
      location: 'Chennai',
      redirectUrl: 'https://example.com/jobs/1',
    },
    {
      id: 'e2e-job-2',
      title: 'Data Analyst',
      company: 'Numbers Co',
      location: 'Bengaluru',
      redirectUrl: 'https://example.com/jobs/2',
    },
  ],
  page: 1,
  hasMore: false,
  total: 2,
  usedFallbackWithoutWhere: false,
};

const FAKE_CHECKOUT = `
window.Razorpay = function (options) { this.options = options; };
window.Razorpay.prototype.on = function () {};
window.Razorpay.prototype.open = function () {
  var o = this.options;
  var paymentId = 'pay_e2e' + Date.now();
  window.__signPayment(o.order_id, paymentId).then(function (signature) {
    o.handler({ razorpay_order_id: o.order_id, razorpay_payment_id: paymentId, razorpay_signature: signature });
  });
};`;

async function fakeOutsideServices(page: Page) {
  await page.route('**/api/jobs/search**', (route) => route.fulfill({ json: JOBS }));
  await page.route('https://checkout.razorpay.com/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: FAKE_CHECKOUT }),
  );
  // Razorpay signs order_id|payment_id with the key secret (HMAC-SHA256).
  await page.exposeFunction('__signPayment', (orderId: string, paymentId: string) =>
    createHmac('sha256', E2E_RAZORPAY.keySecret).update(`${orderId}|${paymentId}`).digest('hex'),
  );
}

test('a new user goes from sign-up to a Pro plan', async ({ page }, testInfo) => {
  await fakeOutsideServices(page);
  const email = `journey-${Date.now()}@test.local`;

  await test.step('register', async () => {
    await page.goto('/register');
    await page.getByLabel('Name').fill('Asha Rao');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('journey-pass-123');
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Hi, Asha Rao' })).toBeVisible();
    await expect(page.getByTestId('plan-badge')).toContainText('Starter trial');
    await shot(page, '1-dashboard-new-user');
  });

  await test.step('search jobs and save one', async () => {
    await page.goto('/jobs');
    await page.getByLabel('What').fill('react developer');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('Frontend Developer (React)')).toBeVisible();
    await page.getByRole('button', { name: 'Save' }).first().click();
    await expect(page.getByRole('button', { name: 'Saved' }).first()).toBeVisible();
    await shot(page, '2-job-search');

    await page.goto('/saved'); // a fresh load: the save reached the database
    await expect(page.getByText('Frontend Developer (React)')).toBeVisible();
  });

  const pdfPath = testInfo.outputPath('resume.pdf');

  await test.step('build a resume and export it as PDF', async () => {
    await page.goto('/resumes');
    await page.getByLabel('New resume name').fill('Frontend CV');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL(/\/resumes\/[0-9a-f-]{36}$/);

    await page
      .getByLabel('Summary')
      .fill('Frontend developer building React and TypeScript apps, tested with Jest and shipped with Docker.');
    await expect(page.getByText('All changes saved')).toBeVisible();
    await shot(page, '3-resume-editor');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PDF' }).click();
    await (await download).saveAs(pdfPath);
  });

  await test.step('check the resume with the ATS analyzer', async () => {
    await page.goto('/ats');
    await page.locator('#resume').setInputFiles(pdfPath);
    await page
      .getByLabel('Job description')
      .fill('Frontend developer wanted: React, TypeScript, Jest and Docker. GraphQL is a plus.');
    await page.getByRole('button', { name: 'Analyze' }).click();
    const gauge = page.getByRole('img', { name: /ATS score \d+ out of 100/ });
    await expect(gauge).toBeVisible();
    await expect(page.getByRole('list', { name: 'Found in your resume' })).toContainText('react');
    await expect(page.getByRole('list', { name: 'Missing' })).toContainText('graphql');
    await shot(page, '4-ats-result');
  });

  await test.step('upgrade to Pro with a test payment', async () => {
    await page.goto('/pricing');
    await expect(page.getByText('₹499 / 30 days')).toBeVisible();
    await page.getByRole('button', { name: 'Upgrade to Pro' }).click();
    await expect(page.getByText('You are now on Pro for 30 days.')).toBeVisible();
    await expect(page.getByTestId('plan-badge')).toContainText('Pro');
    await shot(page, '5-plans-after-upgrade');
  });

  await test.step('the dashboard shows it all', async () => {
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: /Saved jobs 1/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Latest ATS score \d+/ })).toBeVisible();
    await shot(page, '6-dashboard-pro');
  });
});
