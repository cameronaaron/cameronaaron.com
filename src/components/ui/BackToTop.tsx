'use client';

import { useEffect, useState } from 'react';
import { visitorPrefersReducedMotion } from '@/components/ui/scroll-to-section';

interface BackToTopProps {
  /** Pixel scroll distance after which the button appears. */
  threshold?: number;
}

export default function BackToTop({ threshold = 600 }: BackToTopProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const evaluate = () => setVisible(window.scrollY > threshold);
    evaluate();
    window.addEventListener('scroll', evaluate, { passive: true });
    return () => window.removeEventListener('scroll', evaluate);
  }, [threshold]);

  const handleClick = () => {
    window.scrollTo({
      top: 0,
      behavior: visitorPrefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    visible ? (
      <button
        type="button"
        onClick={handleClick}
        className="lift panel-in pointer-events-auto fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-foreground/15 bg-surface text-foreground shadow-sm hover:border-foreground/45 sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-6"
        aria-label="Scroll to top of page"
        data-testid="back-to-top"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <polyline points="6 15 12 9 18 15" />
        </svg>
      </button>
    ) : null
  );
}
