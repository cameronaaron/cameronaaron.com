import type { MergedPullRequest, UpstreamProject, UpstreamProjectId } from '@/data/openSource';

/** Everything the section says in numbers, derived from the rows in one pass. */
export interface ContributionSummary {
  pullRequests: number;
  projects: number;
  repositories: number;
  additions: number;
  deletions: number;
}

export function summarizeContributions(pullRequests: MergedPullRequest[]): ContributionSummary {
  const projects = new Set<UpstreamProjectId>();
  const repositories = new Set<string>();
  let additions = 0;
  let deletions = 0;
  for (const pr of pullRequests) {
    projects.add(pr.project);
    repositories.add(pr.repository);
    additions += pr.additions;
    deletions += pr.deletions;
  }
  return {
    pullRequests: pullRequests.length,
    projects: projects.size,
    repositories: repositories.size,
    additions,
    deletions,
  };
}

export interface ProjectGroup {
  project: UpstreamProject;
  /** Newest merge first. */
  pullRequests: MergedPullRequest[];
  /** ISO date of the group's newest merge. */
  lastMerged: string;
}

/** Newest merge first; on the same day, the higher-numbered pull request first. */
function compareByMergeDesc(a: MergedPullRequest, b: MergedPullRequest): number {
  if (a.merged !== b.merged) return a.merged < b.merged ? 1 : -1;
  return b.number - a.number;
}

/**
 * Pull requests grouped under the project they landed in, the project with
 * the newest merge first. A pull request naming a project that is not in
 * the list is a data error, so it throws at build time instead of vanishing.
 */
export function groupPullRequestsByProject(
  projects: UpstreamProject[],
  pullRequests: MergedPullRequest[],
): ProjectGroup[] {
  const groups = new Map<UpstreamProjectId, ProjectGroup>();
  for (const project of projects) {
    groups.set(project.id, { project, pullRequests: [], lastMerged: '' });
  }
  for (const pr of pullRequests) {
    const group = groups.get(pr.project);
    if (!group) throw new Error(`pull request ${pr.repository}#${pr.number} names unknown project "${pr.project}"`);
    group.pullRequests.push(pr);
    if (pr.merged > group.lastMerged) group.lastMerged = pr.merged;
  }
  const result: ProjectGroup[] = [];
  for (const group of groups.values()) {
    if (group.pullRequests.length === 0) continue;
    group.pullRequests.sort(compareByMergeDesc);
    result.push(group);
  }
  result.sort((a, b) => (a.lastMerged === b.lastMerged ? a.project.name.localeCompare(b.project.name) : a.lastMerged < b.lastMerged ? 1 : -1));
  return result;
}

export type DiffBlock = 'added' | 'deleted' | 'neutral';

/** The year the merge calendar draws. */
export const CALENDAR_YEAR = 2026;

/** Colour of a diffstat square: the success and danger inks, a faint neutral. */
export const DIFF_BLOCK_CLASS: Record<DiffBlock, string> = {
  added: 'bg-success',
  deleted: 'bg-danger',
  neutral: 'bg-foreground/15',
};

const COUNT_FORMAT = new Intl.NumberFormat('en-US');

/** 3806 -> "3,806". */
export function formatCount(value: number): string {
  return COUNT_FORMAT.format(value);
}

/** GitHub draws a diff's size as five squares; so does this section. */
export const DIFFSTAT_BLOCKS = 5;

/**
 * The squares of a diffstat: green for the share of lines added, red for the
 * share removed. A side with any lines gets at least one square, so a
 * one-line deletion beside a large addition still shows.
 */
export function diffstatBlocks(additions: number, deletions: number, blocks: number = DIFFSTAT_BLOCKS): DiffBlock[] {
  const total = additions + deletions;
  const squares: DiffBlock[] = [];
  if (total === 0) {
    for (let i = 0; i < blocks; i += 1) squares.push('neutral');
    return squares;
  }
  let added = Math.round((additions / total) * blocks);
  if (additions > 0 && added === 0) added = 1;
  if (deletions > 0 && added === blocks) added = blocks - 1;
  for (let i = 0; i < blocks; i += 1) squares.push(i < added ? 'added' : 'deleted');
  return squares;
}

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

function isoToUtcMs(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function utcMsToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export type MergeLevel = 0 | 1 | 2 | 3;

export interface MergeWeek {
  /** ISO date of the week's Sunday. */
  start: string;
  count: number;
  level: MergeLevel;
}

/** A calendar square's colour, from paper to the full primary blue. */
export const MERGE_LEVEL_CLASS: Record<MergeLevel, string> = {
  0: 'bg-foreground/[0.07]',
  1: 'bg-primary/35',
  2: 'bg-primary/65',
  3: 'bg-primary',
};

/** How dark a week's square is: none, one merge, two or three, four or more. */
export function mergeLevel(count: number): MergeLevel {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  return 3;
}

/**
 * One square per week of `year`, Sunday to Saturday, from the week holding
 * January 1 to the week holding December 31, each counting the pull
 * requests merged that week. Merges outside the year are not counted.
 */
export function weeklyMergeCalendar(pullRequests: MergedPullRequest[], year: number): MergeWeek[] {
  const jan1 = Date.UTC(year, 0, 1);
  const dec31 = Date.UTC(year, 11, 31);
  const firstSunday = jan1 - new Date(jan1).getUTCDay() * DAY_MS;
  const weekCount = Math.floor((dec31 - firstSunday) / WEEK_MS) + 1;
  const counts = new Array<number>(weekCount).fill(0);
  for (const pr of pullRequests) {
    const at = isoToUtcMs(pr.merged);
    if (at < jan1 || at > dec31) continue;
    counts[Math.floor((at - firstSunday) / WEEK_MS)] += 1;
  }
  const weeks: MergeWeek[] = [];
  for (let i = 0; i < weekCount; i += 1) {
    weeks.push({ start: utcMsToIso(firstSunday + i * WEEK_MS), count: counts[i], level: mergeLevel(counts[i]) });
  }
  return weeks;
}

/** The week with the most merges; the earlier one on a tie. Undefined when nothing merged. */
export function busiestWeek(weeks: MergeWeek[]): MergeWeek | undefined {
  let best: MergeWeek | undefined;
  for (const week of weeks) {
    if (week.count > 0 && (!best || week.count > best.count)) best = week;
  }
  return best;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** "2026-12-18" -> "Dec 18, 2026", the same in every time zone and locale. */
export function formatMergeDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export interface MonthLabel {
  /** 0-based week column the month's label sits over. */
  column: number;
  label: string;
}

/** A label over the first week that starts in each month. */
export function monthLabels(weeks: MergeWeek[]): MonthLabel[] {
  const labels: MonthLabel[] = [];
  let previousMonth = -1;
  for (let i = 0; i < weeks.length; i += 1) {
    const month = Number(weeks[i].start.slice(5, 7)) - 1;
    const year = Number(weeks[i].start.slice(0, 4));
    if (month !== previousMonth) {
      previousMonth = month;
      // The first column can start in the previous December; it gets no label.
      if (i === 0 && weeks.length > 1 && Number(weeks[1].start.slice(0, 4)) !== year) continue;
      labels.push({ column: i, label: MONTHS[month] });
    }
  }
  return labels;
}

/** What the calendar shows, said in words for a screen reader. */
export function describeCalendar(weeks: MergeWeek[], year: number): string {
  let total = 0;
  let activeWeeks = 0;
  for (const week of weeks) {
    total += week.count;
    if (week.count > 0) activeWeeks += 1;
  }
  const best = busiestWeek(weeks);
  if (!best) return `No pull requests merged in ${year}.`;
  return `${total} pull request${total === 1 ? '' : 's'} merged in ${year}, across ${activeWeeks} week${activeWeeks === 1 ? '' : 's'}; the busiest, the week of ${formatMergeDate(best.start)}, had ${best.count}.`;
}

/** "uutils/awk #240": how a pull request is named on the page. */
export function pullRequestLabel(pr: MergedPullRequest): string {
  return `${pr.repository} #${pr.number}`;
}
