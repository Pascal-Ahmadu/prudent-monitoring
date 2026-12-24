/**
 * Completes the sample data on a running deployment with the two things a SQL
 * seed cannot create: a file in R2 and a recommendation on an alert that only
 * exists once prices have been fetched.
 *
 *   npm run demo:live:remote               # the live Cloudflare deployment
 *   npm run demo:live                      # a local dev server on http://localhost:3000
 *   node scripts/live-demo-data.mjs --base https://other-host.example
 *
 * Run it after `db:seed` / `db:seed:remote`. It signs in as the seeded Prudent
 * analyst through the real login form, runs the risk check (which also refreshes
 * prices), attaches docs/samples/alpha-site-inspection-2026-12-20.pdf to Alpha's
 * published report, and records a recommendation on Meridian's open price alert.
 * Every step is idempotent: it looks before it writes, so running it twice adds
 * nothing. Uses the Playwright browser already installed for the e2e suite.
 */

import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const argBase = process.argv.indexOf('--base');
const BASE = (argBase >= 0 ? process.argv[argBase + 1] : process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const EMAIL = process.env.PRUDENT_EMAIL ?? 'analyst@prudent.test';
const PASSWORD = process.env.PRUDENT_PASSWORD ?? 'Prudent!2026';
const PDF = new URL('../docs/samples/alpha-site-inspection-2026-12-20.pdf', import.meta.url);
const FILE_NAME = 'alpha-site-inspection-2026-12-20.pdf';
const ALPHA_TXN = 'txn-1';
const ALPHA_PUBLISHED_REPORT = 'rpt-1';
const MERIDIAN = 'Meridian';
const MERIDIAN_TXN = 'txn-3';
const RECOMMENDATION =
  "Lithium's indicative price is below the projected selling price, on a simulated series rather than a live quote. Keep the planned sale on hold until Prudent has confirmed a firm offtaker price; Prudent will obtain two written quotes before the next milestone and revisit the margin with Meridian.";
const T = 90_000;

const log = (msg) => console.log(`[demo:live] ${msg}`);

async function signIn(page) {
  try {
    await page.goto(`${BASE}/login`, { timeout: T });
  } catch (e) {
    const first = String(e).split(/\r?\n/)[0];
    throw new Error(
      [`Could not open ${BASE}/login: ${first}`, '  For the live site run: npm run demo:live:remote', '  For a local run start the dev server first (npm run dev), then: npm run demo:live'].join('\n'),
      { cause: e },
    );
  }
  await page.getByLabel(/email/i).fill(EMAIL);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/prudent(\/|$)/, { timeout: T });
  log(`signed in as ${EMAIL} on ${BASE}`);
}

async function runRiskCheck(page) {
  await page.goto(`${BASE}/prudent`, { timeout: T });
  await page.getByRole('button', { name: 'Run risk check' }).click({ timeout: T });
  await page.getByRole('dialog').getByRole('button', { name: 'Run risk check' }).click();
  const toast = page.getByRole('status').filter({ hasText: /refreshed|No prices/ });
  await toast.waitFor({ timeout: T });
  log((await toast.textContent()).replace(/\s+/g, ' ').replace(/^Risk check complete/, 'risk check: '));
}

async function attachEvidence(page) {
  await page.goto(`${BASE}/prudent/transactions/${ALPHA_TXN}`, { timeout: T });
  await page.waitForSelector('table', { timeout: T });
  if ((await page.getByText(FILE_NAME).count()) > 0) {
    log('evidence already attached to the published Alpha report; skipped');
    return;
  }
  const res = await page.request.post(`${BASE}/prudent/transactions/${ALPHA_TXN}/evidence`, {
    timeout: T,
    multipart: { reportId: ALPHA_PUBLISHED_REPORT, file: { name: FILE_NAME, mimeType: 'application/pdf', buffer: readFileSync(PDF) } },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(`evidence upload failed: ${res.status()} ${body.message ?? ''}`);
  log(`evidence attached: ${body.evidence.id}`);
}

async function recommendOnMeridian(page) {
  // The transaction page lists every recommendation in full; the alerts table only counts them.
  await page.goto(`${BASE}/prudent/transactions/${MERIDIAN_TXN}`, { timeout: T });
  await page.waitForSelector('table', { timeout: T });
  if ((await page.getByText(/two written quotes/).count()) > 0) {
    log('Meridian already carries the recommendation; skipped');
    return;
  }
  await page.goto(`${BASE}/prudent/alerts?tab=open`, { timeout: T });
  await page.waitForSelector('table', { timeout: T });
  const row = page.locator('tbody tr').filter({ hasText: MERIDIAN }).first();
  if ((await row.count()) === 0) {
    log('no open Meridian alert (the simulated lithium price is within tolerance today); nothing to recommend on');
    return;
  }
  await row.getByRole('button', { name: /Recommend/ }).click({ timeout: T });
  await page.getByLabel('Recommendation').fill(RECOMMENDATION);
  await page.getByRole('dialog').getByRole('button', { name: 'Send to investor' }).click();
  await page.getByRole('status').filter({ hasText: /Recommendation sent/ }).waitFor({ timeout: T });
  log('recommendation recorded on the Meridian price alert');
}

const browser = await chromium.launch();
const page = await browser.newPage();
try {
  await signIn(page);
  await runRiskCheck(page);
  await attachEvidence(page);
  await recommendOnMeridian(page);
  log('done');
} catch (e) {
  console.error(`[demo:live] ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
