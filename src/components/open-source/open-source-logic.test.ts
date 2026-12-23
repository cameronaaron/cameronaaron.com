import { describe, expect, it } from 'vitest';
import type { MergedPullRequest, UpstreamProject } from '@/data/openSource';
import {
  busiestWeek,
  CALENDAR_YEAR,
  formatCount,
  MERGE_LEVEL_CLASS,
  buildProjectNameMap,
  describeCalendar,
  diffBar,
  formatFactor,
  formatSeconds,
  describeBenchmark,
  benchmarkFigure,
  formatReduction,
  headlineBenchmarks,
  improvementFactor,
  formatMergeDate,
  groupPullRequestsByProject,
  largestChange,
  mergeLevel,
  monthLabels,
  pluralize,
  projectAnchor,
  projectWall,
  pullRequestLabel,
  splitLeadNote,
  summarizeContributions,
  wallSize,
  WALL_SIZE_CLASS,
  weeklyMergeCalendar,
} from './open-source-logic';

function pr(overrides: Partial<MergedPullRequest>): MergedPullRequest {
  return {
    repository: 'owner/repo',
    number: 1,
    title: 'A change',
    url: 'https://github.com/owner/repo/pull/1',
    merged: '2026-12-01',
    additions: 10,
    deletions: 2,
    mergedBy: 'maintainer',
    project: 'uutils',
    ...overrides,
  };
}

const PROJECTS: UpstreamProject[] = [
  { id: 'uutils', name: 'uutils', summary: 'Rust coreutils' },
  { id: 'stitch', name: 'STITCH', summary: 'Imputation' },
  { id: 'mullvad', name: 'Mullvad VPN', summary: 'VPN' },
  { id: 'rea', name: 'rea', summary: 'Reverse engineering' },
];

describe('summarizeContributions', () => {
  it('counts pull requests, distinct projects and repositories, and sums lines', () => {
    const summary = summarizeContributions([
      pr({ repository: 'uutils/awk', project: 'uutils', additions: 5, deletions: 1 }),
      pr({ repository: 'uutils/coreutils', project: 'uutils', additions: 7, deletions: 3 }),
      pr({ repository: 'uutils/awk', number: 2, project: 'uutils', additions: 1, deletions: 0 }),
      pr({ repository: 'rwdavies/STITCH', project: 'stitch', additions: 2, deletions: 4 }),
    ]);
    expect(summary).toEqual({ pullRequests: 4, projects: 2, repositories: 3, additions: 15, deletions: 8 });
  });

  it('is all zeros for no pull requests', () => {
    expect(summarizeContributions([])).toEqual({ pullRequests: 0, projects: 0, repositories: 0, additions: 0, deletions: 0 });
  });
});

describe('groupPullRequestsByProject', () => {
  it('puts the project with the newest merge first and its pull requests newest first', () => {
    const groups = groupPullRequestsByProject(PROJECTS, [
      pr({ project: 'stitch', number: 122, merged: '2026-12-17' }),
      pr({ project: 'uutils', number: 234, merged: '2026-12-16' }),
      pr({ project: 'uutils', number: 240, merged: '2026-12-18' }),
      pr({ project: 'uutils', number: 236, merged: '2026-12-16' }),
    ]);
    expect(groups.map((g) => g.project.id)).toEqual(['uutils', 'stitch']);
    expect(groups[0].pullRequests.map((p) => p.number)).toEqual([240, 236, 234]);
    expect(groups[0].lastMerged).toBe('2026-12-18');
    expect(groups[1].lastMerged).toBe('2026-12-17');
  });

  it('leaves out projects with nothing merged', () => {
    const groups = groupPullRequestsByProject(PROJECTS, [pr({ project: 'rea' })]);
    expect(groups.map((g) => g.project.id)).toEqual(['rea']);
  });

  it('orders projects that last merged the same day by name', () => {
    const groups = groupPullRequestsByProject(PROJECTS, [
      pr({ project: 'uutils', merged: '2026-12-16' }),
      pr({ project: 'mullvad', merged: '2026-12-16' }),
      pr({ project: 'stitch', merged: '2026-12-16' }),
    ]);
    expect(groups.map((g) => g.project.name)).toEqual(['Mullvad VPN', 'STITCH', 'uutils']);
  });

  it('keeps an older project after a newer one whatever the input order', () => {
    const groups = groupPullRequestsByProject(PROJECTS, [
      pr({ project: 'mullvad', merged: '2025-06-18' }),
      pr({ project: 'rea', merged: '2026-12-16' }),
    ]);
    expect(groups.map((g) => g.project.id)).toEqual(['rea', 'mullvad']);
  });

  it('throws on a pull request naming a project that is not listed', () => {
    expect(() =>
      groupPullRequestsByProject([PROJECTS[0]], [pr({ repository: 'x/y', number: 9, project: 'stitch' })]),
    ).toThrow('x/y#9 names unknown project "stitch"');
  });
});

describe('largestChange', () => {
  it('is the most lines one pull request added and removed together', () => {
    expect(largestChange([pr({ additions: 10, deletions: 2 }), pr({ additions: 3, deletions: 20 }), pr({ additions: 1, deletions: 1 })])).toBe(23);
  });

  it('is 0 for no pull requests', () => {
    expect(largestChange([])).toBe(0);
  });
});

describe('diffBar', () => {
  it('draws the largest pull request across the whole track, split by lines added and removed', () => {
    expect(diffBar(75, 25, 100)).toEqual({ addedPercent: 75, deletedPercent: 25 });
  });

  it('draws a small change on a log scale, so a two-line fix is still visible', () => {
    // log1p(2) / log1p(3985) = 13.25%: half green, rounded down to a tenth, and the rest red.
    expect(diffBar(1, 1, 3985)).toEqual({ addedPercent: 6.6, deletedPercent: 6.7 });
    const linear = (2 / 3985) * 100;
    const drawn = diffBar(1, 1, 3985);
    expect(drawn.addedPercent + drawn.deletedPercent).toBeGreaterThan(linear * 20);
  });

  it('grows with the change and never passes the track', () => {
    const small = diffBar(10, 0, 1000);
    const big = diffBar(500, 0, 1000);
    expect(big.addedPercent).toBeGreaterThan(small.addedPercent);
    expect(diffBar(5000, 0, 1000)).toEqual({ addedPercent: 100, deletedPercent: 0 });
  });

  it('is all green for a pure addition and all red for a pure deletion', () => {
    expect(diffBar(100, 0, 100).deletedPercent).toBe(0);
    expect(diffBar(0, 100, 100)).toEqual({ addedPercent: 0, deletedPercent: 100 });
  });

  it('draws nothing when nothing changed or there is no scale', () => {
    expect(diffBar(0, 0, 100)).toEqual({ addedPercent: 0, deletedPercent: 0 });
    expect(diffBar(5, 5, 0)).toEqual({ addedPercent: 0, deletedPercent: 0 });
  });
});

describe('the project wall', () => {
  it('sizes a project by its merged pull requests: five or more lead, three or more are major', () => {
    expect([1, 2, 3, 4, 5, 9].map(wallSize)).toEqual(['minor', 'minor', 'major', 'major', 'lead', 'lead']);
  });

  it('lists the most merged project first, then by name, with each count', () => {
    const groups = groupPullRequestsByProject(PROJECTS, [
      pr({ project: 'rea', number: 1 }),
      pr({ project: 'stitch', number: 2 }),
      pr({ project: 'uutils', number: 3 }),
      pr({ project: 'uutils', number: 4 }),
      pr({ project: 'uutils', number: 5 }),
    ]);
    expect(projectWall(groups)).toEqual([
      { id: 'uutils', name: 'uutils', count: 3, size: 'major' },
      { id: 'rea', name: 'rea', count: 1, size: 'minor' },
      { id: 'stitch', name: 'STITCH', count: 1, size: 'minor' },
    ]);
  });

  it('links a name to its project card by a stable id', () => {
    expect(projectAnchor('grapheneos')).toBe('open-source-grapheneos');
  });
});

describe('pluralize', () => {
  it('counts with the noun singular for one and plural otherwise', () => {
    expect(pluralize(1, 'pull request')).toBe('1 pull request');
    expect(pluralize(0, 'project')).toBe('0 projects');
    expect(pluralize(1234, 'line')).toBe('1,234 lines');
  });
});

describe('benchmarks', () => {
  const timing = { task: 'Reading a panel', size: '80,000 sites', unit: 'seconds' as const, before: 31.966, after: 0.347 };
  const counted = { task: 'Packing a codebase', size: '1,900 files', unit: 'tokens' as const, before: 13_571_809, after: 2_316_463 };

  it('takes the factor as before over after', () => {
    expect(improvementFactor(timing)).toBeCloseTo(92.12, 2);
    expect(improvementFactor({ ...timing, before: 10, after: 4 })).toBe(2.5);
  });

  it('rounds to whole numbers from ten up and to a tenth below', () => {
    expect(formatFactor(92.12)).toBe('92×');
    expect(formatFactor(10)).toBe('10×');
    expect(formatFactor(4.56)).toBe('4.6×');
    expect(formatFactor(2.5)).toBe('2.5×');
  });

  it('gives a reduction as the share that went away, to the whole percent', () => {
    expect(formatReduction(counted)).toBe('83%');
    expect(formatReduction({ ...counted, before: 134_377, after: 29_723 })).toBe('78%');
    expect(formatReduction({ ...counted, before: 4, after: 3 })).toBe('25%');
  });

  it('writes seconds to a tenth from ten up and to a hundredth below', () => {
    expect(formatSeconds(31.966)).toBe('32.0 s');
    expect(formatSeconds(10)).toBe('10.0 s');
    expect(formatSeconds(0.347)).toBe('0.35 s');
  });

  it('words a timing as faster and a token count as fewer tokens, never the other way round', () => {
    expect(describeBenchmark(timing)).toBe('80,000 sites: 32.0 s before, 0.35 s after, timed in the pull request');
    expect(describeBenchmark(counted)).toBe(
      '1,900 files: 13,571,809 tokens before, 2,316,463 after, counted in the pull request',
    );
    expect(benchmarkFigure(timing)).toEqual({ figure: '92×', caption: 'faster' });
    expect(benchmarkFigure(counted)).toEqual({ figure: '83%', caption: 'fewer tokens' });
  });

  it('picks the largest improvement in each unit wherever it sits, largest factor first, and throws when none is measured', () => {
    const slow = pr({ number: 1, benchmark: { ...timing, before: 6, after: 3 } });
    const fast = pr({ number: 2, benchmark: timing });
    const none = pr({ number: 3 });
    const small = pr({ number: 4, benchmark: counted });
    const expected = [
      { pullRequest: fast, benchmark: timing, factor: improvementFactor(timing) },
      { pullRequest: small, benchmark: counted, factor: improvementFactor(counted) },
    ];
    expect(headlineBenchmarks([small, slow, none, fast])).toEqual(expected);
    expect(headlineBenchmarks([fast, slow, small])).toEqual(expected);
    expect(() => headlineBenchmarks([none])).toThrow('no merged pull request carries a benchmark');
  });
});

describe('buildProjectNameMap', () => {
  it('names each project by its id', () => {
    const names = buildProjectNameMap(PROJECTS);
    expect(names.get('stitch')).toBe('STITCH');
    expect(names.get('mullvad')).toBe('Mullvad VPN');
    expect(names.size).toBe(PROJECTS.length);
  });
});

describe('splitLeadNote', () => {
  it('leads with the first note and keeps the rest in order', () => {
    expect(splitLeadNote(['a', 'b', 'c'])).toEqual({ lead: 'a', rest: ['b', 'c'] });
    expect(splitLeadNote(['only'])).toEqual({ lead: 'only', rest: [] });
  });

  it('throws rather than render an empty lead', () => {
    expect(() => splitLeadNote([])).toThrow('at least one maintainer note');
  });
});

describe('mergeLevel', () => {
  it('maps counts to four levels', () => {
    expect([-1, 0, 1, 2, 3, 4, 9].map(mergeLevel)).toEqual([0, 0, 1, 2, 2, 3, 3]);
  });
});

describe('weeklyMergeCalendar', () => {
  // Jan 1, 2026 is a Thursday: the first week starts Sunday Dec 28, 2025, and
  // Dec 31, 2026 (also a Thursday) falls in the 53rd.
  const weeksOf2026 = weeklyMergeCalendar([], 2026);

  it('runs Sunday to Saturday from the week of January 1 to the week of December 31', () => {
    expect(weeksOf2026).toHaveLength(53);
    expect(weeksOf2026[0].start).toBe('2025-12-28');
    expect(weeksOf2026[1].start).toBe('2026-01-04');
    expect(weeksOf2026[52].start).toBe('2026-12-27');
    expect(weeksOf2026.every((w) => w.count === 0 && w.level === 0)).toBe(true);
  });

  it('starts on January 1 itself when the year begins on a Sunday', () => {
    const weeks = weeklyMergeCalendar([], 2023);
    expect(weeks[0].start).toBe('2023-01-01');
    expect(weeks).toHaveLength(53);
  });

  it('counts each merge in its week, boundary days included, and ignores other years', () => {
    const weeks = weeklyMergeCalendar(
      [
        pr({ merged: '2026-01-01' }),
        pr({ merged: '2026-12-13' }),
        pr({ merged: '2026-12-15' }),
        pr({ merged: '2026-12-19' }),
        pr({ merged: '2026-12-20' }),
        pr({ merged: '2026-12-31' }),
        pr({ merged: '2025-12-31' }),
        pr({ merged: '2027-01-01' }),
      ],
      2026,
    );
    expect(weeks[0]).toEqual({ start: '2025-12-28', count: 1, level: 1 });
    const week = (start: string) => weeks.find((w) => w.start === start);
    expect(week('2026-12-13')).toEqual({ start: '2026-12-13', count: 3, level: 2 });
    expect(week('2026-12-20')?.count).toBe(1);
    expect(week('2026-12-27')?.count).toBe(1);
    let total = 0;
    for (const w of weeks) total += w.count;
    expect(total).toBe(6);
  });
});

describe('busiestWeek', () => {
  it('finds the week with the most merges, the earlier on a tie', () => {
    const weeks = [
      { start: '2026-01-04', count: 2, level: 2 as const },
      { start: '2026-01-11', count: 4, level: 3 as const },
      { start: '2026-01-18', count: 4, level: 3 as const },
    ];
    expect(busiestWeek(weeks)?.start).toBe('2026-01-11');
  });

  it('is undefined when nothing merged', () => {
    expect(busiestWeek([{ start: '2026-01-04', count: 0, level: 0 }])).toBeUndefined();
    expect(busiestWeek([])).toBeUndefined();
  });
});

describe('formatMergeDate', () => {
  it('writes an ISO date the same way in any locale', () => {
    expect(formatMergeDate('2026-12-18')).toBe('Dec 18, 2026');
    expect(formatMergeDate('2018-07-06')).toBe('Jul 6, 2018');
    expect(formatMergeDate('2025-01-31')).toBe('Jan 31, 2025');
  });
});

describe('monthLabels', () => {
  it('labels the first week starting in each month, skipping a first week from the previous December', () => {
    const labels = monthLabels(weeklyMergeCalendar([], 2026));
    expect(labels).toHaveLength(12);
    expect(labels[0]).toEqual({ column: 1, label: 'Jan' });
    expect(labels[1]).toEqual({ column: 5, label: 'Feb' });
    expect(labels[11]).toEqual({ column: 49, label: 'Dec' });
  });

  it('labels the first column when the year starts on a Sunday', () => {
    const labels = monthLabels(weeklyMergeCalendar([], 2023));
    expect(labels[0]).toEqual({ column: 0, label: 'Jan' });
    expect(labels).toHaveLength(12);
  });

  it('labels a lone week', () => {
    expect(monthLabels([{ start: '2026-03-01', count: 0, level: 0 }])).toEqual([{ column: 0, label: 'Mar' }]);
  });
});

describe('describeCalendar', () => {
  it('says the total, the active weeks and the busiest week', () => {
    const weeks = weeklyMergeCalendar(
      [pr({ merged: '2026-12-14' }), pr({ merged: '2026-12-15' }), pr({ merged: '2026-11-09' })],
      2026,
    );
    expect(describeCalendar(weeks, 2026)).toBe(
      '3 pull requests merged in 2026, across 2 weeks; the busiest, the week of Dec 13, 2026, had 2.',
    );
  });

  it('uses the singular for one merge in one week', () => {
    const weeks = weeklyMergeCalendar([pr({ merged: '2026-05-05' })], 2026);
    expect(describeCalendar(weeks, 2026)).toBe(
      '1 pull request merged in 2026, across 1 week; the busiest, the week of May 3, 2026, had 1.',
    );
  });

  it('says so when nothing merged', () => {
    expect(describeCalendar(weeklyMergeCalendar([], 2026), 2026)).toBe('No pull requests merged in 2026.');
  });
});

describe('pullRequestLabel', () => {
  it('names a pull request by repository and number', () => {
    expect(pullRequestLabel(pr({ repository: 'uutils/awk', number: 240 }))).toBe('uutils/awk #240');
  });
});

describe('presentation tables', () => {
  it('formats counts with thousands separators', () => {
    expect(formatCount(3806)).toBe('3,806');
    expect(formatCount(7)).toBe('7');
  });

  it('sizes the wall from large to small and colours each calendar level with a token, darker as merges grow', () => {
    expect(WALL_SIZE_CLASS).toEqual({
      lead: 'text-4xl md:text-6xl',
      major: 'text-3xl md:text-5xl',
      minor: 'text-2xl md:text-4xl',
    });
    expect(MERGE_LEVEL_CLASS).toEqual({ 0: 'bg-foreground/[0.07]', 1: 'bg-primary/35', 2: 'bg-primary/65', 3: 'bg-primary' });
  });

  it('draws the current calendar year', () => {
    expect(CALENDAR_YEAR).toBe(2026);
  });
});
