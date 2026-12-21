import { sortByDateDesc } from '@/data/dateOrdering';
import type {
  EducationItem,
  EducationVerificationLink,
  GradedCourse,
  HonorItem,
  LetterGrade,
  PrerequisiteCourse,
} from '@/data/education';

const NON_FINALIZED_STATUS_TOKENS = [
  'in progress',
  'planned',
  'pending',
  'tbd',
  'enrolled',
  'not started',
] as const;

export interface SortedPrerequisiteCourse extends PrerequisiteCourse {
  /** Precomputed once during sorting so render paths never rescan status tokens. */
  nonFinalized: boolean;
}

export interface SortedEducationItem extends EducationItem {
  /** Precomputed once at build — verificationLinks[1..] render as pill links,
   *  so the render path never re-slices per render. */
  pillLinks: EducationVerificationLink[];
}

export interface PrerequisiteProgress {
  completed: number;
  total: number;
  /** 0-100, rounded — the width the progress bar animates to. */
  percent: number;
}

export interface EducationCollections {
  sortedEducationItems: SortedEducationItem[];
  sortedHonorsAndAffiliations: HonorItem[];
  sortedPrerequisiteCourses: SortedPrerequisiteCourse[];
  prerequisiteProgress: PrerequisiteProgress;
}

const EMPTY_PILL_LINKS: EducationVerificationLink[] = [];

/** How many detail lines an education card shows before the rest fold away. */
export const EDUCATION_DETAILS_VISIBLE = 4;

export interface FoldedDetails {
  /** Always on the card. */
  visible: string[];
  /** Behind the card's disclosure; empty when the card shows everything. */
  folded: string[];
}

/**
 * Split a card's detail lines into the ones it always shows and the ones it
 * folds behind a disclosure.
 *
 * The cards share a grid row, so each is as tall as the tallest. One card
 * with nine lines beside cards with two to five left those three stretched
 * to 1,293px around 293–541px of content (measured at 1440px, 2026-12). The
 * fold keeps the row near the height of an ordinary card.
 *
 * A fold that would hide a single line shows it instead: the control would
 * take the room the line needs.
 */
export function foldEducationDetails(
  details: string[],
  visibleCount: number = EDUCATION_DETAILS_VISIBLE,
): FoldedDetails {
  if (details.length <= visibleCount + 1) return { visible: details, folded: [] };
  return { visible: details.slice(0, visibleCount), folded: details.slice(visibleCount) };
}

export function isNonFinalizedCourseStatus(status: string): boolean {
  // Stryker disable next-line MethodExpression: the match below is
  // `.includes(token)` (unanchored substring search), never an exact-equality
  // or start/end-anchored check, so leading/trailing whitespace on the full
  // string can never prevent a token from being found — trim() has no
  // observable effect on this function's return value for any input. Hand-
  // verified: removing `.trim()` here leaves the full education suite
  // (including a padded-whitespace input case) passing unchanged.
  const normalized = status.trim().toLowerCase();

  return NON_FINALIZED_STATUS_TOKENS.some((token) => normalized.includes(token));
}

export function formatGradeDisplay(grade: string, gpa?: string): string {
  if (!gpa) return grade;
  return `${grade} (${gpa})`;
}

export function sortPrerequisiteCourses(courses: PrerequisiteCourse[]): SortedPrerequisiteCourse[] {
  // Decorate-sort-undecorate: the status token scan runs once per course,
  // not once per comparison inside the sort.
  const decorated = courses.map((course) => ({
    course,
    nonFinalized: Number(isNonFinalizedCourseStatus(course.status)),
  }));

  decorated.sort((left, right) => {
    const bucketDiff = left.nonFinalized - right.nonFinalized;
    if (bucketDiff !== 0) return bucketDiff;

    const requirementDiff = left.course.requirement.localeCompare(right.course.requirement);
    if (requirementDiff !== 0) return requirementDiff;

    return left.course.course.localeCompare(right.course.course);
  });

  // Keep the flag on the sorted item so consumers read a boolean instead of
  // re-running the token scan per row per render.
  return decorated.map((entry) => ({ ...entry.course, nonFinalized: entry.nonFinalized === 1 }));
}

function decorateEducationItems(items: EducationItem[]): SortedEducationItem[] {
  const decorated: SortedEducationItem[] = [];
  for (const item of items) {
    decorated.push({
      ...item,
      pillLinks:
        item.verificationLinks && item.verificationLinks.length > 1
          ? item.verificationLinks.slice(1)
          : EMPTY_PILL_LINKS,
    });
  }
  return decorated;
}

/**
 * Completed/total prerequisite counts, single pass over the already-decorated
 * list (reuses each course's precomputed `nonFinalized` flag rather than
 * re-scanning status text). A course with zero total courses reports 0%
 * rather than dividing by zero.
 */
export function calculatePrerequisiteProgress(courses: SortedPrerequisiteCourse[]): PrerequisiteProgress {
  let completed = 0;
  for (const course of courses) {
    if (!course.nonFinalized) completed += 1;
  }
  const total = courses.length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export function buildEducationCollections(
  educationItems: EducationItem[],
  prerequisiteCourses: PrerequisiteCourse[],
  honorsAndAffiliations: HonorItem[]
): EducationCollections {
  const sortedPrerequisiteCourses = sortPrerequisiteCourses(prerequisiteCourses);
  return {
    sortedEducationItems: decorateEducationItems(sortByDateDesc(educationItems, (item) => item.period)),
    sortedHonorsAndAffiliations: sortByDateDesc(honorsAndAffiliations, (item) => item.label),
    sortedPrerequisiteCourses,
    prerequisiteProgress: calculatePrerequisiteProgress(sortedPrerequisiteCourses),
  };
}

/** Graded units and grade points summed across records, for a GPA over all of them. */
export function combineRecords(
  records: readonly { gradedUnits: number; gradePoints: number }[],
): { gradedUnits: number; gradePoints: number } {
  let gradedUnits = 0;
  let gradePoints = 0;
  for (const record of records) {
    gradedUnits += record.gradedUnits;
    gradePoints += record.gradePoints;
  }
  return { gradedUnits, gradePoints };
}

/** Grade points per unit on LACCD's scale, which has no plus or minus. */
export const GRADE_POINTS: Record<LetterGrade, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 };

export interface GpaFigure {
  units: number;
  points: number;
  /** Units-weighted GPA, to `decimals` places. */
  gpa: string;
}

/**
 * A GPA derived from its courses, optionally on top of a record's already
 * posted totals, so the printed figure can never drift from what it sums.
 * `decimals` follows the source being matched: LACCD prints three places.
 */
export function calculateGpa(
  courses: GradedCourse[],
  decimals: number,
  base: { gradedUnits: number; gradePoints: number } = { gradedUnits: 0, gradePoints: 0 },
): GpaFigure {
  let units = base.gradedUnits;
  let points = base.gradePoints;
  for (const course of courses) {
    units += course.units;
    points += GRADE_POINTS[course.grade] * course.units;
  }
  const gpa = units === 0 ? '—' : (points / units).toFixed(decimals);
  return { units, points, gpa };
}
