#!/usr/bin/env node
// Opens every credential link that claims to be the credential's own record
// and confirms the credential ID is on it, then writes what it found to
// credential-links-ledger.json for credential-links-contract to pin.
//
// Why: a live link is not a right link. The ACLS and PALS links each opened
// the other's American Heart Association eCard until 2026-12-05. Both URLs
// answered 200, so the external-links ledger called them live, and the card
// numbers beside them were right; only reading the card behind each link
// shows the swap. This reads it: PDFs as text (pdftotext), pages in a real
// browser (system Chrome), because the state EMS registry and Coursera only
// render their records with JavaScript.
//
// Networked and run by hand after a credential link or ID changes, like
// check:links; the contract that reads the ledger is offline.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { evidenceFor, recordLinks } from './credential-link-records.mjs';

const ROOT = resolve(import.meta.dirname, '..', '..');
const LEDGER = join(import.meta.dirname, 'credential-links-ledger.json');
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const { certifications } = await import(join(ROOT, 'src/data/certifications.ts'));
const { additionalCredentials, academicVerificationResources } = await import(join(ROOT, 'src/data/additionalCredentials.ts'));
const records = recordLinks({ certifications, additionalCredentials, academicVerificationResources });

async function pdfText(url) {
  const response = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  return execFileSync('pdftotext', ['-layout', '-', '-'], { input: bytes, encoding: 'utf8' });
}

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ userAgent: USER_AGENT });

async function pageText(url) {
  const page = await context.newPage();
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    if (response && response.status() >= 400) throw new Error(`HTTP ${response.status()}`);
    await page.waitForTimeout(5_000); // records that render with JavaScript
    return await page.evaluate(() => document.body.innerText);
  } finally {
    await page.close();
  }
}

const ledger = {};
let missing = 0;
for (const record of records) {
  let text = '';
  let error = null;
  try {
    const head = await fetch(record.url, { method: 'HEAD', headers: { 'user-agent': USER_AGENT } }).catch(() => null);
    const isPdf = /pdf/i.test(head?.headers.get('content-type') ?? '') || /getfullpdf|\.pdf(\?|$)/i.test(record.url);
    text = isPdf ? await pdfText(record.url) : await pageText(record.url);
  } catch (caught) {
    error = caught.message.split('\n')[0];
  }
  const evidence = error ? null : evidenceFor(record, text);
  if (!evidence) missing += 1;
  ledger[record.id] = { name: record.name, url: record.url, evidence, checkedAt: new Date().toISOString() };
  console.log(`${evidence ? '✓' : '✗'} ${record.name} (${record.id}) — ${evidence ? `ID found in the ${evidence}` : error ?? 'ID not on the page it opens'}`);
}
await browser.close();

writeFileSync(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
console.log(`\nWrote ${Object.keys(ledger).length} entries to ${LEDGER}.`);
if (missing > 0) {
  console.error(`✗ ${missing} record link(s) do not show their credential. Fix the link, or mark it 'lookup' or 'issuer' if it is not a record.`);
  process.exit(1);
}
