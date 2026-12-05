'use client';

import { useCallback, useMemo, useState } from 'react';
import { experiences } from '@/data/experience';
import SectionHeader from '@/components/ui/SectionHeader';
import ExperienceCard from '@/components/experience/ExperienceCard';
import { usePerformanceProfile } from '@/hooks/usePerformanceProfile';
import { scrollToSection } from '@/components/ui/scroll-to-section';
import {
  EXPERIENCE_FLOW_PHASES,
  getExperienceItemId,
  getTimelineDotClass,
  isLiteMotionTier,
  sortExperiencesForTimeline,
} from '@/components/experience/experience-logic';

export default function Experience() {
  const [activeExperienceIndex, setActiveExperienceIndex] = useState(0);
  const { performanceTier } = usePerformanceProfile();
  const isLiteMotion = isLiteMotionTier(performanceTier);
  const sortedExperiences = useMemo(() => sortExperiencesForTimeline(experiences), []);

  const handleJumpToExperience = (index: number) => {
    setActiveExperienceIndex(index);
    // The quick-nav buttons and the items map the same list in one render,
    // so every button's item exists.
    scrollToSection(document.getElementById(getExperienceItemId(index))!, { reducedMotion: isLiteMotion });
  };

  // Stable identity so the memoized ExperienceCard never re-renders from a
  // fresh callback prop — only from its own isActive flip.
  const handleActivate = useCallback((index: number) => setActiveExperienceIndex(index), []);

  return (
    <section id="experience" className="experience-editorial py-20 md:py-28 relative" aria-labelledby="experience-heading">
      <div className="container mx-auto px-6 relative z-10">
        <SectionHeader
          headingId="experience-heading"
          title="Healthcare & Technology Experience"
          subtitle="Clinical, research, and operations experience across aerospace medicine, neuroscience, and healthcare technology"
        />

        <div className="experience-journey">
        <aside className="experience-directory">
        <div
          className="reveal experience-phases mx-auto mb-8 flex max-w-5xl flex-wrap items-center justify-center gap-3 rounded-2xl border border-foreground/10 bg-surface px-4 py-3"
          role="group"
          aria-label="Experience flow phases"
        >
          {EXPERIENCE_FLOW_PHASES.map((phase) => (
            <div key={phase} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {phase}
            </div>
          ))}
        </div>

        <div
          className="reveal experience-links mx-auto mb-10 flex max-w-5xl flex-wrap justify-center gap-3"
          role="group"
          aria-label="Experience quick navigation"
        >
          {sortedExperiences.map((exp, index) => {
            const isActive = activeExperienceIndex === index;

            return (
              <button
                key={`${exp.company}-${index}`}
                type="button"
                onClick={() => handleJumpToExperience(index)}
                onMouseEnter={() => setActiveExperienceIndex(index)}
                onFocus={() => setActiveExperienceIndex(index)}
                data-testid={`experience-nav-${index}`}
                data-latest-period={exp.latestPeriod}
                className={`lift rounded-full border px-4 py-2 text-xs font-semibold ${
                  isActive
                    ? 'border-transparent bg-accent text-accent-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                aria-pressed={isActive}
              >
                <span>{exp.company}</span>
              </button>
            );
          })}
        </div>

        </aside>
        <div className="experience-timeline relative">
          <div className="experience-timeline-track absolute left-0 top-0 bottom-0 w-0.5 bg-foreground/10 -translate-x-1/2 hidden md:block">
            <div className="experience-timeline-fill absolute top-0 left-0 w-full h-full bg-primary" />
          </div>

          <div className="space-y-8 md:space-y-12">
            {sortedExperiences.map((exp, index) => (
              <div
                key={exp.company}
                id={getExperienceItemId(index)}
                data-testid={`experience-item-${index}`}
                data-latest-period={exp.latestPeriod}
                className="reveal experience-entry relative flex items-center"
              >
                <div
                  className={`absolute left-0 top-10 z-20 hidden h-4 w-4 -translate-x-1/2 rounded-full border-4 border-background transition-[scale,background-color,box-shadow] duration-200 md:block ${getTimelineDotClass(activeExperienceIndex === index)}`}
                />

                <div className="w-full md:pl-8">
                  <ExperienceCard
                    experience={exp}
                    index={index}
                    isActive={activeExperienceIndex === index}
                    onActivate={handleActivate}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
