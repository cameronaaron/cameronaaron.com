// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { describeViolations, fileForPath, pagePaths } from '../scripts/checks/axe-built-pages.mjs';

const roots: string[] = [];
function out() {
  const root = mkdtempSync(join(tmpdir(), 'axe-out-'));
  roots.push(root);
  for (const name of ['index.html', 'capstone.html', '404.html']) writeFileSync(join(root, name), name);
  mkdirSync(join(root, '_next'));
  writeFileSync(join(root, '_next', 'site.css'), 'css');
  mkdirSync(join(root, 'docs'));
  writeFileSync(join(root, 'docs', 'index.html'), 'docs');
  return root;
}

afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
  roots.length = 0;
});

describe('axe-built-pages — the pre-push accessibility gate (2026-12)', () => {
  it('audits every top-level page in /out, by the path a visitor uses', () => {
    expect(pagePaths(out())).toEqual(['/404', '/capstone', '/']);
  });

  it('serves files the way Pages resolves them, and nothing outside /out', () => {
    const root = out();
    expect(fileForPath(root, '/')).toBe(join(root, 'index.html'));
    expect(fileForPath(root, '/capstone')).toBe(join(root, 'capstone.html'));
    expect(fileForPath(root, '/capstone?ref=qr')).toBe(join(root, 'capstone.html'));
    expect(fileForPath(root, '/_next/site.css')).toBe(join(root, '_next', 'site.css'));
    expect(fileForPath(root, '/docs')).toBe(join(root, 'docs', 'index.html'));
    expect(fileForPath(root, '/missing')).toBeNull();
    expect(fileForPath(root, '/../../etc/passwd')).toBeNull();
    expect(fileForPath(root, '/%2e%2e/%2e%2e/etc/passwd')).toBeNull();
  });

  it('reports one line per failing element, naming the rule and the fix', () => {
    const lines = describeViolations([
      {
        id: 'target-size',
        impact: 'serious',
        nodes: [
          { target: ['.card', 'a'], failureSummary: 'Fix any of the following:\n  Target has insufficient size' },
          { target: ['#other'], failureSummary: 'Fix  this' },
        ],
      },
    ]);
    expect(lines).toEqual([
      'target-size (serious): .card a — Fix any of the following: Target has insufficient size',
      'target-size (serious): #other — Fix this',
    ]);
    expect(describeViolations([])).toEqual([]);
  });
});
