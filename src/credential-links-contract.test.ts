// @vitest-environment node
/**
 * Credential links contract: every link that claims to open a credential's
 * own record was seen to show that credential's number.
 *
 * 2026-12-05: the ACLS and PALS links each opened the other's American Heart
 * Association eCard. Both URLs answered 200, so the external-links ledger
 * called them live; the card numbers printed beside them were right. Being
 * live is not being right, and nothing read what the link actually opened.
 *
 * `pnpm run check:credentials` (scripts/checks/check-credential-links.mjs)
 * opens each record link in a real browser (PDFs as text) and records where
 * the credential ID turned up: in the URL, on the page, or nowhere. This is
 * the offline half: it fails when a record link has no entry, was edited
 * since it was checked, showed no evidence, or shares a link with another
 * credential. A link that cannot show the record is labelled honestly
 * instead, as 'lookup' (a public search) or 'issuer' (the issuer's site).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { academicVerificationResources, additionalCredentials } from '@/data/additionalCredentials';
import { certifications } from '@/data/certifications';
import { evidenceFor, idAppearsIn, ledgerProblems, recordLinks } from '../scripts/checks/credential-link-records.mjs';

const ledger = JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'checks', 'credential-links-ledger.json'), 'utf8'));
const records = recordLinks({ certifications, additionalCredentials, academicVerificationResources });

describe('credential links open the credential they name', () => {
  it('every record link was checked at its current URL and showed its own ID', () => {
    expect(ledgerProblems(records, ledger)).toEqual([]);
  });

  it('covers the licences whose links were swapped', () => {
    const names = records.map((record) => record.name);
    expect(names).toEqual(expect.arrayContaining([expect.stringContaining('(ACLS)'), expect.stringContaining('(PALS)')]));
  });

  it('every record link carries an ID to look for', () => {
    for (const record of records) expect(record.id, record.name).toMatch(/\w{4,}/);
  });
});

describe('the gate can fail', () => {
  it('catches two credentials swapping their links', () => {
    const acls = records.find((record) => record.name.includes('(ACLS)'))!;
    const pals = records.find((record) => record.name.includes('(PALS)'))!;
    const swapped = records.map((record) =>
      record === acls ? { ...record, url: pals.url } : record === pals ? { ...record, url: acls.url } : record,
    );
    const problems = ledgerProblems(swapped, ledger);
    expect(problems).toContain(`${acls.name} (${acls.id}): link changed since it was checked; run pnpm run check:credentials`);
    expect(problems).toContain(`${pals.name} (${pals.id}): link changed since it was checked; run pnpm run check:credentials`);
  });

  it('catches two credentials pointing at one record', () => {
    const first = records.find((record) => record.name.includes('(ACLS)'))!;
    const second = records.find((record) => record.name.includes('(PALS)'))!;
    const shared = [first, { ...second, url: first.url }];
    const fakeLedger = { [first.id]: { url: first.url, evidence: 'page' }, [second.id]: { url: first.url, evidence: 'page' } };
    expect(ledgerProblems(shared, fakeLedger)).toEqual([`${second.name} and ${first.name} share one record link`]);
  });

  it('lets one credential listed twice share its link', () => {
    const record = { id: 'X1234', name: 'Same', url: 'https://example.org/r/1' };
    expect(ledgerProblems([record, { ...record }], { X1234: { url: record.url, evidence: 'url' } })).toEqual([]);
  });

  it('catches a checked link that showed no ID, a missing entry and an orphan', () => {
    const record = { id: 'X1234', name: 'Thing', url: 'https://example.org/r/1' };
    expect(ledgerProblems([record], { X1234: { url: record.url, evidence: null } })).toEqual([
      'Thing (X1234): its link does not show this credential ID',
    ]);
    expect(ledgerProblems([record], { Y9: { url: 'u', evidence: 'url' } })).toEqual([
      'Thing (X1234): no ledger entry; run pnpm run check:credentials',
      'Y9: ledger entry for a credential with no record link',
    ]);
  });
});

describe('matching an ID', () => {
  it('ignores spacing, case and punctuation', () => {
    expect(idAppearsIn('Certificate No. cna-01357099 active', 'CNA 01357099')).toBe(true);
    expect(idAppearsIn('eCard code 2654 0832 0996', '265408320996')).toBe(true);
  });

  it('does not match a different number or an empty ID', () => {
    expect(idAppearsIn('eCard code 265429107644', '265408320996')).toBe(false);
    expect(idAppearsIn('anything', '')).toBe(false);
  });

  it('prefers the URL, then the page', () => {
    const record = { id: 'AB12CD', name: 'n', url: 'https://example.org/verify/AB12CD' };
    expect(evidenceFor(record, '')).toBe('url');
    expect(evidenceFor({ ...record, url: 'https://example.org/v' }, 'ID: ab12cd')).toBe('page');
    expect(evidenceFor({ ...record, url: 'https://example.org/v' }, 'nothing here')).toBeNull();
  });

  it('collects only links that claim to be records', () => {
    const found = recordLinks({
      certifications: [
        { name: 'A', credentialId: '1', verificationUrl: 'a', verification: 'record' },
        { name: 'B', credentialId: '2', verificationUrl: 'b', verification: 'lookup' },
      ],
      additionalCredentials: [{ name: 'C', credentialId: '3', verificationUrl: 'c', verification: 'record' }, { name: 'D', verificationUrl: 'd', verification: 'issuer' }],
      academicVerificationResources: [{ name: 'E', credentialId: '5', url: 'e', verification: 'record' }],
    });
    expect(found.map((record: { name: string }) => record.name)).toEqual(['A', 'C', 'E']);
  });
});
