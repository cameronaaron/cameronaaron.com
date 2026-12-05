// @vitest-environment node
/**
 * Content-Security-Policy contract.
 *
 * The site's script policy is a list of SHA-256 hashes, one per inline script,
 * stamped into each page as the last step of `next build` by
 * scripts/generate/generate-content-security-policy.mjs. Three things have to
 * stay true for that to be a policy and not a decoration:
 *
 *   1. the hashes are the ones a browser computes (pinned to the vector the
 *      CSP specification itself publishes, not to this code's own output);
 *   2. the policy never grows an escape hatch (`'unsafe-inline'`,
 *      `'unsafe-eval'`, a scheme or wildcard source for scripts);
 *   3. every build runs the step, including the one Cloudflare Pages does
 *      with its own command, and the header half in public/_headers cannot
 *      cancel the page half.
 *
 * What the built pages carry is checked against /out by
 * scripts/checks/performance-budgets.mjs on pre-push (asset-report-contract
 * exercises that path); what the live site serves is checked on the wire by
 * `pnpm run check:csp`. This file is the fast half that needs neither.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import nextConfig from '../next.config.mjs';
import {
  servedPolicyProblems,
  sitemapUrls,
  withoutEdgeBootstrap,
} from '../scripts/checks/verify-live-content-security-policy.mjs';
import contentSecurityPolicyAdapter, {
  FETCH_DIRECTIVES,
  buildPolicy,
  htmlFilesUnder,
  injectPolicy,
  inlineScriptHashes,
  policyProblems,
  stampDirectory,
} from '../scripts/generate/generate-content-security-policy.mjs';

const ROOT = resolve(process.cwd());

/** The example and its digest from the CSP Level 2 specification, section 4.2.5. */
const SPEC_SCRIPT = "alert('Hello, world.');";
const SPEC_HASH = "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='";

const page = (body: string, head = '<meta charSet="utf-8"/>') =>
  `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

function directive(policy: string, name: string): string {
  const found = policy.split('; ').find((part) => part.startsWith(`${name} `));
  return found ?? '';
}

describe('content-security-policy-contract — which scripts are hashed', () => {
  it('hashes an inline script to the digest the CSP specification publishes for it', () => {
    expect(inlineScriptHashes(page(`<script>${SPEC_SCRIPT}</script>`))).toEqual([SPEC_HASH]);
  });

  it('hashes module and speculation-rules scripts, which the browser also checks', () => {
    const hashes = inlineScriptHashes(
      page('<script type="module">a()</script><script type="speculationrules">{"prefetch":[]}</script>'),
    );
    expect(hashes).toHaveLength(2);
  });

  it('leaves out what a hash cannot or need not cover', () => {
    const html = page(
      '<script src="/_next/static/chunks/app.js" async=""></script>' +
        '<script></script>' +
        '<script type="application/ld+json">{"@type":"Person"}</script>' +
        "<script type='APPLICATION/JSON'>{}</script>",
    );
    expect(inlineScriptHashes(html)).toEqual([]);
  });

  it('lists a repeated script once', () => {
    expect(inlineScriptHashes(page('<script>a()</script><script>a()</script><script>b()</script>'))).toHaveLength(2);
  });

  it('hashes the exact bytes, so one changed character is a different hash', () => {
    const [original] = inlineScriptHashes(page('<script>a()</script>'));
    const [changed] = inlineScriptHashes(page('<script>a( )</script>'));
    expect(changed).not.toBe(original);
  });
});

describe('content-security-policy-contract — the policy has no escape hatch', () => {
  const policy = buildPolicy([SPEC_HASH]);

  it('falls back to same-origin for anything it does not name', () => {
    expect(directive(policy, 'default-src')).toBe("default-src 'self'");
  });

  it('allows scripts by origin and hash only', () => {
    const scripts = directive(policy, 'script-src');
    expect(scripts).toContain(SPEC_HASH);
    expect(scripts).toContain("'self'");
    for (const forbidden of ["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'", ' * ', ' https: ', ' http: ', ' data:', ' blob:']) {
      expect(`${scripts} `, `script-src must not contain ${forbidden.trim()}`).not.toContain(forbidden);
    }
  });

  it('puts the hashes on script-src and nowhere else', () => {
    for (const part of policy.split('; ')) {
      if (!part.startsWith('script-src ')) expect(part).not.toContain('sha256-');
    }
  });

  it('forbids plugins and pins where <base> and forms may point', () => {
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("form-action 'self'");
  });

  it('names every remote host with a scheme and a full hostname', () => {
    for (const [name, sources] of FETCH_DIRECTIVES) {
      for (const source of sources) {
        if (source.startsWith("'") || source === 'data:') continue;
        expect(source, `${name} source ${source}`).toMatch(/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/);
      }
    }
  });

  it('does not put frame-ancestors in the page policy, where browsers ignore it', () => {
    expect(policy).not.toContain('frame-ancestors');
  });
});

describe('content-security-policy-contract — where the policy goes in a page', () => {
  it('sits after the charset declaration and before the first script', () => {
    const stamped = injectPolicy(page('<script>a()</script>', '<meta charSet="utf-8"/><script src="/x.js" async=""></script>'));
    const charset = stamped.indexOf('<meta charSet="utf-8"/>');
    const policy = stamped.indexOf('<meta http-equiv="Content-Security-Policy"');
    const firstScript = stamped.indexOf('<script');
    expect(charset).toBeGreaterThan(-1);
    expect(policy).toBe(charset + '<meta charSet="utf-8"/>'.length);
    expect(policy).toBeLessThan(firstScript);
  });

  it('opens the head when the page declares no charset', () => {
    const stamped = injectPolicy('<html><head><title>t</title></head><body></body></html>');
    expect(stamped).toContain('<head><meta http-equiv="Content-Security-Policy"');
  });

  it('gives the same bytes when run twice', () => {
    const once = injectPolicy(page('<script>a()</script>'));
    expect(injectPolicy(once)).toBe(once);
  });

  it('covers every inline script of the page it stamps', () => {
    const stamped = injectPolicy(page(`<script>${SPEC_SCRIPT}</script><script>b()</script>`));
    expect(stamped).toContain(SPEC_HASH);
    expect(policyProblems(stamped)).toEqual([]);
  });

  it('refuses a page with an inline event handler rather than ship one the policy blocks', () => {
    expect(() => injectPolicy(page('<a href="/" onclick="go()">x</a>'))).toThrow(/inline event handler/);
  });

  it('does not mistake script text for an inline handler', () => {
    expect(() => injectPolicy(page('<script>const html = "<a onclick=\\"x\\">";</script>'))).not.toThrow();
  });

  it('refuses a page it cannot place a policy in', () => {
    expect(() => injectPolicy('<p>fragment</p>')).toThrow(/no <head>/);
  });

  it('refuses a page whose first script would run before the policy applies', () => {
    expect(() => injectPolicy('<script>early()</script><html><head></head></html>')).toThrow(/precedes the policy/);
  });
});

describe('content-security-policy-contract — checking a built page', () => {
  const stamped = injectPolicy(page('<script>a()</script>'));

  it('passes a page as the build leaves it', () => {
    expect(policyProblems(stamped)).toEqual([]);
  });

  it('reports a page with no policy, and a page with two', () => {
    expect(policyProblems(page('<script>a()</script>'))).toEqual([
      'expected exactly one Content-Security-Policy meta, found 0',
    ]);
    const doubled = stamped.replace('<body>', `<body>${stamped.match(/<meta http-equiv[^>]*>/)?.[0] ?? ''}`);
    expect(policyProblems(doubled)[0]).toContain('found 2');
  });

  it('reports an inline script edited or added after the hashes were taken', () => {
    expect(policyProblems(stamped.replace('a()', 'b()'))).toEqual(['1 inline script(s) are not covered by a hash']);
    expect(policyProblems(stamped.replace('</body>', '<script>injected()</script></body>'))).toEqual([
      '1 inline script(s) are not covered by a hash',
    ]);
  });

  it('reports a script that precedes the policy', () => {
    expect(policyProblems(stamped.replace('<head>', '<head><script src="/early.js"></script>'))).toContain(
      'a script precedes the Content-Security-Policy meta',
    );
  });

  it.each(["'unsafe-inline'", "'unsafe-eval'"])('reports a script-src that allows %s', (keyword) => {
    const weakened = stamped.replace("script-src 'self'", `script-src 'self' ${keyword}`);
    expect(policyProblems(weakened)).toContain(`script-src allows ${keyword}`);
  });

  it('reads a policy meta with no content as covering nothing', () => {
    const emptied = stamped.replace(/ content="[^"]*"/, '');
    expect(policyProblems(emptied)).toEqual(['1 inline script(s) are not covered by a hash']);
  });
});

describe('content-security-policy-contract — stamping an export directory', () => {
  const made: string[] = [];
  afterEach(() => {
    for (const directory of made) rmSync(directory, { recursive: true, force: true });
    made.length = 0;
  });

  function exportDirectory(files: Record<string, string>) {
    const root = mkdtempSync(join(tmpdir(), 'csp-export-'));
    made.push(root);
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(join(root, name, '..'), { recursive: true });
      writeFileSync(join(root, name), content);
    }
    return root;
  }

  it('stamps every page, however deep, and leaves other files alone', () => {
    const root = exportDirectory({
      'index.html': page('<script>a()</script>'),
      'nested/deep/page.html': page(''),
      '_next/static/chunks/app.js': 'a()',
    });
    const lines = stampDirectory(root);

    expect(htmlFilesUnder(root)).toHaveLength(2);
    expect(lines).toContain('index.html: 1 inline script hash(es)');
    expect(lines.some((line) => line.endsWith('page.html: 0 inline script hash(es)'))).toBe(true);
    for (const file of htmlFilesUnder(root)) expect(policyProblems(readFileSync(file, 'utf8'))).toEqual([]);
    expect(readFileSync(join(root, '_next/static/chunks/app.js'), 'utf8')).toBe('a()');
  });

  it('names the page that stopped it', () => {
    const root = exportDirectory({ 'broken.html': page('<button onclick="x()">x</button>') });
    expect(() => stampDirectory(root)).toThrow(/^broken\.html: page has an inline event handler/);
  });

  it('fails loudly when there is no export to stamp', () => {
    expect(() => stampDirectory(join(tmpdir(), 'csp-export-that-does-not-exist'))).toThrow(/run next build first/);
  });

  it('as a build adapter, stamps the export of the project it is handed', () => {
    const project = exportDirectory({ 'out/index.html': page('<script>a()</script>') });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      contentSecurityPolicyAdapter.onBuildComplete({ projectDir: project });
    } finally {
      log.mockRestore();
    }
    expect(policyProblems(readFileSync(join(project, 'out/index.html'), 'utf8'))).toEqual([]);
  });

  it('as a build adapter, throws on a page it cannot cover, which fails next build', () => {
    const project = exportDirectory({ 'out/broken.html': page('<button onclick="x()">x</button>') });
    expect(() => contentSecurityPolicyAdapter.onBuildComplete({ projectDir: project })).toThrow(
      /^broken\.html: page has an inline event handler/,
    );
  });
});

describe('content-security-policy-contract — the pages as the live site serves them', () => {
  // The inline script Cloudflare appends to every page of the zone while Bot
  // Fight Mode is on, captured from the live home page on 2026-12-05. The ray
  // id and timestamps are replaced with placeholders; nothing else is edited.
  const EDGE_BOOTSTRAP =
    "<script>window.__CF$cv$params={r:'RAY',t:'TIME',u:0,ut:0,i:60};(function(){if(!document.body)return;var l=window.location,o;try{o=new URL(l.origin).origin}catch(e){try{o=new URL(new URL(l.href).origin).origin}catch(e){o=''}}var u='/cdn-cgi/challenge-platform/scripts/precursor/main.js?ray=RAY',s=document.createElement('script');s.src=o?new URL(u,o).href:u;document.head.appendChild(s);})();</script>";
  const served = (html: string, appended: string) => html.replace('</body>', `${appended}</body>`);
  const stamped = injectPolicy(page('<script>a()</script>'));

  it('accepts a stamped page that the edge appended its bootstrap to', () => {
    const live = served(stamped, EDGE_BOOTSTRAP);
    expect(policyProblems(live)).toEqual(['1 inline script(s) are not covered by a hash']);
    expect(servedPolicyProblems(live)).toEqual([]);
    expect(withoutEdgeBootstrap(live)).toBe(stamped);
  });

  it('rejects a page deployed without its policy, which is how this check came to exist', () => {
    expect(servedPolicyProblems(served(page('<script>a()</script>'), EDGE_BOOTSTRAP))).toEqual([
      'expected exactly one Content-Security-Policy meta, found 0',
    ]);
  });

  it('forgives only the edge bootstrap, not any other script added after the stamp', () => {
    expect(servedPolicyProblems(served(stamped, '<script>window.tracker=1</script>'))).toEqual([
      '1 inline script(s) are not covered by a hash',
    ]);
    // Mentioning the marker is not enough: the script has to start with it.
    expect(
      servedPolicyProblems(served(stamped, '<script>steal();window.__CF$cv$params={}</script>')),
    ).toEqual(['1 inline script(s) are not covered by a hash']);
  });

  it('reads the page list out of a sitemap', () => {
    expect(
      sitemapUrls('<urlset><url><loc>https://example.test/</loc></url><url><loc> https://example.test/a </loc></url></urlset>'),
    ).toEqual(['https://example.test/', 'https://example.test/a']);
  });
});

describe('content-security-policy-contract — wiring', () => {
  const packageJson = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  const headers = readFileSync(join(ROOT, 'public', '_headers'), 'utf8');
  const headerPolicy = /^\s+Content-Security-Policy:\s*(.+)$/m.exec(headers)?.[1] ?? '';

  it('next build itself stamps the policy, through the adapter hook', () => {
    // Cloudflare Pages builds each push with its own command, `next build`.
    // The stamp was once a second step of the `build` script; that step never
    // ran there and the live site had no page policy (2026-12-05).
    expect(nextConfig.adapterPath).toBe(
      join(ROOT, 'scripts', 'generate', 'generate-content-security-policy.mjs'),
    );
    expect(typeof contentSecurityPolicyAdapter.onBuildComplete).toBe('function');
  });

  it('the build script adds nothing the deployed pages would need', () => {
    // Anything chained after `next build` here exists on this machine and in
    // CI but not in the build that reaches visitors.
    expect(packageJson.scripts.build).toBe('next build');
  });

  it('the live pages have a wire check of their own', () => {
    expect(packageJson.scripts['check:csp']).toBe('node scripts/checks/verify-live-content-security-policy.mjs');
  });

  it('the pre-push gate checks the stamped pages in /out', () => {
    const budgets = readFileSync(join(ROOT, 'scripts', 'checks', 'performance-budgets.mjs'), 'utf8');
    expect(budgets).toContain('policyProblems(');
  });

  it('the header half carries the directives a meta policy cannot', () => {
    expect(headerPolicy).toContain("frame-ancestors 'none'");
  });

  it('the header half names no script source, so it cannot cancel the page half', () => {
    // Two policies intersect. A header `default-src`/`script-src` has no
    // hashes, so it would block every inline script the page policy allows:
    // React would never hydrate, on every page, with the tests still green.
    expect(headerPolicy).not.toBe('');
    expect(headerPolicy).not.toMatch(/\b(default-src|script-src|script-src-elem)\b/);
  });

  it('static pages in public/ carry no inline event handlers', () => {
    // They pass through the same stamping step as the built pages.
    expect(() => injectPolicy(readFileSync(join(ROOT, 'public', 'offline.html'), 'utf8'))).not.toThrow();
  });
});
