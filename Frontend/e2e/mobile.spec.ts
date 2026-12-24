import { expect, test } from '@playwright/test';

/**
 * FRD UI-02: every screen works on phones from 360 px wide. A page "works"
 * here when it shows its heading and nothing makes the page scroll sideways
 * (the classic sign of a layout that doesn't fit).
 */
test.use({ viewport: { width: 360, height: 740 } });

const PAGES = [
  ['/', /TUCF|career/i],
  ['/jobs', /jobs/i],
  ['/pricing', 'Plans'],
  ['/dashboard', /Hi, /],
  ['/saved', /Saved/i],
  ['/applied', /Applied/i],
  ['/resumes', 'Resumes'],
  ['/ats', 'ATS analyzer'],
  ['/portfolio', 'Portfolio'],
  ['/roadmaps', 'Career roadmaps'],
  ['/roadmaps/frontend-developer', 'Frontend Developer'],
] as const;

test('every main page fits a 360 px wide phone', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Name').fill('Phone User');
  await page.getByLabel('Email').fill(`mobile-${Date.now()}@test.local`);
  await page.getByLabel('Password').fill('mobile-pass-123');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  for (const [path, heading] of PAGES) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(heading);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
    });
  }
});
