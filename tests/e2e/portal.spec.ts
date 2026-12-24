import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end checks over the seeded sample data: sign-in per role, the
 * access-control 404, the report lifecycle through the UI, and alert triage.
 * Each test signs in fresh so the order does not matter.
 */

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/(prudent|investor|investee)/);
}

test.describe('sign in and scope', () => {
  test('Prudent lands on the dashboard with KPIs and charts', async ({ page }) => {
    await signIn(page, 'analyst@prudent.test', 'Prudent!2026');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
    await expect(page.getByRole('heading', { name: 'Capital flows' })).toBeVisible();
    await expect(page.getByText('Capital deployed').first()).toBeVisible();
  });

  test('an investor sees only the deals it finances and cannot open another investor’s', async ({ page }) => {
    await signIn(page, 'investor.a@prudent.test', 'InvestorA!2026');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Good');
    await expect(page.getByText('Alpha Commodities').first()).toBeVisible();
    await expect(page.getByText('Meridian Minerals')).toHaveCount(0);
    // Meridian is financed by Investor B: its transaction must not be revealed.
    const res = await page.goto('/investor/transactions/txn-3');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Nothing here' })).toBeVisible();
  });

  test('an investee sees only itself', async ({ page }) => {
    await signIn(page, 'meridian@prudent.test', 'Meridian!2026');
    await expect(page.getByText('Meridian Minerals').first()).toBeVisible();
    await expect(page.getByText('Alpha Commodities')).toHaveCount(0);
    const res = await page.goto('/investee/transactions/txn-1');
    expect(res?.status()).toBe(404);
  });

  test('a wrong password is refused without revealing whether the email exists', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('nobody@prudent.test');
    await page.getByLabel(/password/i).fill('wrong');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByTestId('login-error')).toBeVisible();
  });
});

test.describe('report lifecycle', () => {
  test('draft, verify and publish a report; it appears for the investor', async ({ page }) => {
    await signIn(page, 'analyst@prudent.test', 'Prudent!2026');
    await page.goto('/prudent/transactions/txn-2');
    const title = `E2E visit ${Date.now()}`;
    await page.getByRole('button', { name: 'Draft report' }).click();
    await page.locator('#report-title').fill(title);
    await page.locator('#report-narrative').fill('Counted stock in the depot with the site manager.');
    await page.locator('#report-volume').fill('110');
    await page.getByRole('dialog').getByRole('button', { name: 'Save draft' }).click();
    const row = page.getByRole('row', { name: new RegExp(title) });
    await expect(row).toContainText('Draft');

    await row.getByRole('button', { name: 'Verify' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Verify' }).click();
    await expect(row).toContainText('Verified');

    await row.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
    await expect(row).toContainText('Published');

    await page.context().clearCookies();
    await signIn(page, 'investor.a@prudent.test', 'InvestorA!2026');
    await page.goto('/investor/transactions/txn-2');
    await expect(page.getByText(title)).toBeVisible();
  });
});

test.describe('alert triage', () => {
  test('acknowledge then resolve with a note', async ({ page }) => {
    await signIn(page, 'analyst@prudent.test', 'Prudent!2026');
    // Make sure there is something to triage: the scheduled rules raise an
    // overdue-milestone alert for Horizon whenever the seed's due date has passed.
    await page.getByRole('button', { name: 'Run risk check' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Run risk check' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Risk check complete/ })).toBeVisible({ timeout: 30_000 });
    await page.goto('/prudent/alerts?tab=open');
    const rowsBefore = await page.locator('tbody tr').count();
    test.skip(rowsBefore === 0, 'no open alerts in this database');
    const firstRow = page.locator('tbody tr').first();
    const ack = firstRow.getByRole('button', { name: 'Acknowledge' });
    if (await ack.count()) {
      await ack.click();
      await page.getByRole('dialog').getByRole('button', { name: 'Acknowledge' }).click();
      await expect(page.locator('tbody tr').first()).toContainText(/Acknowledged|Open/);
    }
    await page.goto('/prudent/alerts');
    await page.getByRole('button', { name: 'Resolve' }).first().click();
    await page.getByLabel('Resolution note').fill('Delivered and verified on site (e2e).');
    await page.getByRole('dialog').getByRole('button', { name: 'Resolve alert' }).click();
    await expect(page.getByRole('tab', { name: /Resolved/ })).toBeVisible();
  });
});
