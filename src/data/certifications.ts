/**
 * What a credential's link opens, said plainly so the page can say it too:
 * - `record`: this credential's own public record. Its page shows the
 *   credential ID, which `pnpm run check:credentials` confirms and
 *   `credential-links-contract` pins (the ACLS and PALS links were swapped
 *   until 2026-12-05, each opening the other card, and nothing noticed).
 * - `lookup`: the issuer's public search; the visitor enters the ID shown.
 * - `issuer`: the issuer's site only; there is no public record to open.
 */
export type VerificationKind = 'record' | 'lookup' | 'issuer';

export interface Certification {
  name: string;
  issuer: string;
  status: string;
  credentialId: string;
  verificationUrl: string;
  verification: VerificationKind;
}

export interface InProgressCertification {
  name: string;
  expectedCompletion: string;
  status: string;
}

export const certifications: Certification[] = [
  {
    name: "Emergency Medical Technician (EMT)",
    issuer: "Los Angeles County EMS Agency",
    status: "Active (Expires Feb 2028)",
    credentialId: "E216130",
    verificationUrl: "https://emsregistry.emsa.ca.gov/caemsa?id=license_detail&sys_id=b94c1a2f1b6bb610f8e62138624bcb8d",
    verification: "record",
  },
  {
    name: "Emergency Medical Technician (EMT)",
    issuer: "National Registry of EMTs",
    status: "Active (Expires Mar 2028)",
    credentialId: "E4097508",
    verificationUrl: "https://www.nremt.org/verify-credentials",
    verification: "lookup",
  },
  {
    name: "Certified Nursing Assistant (CNA)",
    issuer: "California Dept. of Public Health",
    status: "Active (Expires Sep 2028)",
    credentialId: "CNA 01357099",
    verificationUrl: "https://cvl.cdph.ca.gov/DetailPage.aspx?cert_holder_id=797902",
    verification: "record",
  },
  {
    name: "Advanced Cardiovascular Life Support (ACLS)",
    issuer: "American Heart Association",
    status: "Active (Expires Dec 2027)",
    credentialId: "265408320996",
    verificationUrl: "https://ecards.heart.org/api/relay/v1/ecard/getfullpdf?eCardUId=5FDD8C2A-4EEC-4AAA-A39C-A31051C0112D&langId=1",
    verification: "record",
  },
  {
    name: "Pediatric Advanced Life Support (PALS)",
    issuer: "American Heart Association",
    status: "Active (Expires Jan 2028)",
    credentialId: "265429107644",
    verificationUrl: "https://ecards.heart.org/api/relay/v1/ecard/getfullpdf?eCardUId=A1B5403C-5D5D-40CA-B89B-BB660A452AE7&langId=1",
    verification: "record",
  },
  {
    name: "Basic Life Support (BLS)",
    issuer: "American Heart Association",
    status: "Active (Expires Aug 2027)",
    credentialId: "265415002799",
    verificationUrl: "https://ecards.heart.org/api/relay/v1/ecard/getfullpdf?eCardUId=D2652075-56D4-4452-9F44-AF0F20FA78B0&langId=1",
    verification: "record",
  },
  {
    name: "Neonatal Resuscitation Program (NRP) Advanced Provider",
    issuer: "NRP",
    status: "Active (Expires Nov 2027)",
    credentialId: "1hrm0zbkewrowjwkvaphzstd",
    verificationUrl: "https://nrplearningplatform.com/certificateAdmin/0.1/verify_certificate",
    verification: "lookup",
  },
  {
    name: "Community Health Worker (CHW) Certificate",
    issuer: "Los Angeles Valley College",
    status: "Earned (Dec 2025)",
    credentialId: "5ed28264-10a0-4798-b16b-f94393e0b7da",
    verificationUrl: "https://www.parchment.com/lp/award/5ed28264-10a0-4798-b16b-f94393e0b7da",
    verification: "record",
  },
  {
    name: "Security Guard Registration",
    issuer: "CA Bureau of Security & Investigative Services",
    status: "Active (Expires Aug 2027)",
    credentialId: "6859700",
    verificationUrl: "https://search.dca.ca.gov/details/1201/G/6859700/e1facef21869287b88a72c38de0b3b3d",
    verification: "record",
  },
  {
    name: "Protecting Human Research Participants",
    issuer: "National Institutes of Health",
    status: "Active",
    credentialId: "2504076",
    // PHRP has no public certificate lookup: the link used to open its login
    // page with ?certificateId= appended, which the page ignores.
    verificationUrl: "https://phrptraining.com/",
    verification: "issuer",
  },
];

export const inProgressCertifications: InProgressCertification[] = [
  {
    name: "Certified EKG Technician (CET) - NHA",
    expectedCompletion: "NHA exam Jan 15, 2027 at LA Mission College (EKG Technician certificate awarded Jun 2026)",
    status: "In Progress",
  },
  {
    name: "Phlebotomy Technician",
    expectedCompletion: "Spring 2027, Phlebotomy Technician program at LA City College",
    status: "In Progress",
  },
  {
    name: "Registered Behavior Technician (RBT) 40-Hour Training Certificate",
    expectedCompletion:
      "May 2027, LA City College's noncredit RBT program: five in-person courses in Winter and Spring 2027, meeting the BACB's 40-hour training requirement",
    status: "Accepted, Spring 2027 cohort",
  },
];
