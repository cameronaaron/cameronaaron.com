/**
 * Config integrity contract.
 *
 * Every quality gate in this repo is itself configured somewhere — tsconfig
 * strictness, the 100% coverage thresholds, the static-export settings, the
 * pinned Node major. A one-line config edit can silently disarm all of them
 * while every test stays green (weakened thresholds still "pass"). This
 * contract pins the configuration OF the gates, the same way the complexity
 * contract pins its own pre-commit wiring.
 *
 * When a pinned value legitimately changes (e.g. a Node major upgrade),
 * update source, this contract, and the docs together — that is a
 * requirements change (ENGINEERING-STANDARDS §6.8), not test weakening.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(process.cwd());
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

describe('config-integrity-contract — TypeScript stays strict', () => {
  it('tsconfig keeps strict mode and casing consistency on', () => {
    const tsconfig = read('tsconfig.json');
    expect(tsconfig).toMatch(/"strict":\s*true/);
    expect(tsconfig).toMatch(/"forceConsistentCasingInFileNames":\s*true/);
    // Nobody quietly opts files out of checking.
    expect(tsconfig).not.toMatch(/"strict":\s*false/);
    expect(tsconfig).not.toMatch(/"noEmitOnError":\s*false/);
  });
});

describe('config-integrity-contract — the coverage gate stays at 100%', () => {
  it('vitest coverage thresholds are 100 on all four metrics', () => {
    const config = read('vitest.config.ts');
    const thresholds = config.match(/thresholds:\s*\{([^}]*)\}/);
    expect(thresholds, 'vitest.config.ts must declare coverage thresholds').not.toBeNull();
    for (const metric of ['lines', 'functions', 'branches', 'statements']) {
      expect(thresholds![1]).toMatch(new RegExp(`${metric}:\\s*100`));
    }
  });
});

describe('config-integrity-contract — static export invariants', () => {
  it("next.config keeps output: 'export', strict mode, and unoptimized images", () => {
    const config = read('next.config.mjs');
    // The whole deploy pipeline (Cloudflare Pages serving /out) assumes these.
    expect(config).toContain("output: 'export'");
    expect(config).toMatch(/reactStrictMode:\s*true/);
    expect(config).toMatch(/unoptimized:\s*true/);
  });
});

describe('config-integrity-contract — one Node major everywhere', () => {
  it('.nvmrc, package.json engines, and every CI workflow agree on the Node major', () => {
    const nvmMajor = Number.parseInt(read('.nvmrc').trim(), 10);
    expect(Number.isInteger(nvmMajor), '.nvmrc must contain a Node major version').toBe(true);

    const enginesNode = (JSON.parse(read('package.json')) as { engines?: { node?: string } }).engines?.node ?? '';
    const enginesMajor = Number.parseInt(enginesNode.replace(/^[^\d]*/, ''), 10);
    expect(enginesMajor, `package.json engines.node ("${enginesNode}") must state the same major as .nvmrc`).toBe(nvmMajor);

    const workflowsDir = join(ROOT, '.github', 'workflows');
    let checkedAny = false;
    for (const entry of readdirSync(workflowsDir)) {
      if (!/\.ya?ml$/.test(entry)) continue;
      const workflow = readFileSync(join(workflowsDir, entry), 'utf8');
      for (const match of workflow.matchAll(/node-version:\s*['"]?(\d+)/g)) {
        checkedAny = true;
        expect(
          Number.parseInt(match[1], 10),
          `${entry} pins node-version ${match[1]} but .nvmrc says ${nvmMajor}`,
        ).toBe(nvmMajor);
      }
    }
    expect(checkedAny, 'no workflow declares node-version — CI must pin the Node major').toBe(true);
  });
});

describe('config-integrity-contract — CI steps that call GitHub carry a token', () => {
  // Unauthenticated, the GitHub API allows 60 requests an hour per runner IP,
  // and a networked contract that runs out fails with a 403. The coverage
  // steps once ran the whole suite with no token while only the freshness
  // step had one, and CI went red on a rate limit (2026-12-21).
  const GITHUB_CALLING_CONTRACTS = readdirSync(join(ROOT, 'src')).filter(
    (name) => name.endsWith('.test.ts') && /api\.github\.com|resolveGitHubToken|GITHUB_TOKEN/.test(read(join('src', name))),
  );
  const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

  function runsGitHubCallingContract(script: string): boolean {
    if (!/\bvitest run\b/.test(script)) return false;
    const namesFiles = /\.test\.tsx?\b/.test(script);
    return !namesFiles || GITHUB_CALLING_CONTRACTS.some((name) => script.includes(name));
  }

  it('finds the contracts that call GitHub (the sweep can see what it guards)', () => {
    expect(GITHUB_CALLING_CONTRACTS).toContain('repo-visibility-contract.test.ts');
  });

  it('every workflow step running one of them sets GITHUB_TOKEN', () => {
    const workflowsDir = join(ROOT, '.github', 'workflows');
    const unguarded: string[] = [];
    let checked = 0;
    for (const entry of readdirSync(workflowsDir)) {
      if (!/\.ya?ml$/.test(entry)) continue;
      for (const step of readFileSync(join(workflowsDir, entry), 'utf8').split(/\n\s*- (?=name:|uses:|run:)/)) {
        const run = /run:\s*pnpm run (\S+)/.exec(step);
        if (!run || !runsGitHubCallingContract(scripts[run[1]] ?? '')) continue;
        checked += 1;
        if (!/GITHUB_TOKEN:\s*\$\{\{\s*secrets\.GITHUB_TOKEN\s*\}\}/.test(step)) unguarded.push(`${entry}: pnpm run ${run[1]}`);
      }
    }
    expect(checked, 'no CI step runs a GitHub-calling contract; the sweep found nothing to check').toBeGreaterThan(0);
    expect(unguarded, 'these CI steps call the GitHub API without a token').toEqual([]);
  });
});
