import { memo } from 'react';

interface SkillBarProps {
  name: string;
  level: number;
}

// Memoized for the same reason as TestimonialCard: Skills.tsx's sort-view
// toggle re-renders every bar on every click. The fill is a CSS view-timeline
// animation (`.skill-bar-fill` in globals.css): the bar is rendered at its
// real width and scales in from the left as it scrolls into view, so it is
// already correct where that animation is unsupported or unwanted.
//
// The track clips with `overflow: clip`, never `overflow: hidden`: hidden
// makes the track a scroll container, a view timeline measures the nearest
// one, and every bar then stopped at 11% because its "viewport" was the 6px
// track (found in a real browser, 2026-12-05).
function SkillBar({ name, level }: SkillBarProps) {
  return (
    <div>
      <div className="flex justify-between mb-2">
        <span className="font-medium text-foreground">{name}</span>
        <span className="font-data text-muted-foreground">{level}%</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-clip relative">
        <div className="skill-bar-fill h-full bg-primary rounded-full" style={{ width: `${level}%` }} />
      </div>
    </div>
  );
}

export default memo(SkillBar);
