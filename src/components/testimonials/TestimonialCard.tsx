'use client';

import { memo } from 'react';
import type { Testimonial } from '@/data/testimonials';
import SpotlightCard from '@/components/ui/SpotlightCard';
import {
  getCompanyAriaLabel,
  getOriginalPostAriaLabel,
  getProfileAriaLabel,
  getRelationshipMeta,
  getTestimonialCardClass,
} from '@/components/testimonials/card-logic';

interface TestimonialCardProps {
  testimonial: Testimonial;
}

// Memoized: Testimonials.tsx's relationship filter re-renders every visible
// card on every click. `testimonial` is a stable object reference (the
// filter/sort helpers in ./testimonials-logic never clone items) and is the
// only prop, so a card that stays visible skips re-rendering entirely — measured contributor to
// the filter interaction's INP (scripts/checks/measure-interaction-latency.mjs).
function TestimonialCard({ testimonial }: TestimonialCardProps) {
  return (
    <div className="h-full">
      <SpotlightCard className={getTestimonialCardClass(testimonial.featured)}>
        {/* Testimonial Text */}
        <p className="text-foreground mb-6 leading-relaxed line-clamp-5">
          {testimonial.text}
        </p>
        
        {/* Author Info */}
        <div className="flex items-start gap-4 border-t border-foreground/10 pt-4 mt-auto">
          <div className="flex-1">
            <h3 className="font-bold text-foreground">
              {testimonial.profileUrl ? (
                <a
                  href={testimonial.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-6 items-center hover:text-primary transition-colors"
                  aria-label={getProfileAriaLabel(testimonial.name)}
                >
                  {testimonial.name}
                </a>
              ) : (
                testimonial.name
              )}
            </h3>
            <p className="text-sm text-muted-foreground">{testimonial.role}</p>
            {testimonial.company && (
              <p className="text-sm text-muted-foreground">
                {testimonial.companyUrl ? (
                  <a
                    href={testimonial.companyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-6 items-center hover:text-primary transition-colors"
                    aria-label={getCompanyAriaLabel(testimonial.company)}
                  >
                    {testimonial.company}
                  </a>
                ) : (
                  testimonial.company
                )}
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {getRelationshipMeta(testimonial.relationship, testimonial.date)}
            </p>
            {testimonial.originalPostUrl ? (
              <p className="text-xs text-muted-foreground mt-2">
                <a
                  href={testimonial.originalPostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-6 items-center hover:text-primary transition-colors"
                  aria-label={getOriginalPostAriaLabel(testimonial.name)}
                >
                  Original post
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
}

export default memo(TestimonialCard);
