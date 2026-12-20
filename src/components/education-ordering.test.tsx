import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { degreePetitions, educationItems, honorsAndAffiliations, prerequisiteCourses } from '@/data/education';
import { buildEducationCollections, foldEducationDetails } from '@/components/education/education-logic';

import Education from './Education';

const { sortedEducationItems: sortedItems } = buildEducationCollections(
  educationItems,
  prerequisiteCourses,
  honorsAndAffiliations,
);

function isNonFinalizedStatus(status: string): boolean {
  return /in progress|planned|pending|tbd|enrolled|not started/i.test(status);
}

describe('education ordering contract', () => {
  it('keeps education credentials ordered from most recent to oldest', () => {
    const { container } = render(<Education />);
    const cards = Array.from(container.querySelectorAll('[data-testid^="education-card-"]'));
    const periods = cards.map((card) => card.getAttribute('data-period'));

    expect(periods[0]).toBe('Sep 2025 - Jun 2027');
    expect(periods[1]).toBe('May 2023 - Jun 2026');
    expect(periods[2]).toBe('Aug 2023 - Jun 2024');
    expect(periods[3]).toBe('Aug 2017 - May 2021');
  });

  it('folds a long card\'s extra details behind a disclosure, and keeps them in the page', () => {
    const { container } = render(<Education />);
    const cards = Array.from(container.querySelectorAll('[data-testid^="education-card-"]'));

    for (const [index, card] of cards.entries()) {
      const item = sortedItems[index];
      // Nothing is dropped: every line of the credential is in the card.
      const shown = Array.from(card.querySelectorAll('li')).map((line) => line.textContent?.replace(/^•/, ''));
      expect(shown).toEqual(item.details);

      const disclosure = card.querySelector('details');
      const { visible, folded } = foldEducationDetails(item.details);
      if (folded.length === 0) {
        expect(disclosure).toBeNull();
        continue;
      }
      expect(disclosure).not.toBeNull();
      expect(disclosure!.hasAttribute('open')).toBe(false);
      expect(disclosure!.querySelectorAll('li')).toHaveLength(folded.length);
      expect(card.querySelectorAll(':scope > ul > li')).toHaveLength(visible.length);
      const summary = disclosure!.querySelector('summary');
      expect(summary?.textContent).toContain(`Show ${folded.length} more`);
      // The summary is the tap target on a phone.
      expect(summary?.className).toContain('min-h-[44px]');
    }

    // The contract is not vacuous: today's longest card does fold.
    expect(cards.some((card) => card.querySelector('details'))).toBe(true);
  });

  it('keeps non-finalized prerequisite coursework entries at the bottom', () => {
    const { container } = render(<Education />);
    const rows = Array.from(container.querySelectorAll('[data-testid^="prereq-row-"]'));
    const statuses = rows.map((row) => row.getAttribute('data-status') ?? '');

    expect(statuses.some((status) => isNonFinalizedStatus(status))).toBe(true);

    let seenNonFinalized = false;
    for (const status of statuses) {
      if (isNonFinalizedStatus(status)) {
        seenNonFinalized = true;
        continue;
      }
      expect(seenNonFinalized).toBe(false);
    }
  });

  it('keeps honors and affiliations ordered by latest dated item first', () => {
    const { container } = render(<Education />);
    const honorPills = Array.from(container.querySelectorAll('[data-testid^="honor-pill-"]'));
    const values = honorPills.map((pill) => pill.textContent ?? '');

    expect(values[0]).toContain('(Aug 2026)');
    expect(values[1]).toContain('(Jul 2026)');
    expect(values[2]).toContain('(Jun 2026)');
  });

  it('renders pulse indicators only on in-progress prerequisite rows', () => {
    const { container } = render(<Education />);
    const rows = Array.from(container.querySelectorAll('[data-testid^="prereq-row-"]'));

    const inProgressRows = rows.filter((row) => row.getAttribute('data-status') === 'In Progress');
    const completedRows = rows.filter((row) => row.getAttribute('data-status') === 'Completed');

    expect(inProgressRows.length).toBeGreaterThan(0);
    expect(completedRows.length).toBeGreaterThan(0);

    for (const row of inProgressRows) {
      expect(row.querySelector('.animate-ping')).not.toBeNull();
    }

    for (const row of completedRows) {
      expect(row.querySelector('.animate-ping')).toBeNull();
    }
  });

  it('pulses a prerequisite whose final is graded but whose grade has not posted', () => {
    const { container } = render(<Education />);
    const rows = Array.from(container.querySelectorAll('[data-testid^="prereq-row-"]'));
    const pendingRows = rows.filter((row) => /pending/i.test(row.getAttribute('data-status') ?? ''));

    expect(pendingRows.length).toBeGreaterThan(0);
    for (const row of pendingRows) {
      expect(row.querySelector('.animate-ping')).not.toBeNull();
    }
  });

  it('tags every petition, and every GPA that counts an unposted grade, as Pending', () => {
    const { getByTestId } = render(<Education />);
    const petitions = getByTestId('degree-petitions').querySelectorAll('li');
    expect(petitions.length).toBe(degreePetitions.length);
    for (const petition of petitions) {
      expect(petition.textContent).toMatch(/^Pending/);
    }

    const figures = Array.from(getByTestId('laccd-gpa').querySelectorAll('dd')).map((dd) => dd.textContent);
    expect(figures).toEqual(['Pending4.00', 'Pending3.804', '3.756']);
  });
});
