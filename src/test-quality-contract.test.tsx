/**
 * Test quality contract.
 *
 * A test that cannot fail is worse than no test: it spends CI time
 * manufacturing confidence. A 2026-07 audit found 45+ assertions that could
 * never fail for a reason distinct from render() throwing —
 * `expect(document.body).toBeTruthy()` (document.body always exists in
 * jsdom), `expect(container).toBeTruthy()` (RTL's render container is always
 * an element), and `.toBeTruthy()` on MotionValue wrapper objects (truthy
 * regardless of numeric payload; even 0 passes). All were fixed; this
 * contract makes the classes un-commitable:
 *
 *   1. A repo-wide sweep bans always-true assertion receivers in every test
 *      file, present and future.
 *   2. The shared test environment is pinned: a host with few cores once
 *      flipped every tier-gated branch off in CI while passing locally.
 *      (Until 2026-12 this item also verified the shared framer-motion mock;
 *      the library left the site, and the mock with it.)
 *   3. Rendered-text queries (getByText/getAllByText/etc.) may not use a
 *      wildcard (`.*`/`.+`) regex — a mutant that changes what's between the
 *      anchors, or a query that matches unrelated concatenated content, can
 *      still satisfy it. Prefer an exact string or a precise boundary regex.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  LOW_HARDWARE_CORES_THRESHOLD,
  LOW_HARDWARE_MEMORY_GB_THRESHOLD,
  usePerformanceProfile,
} from '@/hooks/usePerformanceProfile';

const SRC = resolve(process.cwd(), 'src');

function listTestFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.test\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
  };
  walk(SRC);
  return files;
}

describe('test-quality-contract — no assertion that cannot fail', () => {
  it('no test asserts on always-truthy receivers', () => {
    // Each pattern's receiver is truthy in every jsdom test run regardless
    // of application behavior, so any matcher attached to it is decorative.
    // RTL's `container` from render() is always an element — a nullable DOM
    // lookup must use a different name (see remaining-lines.test.tsx's
    // profileContainer for the convention).
    const bannedPatterns: Array<{ pattern: RegExp; hint: string }> = [
      { pattern: /expect\(document\.body\)/, hint: 'document.body always exists — assert container.firstChild or real content instead' },
      { pattern: /expect\(document\.documentElement\)/, hint: 'documentElement always exists' },
      { pattern: /expect\(document\)\.toBe(Truthy|Defined)/, hint: 'document always exists' },
      { pattern: /expect\(window\)\.toBe(Truthy|Defined)/, hint: 'window always exists' },
      { pattern: /expect\(container\)\.toBe(Truthy|Defined)\(\)/, hint: "RTL's container is always an element — assert container.firstChild or real content" },
    ];

    const offenders: string[] = [];
    // This file necessarily spells the banned patterns out; skip self.
    const self = join(SRC, 'test-quality-contract.test.tsx');

    for (const file of listTestFiles()) {
      if (file === self) continue;
      const text = readFileSync(file, 'utf8');
      for (const { pattern, hint } of bannedPatterns) {
        if (pattern.test(text)) {
          offenders.push(`  ${file.replace(`${SRC}/`, 'src/')} — ${pattern} (${hint})`);
        }
      }
    }

    expect(offenders, `always-true assertion(s) — these can never fail:\n${offenders.join('\n')}`).toEqual([]);
  });

  it('no rendered-text query uses a wildcard regex that any content could satisfy', () => {
    // getByText/getAllByText/etc. assert on what the USER actually sees. A
    // regex like /expires in 3 months.*renew soon/ passes as long as SOME
    // text sits between the two anchors — a mutant that renders the wrong
    // number, or drops the connecting content entirely and concatenates two
    // unrelated fragments, can still satisfy it. Found 2026-07 in this
    // repo's own reactive-status test; fixed to an exact string. Static
    // SOURCE-TEXT sweeps (contract tests that scan .ts/.tsx source for a
    // coding convention, e.g. animation-regression-contract.test.ts) are a
    // different category — not in scope here, since they're testing code
    // shape, not rendered output, and already have their own review history.
    const RTL_TEXT_QUERY_RE =
      /\b(?:get|getAll|query|queryAll|find|findAll)ByText\(\s*(\/(?:[^/\\\n]|\\.)*\/[a-z]*)/g;
    const WILDCARD_RE = /(?<!\\)\.[*+]/; // an un-escaped `.*` or `.+` inside the regex source

    const offenders: string[] = [];
    for (const file of listTestFiles()) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(RTL_TEXT_QUERY_RE)) {
        const regexSource = match[1];
        if (WILDCARD_RE.test(regexSource)) {
          const line = text.slice(0, match.index).split('\n').length;
          offenders.push(
            `  ${file.replace(`${SRC}/`, 'src/')}:${line} — ${regexSource} (use an exact string, or split into two precise assertions)`,
          );
        }
      }
    }

    expect(
      offenders,
      `wildcard regex(es) in a rendered-text query — these pass regardless of what's between the anchors:\n${offenders.join('\n')}`,
    ).toEqual([]);
  });
});

describe('test-quality-contract — the shared test environment stays faithful', () => {
  it('the default test environment reports hardware above the low-hardware thresholds', () => {
    // Regression: jsdom mirrors the REAL host's navigator.hardwareConcurrency
    // (unlike matchMedia, which vitest.setup.ts fully mocks), so this value is
    // deterministic per-machine but not across machines. A >4-core dev box
    // and a CI runner with fewer cores computed different performance tiers
    // for the exact same test, and section-transitions.test.tsx passed
    // locally while rendering nothing (an empty tree) in CI. vitest.setup.ts
    // now pins both navigator properties globally so every test gets the
    // same 'full'-tier default regardless of the host it runs on.
    expect(navigator.hardwareConcurrency).toBeGreaterThan(LOW_HARDWARE_CORES_THRESHOLD);
    expect((navigator as Navigator & { deviceMemory?: number }).deviceMemory).toBeGreaterThan(
      LOW_HARDWARE_MEMORY_GB_THRESHOLD,
    );
  });

  it('the real performance hook resolves to the full tier under the default test environment (end-to-end pin)', () => {
    // Exercises the real usePerformanceProfile hook (no per-test mock),
    // reproducing the exact CI failure this guards: a runner that reports low
    // hardware flips every tier-gated branch off and the suite tests nothing.
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');
    expect(result.current.shouldRenderHeavyEffects).toBe(true);
  });
});
