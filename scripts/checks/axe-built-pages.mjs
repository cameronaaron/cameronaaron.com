#!/usr/bin/env node
// Runs axe (the engine behind Lighthouse's accessibility score) against every
// page in /out, at three phone widths, a tablet and a desktop, and fails on any WCAG 2.x
// A/AA violation.
//
// Why it exists: CI's Lighthouse jobs were the only thing that ran axe against
// the built site, and nothing before the push did. Twice that let a defect out:
// framer-motion 15 left 183 elements nearly transparent (2026-12-05, score
// 0.97), then removing framer-motion made the testimonial cards visible to axe
// for the first time and their 18px-tall links failed `target-size` (same day,
// same score). Both passed every local gate. This is that check, moved left.
//
// Reduced motion is emulated so every element is in its final state, not
// partway through a scroll entrance, and axe reads what a visitor ends up
// with. Served from /out by a plain file server: axe needs the markup and the
// CSS, not Pages' headers.
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import axe from 'axe-core';
import { chromium } from 'playwright';

const AXE_SOURCE = axe.source;
const OUT = resolve('out');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// Several widths, because layout rules are width rules: the 18px testimonial
// links failed `target-size` only at 412px, where their text wraps so the
// links sit 22.6px apart; at 360px and 390px they passed. 412x823 at 1.75x is
// the phone Lighthouse emulates, so CI's failure reproduces here.
const PHONE = { isMobile: true, hasTouch: true, deviceScaleFactor: 1.75 };
const VIEWPORTS = [
  { name: '360px', viewport: { width: 360, height: 740 }, ...PHONE },
  { name: '390px', viewport: { width: 390, height: 844 }, ...PHONE },
  { name: '412px', viewport: { width: 412, height: 823 }, ...PHONE },
  { name: '768px', viewport: { width: 768, height: 1024 }, hasTouch: true },
  { name: '1350px', viewport: { width: 1350, height: 940 } },
];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.pdf': 'application/pdf',
};

/** The file /out serves for a URL path, the way Pages resolves it. */
export function fileForPath(root, urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = resolve(root, `.${clean}`);
  if (candidate !== root && !candidate.startsWith(root + sep)) return null;
  for (const path of [candidate, `${candidate}.html`, join(candidate, 'index.html')]) {
    if (existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

/** Every page in /out as the URL path a visitor would use. */
export function pagePaths(root) {
  return readdirSync(root)
    .filter((name) => name.endsWith('.html'))
    .sort()
    .map((name) => (name === 'index.html' ? '/' : `/${name.slice(0, -'.html'.length)}`));
}

/** One line per violating element, for the report. */
export function describeViolations(violations) {
  const lines = [];
  for (const violation of violations) {
    for (const node of violation.nodes) {
      lines.push(`${violation.id} (${violation.impact}): ${node.target.join(' ')} — ${node.failureSummary.replace(/\s+/g, ' ').trim()}`);
    }
  }
  return lines;
}

async function main() {
  if (!existsSync(OUT)) {
    console.error('✗ out/ not found. Run `pnpm run build` first.');
    process.exit(1);
  }
  const server = createServer((request, response) => {
    const file = fileForPath(OUT, request.url ?? '/');
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;

  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome' });
  } catch {
    browser = await chromium.launch();
  }

  const failures = [];
  let checked = 0;
  try {
    for (const setup of VIEWPORTS) {
      // bypassCSP: the page's own policy (rightly) refuses an injected script.
      const context = await browser.newContext({ ...setup, reducedMotion: 'reduce', bypassCSP: true });
      for (const path of pagePaths(OUT)) {
        const page = await context.newPage();
        await page.goto(`${base}${path}`, { waitUntil: 'load' });
        await page.addScriptTag({ content: AXE_SOURCE });
        const violations = await page.evaluate(
          (tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })
            .then((result) => result.violations),
          TAGS,
        );
        for (const line of describeViolations(violations)) failures.push(`${path} @ ${setup.name}: ${line}`);
        checked += 1;
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length > 0) {
    console.error(`✗ axe found ${failures.length} accessibility violation(s) in the built pages:\n`);
    for (const failure of failures) console.error(`  - ${failure}`);
    console.error('\nCI\'s Lighthouse accessibility assertion (minScore 1) fails on these too. Fix the source.');
    process.exit(1);
  }
  console.log(`✓ axe: no WCAG 2.x A/AA violations on ${checked} page renders (${VIEWPORTS.map((v) => v.name).join(', ')}).`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
