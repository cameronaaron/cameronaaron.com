#!/usr/bin/env node
/**
 * Reads the pages the live site is serving and checks that each one carries
 * its Content-Security-Policy, with every inline script the site ships
 * covered by a hash.
 *
 * Why this exists when the pre-push gate already checks /out: the pages that
 * reach visitors are not built on this machine. Cloudflare Pages builds each
 * push itself, with its own build command. For a day the policy stamp was a
 * second step of the `build` script, Pages ran `next build` without it, and
 * the site was live with no page policy while every local check was green.
 * The stamp now runs inside `next build` (next.config.mjs `adapterPath`), and
 * this is the instrument that would have shown the gap: it looks at the wire,
 * not at the source that was supposed to produce it.
 *
 * Run it by hand after a deploy that touches the build or the policy:
 * `pnpm run check:csp` (an origin may be given, for example a pages.dev
 * deployment URL).
 *
 * One script on the live domain is deliberately left out of the count. With
 * Bot Fight Mode on, Cloudflare appends an inline bootstrap
 * (`window.__CF$cv$params=…`) to every page at the edge. Its text changes per
 * request, no hash can allow it, and the browser refuses it; the site does
 * not use it. The check reports how many pages carried one, so the note stays
 * true if the zone setting changes.
 */
import { readFileSync } from 'node:fs';
import { policyProblems } from '../generate/generate-content-security-policy.mjs';

const SCRIPT_ELEMENT = /<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi;
const EDGE_BOOTSTRAP_MARK = 'window.__CF$cv$params=';

/** `html` without the inline bootstrap Cloudflare appends at the edge. */
export function withoutEdgeBootstrap(html) {
  return html.replace(SCRIPT_ELEMENT, (element, body) => (body.startsWith(EDGE_BOOTSTRAP_MARK) ? '' : element));
}

/** Problems with the policy on a page as served; empty when it is covered. */
export function servedPolicyProblems(html) {
  return policyProblems(withoutEdgeBootstrap(html));
}

/** Every page URL a sitemap lists. */
export function sitemapUrls(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1]);
}

/** The canonical origin, read from the one file allowed to spell it out. */
function siteOrigin() {
  const source = readFileSync(new URL('../../src/data/site.ts', import.meta.url), 'utf8');
  const origin = /SITE_URL = '([^']+)'/.exec(source)?.[1];
  if (!origin) throw new Error('could not read SITE_URL from src/data/site.ts');
  return origin;
}

async function fetchText(url) {
  // A plain browser User-Agent: the zone answers a bare client with a challenge.
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });
  return { status: response.status, body: await response.text() };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const canonical = siteOrigin();
  const origin = (process.argv[2] ?? canonical).replace(/\/$/, '');

  const sitemap = await fetchText(`${origin}/sitemap.xml`);
  const paths = sitemapUrls(sitemap.body).map((url) => url.replace(canonical, '') || '/');
  if (sitemap.status !== 200 || paths.length === 0) {
    console.error(`✗ ${origin}/sitemap.xml answered ${sitemap.status} with ${paths.length} page(s); nothing to check.`);
    process.exit(2);
  }
  // The not-found page is served for any unknown path and is not in the sitemap.
  paths.push('/a-page-that-does-not-exist');

  let failed = 0;
  let bootstraps = 0;
  console.log(origin);
  for (const path of paths) {
    const { status, body } = await fetchText(`${origin}${path}`);
    const problems = servedPolicyProblems(body);
    if (body.includes(EDGE_BOOTSTRAP_MARK)) bootstraps += 1;
    if (problems.length > 0) failed += 1;
    console.log(`  ${problems.length > 0 ? '✗' : '✓'} ${path} (${status})${problems.length > 0 ? `: ${problems.join('; ')}` : ''}`);
  }

  if (bootstraps > 0) {
    console.log(
      `  note: ${bootstraps} page(s) carried Cloudflare's edge bootstrap, which the policy refuses (Bot Fight Mode is on for the zone).`,
    );
  }
  if (failed > 0) {
    console.error(`✗ ${failed} of ${paths.length} served page(s) are not covered by their policy.`);
    process.exit(1);
  }
  console.log(`✓ All ${paths.length} served page(s) carry a policy that covers their scripts.`);
}
