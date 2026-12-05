import { act, render, renderHook, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// vitest.setup.ts replaces this module with "always on screen" for every
// other suite. This one tests the real thing.
vi.unmock('@/hooks/useInView');

const { useInView } = await import('./useInView');

type ObserverCallback = (entries: Array<{ isIntersecting: boolean }>) => void;

interface FakeObserver {
  callback: ObserverCallback;
  options: IntersectionObserverInit | undefined;
  observe: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

let observers: FakeObserver[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: ObserverCallback, options?: IntersectionObserverInit) {
        const observer: FakeObserver = {
          callback,
          options,
          observe: vi.fn(),
          disconnect: vi.fn(),
        };
        observers.push(observer);
        return observer as unknown as object;
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Probe({ amount, once }: { amount?: number; once?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount, once });
  return (
    <div ref={ref} data-testid="probe">
      {inView ? 'seen' : 'unseen'}
    </div>
  );
}

const report = (observer: FakeObserver, isIntersecting: boolean) =>
  act(() => observer.callback([{ isIntersecting }]));

describe('useInView', () => {
  it('starts false, so the server and the first client render agree', () => {
    render(<Probe />);
    expect(screen.getByTestId('probe').textContent).toBe('unseen');
  });

  it('observes its element at the requested share of visibility', () => {
    render(<Probe amount={0.3} />);
    expect(observers).toHaveLength(1);
    expect(observers[0].options).toEqual({ threshold: 0.3 });
    expect(observers[0].observe).toHaveBeenCalledWith(screen.getByTestId('probe'));
  });

  it('asks for any overlap when no share is given', () => {
    render(<Probe />);
    expect(observers[0].options).toEqual({ threshold: 0 });
  });

  it('follows the element on and off screen', () => {
    render(<Probe />);
    report(observers[0], true);
    expect(screen.getByTestId('probe').textContent).toBe('seen');
    report(observers[0], false);
    expect(screen.getByTestId('probe').textContent).toBe('unseen');
    expect(observers[0].disconnect).not.toHaveBeenCalled();
  });

  it('with once, stays true and stops observing at the first sighting', () => {
    render(<Probe once />);
    report(observers[0], false);
    expect(observers[0].disconnect).not.toHaveBeenCalled();
    report(observers[0], true);
    expect(screen.getByTestId('probe').textContent).toBe('seen');
    expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it('disconnects on unmount', () => {
    const { unmount } = render(<Probe />);
    unmount();
    expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it('creates no observer for a ref that holds no element', () => {
    const { result } = renderHook(() => useInView({ current: null }));
    expect(result.current).toBe(false);
    expect(observers).toHaveLength(0);
  });
});
