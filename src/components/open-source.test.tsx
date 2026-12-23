import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import OpenSource from './OpenSource';
import { maintainerNotes, mergedPullRequests, upstreamProjects } from '@/data/openSource';
import {
  benchmarkFigure,
  describeBenchmark,
  groupPullRequestsByProject,
  headlineBenchmarks,
  projectAnchor,
  projectWall,
  summarizeContributions,
} from './open-source/open-source-logic';

describe('OpenSource section', () => {
  it('is a labelled section whose totals line is derived from the data', () => {
    render(<OpenSource />);
    const section = screen.getByRole('region', { name: 'Merged Upstream' });
    const summary = summarizeContributions(mergedPullRequests);
    const totals = within(section).getByText(/pull requests merged into/);
    expect(totals.textContent).toBe(
      `${summary.pullRequests} pull requests merged into ${summary.projects} projects · ` +
        `+${summary.additions.toLocaleString('en-US')} −${summary.deletions.toLocaleString('en-US')} lines`,
    );
  });

  it('leads with the first maintainer note, set larger than the rest', () => {
    const { container } = render(<OpenSource />);
    const quotes = container.querySelectorAll('blockquote');
    expect(quotes).toHaveLength(maintainerNotes.length);
    expect(quotes[0].textContent).toBe(maintainerNotes[0].quote);
    expect(quotes[0].className).toContain('md:text-5xl');
    for (const quote of Array.from(quotes).slice(1)) expect(quote.className).not.toContain('md:text-5xl');
  });

  it('calls out the largest speed-up and the largest token reduction, computed from their measurements', () => {
    render(<OpenSource />);
    const headlines = headlineBenchmarks(mergedPullRequests);
    const figures = headlines.map(({ benchmark }) => benchmarkFigure(benchmark));
    expect(figures.map(({ figure, caption }) => `${figure} ${caption}`)).toEqual(['92× faster', '83% fewer tokens']);
    for (const { pullRequest, benchmark } of headlines) {
      const { figure, caption } = benchmarkFigure(benchmark);
      const panel = within(screen.getByText(figure).closest('div')!);
      expect(panel.getByText(caption)).toBeTruthy();
      expect(panel.getByText(describeBenchmark(benchmark))).toBeTruthy();
      const link = panel.getByRole('link', { name: new RegExp(`^${pullRequest.repository} #${pullRequest.number}:`) });
      expect(link.getAttribute('href')).toBe(pullRequest.url);
    }
  });

  it('names every project on the wall, most merged first, each linking to its own card', () => {
    const { container } = render(<OpenSource />);
    const wall = projectWall(groupPullRequestsByProject(upstreamProjects, mergedPullRequests));
    const wallLinks = within(screen.getByRole('heading', { name: 'Merged into' }).parentElement!).getAllByRole('link');
    expect(wallLinks.map((link) => link.getAttribute('href'))).toEqual(wall.map((entry) => `#${projectAnchor(entry.id)}`));
    for (const entry of wall) {
      expect(container.querySelector(`#${projectAnchor(entry.id)}`)?.tagName).toBe('ARTICLE');
    }
    // The accessible name is the visible text plus words for the count, never a label that hides it (axe: label-content-name-mismatch).
    expect(wallLinks[0].hasAttribute('aria-label')).toBe(false);
    expect(wallLinks[0].textContent).toBe(`${wall[0].name}, ${wall[0].count} merged`);
  });

  it('marks every pull request merged and draws a diff bar for each', () => {
    const { container } = render(<OpenSource />);
    expect(screen.getAllByText('Merged')).toHaveLength(mergedPullRequests.length);
    expect(container.querySelectorAll('.bg-merged.text-merged-foreground')).toHaveLength(mergedPullRequests.length);
    const bars = container.querySelectorAll<HTMLElement>('.diff-bar');
    expect(bars).toHaveLength(mergedPullRequests.length);
    for (const bar of Array.from(bars)) {
      // One element per bar: the page has an element budget, and this repeats on every pull request.
      expect(bar.childElementCount).toBe(0);
      const added = bar.style.getPropertyValue('--diff-added');
      const deleted = bar.style.getPropertyValue('--diff-deleted');
      expect(added).toMatch(/^\d+(\.\d)?%$/);
      expect(deleted).toMatch(/^\d+(\.\d)?%$/);
      const drawn = Number.parseFloat(added) + Number.parseFloat(deleted);
      expect(drawn).toBeGreaterThan(0);
      expect(drawn).toBeLessThanOrEqual(100.1);
    }
    // The class paints nothing without its rule, so the rule is part of the bar.
    const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
    const rule = /\.diff-bar \{[^}]*\}/.exec(css)?.[0] ?? '';
    for (const part of ['--color-success', '--color-danger', '--diff-added', '--diff-deleted']) expect(rule).toContain(part);
  });

  it('describes the merge calendar in words for screen readers', () => {
    render(<OpenSource />);
    const calendar = screen.getByRole('img', { name: /pull requests? merged in 2026/ });
    expect(calendar.getAttribute('aria-label')).toMatch(/the busiest, the week of/);
  });

  it('links every public pull request and shows a private one without a link', () => {
    render(<OpenSource />);
    for (const pr of mergedPullRequests) {
      if (pr.url) {
        const link = screen.getByRole('link', { name: pr.title });
        expect(link.getAttribute('href')).toBe(pr.url);
        expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      } else {
        expect(screen.queryByRole('link', { name: pr.title })).toBeNull();
        expect(screen.getByText(pr.title)).toBeTruthy();
      }
    }
    expect(screen.getAllByText('private repository')).toHaveLength(mergedPullRequests.filter((pr) => !pr.url).length);
  });

  it('gives each project a card and each quote its author link', () => {
    render(<OpenSource />);
    for (const project of upstreamProjects) {
      expect(screen.getByRole('heading', { level: 4, name: project.name })).toBeTruthy();
    }
    for (const note of maintainerNotes) {
      expect(screen.getByText(note.quote)).toBeTruthy();
      const link = screen.getByRole('link', {
        name: `${note.author}'s comment on ${note.repository} pull request ${note.number}`,
      });
      expect(link.getAttribute('href')).toBe(note.url);
    }
  });

  it('reacts in CSS, with the highlighter on its links', () => {
    const { container } = render(<OpenSource />);
    expect(container.querySelectorAll('a .mark-link').length).toBe(
      mergedPullRequests.filter((pr) => pr.url).length +
        maintainerNotes.length +
        upstreamProjects.length +
        headlineBenchmarks(mergedPullRequests).length,
    );
  });
});
