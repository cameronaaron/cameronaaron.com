'use client';

import { useEffect, useState, type RefObject } from 'react';

interface UseInViewOptions {
  /** Share of the element that must be on screen, 0 to 1. */
  amount?: number;
  /** Stay true after the first sighting and stop observing. */
  once?: boolean;
}

/**
 * True while the element in `ref` is on screen.
 *
 * One IntersectionObserver per caller, disconnected on unmount (and at the
 * first sighting when `once` is set). The games use it to stop their frame
 * loops when scrolled away (ENGINEERING-STANDARDS §3.7), and the demo
 * disclosure to delay mounting a game until its block has been seen.
 *
 * Starts false, on the server and on the first client render alike, so
 * nothing gated on it can differ between the two.
 */
export function useInView(
  ref: RefObject<Element | null>,
  { amount = 0, once = false }: UseInViewOptions = {},
): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { threshold: amount },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [ref, amount, once]);

  return inView;
}
