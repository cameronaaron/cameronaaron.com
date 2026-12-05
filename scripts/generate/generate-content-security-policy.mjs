#!/usr/bin/env node
/**
 * Stamps a per-page Content-Security-Policy into every HTML file of the
 * static export. It is a Next.js build adapter: next.config.mjs names this
 * file as `adapterPath`, and `next build` calls `onBuildComplete` below once
 * the export has been written to /out.
 *
 * Why inside `next build` and not a second step of the `build` script: for a
 * day it was `next build && node <this file>`, and the live site shipped with
 * no page policy at all. Cloudflare Pages builds this project with its own
 * command, `next build`, so the second step never ran there, while every
 * local gate (which runs the `build` script) was green. Hooking the build
 * itself means there is no way to produce /out without the stamp.
 *
 * Why a build step and not a line in public/_headers:
 *
 * A static export has no server to mint a nonce per request, so the only way
 * to allow the page's own inline scripts without `'unsafe-inline'` is to list
 * the SHA-256 of each one. The home page carries ~80 of them (React's flight
 * payload arrives as `self.__next_f.push(...)` chunks) and they differ on
 * every page and every build. Cloudflare Pages caps a `_headers` line at 2,000
 * characters; 80 hashes are ~4,200. So the hash list travels in the document,
 * as `<meta http-equiv="Content-Security-Policy">`, where there is no limit
 * and it can never drift from the scripts it describes.
 *
 * A meta policy cannot carry `frame-ancestors`, so that directive (with
 * `base-uri`, `form-action` and `object-src`) is sent as a response header
 * from public/_headers. Two policies intersect: a request must satisfy both.
 * The header policy therefore names no `default-src`/`script-src`, or its
 * hash-less fallback would block every inline script the meta allows.
 *
 * What the policy cannot cover from here: with Bot Fight Mode on, Cloudflare
 * appends an inline bootstrap (`window.__CF$cv$params=…`) to every page at the
 * edge, after this has run. Its text changes per request, so no hash can
 * allow it and the browser refuses it. Nothing on the site depends on that
 * script; the refusal shows as one console message per page until Bot Fight
 * Mode is turned off for the zone. `Cache-Control: no-transform` would stop
 * the injection too, but it also disables compression (see public/_headers).
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Script types the browser never executes and CSP never checks: hashing them
 * would spend ~50 bytes per page on a rule that cannot fire.
 */
const DATA_BLOCK_TYPES = new Set(['application/ld+json', 'application/json']);

const SCRIPT_ELEMENT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const POLICY_META = /<meta\s+http-equiv="Content-Security-Policy"[^>]*>/gi;
const CHARSET_META = /<meta\s+charset=["']?utf-8["']?\s*\/?>/i;
const HEAD_OPEN = /<head\b[^>]*>/i;
const INLINE_HANDLER = /<[a-z][^>]*\son[a-z]+\s*=/i;

/**
 * Everything the pages load, by kind. Each entry that is not `'self'` says
 * what needs it, so a future tightening knows what it would break.
 */
export const FETCH_DIRECTIVES = [
  ["default-src", ["'self'"]],
  // Hashes are appended per page. The one remote host is Cloudflare Web
  // Analytics, whose beacon the edge adds to each page.
  ["script-src", ["'self'", 'https://static.cloudflareinsights.com']],
  // Components write `style=""` attributes into the server markup (225 on
  // the home page, 2026-12: the card spotlights, skill-bar widths and
  // stagger delays); those cannot be hashed away.
  ["style-src", ["'self'", "'unsafe-inline'"]],
  // data: covers the SVG backgrounds in globals.css.
  ["img-src", ["'self'", 'data:']],
  ["font-src", ["'self'"]],
  // The analytics beacon reports to the same origin (/cdn-cgi/rum) or, when
  // that path is unavailable, to cloudflareinsights.com.
  ["connect-src", ["'self'", 'https://cloudflareinsights.com']],
  // The capstone playlist on /bridging-transitions, mounted on click.
  ["frame-src", ['https://www.youtube-nocookie.com']],
  ["worker-src", ["'self'"]],
  ["manifest-src", ["'self'"]],
  ["media-src", ["'self'"]],
  ["object-src", ["'none'"]],
  ["base-uri", ["'self'"]],
  ["form-action", ["'self'"]],
];

function attribute(attributes, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attributes);
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
}

/** Remove script elements so the remaining markup can be scanned for attributes. */
function withoutScripts(html) {
  return html.replace(SCRIPT_ELEMENT, '');
}

/**
 * The CSP hash source for each inline script the browser will check, in
 * document order, without duplicates.
 */
export function inlineScriptHashes(html) {
  const hashes = new Set();
  for (const [, attributes, body] of html.matchAll(SCRIPT_ELEMENT)) {
    if (attribute(attributes, 'src') !== undefined) continue;
    if (body === '') continue;
    const type = (attribute(attributes, 'type') ?? '').trim().toLowerCase();
    if (DATA_BLOCK_TYPES.has(type)) continue;
    hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
  }
  return [...hashes];
}

/** The full policy string for a page whose inline scripts hash to `hashes`. */
export function buildPolicy(hashes) {
  return FETCH_DIRECTIVES.map(([name, sources]) =>
    name === 'script-src' ? [name, ...sources, ...hashes].join(' ') : [name, ...sources].join(' '),
  ).join('; ');
}

/**
 * Return `html` with its policy meta in place: after the charset declaration
 * (which must stay inside the first 1,024 bytes) and before the first script.
 * Running it twice gives the same bytes as running it once.
 */
export function injectPolicy(html) {
  const clean = html.replace(POLICY_META, '');

  if (INLINE_HANDLER.test(withoutScripts(clean))) {
    throw new Error('page has an inline event handler (on…="…"); the policy would block it — attach the listener from a script file instead');
  }

  const meta = `<meta http-equiv="Content-Security-Policy" content="${buildPolicy(inlineScriptHashes(clean))}">`;
  const anchor = CHARSET_META.exec(clean) ?? HEAD_OPEN.exec(clean);
  if (!anchor) throw new Error('page has no <head>; cannot place the policy');

  const insertAt = anchor.index + anchor[0].length;
  const firstScript = clean.search(/<script\b/i);
  if (firstScript !== -1 && firstScript < insertAt) {
    throw new Error('a script precedes the policy position; a meta policy only governs what follows it');
  }
  return clean.slice(0, insertAt) + meta + clean.slice(insertAt);
}

/**
 * Problems with the policy a built page actually carries. Empty when the page
 * is covered. This is the post-build check: it reads the artifact, so it
 * catches a build that skipped the injection or a later step that edited a
 * script after its hash was taken.
 */
export function policyProblems(html) {
  const metas = html.match(POLICY_META) ?? [];
  if (metas.length !== 1) return [`expected exactly one Content-Security-Policy meta, found ${metas.length}`];

  const problems = [];
  const policy = attribute(metas[0], 'content') ?? '';
  const firstScript = html.search(/<script\b/i);
  if (firstScript !== -1 && firstScript < html.indexOf(metas[0])) {
    problems.push('a script precedes the Content-Security-Policy meta');
  }
  if (/script-src[^;]*'unsafe-inline'/.test(policy)) problems.push("script-src allows 'unsafe-inline'");
  if (/script-src[^;]*'unsafe-eval'/.test(policy)) problems.push("script-src allows 'unsafe-eval'");
  const missing = inlineScriptHashes(html).filter((hash) => !policy.includes(hash));
  if (missing.length > 0) problems.push(`${missing.length} inline script(s) are not covered by a hash`);
  return problems;
}

/** Every .html file under `directory`, recursively. */
export function htmlFilesUnder(directory) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...htmlFilesUnder(path));
    else if (entry.name.endsWith('.html')) found.push(path);
  }
  return found;
}

/** Stamp every page under `outDir`; returns one summary line per file. */
export function stampDirectory(outDir) {
  if (!existsSync(outDir)) throw new Error(`${outDir} does not exist; run next build first`);
  const lines = [];
  for (const file of htmlFilesUnder(outDir)) {
    const html = readFileSync(file, 'utf8');
    let stamped;
    try {
      stamped = injectPolicy(html);
    } catch (error) {
      throw new Error(`${relative(outDir, file)}: ${error.message}`, { cause: error });
    }
    writeFileSync(file, stamped);
    lines.push(`${relative(outDir, file)}: ${inlineScriptHashes(stamped).length} inline script hash(es)`);
  }
  return lines;
}

/**
 * The adapter Next.js loads through `adapterPath`. `next build` awaits
 * `onBuildComplete` after writing the export, and a throw here fails the
 * build, so a page the policy cannot cover never reaches a deploy.
 */
const contentSecurityPolicyAdapter = {
  name: 'content-security-policy',
  onBuildComplete({ projectDir }) {
    const lines = stampDirectory(join(projectDir, 'out'));
    console.log(`Content-Security-Policy stamped into ${lines.length} page(s):`);
    for (const line of lines) console.log(`  ${line}`);
  },
};

export default contentSecurityPolicyAdapter;
