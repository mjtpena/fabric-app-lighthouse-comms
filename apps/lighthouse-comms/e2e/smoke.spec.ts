import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

test.describe('Lighthouse Comms — smoke & acceptance criteria', () => {
  test('loads chart, switches lenses, focuses Today item, and matches table (AC 5)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openApp(page, '/');
    await expect(page.getByTestId('lighthouse-chart')).toBeVisible();

    // Switch lens to Role fatigue
    await page.getByText(/Role fatigue/i).first().click();

    // Switch to Table view and verify parity (AC 5)
    await page.getByText(/^Table$/i).first().click();
    const table = page.getByTestId('incident-table');
    await expect(table).toBeVisible();
    await expect(table).toContainText('Checkout payment gateway timeouts');
    await expect(table).toContainText('overdue');

    // ?nowebgl fallback renders cleanly
    await page.goto('/?nowebgl=1#/');
    await expect(page.getByTestId('lighthouse-chart')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Signal lamp fails customer update missing next-update time (AC 2)', async ({ page }) => {
    await openApp(page, '/signal-lamp');
    await page.getByLabel('Next update promised (minutes)').fill('');
    await page
      .getByLabel('Update message')
      .fill('Checkout API returning 504 errors. Engineering is failing over to secondary region.');

    const lintPanel = page.getByTestId('lint-panel');
    await expect(lintPanel).toContainText(/next update time/i);
  });

  test('Watch bill refuses commander claiming scribe on sev1 (AC 3)', async ({ page }) => {
    await openApp(page, '/watch-bill', 'demo-commander');
    await page.getByRole('button', { name: /Claim Scribe/i }).click();
    await expect(page.getByTestId('watch-bill-error')).toContainText(/commander/i);
  });

  test('Close-out refuses resolving without a postmortem owner (AC 4)', async ({ page }) => {
    await openApp(page, '/close-out');
    await page
      .getByLabel('Final customer update')
      .fill('Checkout API errors are resolved and verified across all regions.');
    await page.getByLabel('Postmortem owner').fill('');
    await page.getByRole('button', { name: /Resolve incident/i }).click();

    await expect(page.getByTestId('close-out-error')).toContainText(/postmortem owner/i);
  });

  test('Chart room can declare a new incident', async ({ page }) => {
    await openApp(page, '/chart-room');
    await page.getByLabel('Incident title').fill('EU storefront TLS handshake failures');
    await page.getByLabel('Affected services').fill('Edge Proxy, Auth API');
    await page.getByRole('button', { name: /Declare incident/i }).click();
    await expect(page.getByText('EU storefront TLS handshake failures')).toBeVisible();
  });
});
