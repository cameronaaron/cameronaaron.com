// Shared by check-credential-links.mjs (the networked checker) and
// credential-links-contract (the offline gate): which credentials claim a
// record link, and what counts as that record showing the right credential.

/**
 * Every credential whose link claims to open its own record
 * (`verification: 'record'`), as `{ id, name, url }`.
 */
export function recordLinks({ certifications, additionalCredentials, academicVerificationResources }) {
  const records = [];
  for (const cert of certifications) {
    if (cert.verification === 'record') records.push({ id: cert.credentialId, name: cert.name, url: cert.verificationUrl });
  }
  for (const credential of additionalCredentials) {
    if (credential.verification === 'record') {
      records.push({ id: credential.credentialId, name: credential.name, url: credential.verificationUrl });
    }
  }
  for (const resource of academicVerificationResources) {
    if (resource.verification === 'record') records.push({ id: resource.credentialId, name: resource.name, url: resource.url });
  }
  return records;
}

/** Letters and digits only, lower case: "CNA 01357099" and "CNA-01357099" read the same. */
function squash(text) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Does `text` (a page, a PDF's text, or a URL) carry the credential ID? */
export function idAppearsIn(text, id) {
  return Boolean(id) && squash(text).includes(squash(id));
}

/**
 * Where a record link's credential ID was found: in the URL itself (a
 * per-credential address such as a Coursera or Parchment record), on the
 * page it opens, or nowhere. Nowhere means the link opens some other
 * credential, or no record at all.
 */
export function evidenceFor(record, pageText) {
  if (idAppearsIn(record.url, record.id)) return 'url';
  if (idAppearsIn(pageText, record.id)) return 'page';
  return null;
}

/**
 * What the ledger fails to vouch for, one line each: a record link with no
 * entry, an entry for a different URL (the link was edited without being
 * re-checked), an entry whose check found no evidence, an entry nothing
 * uses, and two credentials sharing one record URL.
 */
export function ledgerProblems(records, ledger) {
  const problems = [];
  const urls = new Map();
  for (const record of records) {
    const entry = ledger[record.id];
    if (!entry) problems.push(`${record.name} (${record.id}): no ledger entry; run pnpm run check:credentials`);
    else if (entry.url !== record.url) problems.push(`${record.name} (${record.id}): link changed since it was checked; run pnpm run check:credentials`);
    else if (!entry.evidence) problems.push(`${record.name} (${record.id}): its link does not show this credential ID`);
    // One credential listed twice (the CHW certificate is both a licence and
    // an academic record) shares its link legitimately; two IDs cannot.
    const other = urls.get(record.url);
    if (other && other.id !== record.id) problems.push(`${record.name} and ${other.name} share one record link`);
    urls.set(record.url, record);
  }
  const ids = new Set(records.map((record) => record.id));
  for (const id of Object.keys(ledger)) {
    if (!ids.has(id)) problems.push(`${id}: ledger entry for a credential with no record link`);
  }
  return problems;
}
