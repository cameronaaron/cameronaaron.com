import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import OpenSource from './OpenSource';
import { maintainerNotes, mergedPullRequests, upstreamProjects } from '@/data/openSource';
import { summarizeContributions } from './open-source/open-source-logic';

describe('OpenSource section', () => {
  it('is a labelled section with the counts derived from the data', () => {
    render(<OpenSource />);
    const section = screen.getByRole('region', { name: 'Merged Upstream' });
    const summary = summarizeContributions(mergedPullRequests);
    const stat = (label: string) => within(section).getByText(label).nextElementSibling?.textContent;
    expect(stat('Pull requests merged')).toBe(String(summary.pullRequests));
    expect(stat('Projects')).toBe(String(summary.projects));
    expect(stat('Lines added')).toBe(`+${summary.additions.toLocaleString('en-US')}`);
    expect(stat('Lines removed')).toBe(`−${summary.deletions.toLocaleString('en-US')}`);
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
      mergedPullRequests.filter((pr) => pr.url).length + maintainerNotes.length,
    );
  });
});
