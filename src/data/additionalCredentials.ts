import type { VerificationKind } from '@/data/certifications';

export interface AcademicVerificationResource {
  name: string;
  institution: string;
  description: string;
  url: string;
  credentialId?: string;
  verification: VerificationKind;
}

/** `credentialId` is the identifier printed on the credential, never a
 *  made-up slug: three KultureCity certificates and an Elmbridge one showed
 *  invented IDs ("KULTURECITY-SI-2026") beside a "Verify" button that opened
 *  a general training page (fixed 2026-12-05). With no real ID, leave it out. */
export interface AdditionalCredential {
  name: string;
  issuer: string;
  issued: string;
  credentialId?: string;
  verificationUrl: string;
  verification: VerificationKind;
  notes?: string;
}

export const academicVerificationResources: AcademicVerificationResource[] = [
  {
    name: 'Connecticut College Digital Diploma Validation',
    institution: 'Connecticut College',
    description: 'Official degree verification portal for digital diploma authentication.',
    url: 'https://www.conncoll.edu/academics/registrar/digital-diplomas/cediploma-validation/',
    credentialId: '227H-DXTM-CXND',
    verification: 'lookup',
  },
  {
    name: 'Community Health Worker (CHW) Credential Verification Record',
    institution: 'Los Angeles Valley College via Parchment',
    description: 'Direct verification record for CHW credential confirmation.',
    url: 'https://www.parchment.com/lp/award/5ed28264-10a0-4798-b16b-f94393e0b7da',
    credentialId: '5ed28264-10a0-4798-b16b-f94393e0b7da',
    verification: 'record',
  },
];

export const additionalCredentials: AdditionalCredential[] = [
  {
    name: 'Hospital Fire & Life Safety (Fire Card)',
    issuer: 'LA Fire Card, Inc.',
    issued: 'Nov 2026',
    verificationUrl: 'https://www.lafirecard.com/',
    verification: 'issuer',
    notes: 'Standard course, taught by an LAFD-certified instructor. Valid through Nov 30, 2030; required for hospital clinical placement in Los Angeles.',
  },
  {
    name: 'Google Advanced Data Analytics Specialization',
    issuer: 'Google (Coursera)',
    issued: 'Sep 2024',
    credentialId: 'YL97H6X2CJB9',
    verificationUrl: 'https://www.coursera.org/verify/specialization/YL97H6X2CJB9',
    verification: 'record',
  },
  {
    name: 'Google Business Intelligence Specialization',
    issuer: 'Google (Coursera)',
    issued: 'Jul 2024',
    credentialId: 'AN29HKSZVTSJ',
    verificationUrl: 'https://www.coursera.org/verify/specialization/AN29HKSZVTSJ',
    verification: 'record',
  },
  {
    name: 'Google Project Management Specialization',
    issuer: 'Google (Coursera)',
    issued: 'Jul 2024',
    credentialId: '35GA4PT55P58',
    verificationUrl: 'https://www.coursera.org/verify/specialization/35GA4PT55P58',
    verification: 'record',
  },
  {
    name: 'Google Data Analytics Specialization',
    issuer: 'Google (Coursera)',
    issued: 'Dec 2022',
    credentialId: 'NNB9A5JV8WSA',
    verificationUrl: 'https://www.coursera.org/verify/specialization/NNB9A5JV8WSA',
    verification: 'record',
  },
  {
    name: 'Suite of Tools Level 2',
    issuer: 'Elmbridge University (formerly Bridges Graduate School)',
    issued: 'Apr 2024',
    verificationUrl: 'https://elmbridge.edu/',
    verification: 'issuer',
    notes: 'Institutional training credential.',
  },
  {
    name: 'SENSORY INCLUSIVE Training Certificate',
    issuer: 'KultureCity',
    issued: 'Feb 2026',
    verificationUrl: 'https://www.kulturecity.org/training/',
    verification: 'issuer',
    notes: 'Expires Feb 2027.',
  },
  {
    name: 'SENSORY INCLUSIVE First Responder Training Certificate',
    issuer: 'KultureCity',
    issued: 'Feb 2026',
    verificationUrl: 'https://www.kulturecity.org/training/',
    verification: 'issuer',
    notes: 'Expires Feb 2027.',
  },
  {
    name: 'KultureCity Sensory Accessible/Inclusive Training',
    issuer: 'KultureCity',
    issued: 'Feb 2026',
    verificationUrl: 'https://www.kulturecity.org/training/',
    verification: 'issuer',
    notes: 'Expires Feb 2027.',
  },
  {
    name: 'Google IT Automation with Python Specialization',
    issuer: 'Coursera',
    issued: 'Mar 2020',
    credentialId: '56UX6XK93RUE',
    verificationUrl: 'https://www.coursera.org/verify/specialization/56UX6XK93RUE',
    verification: 'record',
  },
  {
    name: 'G Suite Administration Specialization',
    issuer: 'Coursera',
    issued: 'Mar 2020',
    credentialId: 'KE556WEY57QK',
    verificationUrl: 'https://www.coursera.org/verify/specialization/KE556WEY57QK',
    verification: 'record',
  },
  {
    name: 'Cloud Engineering with GCP Specialization',
    issuer: 'Coursera',
    issued: 'Jan 2020',
    credentialId: 'QU4S27ZCRDXZ',
    verificationUrl: 'https://www.coursera.org/verify/specialization/QU4S27ZCRDXZ',
    verification: 'record',
  },
  {
    name: 'Google IT Support Specialization',
    issuer: 'Coursera',
    issued: 'Jan 2020',
    credentialId: 'QBP8786KGTVK',
    verificationUrl: 'https://www.coursera.org/verify/specialization/QBP8786KGTVK',
    verification: 'record',
  },
  {
    name: 'Architecting with Google Compute Engine Specialization',
    issuer: 'Coursera',
    issued: 'Dec 2019',
    credentialId: 'VW7G9Y7KVBF3',
    verificationUrl: 'https://www.coursera.org/verify/specialization/VW7G9Y7KVBF3',
    verification: 'record',
  },
];
