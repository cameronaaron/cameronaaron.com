// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { injectPolicy } from '../scripts/generate/generate-content-security-policy.mjs';

const script = resolve('scripts/checks/performance-budgets.mjs');
const fixtures: string[] = [];
const validHome = '<img src="/images/profile-hero.avif" fetchPriority="high">' +
  '<script type="speculationrules">{"prefetch":[],"prerender":[]}</script>';

/** A page as the build leaves it: a head, a body, and its policy stamped in. */
function builtPage(body = '') {
  return injectPolicy(`<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${body}</body></html>`);
}

function fixture(home = validHome) {
  const root = mkdtempSync(join(tmpdir(), 'asset-report-'));
  fixtures.push(root);
  mkdirSync(join(root, 'out', '_next', 'static', 'chunks'), { recursive: true });
  for (const name of ['capstone.html', 'credentials.html', 'internet.html', 'bridging-transitions.html']) {
    writeFileSync(join(root, 'out', name), builtPage());
  }
  writeFileSync(join(root, 'out', 'sw.js'), '');
  writeFileSync(join(root, 'out', 'index.html'), builtPage(home));
  return root;
}

function run(root: string) {
  return spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
}

afterEach(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
  fixtures.length = 0;
});

describe('asset reporting and build integrity', () => {
  it('reports oversized assets without blocking a valid export', () => {
    const root = fixture();
    // Incompressible payload crosses the former raw AND gzip ceilings.
    const large = randomBytes(2_000_000).toString('hex');
    writeFileSync(join(root, 'out', 'index.html'), builtPage(validHome + large));
    writeFileSync(join(root, 'out', 'large.html'), builtPage(large));
    for (const name of ['large.js', 'large.css', 'large.avif', 'sw.js']) {
      writeFileSync(join(root, 'out', name), large);
    }
    mkdirSync(join(root, 'public'));
    writeFileSync(join(root, 'public', 'large.pdf'), large);
    const result = run(root);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Asset sizes (informational; no byte limits)');
    // The JS total includes both large.js and the service worker.
    expect(result.stdout).toContain('JS total: 8,000,000 bytes');
    expect(result.stdout).toContain('Largest CSS: 4,000,000 bytes');
    expect(result.stdout).toContain('Service worker: 4,000,000 bytes');
    expect(result.stdout).toContain('Public files total: 4,000,000 bytes');
    // Writes 24MB and has a child process gzip it. Alone that takes under a
    // second; inside the full coverage run, competing with ~190 other test
    // files, it once took 5.7s and tripped the 5s default (2026-12-05).
  }, 30_000);

  it('still rejects a missing output directory', () => {
    const root = fixture();
    rmSync(join(root, 'out'), { recursive: true });
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Build output directory "out" not found');
  });

  it('still rejects a missing required page', () => {
    const root = fixture();
    rmSync(join(root, 'out', 'capstone.html'));
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Required output file is missing: out/capstone.html');
  });

  it.each([
    [validHome.replace('fetchPriority="high"', ''), 'LCP priority lost'],
    [validHome.replace('"prerender"', '"other"'), 'Speculation Rules missing'],
  ])('rejects broken loading markup: %s', (home, error) => {
    const result = run(fixture(home));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(error);
  });

  it('rejects an image preload with no media scope, and accepts a scoped one', () => {
    // The exact element next/image `priority` put on the home page.
    const unscoped = '<link rel="preload" href="/images/profile-hero.avif" as="image" fetchPriority="high"/>';
    const rejected = run(fixture(unscoped + validHome));
    expect(rejected.status).toBe(1);
    expect(rejected.stderr).toContain('Unscoped image preload: out/index.html');

    const scoped = unscoped.replace('as="image"', 'as="image" media="(min-width: 640px)"');
    const fontPreload = '<link rel="preload" href="/_next/static/media/a.woff2" as="font" crossorigin=""/>';
    expect(run(fixture(scoped + fontPreload + validHome)).stderr).not.toContain('Unscoped image preload');
  });

  it('rejects a home page with more elements than Lighthouse allows, and accepts one under it', () => {
    // The ceiling is lighthouserc.json's own `dom-size`, so CI and pre-push agree (2026-12-19).
    const ceiling = (JSON.parse(readFileSync(join(process.cwd(), 'lighthouserc.json'), 'utf8')) as {
      ci: { assert: { assertions: Record<string, [string, { maxNumericValue: number }]> } };
    }).ci.assert.assertions['dom-size'][1].maxNumericValue;
    const rejected = run(fixture(validHome + '<i></i>'.repeat(ceiling)));
    expect(rejected.status).toBe(1);
    expect(rejected.stderr).toMatch(new RegExp(`DOM size: out/index\\.html has \\d+ elements, over the ${ceiling}`));

    expect(run(fixture(validHome + '<i></i>'.repeat(100))).stderr).not.toContain('DOM size');
  });

  it('rejects content rendered nearly hidden, and accepts content rendered hidden', () => {
    // The exact style framer-motion 15 emitted for a card awaiting its entrance.
    const nearlyHidden = '<div style="opacity:0.001;transform:translateY(16px)">card</div>';
    const rejected = run(fixture(validHome + nearlyHidden));
    expect(rejected.status).toBe(1);
    expect(rejected.stderr).toContain('Nearly-hidden content: out/index.html has 1 element(s) rendered at opacity:0.001');

    const hidden = nearlyHidden.replace('opacity:0.001', 'opacity:0');
    const halfVisible = '<div style="opacity:0.92">button</div>';
    expect(run(fixture(validHome + hidden + halfVisible)).stderr).not.toContain('Nearly-hidden content');
  });

  it('rejects a scroll-driven element inside a box the CSS makes a scroll container', () => {
    // The exact shape that stopped every skill bar at 11% (2026-12-05).
    const css = '.overflow-hidden{overflow:hidden}.overflow-clip{overflow:clip}' +
      '.md\\:overflow-y-auto{overflow-y:auto}.work-door{position:relative;overflow:hidden}';
    const withCss = (home: string) => {
      const root = fixture(validHome + home);
      writeFileSync(join(root, 'out', '_next', 'static', 'chunks', 'site.css'), css);
      return run(root);
    };
    const bar = (track: string) =>
      `<div class="h-1.5 ${track} relative"><div class="skill-bar-fill h-full" style="width:92%"></div></div>`;

    const trapped = withCss(bar('overflow-hidden'));
    expect(trapped.status).toBe(1);
    expect(trapped.stderr).toContain('Scroll animation in a scroll container: out/index.html has .skill-bar-fill inside <div');

    // Responsive (escaped) utilities and hand-written rules count too, and the
    // ancestor need not be the parent.
    expect(withCss(`<section class="md:overflow-y-auto"><p><span class="reveal">x</span></p></section>`).stderr)
      .toContain('.reveal inside <section');
    expect(withCss(`<a class="work-door"><div class="reveal">x</div></a>`).stderr).toContain('.reveal inside <a');

    // Clipping is fine, so is a closed scroll container that came before, and
    // so is a void element between them.
    const clean = withCss(
      bar('overflow-clip') +
        '<div class="overflow-hidden"><img src="/a.avif"><br></div>' +
        '<div class="reveal"><img src="/b.avif"></div>',
    );
    expect(clean.stderr).not.toContain('Scroll animation in a scroll container');
  });

  it('rejects a page that ships its content hidden behind a Suspense fallback', () => {
    // The exact shape app/loading.tsx made every page take (2026-12-05).
    const streamed = '<!--$?--><template id="B:0"></template><p>Loading...</p><!--/$-->' +
      '<div hidden id="S:0"><main>content</main></div><script>$RC("B:0","S:0")</script>';
    const rejected = run(fixture(validHome + streamed));
    expect(rejected.status).toBe(1);
    expect(rejected.stderr).toContain('Streamed content: out/index.html ships 1 hidden segment(s)');

    // React's empty `<div hidden>` for hoisted metadata is not content.
    const metadataHolder = '<div hidden=""><!--$--><!--/$--></div><main>content</main>';
    expect(run(fixture(validHome + metadataHolder)).stderr).not.toContain('Streamed content');
  });

  it('rejects a view-transition-name that repeats on a page, which silently skips the transition', () => {
    // Minified the way the build emits it: the name sits inside a media block.
    const css = '@media (prefers-reduced-motion:no-preference){.vt-capstone{view-transition-name:capstone}}' +
      '.vt-off{view-transition-name:none}';
    const withCss = (home: string) => {
      const root = fixture(validHome + home);
      writeFileSync(join(root, 'out', '_next', 'static', 'chunks', 'site.css'), css);
      return run(root);
    };

    const repeated = withCss('<a class="work-door vt-capstone">a</a><a class="vt-capstone work-door">b</a>');
    expect(repeated.status).toBe(1);
    expect(repeated.stderr).toContain('Duplicate view-transition-name: out/index.html has 2 elements with .vt-capstone');

    // Once per page is the design; `none` names nothing, and a name the
    // payload script merely mentions is not an element.
    const clean = withCss(
      '<a class="vt-capstone">a</a><i class="vt-off"></i><i class="vt-off"></i>' +
        '<script>self.__next_f.push(["class=\\"vt-capstone\\""])</script>',
    );
    expect(clean.stderr).not.toContain('Duplicate view-transition-name');
  });

  it('rejects a page the build did not stamp with a Content-Security-Policy', () => {
    const root = fixture();
    writeFileSync(join(root, 'out', 'capstone.html'), '<!DOCTYPE html><html><head></head><body></body></html>');
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Content-Security-Policy: out/capstone.html');
    expect(result.stderr).toContain('found 0');
  });

  it('rejects a page whose inline script changed after its policy was stamped', () => {
    const root = fixture();
    const stamped = builtPage('<script>start()</script>');
    writeFileSync(join(root, 'out', 'capstone.html'), stamped.replace('start()', 'somethingElse()'));
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('1 inline script(s) are not covered by a hash');
  });

  it.each([
    ['noModule', 'legacy();', 'noModule legacy bundle came back'],
    ['', '"trimStart"in String.prototype||(String.prototype.trimStart=String.prototype.trimLeft)', 'Legacy polyfill shipped to modern browsers'],
  ])('still rejects restored legacy code (%s)', (attribute, source, error) => {
    const root = fixture(validHome + `<script ${attribute} src="/_next/static/chunks/legacy.js"></script>`);
    writeFileSync(join(root, 'out', '_next', 'static', 'chunks', 'legacy.js'), source);
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(error);
  });
});
