import { describe, expect, it } from 'vitest';
import { sortByDateDesc } from '@/data/dateOrdering';
import type { Project } from '@/data/projects';
import { projects } from '@/data/projects';
import { buildProjectCollections, getResearchSignals } from '@/components/projects/projects-logic';

function makeProject(overrides: Partial<Project>): Project {
  return { title: 'T', description: 'D', link: 'https://example.com', tags: [], period: 'Jan 2020', ...overrides };
}

describe('projects logic', () => {
  it('builds featured and non-featured collections sorted by recency', () => {
    const { featuredProjects, playableProjects, otherProjects } = buildProjectCollections(projects);

    expect(featuredProjects[0]?.title).toContain('Bridging Transitions');
    // thehellisthis.com is the most recent non-featured project AND ships a
    // playable companion, so it now leads playableProjects rather than the
    // compact grid — the three-way partition (2026-07-26) exists precisely so
    // a demo-bearing project never sits in the grid away from its game.
    // Ongoing projects lead: Homestead (Sep 2026 - Present), then
    // thehellisthis.com (2025 - Present); The Room Remembers You (Sep 2026)
    // follows them. Until 2026-11 "Present" read as the start date.
    expect(playableProjects[0]?.title).toContain('Homestead');
    expect(playableProjects[1]?.title).toContain('thehellisthis.com');
    expect(playableProjects[2]?.title).toContain('The Room Remembers You');
    // Projects without a demo: ongoing admit (Oct 2026 - Present) leads,
    // then the Dec 2026 work in source order: Tantalum, then dog-breed.
    expect(otherProjects[0]?.title).toContain('admit');
    expect(otherProjects[1]?.title).toContain('Tantalum');
    expect(otherProjects[2]?.title).toContain('dog-breed');
  });

  it('actually reorders featured projects by period, not by input order', () => {
    // The real fixture is already newest-first, so a mutant that swaps the
    // `project.period` key selector for a constant (`() => undefined`) would
    // tie every item and a stable sort would silently preserve that order.
    const oldestFirst = [
      makeProject({ title: 'Old', period: 'Jan 2010', featured: true }),
      makeProject({ title: 'New', period: 'Jan 2024', featured: true }),
    ];
    const { featuredProjects } = buildProjectCollections(oldestFirst);
    expect(featuredProjects.map((p) => p.title)).toEqual(['New', 'Old']);
  });

  it('deduplicates research signals and applies the requested limit', () => {
    const signals = getResearchSignals(projects, 5);

    expect(signals).toHaveLength(5);
    expect(new Set(signals).size).toBe(signals.length);
  });

  it('skips an already-seen tag rather than re-adding it (exact output, not just a length check)', () => {
    // With real fixture data, the first `limit` tags across all projects
    // happen to already be unique, so a mutant that disables the `seen.has`
    // dedup check entirely still produces a same-length, same-uniqueness
    // result by coincidence. Force an immediate repeat within the very first
    // project's own tag list so a real dedup check is required to reach the
    // second, distinct tag before hitting the limit.
    const items = [makeProject({ tags: ['x', 'x', 'y'] })];
    expect(getResearchSignals(items, 2)).toEqual(['x', 'y']);
  });

  it('starts each call from an empty signals list (no stray seed values)', () => {
    const items = [makeProject({ tags: ['solo'] })];
    expect(getResearchSignals(items, 5)).toEqual(['solo']);
  });

  it('includes research signals as part of the collection payload', () => {
    const { researchSignals } = buildProjectCollections(projects);

    expect(researchSignals.length).toBeLessThanOrEqual(10);
    expect(researchSignals.length).toBeGreaterThan(0);
  });
});

describe('buildProjectCollections — three-way partition for game pairing', () => {
  it('routes every project into exactly one bucket', () => {
    const { featuredProjects, playableProjects, otherProjects } = buildProjectCollections(projects);
    const total = featuredProjects.length + playableProjects.length + otherProjects.length;
    expect(total).toBe(projects.length);

    const titles = [...featuredProjects, ...playableProjects, ...otherProjects].map((p) => p.title);
    expect(new Set(titles).size).toBe(projects.length);
  });

  it('puts every non-featured project that has a demo in playableProjects', () => {
    const { playableProjects } = buildProjectCollections(projects);
    const expected = projects.filter((p) => !p.featured && p.interactiveDemo !== undefined);
    expect(playableProjects).toHaveLength(expected.length);
    expect(playableProjects.length).toBeGreaterThan(0);
    for (const project of playableProjects) {
      expect(project.interactiveDemo).toBeDefined();
      expect(project.featured).not.toBe(true);
    }
  });

  it('leaves otherProjects free of demos, so the compact grid never orphans a game', () => {
    // The defect this partition fixes: a demo-bearing project sitting in the
    // grid while its game rendered in a stack far below it.
    const { otherProjects } = buildProjectCollections(projects);
    for (const project of otherProjects) {
      expect(project.interactiveDemo).toBeUndefined();
    }
  });

  it('keeps featured projects in featuredProjects even when they have a demo', () => {
    const { featuredProjects, playableProjects } = buildProjectCollections(projects);
    const featuredWithDemo = featuredProjects.filter((p) => p.interactiveDemo !== undefined);
    expect(featuredWithDemo.length).toBeGreaterThan(0);
    for (const project of featuredWithDemo) {
      expect(playableProjects).not.toContain(project);
    }
  });

  it('sorts playableProjects newest-first like the other buckets', () => {
    const { playableProjects } = buildProjectCollections(projects);
    const sorted = sortByDateDesc([...playableProjects], (p) => p.period);
    expect(playableProjects.map((p) => p.title)).toEqual(sorted.map((p) => p.title));
  });
});
