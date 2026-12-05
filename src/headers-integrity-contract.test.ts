/**
 * Headers integrity contract.
 *
 * public/_headers is production security and caching policy for the whole
 * site — Cloudflare Pages applies it verbatim, and nothing else reviews it.
 * A well-meaning edit could drop HSTS or make the service worker cacheable
 * (breaking every future SW update) with zero test failures. Same policy as
 * config-integrity: pin the load-bearing lines.
 *
 * Also verifies every preload `Link:` header points at a file that actually
 * exists in public/ — a renamed hero image would otherwise silently turn the
 * LCP preload into a 404 on every page load.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(process.cwd());
const HEADERS = readFileSync(join(ROOT, 'public', '_headers'), 'utf8');

/** Return the indented header lines under an exact path rule. */
function blockFor(pathRule: string): string {
  const lines = HEADERS.split('\n');
  const start = lines.findIndex((line) => line.trim() === pathRule);
  if (start === -1) return '';
  const block: string[] = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^\s+\S/.test(lines[i])) block.push(lines[i].trim());
    else if (lines[i].trim() !== '' && !lines[i].startsWith('#')) break;
  }
  return block.join('\n');
}

describe('headers-integrity-contract — security headers on every page', () => {
  const site = blockFor('/*');

  it('the /* block exists', () => {
    expect(site, 'public/_headers must have a /* block carrying the security headers').not.toBe('');
  });

  it('pins the security header set', () => {
    expect(site).toContain('X-Frame-Options: DENY');
    expect(site).toContain('X-Content-Type-Options: nosniff');
    expect(site).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(site).toMatch(/Strict-Transport-Security: max-age=\d{7,}; includeSubDomains; preload/);
    expect(site).toContain('Cross-Origin-Opener-Policy: same-origin');
    expect(site).toContain('Cross-Origin-Embedder-Policy: require-corp');
    expect(site).toMatch(/Permissions-Policy: .*camera=\(\)/);
  });

  it('sends the half of the Content-Security-Policy that a <meta> cannot carry', () => {
    // The script/style half is stamped into each page at build time
    // (content-security-policy-contract). frame-ancestors is ignored in a
    // meta policy, so it has to be a header.
    expect(site).toMatch(/Content-Security-Policy: .*frame-ancestors 'none'/);
    expect(site).toMatch(/Content-Security-Policy: .*object-src 'none'/);
  });

  it('keeps the legacy XSS auditor switched off', () => {
    // `1; mode=block` let an attacker disable chosen scripts in the browsers
    // that still had an auditor. 0 is the only safe value to send.
    expect(site).toContain('X-XSS-Protection: 0');
    expect(HEADERS).not.toMatch(/X-XSS-Protection:\s*1/);
  });

  it('never sends no-transform, which switches off compression on Pages', () => {
    // Measured on a preview deployment (2026-12-04): with
    // `Cache-Control: no-transform` the home page was served as 609KB of
    // identity-encoded HTML instead of 63KB of Brotli, and the largest chunk
    // as 228KB instead of 71KB. It is tempting because it also stops the
    // edge injecting its scripts; ENGINEERING-STANDARDS §9.4 has the row.
    const sent = HEADERS.split('\n').filter((line) => !line.trimStart().startsWith('#')).join('\n');
    expect(sent).not.toMatch(/no-transform/i);
  });

  it('sets no Cache-Control on /*, which would replace the default every page relies on', () => {
    // Pages serves HTML as `public, max-age=0, must-revalidate` on its own.
    // A Cache-Control line here does not add to that, it replaces it:
    // measured locally and on a preview, `/` came back with only the value
    // set in this block.
    expect(site).not.toMatch(/^Cache-Control:/m);
  });

  // /bridging-transitions is the QR-code destination printed on the SNS26
  // poster and its whole purpose is an embedded YouTube playlist. Measured in
  // a real Chrome (scripts/checks/coep-youtube-embed-probe.mjs): under the
  // site-wide `Cross-Origin-Embedder-Policy: require-corp` above, the
  // youtube-nocookie frame never commits — it stays empty and logs nothing.
  // `credentialless` fails the same way, because COEP relaxes subresources
  // while a nested DOCUMENT must still assert COEP itself and YouTube sends
  // only the report-only variant.
  //
  // So the detach below is load-bearing: delete it and the page silently
  // renders a blank player in production while every test here still passes
  // and local `next dev` (which sends no _headers at all) looks perfect.
  // Both spellings are pinned because Cloudflare Pages matches on the request
  // path, which is `/bridging-transitions` for a visitor and
  // `/bridging-transitions.html` for anyone who kept the extension.
  describe('the YouTube-embedding route detaches COEP', () => {
    it.each(['/bridging-transitions', '/bridging-transitions.html'])(
      '%s detaches Cross-Origin-Embedder-Policy',
      (route) => {
        expect(
          blockFor(route),
          `public/_headers must keep a "${route}" block; without it the embedded playlist is blocked by the site-wide require-corp`,
        ).toContain('! Cross-Origin-Embedder-Policy');
      },
    );

    it('detaches COEP without weakening the rest of the security set on that route', () => {
      // The detach must stay surgical — a block that also dropped COOP or
      // HSTS would trade a working embed for a real regression.
      for (const route of ['/bridging-transitions', '/bridging-transitions.html']) {
        const block = blockFor(route);
        for (const kept of ['Cross-Origin-Opener-Policy', 'Strict-Transport-Security', 'X-Frame-Options']) {
          expect(block, `${route} must not detach or override ${kept}`).not.toContain(kept);
        }
      }
    });

    it('serves the poster PDFs the page links to', () => {
      const poster = blockFor('/poster/*');
      expect(poster).toContain('Content-Type: application/pdf');
      expect(poster).toContain('must-revalidate');
    });
  });
});

describe('headers-integrity-contract — caching policy', () => {
  it('the service worker is never cached (a cached sw.js can pin users to a stale site)', () => {
    const sw = blockFor('/sw.js');
    expect(sw).toContain('no-cache');
    expect(sw).toContain('must-revalidate');
  });

  it('hashed static assets are immutable for a year', () => {
    const nextStatic = blockFor('/_next/static/*');
    expect(nextStatic).toContain('max-age=31536000');
    expect(nextStatic).toContain('immutable');
  });

  it('HTML is always revalidated (deploys take effect immediately)', () => {
    const html = blockFor('/*.html');
    expect(html).toContain('max-age=0');
    expect(html).toContain('must-revalidate');
  });
});

describe('headers-integrity-contract — preload targets exist', () => {
  it('every Link: preload header points at a real file in public/', () => {
    const missing: string[] = [];
    for (const match of HEADERS.matchAll(/Link:\s*<([^>]+)>;\s*rel=preload/g)) {
      const target = match[1];
      if (!existsSync(join(ROOT, 'public', target))) {
        missing.push(`  ${target}`);
      }
    }
    expect(
      missing,
      `preload Link header(s) point at files that do not exist in public/:\n${missing.join('\n')}`,
    ).toEqual([]);
  });

  it('preload hygiene: image preloads are media-scoped and never favicon/manifest assets (§9.2)', () => {
    // A preload is a spent budget competing with the LCP image. Two defects
    // this sweep exists to keep out (both shipped until the 2026-07-23
    // audit): an 18.8KB PWA icon preloaded on every page load despite never
    // rendering in any page, and the desktop hero image preloaded on mobile
    // viewports that paint the small variant — a guaranteed double-download.
    // Rule: as=image preloads name a resource the current viewport actually
    // paints, so each must carry a media= scope, and favicon/manifest assets
    // (icons/, apple-touch-icon) are never preload targets.
    const offenders: string[] = [];
    for (const match of HEADERS.matchAll(/Link:\s*<([^>]+)>;([^\n]*)rel=preload([^\n]*)/g)) {
      const [line, target] = [match[0], match[1]];
      if (!/as=image/.test(line)) continue;
      if (/^\/(icons\/|apple-touch-icon)/.test(target)) {
        offenders.push(`  ${target} — favicon/manifest asset; browsers fetch these on their own schedule, never preload them`);
      }
      if (!/media="[^"]+"/.test(line)) {
        offenders.push(`  ${target} — image preload without a media= scope; every viewport pays for it whether it paints it or not`);
      }
    }
    expect(
      offenders,
      `preload-hygiene violation(s) in public/_headers:\n${offenders.join('\n')}`,
    ).toEqual([]);
  });
});

/**
 * `immutable` is a promise that a URL's bytes will NEVER change. It is only
 * true for a filename carrying a content hash; on any other path it is a lie
 * the edge believes for as long as max-age says.
 *
 * Origin (2026-09-06): public/poster/*.pdf shipped as
 * `max-age=31536000, immutable` under a comment asserting the files were
 * "content-addressed by name". They were not. The poster was rebuilt hours
 * later to repoint its QR code, the new bytes deployed, and Cloudflare went
 * on serving the year-cached old file — a poster whose printed code led back
 * to the site root. It took an explicit zone purge to recover, and any
 * visitor who had already fetched it would have held the wrong poster in
 * their own browser cache for a year, where no purge can reach.
 *
 * So every `immutable` rule must name why its URLs can never change.
 */
const IMMUTABLE_PATHS_WITH_CONTENT_HASHED_NAMES: Record<string, string> = {
  '/_next/static/*':
    'Next.js emits these with a content hash in the filename (chunk/build id), so a changed ' +
    'file is a different URL by construction — the one place `immutable` is literally true here.',
};

describe('headers-integrity-contract — immutable is only claimed where it is true', () => {
  /** Every "/path" rule in _headers paired with its indented header lines. */
  function ruleBlocks(): Array<{ path: string; block: string }> {
    const rules: Array<{ path: string; block: string }> = [];
    let current: { path: string; block: string } | undefined;

    for (const line of HEADERS.split('\n')) {
      if (/^\s*#/.test(line) || line.trim() === '') continue;
      if (/^\S/.test(line)) {
        if (current) rules.push(current);
        current = { path: line.trim(), block: '' };
      } else if (current) {
        current.block += `${line.trim()}\n`;
      }
    }
    if (current) rules.push(current);
    return rules;
  }

  it('finds the rules it is meant to sweep', () => {
    // Guard the guard (§6 item 8): a parser that returned nothing would make
    // the sweep below pass while checking nothing at all.
    const rules = ruleBlocks();
    expect(rules.length, 'parsed no rules out of public/_headers').toBeGreaterThan(4);
    expect(rules.some((r) => r.block.includes('immutable')), 'parsed no immutable rule').toBe(true);
  });

  it('no path claims immutable without content-hashed filenames on record', () => {
    const offenders = ruleBlocks()
      .filter((rule) => rule.block.includes('immutable'))
      .map((rule) => rule.path)
      .filter((path) => !(path in IMMUTABLE_PATHS_WITH_CONTENT_HASHED_NAMES));

    expect(
      offenders,
      `${offenders.length} path rule(s) claim "immutable" without their URLs being content-addressed:\n` +
        `${offenders.map((p) => `  ${p}`).join('\n')}\n` +
        'A file rewritten in place under an immutable URL is served stale by the edge AND by every ' +
        'browser that already fetched it, for the full max-age. Either put a content hash in the ' +
        'filename or drop immutable.',
    ).toEqual([]);
  });

  it('every immutable exemption names a real rule and gives a real reason', () => {
    const paths = new Set(ruleBlocks().map((rule) => rule.path));
    for (const [path, reason] of Object.entries(IMMUTABLE_PATHS_WITH_CONTENT_HASHED_NAMES)) {
      expect(paths.has(path), `${path} is exempted but is not a rule in public/_headers`).toBe(true);
      expect(reason.length, `${path}'s exemption reason is too short to be a real reason`).toBeGreaterThan(40);
    }
  });

  it('every rule is written in syntax Cloudflare Pages matches', () => {
    // Pages matches literal paths, `*` splats and `:name` placeholders. It has
    // no alternation and no groups. `/:all*(js|css|svg|…)` — Netlify's syntax
    // — sat in this file for months claiming a year of `immutable` caching
    // for every image and font, with an exemption entry above defending it.
    // It matched nothing: the images shipped with the zone default the whole
    // time. A rule that cannot match is a claim nobody is checking.
    const unmatched = ruleBlocks()
      .map((rule) => rule.path)
      .filter((path) => /[()|\[\]{}^$+?\\]/.test(path));
    expect(
      unmatched,
      `public/_headers rule(s) use pattern syntax Cloudflare Pages does not support, so they match no request:\n` +
        `${unmatched.map((p) => `  ${p}`).join('\n')}`,
    ).toEqual([]);
  });

  it('the poster PDFs are not among them', () => {
    // The specific regression: this is the rule that shipped wrong.
    expect(blockFor('/poster/*')).not.toContain('immutable');
  });
});
