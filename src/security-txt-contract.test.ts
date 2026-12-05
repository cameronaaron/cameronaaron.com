// @vitest-environment node
/**
 * security.txt contract (RFC 9116).
 *
 * public/.well-known/security.txt tells someone who has found a problem with
 * the site where to send it. The file has a mandatory `Expires` date, and an
 * expired one is worse than none: a researcher's tooling treats it as stale
 * and the report goes nowhere. Nothing renews it on its own, so this contract
 * fails the gate while there is still time to.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { profile } from '@/data/profile';
import { getPageUrl } from '@/data/site';

const SECURITY_TXT = readFileSync(join(resolve(process.cwd()), 'public', '.well-known', 'security.txt'), 'utf8');
const DAY_MS = 24 * 60 * 60 * 1000;
/** Renew at least this long before the date in the file. */
const RENEWAL_WINDOW_DAYS = 30;
/** RFC 9116 section 2.5.5: the date should be less than a year away. */
const LONGEST_VALIDITY_DAYS = 366;

function field(name: string): string[] {
  return SECURITY_TXT.split('\n')
    .filter((line) => line.toLowerCase().startsWith(`${name.toLowerCase()}:`))
    .map((line) => line.slice(name.length + 1).trim());
}

describe('security-txt-contract', () => {
  it('gives the contact the rest of the site publishes', () => {
    expect(field('Contact')).toEqual([`mailto:${profile.email}`]);
  });

  it('names itself at the address it is served from', () => {
    expect(field('Canonical')).toEqual([getPageUrl('/.well-known/security.txt')]);
  });

  it('has exactly one Expires date, in the form the RFC requires', () => {
    const expires = field('Expires');
    expect(expires).toHaveLength(1);
    expect(expires[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
    expect(Number.isNaN(Date.parse(expires[0]))).toBe(false);
  });

  it(`does not expire within ${RENEWAL_WINDOW_DAYS} days, and is not dated more than a year out`, () => {
    const daysLeft = (Date.parse(field('Expires')[0]) - Date.now()) / DAY_MS;
    expect(
      daysLeft,
      `public/.well-known/security.txt expires in ${Math.floor(daysLeft)} day(s). Move its Expires date forward (under a year from today).`,
    ).toBeGreaterThan(RENEWAL_WINDOW_DAYS);
    expect(daysLeft).toBeLessThanOrEqual(LONGEST_VALIDITY_DAYS);
  });
});
