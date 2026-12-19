import { describe, expect, it } from 'vitest';
import type { MergedPullRequest, UpstreamProject } from '@/data/openSource';
import {
  busiestWeek,
  CALENDAR_YEAR,
  DIFF_BLOCK_CLASS,
  formatCount,
  MERGE_LEVEL_CLASS,
  describeCalendar,
  diffstatBlocks,
  DIFFSTAT_BLOCKS,
  formatMergeDate,
  groupPullRequestsByProject,
  mergeLevel,
  monthLabels,
  pullRequestLabel,
  summarizeContributions,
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

describe('diffstatBlocks', () => {
  it('draws five squares by default', () => {
    expect(DIFFSTAT_BLOCKS).toBe(5);
    expect(diffstatBlocks(3, 2)).toHaveLength(5);
  });

  it('splits the squares by the share of lines added and removed', () => {
    expect(diffstatBlocks(3, 2)).toEqual(['added', 'added', 'added', 'deleted', 'deleted']);
    expect(diffstatBlocks(45, 100)).toEqual(['added', 'added', 'deleted', 'deleted', 'deleted']);
  });

  it('is all neutral when nothing changed', () => {
    expect(diffstatBlocks(0, 0)).toEqual(['neutral', 'neutral', 'neutral', 'neutral', 'neutral']);
  });

  it('is all added for a pure addition and all deleted for a pure deletion', () => {
    expect(diffstatBlocks(18, 0)).toEqual(['added', 'added', 'added', 'added', 'added']);
    expect(diffstatBlocks(0, 7)).toEqual(['deleted', 'deleted', 'deleted', 'deleted', 'deleted']);
  });

  it('gives a small side one square rather than none', () => {
    expect(diffstatBlocks(196, 3)).toEqual(['added', 'added', 'added', 'added', 'deleted']);
    expect(diffstatBlocks(1, 300)).toEqual(['added', 'deleted', 'deleted', 'deleted', 'deleted']);
  });

  it('takes another square count', () => {
    expect(diffstatBlocks(1, 1, 2)).toEqual(['added', 'deleted']);
    expect(diffstatBlocks(0, 0, 3)).toHaveLength(3);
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

  it('colours every diff block and every calendar level with a token, darker as merges grow', () => {
    expect(DIFF_BLOCK_CLASS).toEqual({ added: 'bg-success', deleted: 'bg-danger', neutral: 'bg-foreground/15' });
    expect(MERGE_LEVEL_CLASS).toEqual({ 0: 'bg-foreground/[0.07]', 1: 'bg-primary/35', 2: 'bg-primary/65', 3: 'bg-primary' });
  });

  it('draws the current calendar year', () => {
    expect(CALENDAR_YEAR).toBe(2026);
  });
});
