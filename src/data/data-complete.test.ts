import { describe, expect, it } from 'vitest';

import { certifications, inProgressCertifications } from './certifications';
import { socialPlatforms } from './contact';
import {
  degreePetitions,
  educationItems,
  fall2026Grades,
  honorsAndAffiliations,
  laccdPostedRecord,
  laccdSciencePrerequisites,
  laccdTermHonors,
  connCollegeRecord,
  prerequisiteCourses,
} from './education';
import { experiences } from './experience';
import { projects } from './projects';
import { skills } from './skills';
import { testimonials } from './testimonials';
import { sortByDateDesc } from './dateOrdering';

describe('data module coverage', () => {
  it('contains populated clinical and education data', () => {
    expect(certifications.length).toBeGreaterThan(0);
    expect(inProgressCertifications.length).toBeGreaterThan(0);
    expect(educationItems.length).toBeGreaterThan(0);
    expect(prerequisiteCourses.length).toBeGreaterThan(0);
    expect(honorsAndAffiliations.length).toBeGreaterThan(0);
  });

  it('contains populated experience, projects, and testimonials', () => {
    expect(experiences.length).toBeGreaterThan(0);
    expect(projects.length).toBeGreaterThan(0);
    expect(testimonials.length).toBeGreaterThan(0);
  });

  it('contains social and skills definitions', () => {
    expect(socialPlatforms.length).toBeGreaterThan(0);
    expect(skills.technical.length).toBeGreaterThan(0);
    expect(skills.domains.length).toBeGreaterThan(0);
    expect(skills.certifications.length).toBeGreaterThan(0);
  });

  it('records the four recently-completed nursing prerequisite courses with A grades', () => {
    const find = (courseFragment: string) =>
      prerequisiteCourses.find((c) => c.course.includes(courseFragment));

    const anatomy = find('ANATOMY 001');
    expect(anatomy?.grade).toBe('A');
    expect(anatomy?.gpa).toBe('4.00');
    expect(anatomy?.status).toBe('Completed');

    const physiology = find('PHYSIOL 001');
    expect(physiology?.grade).toBe('A');
    expect(physiology?.gpa).toBe('4.00');
    expect(physiology?.status).toBe('Completed');

    const childDev = find('CH DEV 001');
    expect(childDev?.grade).toBe('A');
    expect(childDev?.gpa).toBe('4.00');
    expect(childDev?.status).toBe('Completed');

    const sociology = find('SOC 001');
    expect(sociology?.grade).toBe('A');
    expect(sociology?.gpa).toBe('4.00');
    expect(sociology?.status).toBe('Completed');
  });

  it('records LACCD nursing prerequisite coursework with current transcript GPA and Dean’s Honor', () => {
    const laccd = educationItems.find((item) =>
      item.institution.includes('Los Angeles Community College District')
    );

    expect(laccd).toBeDefined();
    // LACCD's program of study expects completion Jun 7, 2027 (Health Science A.S.).
    expect(laccd?.period).toBe('Sep 2025 - Jun 2027');
    // The cumulative GPA is not a typed line here: the GPA card derives it
    // from laccdPostedRecord and fall2026Grades (education-logic.test.ts).
    expect(laccd?.details.some((d) => /GPA: \d/.test(d) && d.includes('Cumulative'))).toBe(false);
    expect(laccdTermHonors.some((t) => t.courses.includes('POL SCI 019'))).toBe(true);
    expect(laccd?.details.some((d) => d.includes('ENGL C1000'))).toBe(true);
    expect(laccdTermHonors.some((t) => t.honor === "Full Time Dean's Honor List")).toBe(true);
    expect(laccd?.details.some((d) => d.includes('CHEM 051'))).toBe(true);
    expect(laccd?.details.some((d) => d.includes('EKG'))).toBe(true);

    const sortedByDate = sortByDateDesc(educationItems, (item) => item.period);
    expect(sortedByDate[0].institution).toContain('Los Angeles Community College District');
  });

  it('records the Aug 2026 Associate of Arts and its Magna Cum Laude honor', () => {
    const laccd = educationItems.find((item) =>
      item.institution.includes('Los Angeles Community College District')
    );
    expect(laccd?.credential).toContain('Associate of Arts');
    expect(laccd?.credential).toContain('Nursing Prerequisite Coursework');
    expect(
      laccd?.details.some(
        (d) => d.includes('Natural and Applied Sciences and Mathematics') && d.includes('Magna Cum Laude') && d.includes('Aug 2026')
      )
    ).toBe(true);
    expect(honorsAndAffiliations.some((h) => h.label.includes('Magna Cum Laude'))).toBe(true);
  });

  it('lists both posted A.A. degrees as awarded and every petitioned award as pending', () => {
    // LACCD student records, Dec 18, 2026: the Summer 2026 graduation
    // application awarded BOTH Liberal Arts A.A.s (Natural and Applied
    // Sciences; Social and Behavioral Sciences). The Oct 1 petition note that
    // said Social and Behavioral was not awarded was overtaken when its
    // course substitutions were honored.
    const laccd = educationItems.find((item) =>
      item.institution.includes('Los Angeles Community College District')
    );
    const awarded = laccd?.details.find((d) => d.includes('Magna Cum Laude'));
    expect(awarded).toContain('Social and Behavioral Sciences');
    expect(awarded).not.toMatch(/pending|petitioned/i);

    // Petitioned awards live in degreePetitions, every one rendered with a
    // Pending tag (education-ordering.test.tsx), and none is a posted award.
    for (const petition of degreePetitions) {
      expect(petition.awards.join(' | ')).not.toMatch(/Natural and Applied|Social and Behavioral Sciences/);
    }

    // Pre-Allied Health: the LACC evaluator ruled it needs CHEM 060 or
    // CHEM 101. CHEM 051 does not complete it (the site said so until
    // 2026-12-18); it completes WLAC's A.S. Health Science instead.
    const awardsOf = (p: (typeof degreePetitions)[number]) => p.awards.join(' | ');
    const preAllied = degreePetitions.find((p) => awardsOf(p).includes('Pre-Allied Health'));
    expect(preAllied?.note).toContain('CHEM 101');
    expect(preAllied?.note).not.toContain('CHEM 051');
    expect(degreePetitions.some((p) => awardsOf(p).includes('A.S. Health Science'))).toBe(true);

    // Every not-yet-posted award is on the list.
    for (const award of ['Cal-GETC', 'Health Professions', 'Pre-Health Professions', 'Interdisciplinary Studies']) {
      expect(degreePetitions.some((p) => awardsOf(p).includes(award)), award).toBe(true);
    }
  });

  it('counts only Fall 2026 courses with a final grade, and each science prerequisite once', () => {
    // iLearn, Dec 20, 2026: PHILOS 006 and PSYC C1000 have their final
    // grades. CHICANO 008's final and ENGL C1000's research paper are still
    // being graded, so neither may count yet. CHEM 051 posted by Dec 22, so
    // it is inside laccdPostedRecord and listing it here would count it twice.
    const finals = fall2026Grades.map((c) => c.course).join(' | ');
    expect(finals).not.toContain('CHEM 051');
    expect(finals).toContain('PHILOS 006');
    expect(finals).toContain('PSYC C1000');
    expect(finals).not.toMatch(/CHICANO|ENGL/);

    // Connecticut College's record reproduces its printed overall GPA, and
    // the education card prints the same figure.
    expect((connCollegeRecord.gradePoints / connCollegeRecord.gradedUnits).toFixed(3)).toBe(connCollegeRecord.gpa);
    const conn = educationItems.find((item) => item.institution === 'Connecticut College');
    expect(conn?.details.some((d) => d.includes(`Overall GPA: ${connCollegeRecord.gpa}`))).toBe(true);

    // LACCD's posted record reproduces its own printed GPA.
    expect((laccdPostedRecord.gradePoints / laccdPostedRecord.gradedUnits).toFixed(3)).toBe(laccdPostedRecord.gpa);

    // Anatomy, physiology, microbiology, chemistry: CHEM 051 once, though it
    // fills two prerequisite rows; CHEM 060 was a W and has no grade.
    const science = laccdSciencePrerequisites.map((c) => c.course);
    expect(science).toEqual(['ANATOMY 001', 'PHYSIOL 001', 'MICRO 020', 'CHEM 051']);
    expect(laccdSciencePrerequisites.map((c) => c.subject)).toEqual(['Anatomy', 'Physiology', 'Microbiology', 'Chemistry']);
  });

  it('records the Spring 2027 RBT program acceptance as not yet started', () => {
    // Acceptance letter from LACC's RBT program, Dec 2026: the morning cohort,
    // five courses of 24 + 45 + 24 + 18 + 36 hours, Feb 8 to May 30, 2027.
    const rbt = inProgressCertifications.find((c) => c.name.includes('Registered Behavior Technician'));
    expect(rbt?.status).toMatch(/^Accepted/);
    expect(rbt?.expectedCompletion).toMatch(/^May 2027/);
    const laccd = educationItems.find((item) => item.institution.includes('Los Angeles Community College District'));
    const line = laccd?.details.find((d) => d.includes('Registered Behavior Technician'));
    expect(line).toContain('147 hours');
    expect(line).toContain('accepted');
  });

  it('lists enrolled Winter and Spring 2027 courses as not yet graded', () => {
    for (const code of ['ENGL C1001', 'COMM 151', 'NRS-HCA 400', 'CHEM 101']) {
      const course = prerequisiteCourses.find((c) => c.course.includes(code));
      expect(course, code).toBeDefined();
      expect(course?.status).toMatch(/^Enrolled \((Winter|Spring) 2027\)$/);
      expect(course?.gpa).toBeUndefined();
    }
  });

  it('records the Summer 2026 STAT 101 statistics course as completed with an A', () => {
    const stat101 = prerequisiteCourses.find((c) => c.course.includes('STAT 101'));

    expect(stat101).toBeDefined();
    expect(stat101?.requirement).toBe('Statistics');
    expect(stat101?.units).toBe('4.00');
    expect(stat101?.grade).toBe('A');
    expect(stat101?.gpa).toBe('4.00');
    expect(stat101?.status).toBe('Completed');

    // STAT 101 REPLACES the Connecticut College statistics course (PSY 201,
    // C) rather than sitting alongside it — exactly one statistics row.
    expect(prerequisiteCourses.filter((c) => c.requirement.startsWith('Statistics'))).toHaveLength(1);
    expect(prerequisiteCourses.some((c) => c.course.includes('PSY 201'))).toBe(false);
  });

  it('marks both CHEM 051 prerequisite entries completed with their final grade', () => {
    // iLearn gave CHEM 051 its final grade, A, on Dec 20, 2026.
    const chem051Entries = prerequisiteCourses.filter((c) => c.course.includes('CHEM 051'));

    expect(chem051Entries.length).toBeGreaterThanOrEqual(2);
    for (const entry of chem051Entries) {
      expect(entry.grade).toBe('A');
      expect(entry.gpa).toBe('4.00');
      expect(entry.status).toBe('Completed');
    }

    const plannedChem = prerequisiteCourses.filter(
      (c) => c.course.includes('CHEM') && c.status === 'Planned'
    );
    expect(plannedChem).toHaveLength(0);
  });

  it('includes Spring 2026 Full Time Dean’s Honor List in honors and affiliations', () => {
    const springHonor = honorsAndAffiliations.find((h) => h.label.includes('Jun 2026'));

    expect(springHonor).toBeDefined();
    expect(springHonor?.label).toContain("Dean's Honor List");
    expect(springHonor?.label).toContain('LACCD');
  });

  it('includes the NREMT EMT Item Review Panel recognition, second only to the A.A.', () => {
    const panelHonor = honorsAndAffiliations.find((h) => h.label.includes('Item Review Panel'));

    expect(panelHonor).toBeDefined();
    expect(panelHonor?.label).toContain('National Registry of EMTs');
    expect(panelHonor?.label).toContain('Jul 2026');
    expect(panelHonor?.url).toBe('https://www.nremt.org/verify-credentials');

    const sortedHonors = sortByDateDesc(honorsAndAffiliations, (h) => h.label);
    // The Aug 2026 A.A. (Magna Cum Laude) is now the newest; the Jul 2026
    // panel follows it.
    expect(sortedHonors[0].label).toContain('Magna Cum Laude');
    expect(sortedHonors[1].label).toContain('Item Review Panel');
  });

  it('preserves testimonial source links for externally referenced recommendations', () => {
    const joy = testimonials.find((testimonial) => testimonial.name === 'Dr. Joy Lawson Davis, Ed.D.');

    expect(joy).toBeTruthy();
    expect(joy?.profileUrl).toBe('https://www.linkedin.com/in/drjoybrighttalentedblack/');
    expect(joy?.originalPostUrl).toBe(
      'https://www.facebook.com/joyld1/posts/pfbid0261cux8P1tjRCUGC9WyJpk8fxzpNnxbYQeceKUNX7T6aFMy4H89XgVPcmwdd6BHGLl'
    );

    const sourcedTestimonials = testimonials.filter((testimonial) => testimonial.originalPostUrl);
    expect(sourcedTestimonials.length).toBeGreaterThan(0);

    for (const testimonial of sourcedTestimonials) {
      expect(testimonial.profileUrl).toBeTruthy();
      expect(() => new URL(testimonial.originalPostUrl as string)).not.toThrow();
    }
  });

  it('never sets companyUrl without company — the link would silently never render', () => {
    // TestimonialCard only renders the company block (link included) when
    // `company` is truthy — a companyUrl set alongside a missing company
    // string is dead data: the link exists in the object but never reaches
    // the DOM. Found 2026-07: Vinicius SantAnna had a verified, live
    // dutchie.com companyUrl that had never once rendered.
    const orphanedCompanyUrls = testimonials.filter((t) => t.companyUrl && !t.company);
    expect(
      orphanedCompanyUrls.map((t) => t.name),
      'these testimonials have a companyUrl but no company text, so the link never renders — add the company name',
    ).toEqual([]);
  });

  it('reports testimonial data-completeness gaps for visibility (does not fail the build)', () => {
    // Not every gap is fixable — many recommenders' companies or LinkedIn
    // profile URLs simply aren't public/known, and guessing a profile URL
    // risks linking a testimonial to a stranger, which is worse than no
    // link. This surfaces the current gap count in test output so it stays
    // visible and doesn't silently grow, without blocking commits over
    // information nobody can verify.
    const missingCompany = testimonials.filter((t) => !t.company).map((t) => t.name);
    const missingProfile = testimonials.filter((t) => !t.profileUrl).map((t) => t.name);
    console.log(
      `testimonials: ${missingCompany.length}/${testimonials.length} missing company, ` +
        `${missingProfile.length}/${testimonials.length} missing profileUrl`,
    );
    expect(testimonials.length).toBeGreaterThan(0);
  });
});
