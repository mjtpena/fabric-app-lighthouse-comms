import { mkdirSync } from 'node:fs';
import { test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const OUT = 'docs/redesign';

test.describe('screenshots', () => {
  test.skip(!process.env.SCREENSHOTS, 'Run with SCREENSHOTS=1');

  test('capture 6 high-signal screenshots', async ({ page }, testInfo) => {
    mkdirSync(OUT, { recursive: true });
    const isPhone = testInfo.project.name === 'phone';

    if (!isPhone) {
      // 1. desktop-light-stage.png
      await openApp(page, '/');
      await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.dataset.theme = 'light';
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/desktop-light-stage.png` });

      // 2. desktop-dark-stage.png
      await page.evaluate(() => {
        document.documentElement.classList.add('dark');
        document.documentElement.dataset.theme = 'dark';
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/desktop-dark-stage.png` });

      // 3. desktop-lens.png (Role fatigue lens + focused lighthouse)
      await page.getByText(/Role fatigue/i).first().click();
      await page.getByTestId('lighthouse-chart').locator('[role="button"]').first().click({ force: true });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/desktop-lens.png` });

      // 4. desktop-tool.png (Signal lamp with live lint)
      await openApp(page, '/signal-lamp');
      await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.dataset.theme = 'light';
      });
      await page.getByLabel('Next update promised (minutes)').fill('');
      await page
        .getByLabel('Update message')
        .fill('Checkout API returning 504 errors. Engineering is failing over to secondary region.');
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/desktop-tool.png` });
    } else {
      // 5. phone-light-stage.png
      await openApp(page, '/');
      await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.dataset.theme = 'light';
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/phone-light-stage.png` });

      // 6. phone-dark-stage.png
      await page.evaluate(() => {
        document.documentElement.classList.add('dark');
        document.documentElement.dataset.theme = 'dark';
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/phone-dark-stage.png` });
    }
  });
});
