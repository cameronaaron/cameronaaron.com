import { sortByDateDesc } from '@/data/dateOrdering';
import type { Experience } from '@/data/experience';
import type { PerformanceTier } from '@/hooks/usePerformanceProfile';

export interface ExperienceTimelineItem extends Experience {
  latestPeriod: string;
}

export const EXPERIENCE_FLOW_PHASES = [
  'Clinical operations',
  'Research translation',
  'Security and systems',
] as const;

/**
 * The tiers that asked for less: low hardware, save-data, reduced motion. An
 * in-page jump on one of these goes straight there instead of gliding.
 */
export function isLiteMotionTier(performanceTier: PerformanceTier): boolean {
  return performanceTier === 'lite' || performanceTier === 'reduced';
}

export function sortExperiencesForTimeline(items: Experience[]): ExperienceTimelineItem[] {
  const timelineItems = items.map((experience) => {
    const sortedPositions = sortByDateDesc(experience.positions, (position) => position.period);
    const latestPeriod = sortedPositions[0]?.period ?? '';

    return {
      ...experience,
      positions: sortedPositions,
      latestPeriod,
    };
  });

  // sortByDateDesc parses each latestPeriod once (decorate-sort-undecorate);
  // a bare .sort() comparator would re-parse on every comparison.
  return sortByDateDesc(timelineItems, (item) => item.latestPeriod);
}

export function getExperienceItemId(index: number): string {
  return `experience-item-${index}`;
}

/**
 * The timeline marker beside an entry: the primary ink with a soft ring while
 * its card is the active one, a quiet grey otherwise. Classes, so the change
 * is a CSS transition.
 */
export function getTimelineDotClass(isActive: boolean): string {
  return isActive
    ? 'scale-[1.35] bg-primary ring-[5px] ring-primary/15'
    : 'bg-foreground/30';
}
