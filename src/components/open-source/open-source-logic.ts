import type { Benchmark, BenchmarkUnit, MergedPullRequest, UpstreamProject, UpstreamProjectId } from '@/data/openSource';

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

/** The year the merge calendar draws. */
export const CALENDAR_YEAR = 2026;

const COUNT_FORMAT = new Intl.NumberFormat('en-US');

/** 3806 -> "3,806". */
export function formatCount(value: number): string {
  return COUNT_FORMAT.format(value);
}

/** The most lines any one pull request changed (added plus removed). */
export function largestChange(pullRequests: MergedPullRequest[]): number {
  let largest = 0;
  for (const pr of pullRequests) {
    const total = pr.additions + pr.deletions;
    if (total > largest) largest = total;
  }
  return largest;
}

export interface DiffBar {
  /** Share of the bar's track drawn green, 0-100. */
  addedPercent: number;
  /** Share of the bar's track drawn red, 0-100. */
  deletedPercent: number;
}

function toTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * A pull request's diff as one bar: its length is the lines changed on a log
 * scale against the largest pull request (a linear one would draw a 2-line fix
 * as a dot beside a 3,985-line feature), split green and red by the share of
 * lines added and removed.
 */
export function diffBar(additions: number, deletions: number, largest: number): DiffBar {
  const total = additions + deletions;
  if (total <= 0 || largest <= 0) return { addedPercent: 0, deletedPercent: 0 };
  const length = Math.min(100, (Math.log1p(total) / Math.log1p(largest)) * 100);
  const addedPercent = toTenth((length * additions) / total);
  return { addedPercent, deletedPercent: toTenth(length - addedPercent) };
}

export type WallSize = 'lead' | 'major' | 'minor';

/** Type size of a project on the wall, by how many of its pull requests merged. */
export const WALL_SIZE_CLASS: Record<WallSize, string> = {
  lead: 'text-4xl md:text-6xl',
  major: 'text-3xl md:text-5xl',
  minor: 'text-2xl md:text-4xl',
};

/** Five or more merged pull requests lead the wall; three or more are major. */
export function wallSize(count: number): WallSize {
  if (count >= 5) return 'lead';
  if (count >= 3) return 'major';
  return 'minor';
}

export interface WallEntry {
  id: UpstreamProjectId;
  name: string;
  count: number;
  size: WallSize;
}

/** The projects as the wall names them: most merged first, then by name. */
export function projectWall(groups: ProjectGroup[]): WallEntry[] {
  const wall: WallEntry[] = [];
  for (const group of groups) {
    const count = group.pullRequests.length;
    wall.push({ id: group.project.id, name: group.project.name, count, size: wallSize(count) });
  }
  wall.sort((a, b) => (a.count === b.count ? a.name.localeCompare(b.name) : b.count - a.count));
  return wall;
}

/** The id of a project's card, which its name on the wall links to. */
export function projectAnchor(id: UpstreamProjectId): string {
  return `open-source-${id}`;
}

/** "1 pull request", "29 pull requests". */
export function pluralize(count: number, noun: string): string {
  return `${formatCount(count)} ${noun}${count === 1 ? '' : 's'}`;
}

/** Each project's display name by id, for O(1) lookups. */
export function buildProjectNameMap(projects: UpstreamProject[]): Map<UpstreamProjectId, string> {
  const names = new Map<UpstreamProjectId, string>();
  for (const project of projects) names.set(project.id, project.name);
  return names;
}

/** How many times smaller the change made the number: before over after. */
export function improvementFactor(benchmark: Benchmark): number {
  return benchmark.before / benchmark.after;
}

/** 92.12 -> "92×", 4.56 -> "4.6×": whole numbers from ten up. */
export function formatFactor(factor: number): string {
  return factor >= 10 ? `${Math.round(factor)}×` : `${Math.round(factor * 10) / 10}×`;
}

/** 31.966 -> "32.0 s", 0.347 -> "0.35 s". */
export function formatSeconds(seconds: number): string {
  return `${seconds >= 10 ? seconds.toFixed(1) : seconds.toFixed(2)} s`;
}

/** 13,571,809 -> 2,316,463 is "83%": the share of the number that went away. */
export function formatReduction(benchmark: Benchmark): string {
  return `${Math.round((1 - benchmark.after / benchmark.before) * 100)}%`;
}

/** The big number and the words under it: time reads as a multiple, tokens as a share saved. */
const BENCHMARK_FIGURE: Record<BenchmarkUnit, (benchmark: Benchmark) => { figure: string; caption: string }> = {
  seconds: (benchmark) => ({ figure: formatFactor(improvementFactor(benchmark)), caption: 'faster' }),
  tokens: (benchmark) => ({ figure: formatReduction(benchmark), caption: 'fewer tokens' }),
};

export function benchmarkFigure(benchmark: Benchmark): { figure: string; caption: string } {
  return BENCHMARK_FIGURE[benchmark.unit](benchmark);
}

const BENCHMARK_DETAIL: Record<BenchmarkUnit, (before: number, after: number) => string> = {
  seconds: (before, after) => `${formatSeconds(before)} before, ${formatSeconds(after)} after, timed in the pull request`,
  tokens: (before, after) => `${formatCount(before)} tokens before, ${formatCount(after)} after, counted in the pull request`,
};

/** "80,000 sites: 32.0 s before, 0.35 s after, timed in the pull request". */
export function describeBenchmark(benchmark: Benchmark): string {
  return `${benchmark.size}: ${BENCHMARK_DETAIL[benchmark.unit](benchmark.before, benchmark.after)}`;
}

export interface HeadlineBenchmark {
  pullRequest: MergedPullRequest;
  benchmark: Benchmark;
  factor: number;
}

/**
 * The merged pull request with the largest measured improvement in each unit,
 * largest factor first. The section calls these out, so data without any is
 * an error at build time.
 */
export function headlineBenchmarks(pullRequests: MergedPullRequest[]): HeadlineBenchmark[] {
  const best = new Map<BenchmarkUnit, HeadlineBenchmark>();
  for (const pr of pullRequests) {
    if (!pr.benchmark) continue;
    const factor = improvementFactor(pr.benchmark);
    const leader = best.get(pr.benchmark.unit);
    if (!leader || factor > leader.factor) best.set(pr.benchmark.unit, { pullRequest: pr, benchmark: pr.benchmark, factor });
  }
  if (best.size === 0) throw new Error('no merged pull request carries a benchmark for the section to call out');
  return Array.from(best.values()).sort((a, b) => b.factor - a.factor);
}

/** The first note leads the section, set large; the rest follow it. */
export function splitLeadNote<T>(notes: T[]): { lead: T; rest: T[] } {
  if (notes.length === 0) throw new Error('the section needs at least one maintainer note to lead with');
  return { lead: notes[0], rest: notes.slice(1) };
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
