'use client';

import { useMemo, useState } from 'react';
import { testimonials } from '@/data/testimonials';
import SectionHeader from '@/components/ui/SectionHeader';
import TestimonialCard from '@/components/testimonials/TestimonialCard';
import SpotlightCard from '@/components/ui/SpotlightCard';
import {
  cycleSpotlightIndex,
  filterTestimonialsByRelationship,
  getFeaturedTestimonials,
  getSpotlightTestimonial,
  getTestimonialStaggerDelay,
  RELATIONSHIP_OPTIONS,
  sortTestimonialsByDate,
  type RelationshipFilter,
} from '@/components/testimonials/testimonials-logic';

export default function Testimonials() {
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [relationshipFilter, setRelationshipFilter] = useState<RelationshipFilter>('all');

  const { sortedTestimonials, featuredTestimonials } = useMemo(() => {
    const sorted = sortTestimonialsByDate(testimonials);
    return { sortedTestimonials: sorted, featuredTestimonials: getFeaturedTestimonials(sorted) };
  }, []);

  const spotlightTestimonial = getSpotlightTestimonial(featuredTestimonials, spotlightIndex);

  const visibleTestimonials = useMemo(
    () => filterTestimonialsByRelationship(sortedTestimonials, relationshipFilter),
    [sortedTestimonials, relationshipFilter],
  );

  const cycleSpotlight = (direction: 1 | -1) => {
    setSpotlightIndex((current) => cycleSpotlightIndex(current, direction, featuredTestimonials.length));
  };

  return (
    <section id="testimonials" className="py-20 md:py-28 relative" aria-labelledby="testimonials-heading">

      <div className="container mx-auto px-6 relative z-10">
        <SectionHeader
          headingId="testimonials-heading"
          title="What People Say"
          subtitle="Recommendations from colleagues, managers, and mentors"
        />

        {spotlightTestimonial ? (
          <div className="reveal mb-12">
            <SpotlightCard className="relative overflow-hidden rounded-3xl p-8 md:p-12">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-primary">
                  Spotlight recommendation
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => cycleSpotlight(-1)}
                    className="lift min-h-[36px] rounded-full border border-foreground/15 bg-surface px-4 py-1.5 text-xs font-semibold text-foreground hover:border-foreground/45"
                    aria-label="Show previous testimonial"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleSpotlight(1)}
                    className="lift min-h-[36px] rounded-full border border-foreground/15 bg-surface px-4 py-1.5 text-xs font-semibold text-foreground hover:border-foreground/45"
                    aria-label="Show next testimonial"
                  >
                    Next
                  </button>
                </div>
              </div>

              {/* Keyed by the quote: a new one is a new element, and a new
                  element restarts the `swap-in` rise. */}
              <div key={`${spotlightTestimonial.name}-${spotlightTestimonial.date}`} className="swap-in">
                  <p className="font-display mb-8 max-w-[62ch] text-xl leading-snug text-foreground md:text-[1.625rem] md:leading-[1.36]">
                    “{spotlightTestimonial.text}”
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{spotlightTestimonial.name}</span>
                    <span aria-hidden="true">•</span>
                    <span>{spotlightTestimonial.role}</span>
                    <span aria-hidden="true">•</span>
                    <span>{spotlightTestimonial.date}</span>
                  </div>
              </div>
            </SpotlightCard>
          </div>
        ) : null}

        <div className="reveal mb-8 flex flex-wrap items-center gap-2">
          {RELATIONSHIP_OPTIONS.map((option) => {
            const isActive = relationshipFilter === option.key;

            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setRelationshipFilter(option.key)}
                className={`lift rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                  isActive
                    ? 'border-transparent bg-accent text-accent-foreground'
                    : 'border-foreground/12 bg-surface text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                }`}
                aria-pressed={isActive}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-8">
          {visibleTestimonials.length === 0 ? (
            <div
              key={`empty-${relationshipFilter}`}
              className="swap-in col-span-full rounded-2xl border border-foreground/12 bg-surface px-6 py-10 text-center"
            >
              <p className="text-lg font-semibold text-foreground">No testimonials in this filter yet.</p>
              <p className="mt-2 text-sm text-muted-foreground">Try All Voices, Managers, or Colleagues to explore more recommendations.</p>
            </div>
          ) : (
            visibleTestimonials.map((testimonial, index) => (
              // Key intentionally excludes relationshipFilter: a testimonial
              // that stays visible across a filter change (e.g. shown under
              // both "All" and "Managers") keeps its element, so only the
              // cards a filter adds are new and play the `swap-in` rise.
              // Remounting every card on every click was a measured
              // contributor to this interaction's INP
              // (scripts/checks/measure-interaction-latency.mjs).
              <div
                key={`${testimonial.name}-${testimonial.date}`}
                data-testid={`testimonial-item-${index}`}
                className="swap-in"
                style={{ animationDelay: `${getTestimonialStaggerDelay(index)}s` }}
              >
                <TestimonialCard testimonial={testimonial} />
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
