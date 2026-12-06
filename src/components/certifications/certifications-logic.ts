import { getDateSortKey, sortByDateDesc } from '@/data/dateOrdering';
import type { Certification, InProgressCertification, VerificationKind } from '@/data/certifications';

export interface CertificationCollections {
  sortedCertifications: Certification[];
  sortedInProgressCertifications: InProgressCertification[];
}

/** Visible words for a credential's link, by what the link really opens. */
export const VERIFICATION_LINK_TEXT: Record<VerificationKind, string> = {
  record: 'Verify credential',
  lookup: 'Look up credential',
  issuer: 'Issuer website',
};

/**
 * Accessible name for a credential's link. It starts with the visible link
 * text and contains the ID when there is one, because a name that leaves out
 * the words on screen fails WCAG 2.5.3 (axe: label-content-name-mismatch);
 * and it must not promise a record the link does not open.
 */
export function verificationAriaLabel(name: string, kind: VerificationKind, credentialId?: string): string {
  const id = credentialId ? `, ${credentialId}` : '';
  const where = kind === 'lookup' ? ", in the issuer's public search" : kind === 'issuer' ? ' (no public record to open)' : '';
  return `${VERIFICATION_LINK_TEXT[kind]}: ${name}${id}${where}`;
}

export function buildCertificationCollections(
  certifications: Certification[],
  inProgressCertifications: InProgressCertification[]
): CertificationCollections {
  return {
    sortedCertifications: sortByDateDesc(certifications, (certification) => certification.status),
    sortedInProgressCertifications: sortByDateDesc(
      inProgressCertifications,
      (certification) => certification.expectedCompletion
    ),
  };
}

/** A credential within this many months of its expiry month reads as "expiring soon" rather than "verified". */
export const EXPIRY_WARNING_WINDOW_MONTHS = 3;

const EXPIRES_MONTH_YEAR_RE = /expires\s+([a-z]{3,9})\s+(\d{4})/i;

export type CertificationStatusKind = 'verified' | 'expiring-soon' | 'expired';

export const STATUS_ICON_STYLES: Record<CertificationStatusKind, string> = {
  verified: 'text-success',
  'expiring-soon': 'text-warning',
  expired: 'text-danger',
};

export const STATUS_ICON_PATH: Record<CertificationStatusKind, string> = {
  verified: 'M4 12.5 9.5 18 20 6',
  'expiring-soon': 'M12 3 21.5 20H2.5L12 3ZM12 9.5V14M12 17.25V17.5',
  expired: 'M5 5 19 19M19 5 5 19',
};

export interface CertificationStatusInfo {
  kind: CertificationStatusKind;
  /** Whole months until expiry (negative once expired). Absent when the status names no expiry date. */
  monthsUntilExpiry?: number;
}

/**
 * Classifies a certification's live status from its `"... (Expires <Month>
 * <Year>)"` status string. Statuses with no "Expires" clause (permanent
 * "Earned (...)" certificates, or bare "Active" training records) always
 * read as 'verified' — there is nothing to count down to.
 */
export function evaluateCertificationStatus(status: string, now: Date): CertificationStatusInfo {
  const match = status.match(EXPIRES_MONTH_YEAR_RE);
  if (!match) {
    return { kind: 'verified' };
  }

  const expiryKey = getDateSortKey(`${match[1]} ${match[2]}`);
  const nowKey = now.getFullYear() * 12 + now.getMonth();
  const monthsUntilExpiry = expiryKey - nowKey;

  if (monthsUntilExpiry < 0) {
    return { kind: 'expired', monthsUntilExpiry };
  }

  if (monthsUntilExpiry <= EXPIRY_WARNING_WINDOW_MONTHS) {
    return { kind: 'expiring-soon', monthsUntilExpiry };
  }

  return { kind: 'verified', monthsUntilExpiry };
}
