export interface EducationItem {
  institution: string;
  credential: string;
  period: string;
  details: string[];
  verificationLinks?: EducationVerificationLink[];
}

export interface EducationVerificationLink {
  label: string;
  url: string;
}

export interface HonorItem {
  label: string;
  url?: string;
}

export interface PrerequisiteCourse {
  requirement: string;
  course: string;
  units: string;
  grade: string;
  gpa?: string;
  qualityPoints?: string;
  status: string;
  url?: string;
}

/** A letter grade on LACCD's scale, which carries no plus or minus. */
export type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'F';

/** One graded LACCD course, as the GPA figures below count it. */
export interface GradedCourse {
  course: string;
  /** The subject a reader knows it by, where a list names it (e.g. "Anatomy"). */
  subject?: string;
  units: number;
  grade: LetterGrade;
}

/** A graduation petition LACCD has not posted an award for yet. */
export interface DegreePetition {
  college: string;
  term: string;
  /** Each award the petition asks for, one per line on the page. */
  awards: string[];
  /** What the award still waits on, when that is known. */
  note?: string;
}

export const educationItems: EducationItem[] = [
  {
    institution: "Los Angeles Community College District",
    credential: "Associate of Arts, Two Majors (Magna Cum Laude) & Nursing Prerequisite Coursework",
    period: "Sep 2025 - Jun 2027",
    details: [
      "A.A. Liberal Arts: Natural and Applied Sciences and Mathematics, and A.A. Liberal Arts: Social and Behavioral Sciences, Los Angeles City College, Aug 2026, Magna Cum Laude",
      "Fall 2026: A in CHEM 051, PHILOS 006, PHILOS 020 and PSYC C1000; CHICANO 008 and ENGL C1000 in progress",
      "Applying to entry-level MSN and accelerated BSN nursing programs for Fall 2027",
      "Winter 2027: NRS-HCA 400 Acute Care Nursing Assistant (hospital externship), ENGL C1001 and COMM 151",
      "Spring 2027: CHEM 101 General Chemistry I (with lab) and SPANISH 001",
      "Registered Behavior Technician (RBT) program, LA City College: accepted for Winter and Spring 2027, five in-person courses (147 hours) leading to the RBT 40-Hour Training Certificate",
      "Certificates of Completion: Certified Nursing Assistant (CNA) and Community Health Worker (CHW), Dec 2025; Electrocardiography (EKG) Technician, Jun 2026",
      "Noncredit: Behavioral Tech Prep, Hardware & OS Networking and Digital Board Operations completed; Behavior Technician Test Prep, Autism Services Aide and IHSS Care for People with Dementia in Winter 2027",
    ],
    verificationLinks: [
      {
        label: "LACCD District Website",
        url: "https://www.laccd.edu/",
      },
      {
        label: "CA Dept. of Public Health — CNA",
        url: "https://cvl.cdph.ca.gov/DetailPage.aspx?cert_holder_id=797902",
      },
      {
        label: "Parchment — Community Health Worker",
        url: "https://www.parchment.com/lp/award/5ed28264-10a0-4798-b16b-f94393e0b7da",
      },
    ],
  },
  {
    institution: "Elmbridge University (formerly Bridges Graduate School)",
    credential: "Master of Education (M.Ed.) - Cognitive Diversity",
    period: "May 2023 - Jun 2026",
    details: [
      "Degree Completed: Jun 25, 2026 | Conferred: Aug 1, 2026",
      "Cumulative GPA: 3.85 | Credits Earned: 30.00",
      "Term Honors: Dean's List (2023 FALL), Provost's List (2024 SPRING, 2024 SUMMER, 2026 SUMMER)",
      "Capstone Action Research Project (Spring 2026, Pass)",
      "Capstone: Bridging Transitions video-based educational series on thrice-exceptional Black male students",
    ],
    verificationLinks: [
      {
        label: "Elmbridge University Website",
        url: "https://elmbridge.edu/",
      },
      {
        label: "Capstone Playlist",
        url: "https://www.youtube.com/playlist?list=PLPKJAUpRXbupAzN7UaPLEewRw2up_Nyz-",
      },
      {
        label: "Accreditation - Distance Education Accrediting Commission",
        url: "https://www.deac.org/",
      },
    ],
  },
  {
    institution: "Elmbridge University (formerly Bridges Graduate School)",
    credential: "Certificate in Twice Exceptional Education",
    period: "Aug 2023 - Jun 2024",
    details: [
      "Cumulative GPA: 3.83 | Honors: Dean's List",
      "Advanced coursework in twice-exceptionality and strength-based educational practice",
    ],
    verificationLinks: [
      {
        label: "Elmbridge University Website",
        url: "https://elmbridge.edu/",
      },
      {
        label: "Accreditation - Distance Education Accrediting Commission",
        url: "https://www.deac.org/",
      },
    ],
  },
  {
    institution: "Connecticut College",
    credential: "Bachelor of Arts - Psychology & Computer Science",
    period: "Aug 2017 - May 2021",
    details: [
      "Institutional GPA: 3.278 | Overall GPA: 3.322 (includes transfer coursework)",
      "Minor: Cognitive Science",
      "Certificate: Ammerman Center for Arts and Technology",
      "Award: 2021 Bridget Baird Award for Excellence in Research",
      "Credential ID: 227H-DXTM-CXND",
    ],
    verificationLinks: [
      {
        label: "Connecticut College Website",
        url: "https://www.conncoll.edu/",
      },
      {
        label: "Digital Diploma Verification",
        url: "https://www.conncoll.edu/academics/registrar/digital-diplomas/cediploma-validation/",
      },
      {
        label: "Ammerman Center for Arts and Technology",
        url: "https://www.conncoll.edu/academics/ammerman-center/",
      },
      {
        label: "Accreditation - New England Commission of Higher Education",
        url: "https://www.neche.org/",
      },
    ],
  },
];

export const prerequisiteCourses: PrerequisiteCourse[] = [
  {
    requirement: "Microbiology and lab",
    course: "MICRO 020 - General Microbiology (LACC)",
    units: "4.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lacc.edu/sites/lacc.edu/files/2025-08/Complete%20LACC%202025-26%20College%20Catalog_0.pdf#page=298",
  },
  {
    requirement: "Verbal Communication Skills",
    course: "COMM C1000 - Intro to Public Speaking (LAVC)",
    units: "3.00",
    grade: "B",
    gpa: "3.00",
    status: "Completed",
    url: "https://www.lavc.edu/sites/lavc.edu/files/2025-08/LAVC%20Catalog%202025-2026.pdf#page=181",
  },
  {
    requirement: "Nutrition",
    course: "FAM & CS 021 - Nutrition (LACC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lacc.edu/sites/lacc.edu/files/2025-08/Complete%20LACC%202025-26%20College%20Catalog_0.pdf#page=271",
  },
  {
    requirement: "Emergency & Prehospital Care (nursing-relevant elective)",
    course: "FIRETEK 096 - Emerg Medical Tech (LAVC)",
    units: "8.00",
    grade: "B",
    gpa: "3.00",
    status: "Completed",
    url: "https://www.lavc.edu/sites/lavc.edu/files/2025-08/LAVC%20Catalog%202025-2026.pdf#page=200",
  },
  {
    requirement: "General Psychology",
    course: "PSY 100 - Introduction to Psychology (Connecticut College)",
    units: "4.00",
    grade: "A-",
    gpa: "3.70",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/100/psy-100",
  },
  {
    requirement: "Human Growth and Development",
    course: "PSYCH 041 - Life-Span Psych (LACC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lacc.edu/sites/lacc.edu/files/2025-08/Complete%20LACC%202025-26%20College%20Catalog_0.pdf#page=313",
  },
  {
    requirement: "Human Growth and Development (additional coursework)",
    course: "HMD 111 - Intro to Human Development (Connecticut College)",
    units: "4.00",
    grade: "B+",
    gpa: "3.30",
    qualityPoints: "13.20",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/hmd-human-development/100/hmd-111",
  },
  {
    requirement: "Human Growth and Development (additional coursework)",
    course: "CH DEV 001 - Child Growth & Develop (LAMC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lamission.edu/sites/lamc.edu/files/2024-06/LAMC-Catalog-2024-2025.pdf#page=98",
  },
  {
    requirement: "Statistics",
    course: "STAT 101 - Statistics for the Social Sciences (LAVC)",
    units: "4.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lavc.edu/sites/lavc.edu/files/2025-08/LAVC%20Catalog%202025-2026.pdf#page=250",
  },
  {
    requirement: "Research Methods",
    course: "PSY 202 - Research Methods in Psychology (Connecticut College)",
    units: "4.00",
    grade: "B-",
    gpa: "2.70",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/200/psy-202",
  },
  {
    requirement: "Written Communication Skills",
    course: "EAS 106 - CC: Superheroes & Underdogs (Connecticut College)",
    units: "4.00",
    grade: "B+",
    gpa: "3.30",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2020-2021/catalog/courses/eas-east-asian-studies/100/eas-106",
  },
  {
    requirement: "Advanced Biology (nursing-relevant elective)",
    course: "BIO 298 - Genomics, Epigenomics, and Transcriptomics (Connecticut College)",
    units: "4.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/bio-biology/200/bio-298",
  },
  {
    requirement: "Behavioral/Neuroscience Biology (nursing-relevant elective)",
    course: "PSY 214 - Biopsychology (Connecticut College)",
    units: "4.00",
    grade: "B",
    gpa: "3.00",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/200/psy-214",
  },
  {
    requirement: "Cognitive/Neuroscience Biology (nursing-relevant elective)",
    course: "PSY 312 - Cognitive Neuroscience (Connecticut College)",
    units: "4.00",
    grade: "B",
    gpa: "3.00",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/300/psy-312",
  },
  {
    requirement: "Behavioral Medicine (nursing-relevant elective)",
    course: "PSY 309 - Behavioral Medicine (Connecticut College)",
    units: "4.00",
    grade: "B",
    gpa: "3.00",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/300/psy-309",
  },
  {
    requirement: "Abnormal Psychology/Psychopathology (nursing-relevant elective)",
    course: "PSY 210 - Psycholog Disorders/Dysfunct (Connecticut College)",
    units: "4.00",
    grade: "A-",
    gpa: "3.70",
    qualityPoints: "14.80",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/200/psy-210",
  },
  {
    requirement: "Developmental Psychology (nursing-relevant elective)",
    course: "PSYC 350 - Developmental Psychology (UMass Amherst)",
    units: "3.00",
    grade: "A-",
    gpa: "3.70",
    status: "Completed",
    url: "https://www.umass.edu/psychological-brain-sciences/undergraduate/undergraduate-course-offerings",
  },
  {
    requirement: "Social/Behavioral Science (nursing-relevant elective)",
    course: "PS 345 - Social Psychology (Calif St Univ Northridg)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://catalog.csun.edu/academics/psy/courses/psy-345/",
  },
  {
    requirement: "Social/Behavioral Science (nursing-relevant elective)",
    course: "SOC 001 - Intro to Sociology (WLAC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.wlac.edu/sites/wlac.edu/files/2024-08/catalog.pdf#page=223",
  },
  {
    requirement: "Behavioral Health Promotion (nursing-relevant elective)",
    course: "PSY 321 - Sport & Exercise Psychology (Connecticut College)",
    units: "4.00",
    grade: "B+",
    gpa: "3.30",
    qualityPoints: "13.20",
    status: "Completed",
    url: "https://conncoll.smartcatalogiq.com/en/2022-2023/catalog/courses/psy-psychology/300/psy-321",
  },
  {
    requirement: "Human Anatomy and lab",
    course: "ANATOMY 001 - Intro to Human Anatomy (LACC)",
    units: "4.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lacc.edu/sites/lacc.edu/files/2025-08/Complete%20LACC%202025-26%20College%20Catalog_0.pdf#page=234",
  },
  {
    requirement: "Human Physiology and lab",
    course: "PHYSIOL 001 - Intro to Human Physiology (Los Angeles Harbor College)",
    units: "4.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lahc.edu/sites/lahc.edu/files/2025-12/LAHC%20Master%20Catalog%20File%202025%20Final%20Draft%C2%A0(1)%20-%20Updated%2012.17.25.pdf#page=194",
  },
  {
    requirement: "Nursing Clinical Skills (nursing-relevant elective)",
    course: "NRS-HCA 056 - Essent Prac Skil Nrs (WLAC)",
    units: "1.00",
    grade: "P",
    status: "Completed",
    url: "https://www.wlac.edu/sites/wlac.edu/files/2024-08/catalog.pdf#page=212",
  },
  {
    requirement: "Ethics (nursing-relevant elective)",
    course: "PHILOS 020 - Ethics (LACC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
  },
  {
    requirement: "General Psychology (additional coursework)",
    course: "PSYC C1000 - Intro to Psychology (LACC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
  },
  {
    requirement: "Critical Thinking / Logic (nursing-relevant elective)",
    course: "PHILOS 006 - Logic in Practice (ELAC)",
    units: "3.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
  },
  {
    requirement: "English Composition",
    course: "ENGL C1000 - Academic Reading & Writing (LAHC)",
    units: "3.00",
    grade: "In Progress",
    status: "In Progress",
  },
  {
    requirement: "Organic Chemistry and lab",
    course: "CHEM 051 – Fundamentals of Chemistry I (LAVC)",
    units: "5.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lavc.edu/sites/lavc.edu/files/2025-08/LAVC%20Catalog%202025-2026.pdf#page=175",
  },
  {
    requirement: "Biochemistry",
    course: "CHEM 051 – Fundamentals of Chemistry I (LAVC, includes biochemistry topics)",
    units: "5.00",
    grade: "A",
    gpa: "4.00",
    status: "Completed",
    url: "https://www.lavc.edu/sites/lavc.edu/files/2025-08/LAVC%20Catalog%202025-2026.pdf#page=175",
  },
  {
    requirement: "English Composition II / Critical Thinking",
    course: "ENGL C1001 - Critical Thinking & Writing (LACCD)",
    units: "3.00",
    grade: "Enrolled",
    status: "Enrolled (Winter 2027)",
  },
  {
    requirement: "Verbal Communication Skills (additional coursework)",
    course: "COMM 151 - Small Group Communication (LACCD)",
    units: "3.00",
    grade: "Enrolled",
    status: "Enrolled (Winter 2027)",
  },
  {
    requirement: "Nursing Clinical Skills (nursing-relevant elective)",
    course: "NRS-HCA 400 - Acute Care Nursing Assistant, hospital externship (WLAC)",
    units: "3.00",
    grade: "Enrolled",
    status: "Enrolled (Winter 2027)",
  },
  {
    requirement: "General Chemistry and lab",
    course: "CHEM 101 - General Chemistry I (LACCD)",
    units: "5.00",
    grade: "Enrolled",
    status: "Enrolled (Spring 2027)",
  },
];

/**
 * LACCD's record through CHEM 051 and PHILOS 020, Fall 2026 (student
 * records, Dec 22, 2026): 189 grade points over 50 graded units, printed
 * there as 3.780.
 */
export const laccdPostedRecord = { gradedUnits: 50, gradePoints: 189, gpa: '3.780' } as const;

/**
 * Connecticut College's transcript, overall: its own courses plus the three
 * it accepted in transfer (Trinity Christian BUS 201, CSUN PS 345, UMass
 * Amherst PSYC 350). 421.9 grade points over 127 graded credits, on its
 * scale of A- = 3.7, B+ = 3.3, which reproduces both GPAs it prints (3.278
 * institutional, 3.322 overall). Pass, S* and W grades carry no points.
 */
export const connCollegeRecord = { gradedUnits: 127, gradePoints: 421.9, gpa: '3.322' } as const;

/** Terms LACCD's record prints a 4.000 GPA for (student records, Dec 18, 2026). */
export const laccdTermHonors: { term: string; gpa: string; courses: string; honor?: string }[] = [
  {
    term: 'Spring 2026',
    gpa: '4.00',
    courses: 'Anatomy, Child Development, Microbiology, Physiology, Sociology',
    honor: "Full Time Dean's Honor List",
  },
  { term: 'Summer 2026', gpa: '4.00', courses: 'STAT 101, POL SCI 019' },
];

/**
 * Fall 2026's other final grades (iLearn, Dec 20, 2026), on top of the record
 * above. A course leaves this list when LACCD posts its grade, or it would
 * count twice. CHICANO 008 and ENGL C1000 have work still being graded, so neither
 * counts yet.
 */
export const fall2026Grades: GradedCourse[] = [
  { course: 'PHILOS 006 Logic in Practice', units: 3, grade: 'A' },
  { course: 'PSYC C1000 Intro to Psychology', units: 3, grade: 'A' },
];

/**
 * The science prerequisites taken at LACCD: the four Azusa Pacific's ELM
 * lists (anatomy, physiology, organic chemistry with biochemistry, which its
 * transfer guidelines map to CHEM 051, and microbiology). CHEM 060 (Winter
 * 2026) was a W and carries no grade. CHEM 051 counts once, although it
 * fills two rows of the prerequisite table.
 */
export const laccdSciencePrerequisites: GradedCourse[] = [
  { course: 'ANATOMY 001', subject: 'Anatomy', units: 4, grade: 'A' },
  { course: 'PHYSIOL 001', subject: 'Physiology', units: 4, grade: 'A' },
  { course: 'MICRO 020', subject: 'Microbiology', units: 4, grade: 'A' },
  { course: 'CHEM 051', subject: 'Chemistry', units: 5, grade: 'A' },
];

/**
 * Graduation petitions LACCD has accepted or received but not posted an award
 * for (student records, Dec 20, 2026). Posted awards (the two Liberal Arts
 * A.A.s, the CNA and CHW certificates of completion) and the denied petition
 * are not here.
 */
export const degreePetitions: DegreePetition[] = [
  {
    college: 'West Los Angeles College',
    term: 'Fall 2026',
    awards: ['A.S. Health Science', 'Emergency Medical Technician Certificate of Achievement'],
  },
  {
    college: 'West Los Angeles College',
    term: 'Fall 2026',
    awards: ['A.A. Health Professions'],
  },
  {
    college: 'Los Angeles City College',
    term: 'Winter 2027',
    awards: ['Cal-GETC Certificate of Achievement'],
  },
  {
    college: 'Los Angeles Trade-Technical College',
    term: 'Spring 2027',
    awards: [
      'A.A. Interdisciplinary Studies: Arts and Sciences',
      'A.A. Liberal Arts: Math, Physical and Natural Sciences',
      'A.A. Liberal Arts: Behavioral and Social Sciences',
      'Pre-Health Professions I and II Certificates of Achievement',
    ],
  },
  {
    college: 'Los Angeles City College',
    term: 'Summer 2026',
    awards: ['A.S. Pre-Allied Health'],
    note: 'needs general chemistry: CHEM 101, enrolled for Spring 2027',
  },
];

export const honorsAndAffiliations: HonorItem[] = [
  {
    label: "NREMT EMT Item Review Panel, National Registry of EMTs (Jul 2026)",
    url: "https://www.nremt.org/verify-credentials",
  },
  {
    label: "Associate of Arts, Magna Cum Laude, Los Angeles City College (Aug 2026)",
  },
  {
    label: "Full Time Dean's Honor List, LACCD (Jun 2026)",
  },
  {
    label: "Delta Epsilon Tau International Honor Society (Jun 2025)",
    url: "https://www.deac.org/discover-deac/delta-epsilon-tau-honor-society/",
  },
  {
    label: "Provost's List (3 terms) and Dean's List, Elmbridge University (2023–2026)",
  },
  {
    label: "2eASD Grant Scholarship, UCONN (May 2024)",
    url: "https://giftedasd.project.uconn.edu/",
  },
  {
    label: "Ammerman Center Bridget Baird Award (2021)",
    url: "https://www.conncoll.edu/academics/ammerman-center/",
  },
  {
    label: "Top Emerging Talent, Pangea.app Accelerator (Jun 2021)",
    url: "https://pangea.app/",
  },
  {
    label: "Jacobs Design Prize First Place - C19 BayShield (Jun 2020)",
    url: "https://jacobsinstitute.berkeley.edu/",
  },
  {
    label: "GitHub Arctic Code Vault Contributor (Jun 2020)",
    url: "https://archiveprogram.github.com/arctic-vault/",
  },
  {
    label: "Impact Labs Fellow (Jan 2020)",
    url: "https://www.impactlabs.io/",
  },
  {
    label: "Science Leaders Program and Ammerman Center Scholar, Connecticut College (2017–2021)",
  },
  {
    label: "Young Expert Designation, Bridges Academy's highest honor, for neuroscience and artificial intelligence research (May 2017)",
  },
];
