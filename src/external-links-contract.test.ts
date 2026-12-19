/**
 * External links contract.
 *
 * 2026-07: a reader reported the Delta Epsilon Tau International Honor
 * Society link went to a dead page. Auditing every external URL referenced
 * from src/data found four dead links total (Delta Epsilon Tau's own domain
 * had lapsed; Connecticut College's Ammerman Center sub-page was removed in
 * a site restructure — one of its two occurrences silently survived an
 * earlier "replace all" edit, caught only by re-running the checker script
 * rather than trusting the edit's own success claim; CIHE rebranded to
 * NECHE and the old accreditor domain now 404s; a defunct 2020 COVID
 * project's site went fully dark, fixed to a Wayback Machine capture) —
 * with nothing watching for any of it.
 *
 * This is the fast, OFFLINE half of the fix (runs in the mandatory
 * pre-commit gate): it reads the checked-in ledger
 * (scripts/checks/external-links-ledger.json) and fails on any entry marked dead,
 * any URL in src/data missing from the ledger (a new link added without
 * running the checker), any ledger entry for a URL no longer referenced
 * anywhere (self-cleaning, same policy as every allowlist in this repo),
 * and any ledger entry old enough that its liveness can no longer be
 * trusted. It never touches the network itself.
 *
 * The slow, NETWORKED half is scripts/checks/check-external-links.mjs
 * (`pnpm run check:links`) — run it periodically to refresh the ledger.
 * Third-party sites are far less reliable than the npm/GitHub APIs the
 * dependency-freshness contracts hit, so unlike those, this doesn't run on
 * every commit; it runs on a ledger cadence instead. Bot-blocking platforms
 * (LinkedIn, ResearchGate, Facebook, Medium, dutchie.com, arXiv/DOI
 * redirect targets) are classified 'blocked', not 'dead' — a non-200 there
 * doesn't fail the gate, but IS worth an occasional human glance.
 *
 * 2026-08 adds a third non-dead status, 'unverifiable': the checking
 * machine's ISP was intercepting kulturecity.org's TLS connection, which
 * the checker had reported as a dead link on a site that was fine. Those
 * entries keep their ORIGINAL lastChecked, so the staleness gate below
 * still expires them and forces a re-check from a clean network — the
 * escape hatch cannot accumulate. Every one must carry a 'note' explaining
 * what interfered.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { detectSoftNotFound } from '../scripts/checks/soft-not-found.mjs';

const ROOT = resolve(process.cwd());
const DATA_DIR = join(ROOT, 'src', 'data');
// Lives next to the generator script, not in src/data/ — that directory's
// hygiene contract requires every file be hand-written camelCase .ts
// source, and this is a generated JSON artifact.
const LEDGER_PATH = join(ROOT, 'scripts', 'checks', 'external-links-ledger.json');

const URL_PATTERN = /https?:\/\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+/g;
const MAX_LEDGER_AGE_DAYS = 45;

interface LedgerEntry {
  status: 'live' | 'blocked' | 'dead' | 'unverifiable';
  httpCode: number;
  lastChecked: string;
  files: string[];
  /** Required on 'unverifiable' entries: what interfered with the check. */
  note?: string;
}

function extractExternalUrls(): Map<string, Set<string>> {
  const urls = new Map<string, Set<string>>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name) || entry.name.includes('.test.')) continue;

      const text = readFileSync(full, 'utf8');
      for (const match of text.matchAll(URL_PATTERN)) {
        const url = match[0].replace(/[.,;'"`)]+$/, '');
        if (url.includes('cameronaaron.com')) continue;
        // URL_PATTERN stops at '{', so a template literal like `https://x/${y}`
        // matches as 'https://x/$' — the '${' test alone never sees it.
        if (url.endsWith('$') || url.includes('${') || url.includes('localhost') || url.includes('127.0.0.1')) continue;
        if (url.includes('schema.org') || url.includes('w3.org')) continue;

        const rel = full.replace(`${ROOT}/`, '');
        if (!urls.has(url)) urls.set(url, new Set());
        urls.get(url)!.add(rel);
      }
    }
  };
  walk(DATA_DIR);
  return urls;
}

describe('external-links-contract — every external URL is verified live', () => {
  const liveUrls = extractExternalUrls();
  const ledger = JSON.parse(readFileSync(LEDGER_PATH, 'utf8')) as Record<string, LedgerEntry>;

  it('the ledger has an entry for every external URL currently referenced from src/data', () => {
    const missing = [...liveUrls.keys()].filter((url) => !(url in ledger));
    expect(
      missing,
      `${missing.length} URL(s) added without running the link checker — run "pnpm run check:links":\n${missing.map((u) => `  ${u}`).join('\n')}`,
    ).toEqual([]);
  });

  it('no ledger entry is orphaned — every entry still corresponds to a real reference', () => {
    // Same self-cleaning policy as every allowlist in this repo: a stale
    // entry for a URL nobody references anymore is dead weight that should
    // be deleted, not left to rot.
    const orphaned = Object.keys(ledger).filter((url) => !liveUrls.has(url));
    expect(
      orphaned,
      `${orphaned.length} ledger entr(y/ies) reference a URL no longer used anywhere — re-run "pnpm run check:links" to prune:\n${orphaned.map((u) => `  ${u}`).join('\n')}`,
    ).toEqual([]);
  });

  it('no external URL is marked dead', () => {
    const dead = Object.entries(ledger)
      .filter(([, entry]) => entry.status === 'dead')
      .map(([url, entry]) => `  ${url}  (${entry.httpCode})\n    in: ${entry.files.join(', ')}`);

    expect(
      dead,
      `${dead.length} dead external link(s) — fix the URL in its source file, then re-run "pnpm run check:links":\n${dead.join('\n')}`,
    ).toEqual([]);
  });

  it("every 'unverifiable' entry explains what interfered and keeps an unrefreshed lastChecked", () => {
    // The escape hatch for ISP/TLS interference must expire: if the checker
    // stamped these with a fresh lastChecked they'd never be re-verified,
    // and a genuinely dead link could hide behind a transport error forever.
    const now = Date.now();
    const undocumented = Object.entries(ledger)
      .filter(([, entry]) => entry.status === 'unverifiable')
      .filter(([, entry]) => {
        const ageDays = (now - new Date(entry.lastChecked).getTime()) / 86_400_000;
        return !entry.note?.trim() || ageDays < 1;
      })
      .map(([url, entry]) => `  ${url} (note: ${entry.note ?? 'none'}, lastChecked ${entry.lastChecked})`);

    expect(
      undocumented,
      `${undocumented.length} 'unverifiable' entr(y/ies) lack a note or carry a refreshed lastChecked — see scripts/checks/check-external-links.mjs resolveEntry():\n${undocumented.join('\n')}`,
    ).toEqual([]);
  });

  it(`every ledger entry was verified within the last ${MAX_LEDGER_AGE_DAYS} days`, () => {
    const now = Date.now();
    const stale = Object.entries(ledger)
      .filter(([, entry]) => {
        const ageDays = (now - new Date(entry.lastChecked).getTime()) / 86_400_000;
        return ageDays > MAX_LEDGER_AGE_DAYS;
      })
      .map(([url, entry]) => `  ${url} (last checked ${entry.lastChecked})`);

    expect(
      stale,
      `${stale.length} link(s) haven't been re-verified in ${MAX_LEDGER_AGE_DAYS}+ days — run "pnpm run check:links" to refresh:\n${stale.join('\n')}`,
    ).toEqual([]);
  });

  it('every URL in src/data uses https, never http', () => {
    const insecure = [...liveUrls.keys()].filter((url) => url.startsWith('http://'));
    expect(
      insecure,
      `http:// URL(s) — use https:// (verify the host supports it first):\n${insecure.map((u) => `  ${u}`).join('\n')}`,
    ).toEqual([]);
  });
});

describe('external-links-contract — a 200 is not proof a page exists (soft 404)', () => {
  // 2026-10: LinkedIn re-slugged three essays and served the old URLs as
  // HTTP 200 + "We can't find the page". The ledger called them live.
  const linkedInNotFound =
    '<html><head><script>var x="We can’t find the page you’re looking for"</script></head>' +
    '<body><main><h1>We can’t find the page you’re looking for.</h1></main></body></html>';
  const linkedInArticle = '<html><body><h1>Differences in Standard Japanese and Tohoku Dialects</h1></body></html>';

  it("flags LinkedIn's not-found page served with a 200", () => {
    expect(detectSoftNotFound('www.linkedin.com', linkedInNotFound)).not.toBeNull();
  });

  it('passes a real LinkedIn article', () => {
    expect(detectSoftNotFound('www.linkedin.com', linkedInArticle)).toBeNull();
  });

  it('ignores a signature phrase that exists only inside a script', () => {
    const bundleOnly = '<html><head><script>var x="We can’t find the page you’re looking for"</script></head><body>Essay</body></html>';
    expect(detectSoftNotFound('www.linkedin.com', bundleOnly)).toBeNull();
  });

  it('never applies one host’s signature to another host', () => {
    // Parchment renders a live credential while its bundle contains "no longer
    // available"; a generic phrase list misreported it dead.
    expect(detectSoftNotFound('www.parchment.com', linkedInNotFound)).toBeNull();
    expect(detectSoftNotFound('notlinkedin.com', linkedInNotFound)).toBeNull();
  });

  it('the networked checker actually consults the detector before recording "live"', () => {
    const checker = readFileSync(join(ROOT, 'scripts', 'checks', 'check-external-links.mjs'), 'utf8');
    expect(checker).toMatch(/import \{[^}]*detectSoftNotFound[^}]*\} from '\.\/soft-not-found\.mjs'/);
    expect(checker).toMatch(/detectSoftNotFound\(finalHostname, await response\.text\(\)\)/);
  });
});

/**
 * A networked check that sends a stale browser User-Agent gets refused by
 * WAFs and reports a live site dead: check-external-links.mjs sent Chrome
 * 126 and recorded three live sites dead on 2026-12-18, while two other
 * scripts carried their own, different copies. Every script now imports
 * the one string in browser-user-agent.mjs, kept at a current Chrome.
 */
describe('networked checks send one, current, browser User-Agent', () => {
  const SCRIPTS_DIR = join(ROOT, 'scripts');
  const SHARED = join(SCRIPTS_DIR, 'checks', 'browser-user-agent.mjs');
  const INLINE_CHROME_UA = /Chrome\/\d{2,3}\.\d/;

  function listScripts(dir: string): string[] {
    const files: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) files.push(...listScripts(full));
      else if (/\.(mjs|js|cjs|ts)$/.test(entry.name)) files.push(full);
    }
    return files;
  }

  it('no script writes its own Chrome User-Agent', () => {
    const offenders = listScripts(SCRIPTS_DIR).filter(
      (file) => file !== SHARED && INLINE_CHROME_UA.test(readFileSync(file, 'utf8')),
    );
    expect(offenders.map((file) => file.replace(`${ROOT}/`, ''))).toEqual([]);
  });

  it('the shared User-Agent names a Chrome release no older than 143', () => {
    const shared = readFileSync(SHARED, 'utf8');
    const major = Number(/Chrome\/(\d+)\./.exec(shared)?.[1]);
    expect(major).toBeGreaterThanOrEqual(143);
  });

  it('the link checker treats a 429 as unverifiable, never dead, except on bot-blocking hosts', () => {
    const checker = readFileSync(join(SCRIPTS_DIR, 'checks', 'check-external-links.mjs'), 'utf8');
    expect(checker).toMatch(/import \{ BROWSER_USER_AGENT \} from '\.\/browser-user-agent\.mjs'/);
    expect(checker).toMatch(/response\.status === RATE_LIMITED && !isBotBlockingHost\(finalHostname\)/);
    expect(checker).toMatch(/const RATE_LIMITED = 429;/);
  });
});
