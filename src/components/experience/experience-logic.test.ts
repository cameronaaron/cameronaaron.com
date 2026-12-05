import { describe, expect, it } from 'vitest';
import { experiences } from '@/data/experience';
import {
  EXPERIENCE_FLOW_PHASES,
  getExperienceItemId,
  getTimelineDotClass,
  isLiteMotionTier,
  sortExperiencesForTimeline,
} from '@/components/experience/experience-logic';

describe('experience logic', () => {
  it('exposes stable phase labels for the timeline chips', () => {
    expect(EXPERIENCE_FLOW_PHASES).toEqual([
      'Clinical operations',
      'Research translation',
      'Security and systems',
    ]);
  });

  it('sorts experiences and nested positions by most recent period', () => {
    const sorted = sortExperiencesForTimeline(experiences);

    // Ongoing roles ("- Present") lead; source order breaks their tie.
    expect(sorted.slice(0, 3).map((experience) => experience.company)).toEqual([
      'California DDS Internship, North Los Angeles County',
      'Sun Brewed Homestead',
      'National Registry of Emergency Medical Technicians',
    ]);

    const connecticutCollege = sorted.find((experience) => experience.company === 'Connecticut College');
    expect(connecticutCollege?.positions[0]?.period).toBe('Jan 2020 - May 2021');
    expect(connecticutCollege?.latestPeriod).toBe('Jan 2020 - May 2021');
  });

  it('actually reorders nested positions and experiences by period, not by input order', () => {
    // The real fixture above is already stored newest-first at both levels,
    // so a mutant that swaps either date-key selector for a constant
    // (`() => undefined`) would tie everything and a stable sort would
    // silently preserve that already-correct order. Feed oldest-first input
    // at BOTH levels so only a real key-based sort produces the right shape.
    const oldestFirst = [
      {
        company: 'Older Co',
        logo: '/logo-older.webp',
        positions: [{ title: 'Ancient Role', period: 'Jan 2000', description: '' }],
      },
      {
        company: 'Old Co',
        logo: '/logo-old.webp',
        positions: [
          { title: 'Old Role', period: 'Jan 2010', description: '' },
          { title: 'New Role', period: 'Jan 2024', description: '' },
        ],
      },
    ];
    const sorted = sortExperiencesForTimeline(oldestFirst);

    // Company-level: 'Old Co' (latest position Jan 2024) sorts before
    // 'Older Co' (latest position Jan 2000).
    expect(sorted.map((e) => e.company)).toEqual(['Old Co', 'Older Co']);
    // Position-level within 'Old Co': 'New Role' (2024) sorts before 'Old Role' (2010).
    expect(sorted[0]?.positions.map((p) => p.title)).toEqual(['New Role', 'Old Role']);
    expect(sorted[0]?.latestPeriod).toBe('Jan 2024');
  });

  it('treats lite and reduced as the tiers that asked for less motion', () => {
    expect(isLiteMotionTier('lite')).toBe(true);
    expect(isLiteMotionTier('reduced')).toBe(true);
    expect(isLiteMotionTier('balanced')).toBe(false);
    expect(isLiteMotionTier('full')).toBe(false);
  });

  it('builds deterministic DOM ids for experience items', () => {
    expect(getExperienceItemId(3)).toBe('experience-item-3');
  });

  describe('getTimelineDotClass', () => {
    it('marks the active entry in the primary ink, enlarged, with a ring', () => {
      const active = getTimelineDotClass(true).split(' ');
      expect(active).toEqual(expect.arrayContaining(['bg-primary', 'scale-[1.35]', 'ring-primary/15']));
    });

    it('leaves inactive entries a quiet grey, at rest size, with no ring', () => {
      const inactive = getTimelineDotClass(false);
      expect(inactive).toBe('bg-foreground/30');
      expect(inactive).not.toMatch(/scale|ring|primary/);
    });

    it('uses only palette tokens, never a raw colour', () => {
      for (const isActive of [true, false]) {
        expect(getTimelineDotClass(isActive)).not.toMatch(/rgb|#[0-9a-f]{3}/i);
      }
    });
  });
});
