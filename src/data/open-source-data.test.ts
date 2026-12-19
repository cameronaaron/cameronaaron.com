import { describe, expect, it } from 'vitest';
import { maintainerNotes, mergedPullRequests, upstreamProjects } from './openSource';
import { REPO_VISIBILITY } from './repoVisibility';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

describe('open-source data', () => {
  it('names each project once, and every project has a merged pull request', () => {
    const ids = upstreamProjects.map((project) => project.id);
    expect(new Set(ids).size).toBe(ids.length);
    const used = new Set(mergedPullRequests.map((pr) => pr.project));
    for (const id of ids) expect(used.has(id), id).toBe(true);
  });

  it('lists each pull request once, with a real date and line counts', () => {
    const keys = mergedPullRequests.map((pr) => `${pr.repository}#${pr.number}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const pr of mergedPullRequests) {
      expect(pr.merged, pr.repository).toMatch(ISO_DATE);
      expect(Number.isInteger(pr.additions) && pr.additions >= 0).toBe(true);
      expect(Number.isInteger(pr.deletions) && pr.deletions >= 0).toBe(true);
      expect(pr.title.trim()).toBe(pr.title);
      expect(pr.title.length).toBeGreaterThan(0);
    }
  });

  it('never counts a pull request merged by its own author', () => {
    for (const pr of mergedPullRequests) expect(pr.mergedBy, `${pr.repository}#${pr.number}`).not.toBe('cameronaaron');
  });

  it('links each pull request to its own page, and never to a private repository', () => {
    for (const pr of mergedPullRequests) {
      const visibility = REPO_VISIBILITY[pr.repository]?.visibility;
      if (pr.url === undefined) {
        // Without a link, the repository must be one the ledger knows is private.
        expect(visibility, pr.repository).toBe('private');
      } else {
        expect(visibility, pr.repository).not.toBe('private');
        expect(pr.url).toBe(`https://github.com/${pr.repository}/pull/${pr.number}`);
      }
    }
  });

  it('quotes only comments on pull requests listed here, each linked to the comment itself', () => {
    for (const note of maintainerNotes) {
      const pr = mergedPullRequests.find((p) => p.repository === note.repository && p.number === note.number);
      expect(pr, `${note.repository}#${note.number}`).toBeDefined();
      expect(note.url.startsWith(`https://github.com/${note.repository}/pull/${note.number}#`)).toBe(true);
      expect(note.url).toMatch(/#(issuecomment|pullrequestreview)-\d+$/);
      expect(note.author).not.toBe('cameronaaron');
      expect(note.quote.trim()).toBe(note.quote);
    }
    expect(new Set(maintainerNotes.map((note) => note.url)).size).toBe(maintainerNotes.length);
  });

  it('quotes a timing only as a real before-and-after improvement', () => {
    const timed = mergedPullRequests.filter((pr) => pr.benchmark);
    expect(timed.length).toBeGreaterThan(0);
    for (const pr of timed) {
      const { beforeSeconds, afterSeconds, task, size } = pr.benchmark!;
      expect(afterSeconds, `${pr.repository}#${pr.number}`).toBeGreaterThan(0);
      expect(beforeSeconds, `${pr.repository}#${pr.number}`).toBeGreaterThan(afterSeconds);
      expect(task.trim()).not.toBe('');
      expect(size.trim()).not.toBe('');
    }
  });

  it('quotes people, not review bots', () => {
    for (const note of maintainerNotes) expect(note.author).not.toMatch(/copilot|greptile|codex|\[bot\]|github-actions/i);
  });
});
