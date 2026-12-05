import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_DEVICE_MEMORY_GB,
  DEFAULT_HARDWARE_CONCURRENCY,
  LOW_HARDWARE_CORES_THRESHOLD,
  LOW_HARDWARE_MEMORY_GB_THRESHOLD,
  usePerformanceProfile,
} from './usePerformanceProfile';

interface MediaQueryListLike {
  matches: boolean;
  media: string;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  dispatchEvent: (event: MediaQueryListEvent) => boolean;
}

type ChangeListener = (event: MediaQueryListEvent) => void;

interface FakeConnection {
  saveData: boolean;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  __listeners: Array<EventListener>;
}

function makeMediaQuery(query: string, initial: boolean) {
  const listeners: ChangeListener[] = [];
  let matches = initial;

  const media: MediaQueryListLike = {
    media: query,
    get matches() {
      return matches;
    },
    addEventListener: vi.fn((_type: string, cb: ChangeListener) => listeners.push(cb)),
    removeEventListener: vi.fn((_type: string, cb: ChangeListener) => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    }),
    dispatchEvent: () => true,
  };

  return {
    media,
    fire(next: boolean) {
      matches = next;
      for (const listener of [...listeners]) {
        listener({ matches: next } as MediaQueryListEvent);
      }
    },
  };
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// The hook asks two questions of matchMedia. Answer each from its own list,
// so a coarse pointer is never mistaken for a reduced-motion preference.
function installMatchMedia(initialCoarse: boolean, initialReducedMotion = false) {
  const pointer = makeMediaQuery('(pointer: coarse)', initialCoarse);
  const motion = makeMediaQuery(REDUCED_MOTION_QUERY, initialReducedMotion);

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) => (query === REDUCED_MOTION_QUERY ? motion.media : pointer.media) as unknown as MediaQueryList,
  );

  return { media: pointer.media, fire: pointer.fire, motion };
}

function installConnection(saveData: boolean): FakeConnection {
  const listeners: EventListener[] = [];
  const fake: FakeConnection = {
    saveData,
    addEventListener: vi.fn((_type: string, cb: EventListener) => listeners.push(cb)),
    removeEventListener: vi.fn((_type: string, cb: EventListener) => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    }),
    __listeners: listeners,
  };
  Object.defineProperty(navigator, 'connection', {
    configurable: true,
    value: fake,
  });
  return fake;
}

function setHardware(cores: number, memory: number) {
  Object.defineProperty(navigator, 'hardwareConcurrency', {
    configurable: true,
    value: cores,
  });
  Object.defineProperty(navigator, 'deviceMemory', {
    configurable: true,
    value: memory,
  });
}

describe('usePerformanceProfile — exported constants', () => {
  it('hardware threshold constants have correct values', () => {
    expect(LOW_HARDWARE_CORES_THRESHOLD).toBe(4);
    expect(LOW_HARDWARE_MEMORY_GB_THRESHOLD).toBe(4);
    expect(DEFAULT_HARDWARE_CONCURRENCY).toBe(8);
    expect(DEFAULT_DEVICE_MEMORY_GB).toBe(8);
  });

  it('lite tier triggers at exactly the threshold boundary (cores === threshold → lite)', () => {
    installMatchMedia(false);
    setHardware(LOW_HARDWARE_CORES_THRESHOLD, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('lite');
  });

  it('full tier triggers one step above the threshold (cores === threshold + 1)', () => {
    installMatchMedia(false);
    setHardware(LOW_HARDWARE_CORES_THRESHOLD + 1, LOW_HARDWARE_MEMORY_GB_THRESHOLD + 1);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');
  });
});

describe('usePerformanceProfile', () => {
  beforeEach(() => {
    // Reset between tests
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the "full" tier on a fine-pointer, high-spec device', () => {
    installMatchMedia(false);
    setHardware(16, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');
    expect(result.current.shouldRenderHeavyEffects).toBe(true);
    expect(result.current.shouldRenderAmbientEffects).toBe(true);
    expect(result.current.shouldRenderParticles).toBe(true);
  });

  it('returns "balanced" on touch devices without low-power signals', () => {
    installMatchMedia(true);
    setHardware(16, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('balanced');
    expect(result.current.shouldRenderAmbientEffects).toBe(true);
    // Particle systems (canvas RAF loops) must not run on mobile
    expect(result.current.shouldRenderParticles).toBe(false);
  });

  it('returns "lite" when save-data is enabled', () => {
    installMatchMedia(false);
    setHardware(16, 16);
    installConnection(true);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('lite');
    expect(result.current.shouldRenderAmbientEffects).toBe(false);
    expect(result.current.shouldRenderParticles).toBe(false);
  });

  it('returns "lite" on low-hardware devices (<= 4 cores)', () => {
    installMatchMedia(false);
    setHardware(2, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('lite');
  });

  it('returns "lite" on low-memory devices (<= 4 GB)', () => {
    installMatchMedia(false);
    setHardware(16, 2);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('lite');
  });

  it('returns "reduced" when the user prefers reduced motion', () => {
    installMatchMedia(true, true);
    setHardware(16, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('reduced');
    expect(result.current.shouldRenderAmbientEffects).toBe(false);
    expect(result.current.shouldRenderHeavyEffects).toBe(false);
  });

  it('keeps the first client render identical to SSR even with reduced motion enabled', () => {
    installMatchMedia(true, true);
    setHardware(16, 16);
    const renders: ReturnType<typeof usePerformanceProfile>[] = [];
    const { result } = renderHook(() => {
      const profile = usePerformanceProfile();
      renders.push(profile);
      return profile;
    });
    expect(renders[0]).toMatchObject({
      isProfileReady: false,
      prefersReducedMotion: false,
      performanceTier: 'full',
      shouldRenderHeavyEffects: false,
    });
    expect(result.current).toMatchObject({
      isProfileReady: true,
      prefersReducedMotion: true,
      performanceTier: 'reduced',
    });
  });

  it('transitions tiers when the pointer media-query flips', () => {
    const handle = installMatchMedia(false);
    setHardware(16, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');

    act(() => {
      handle.fire(true);
    });
    expect(result.current.performanceTier).toBe('balanced');

    act(() => {
      handle.fire(false);
    });
    expect(result.current.performanceTier).toBe('full');
  });

  it('follows the motion preference when the visitor changes it mid-visit', () => {
    const handle = installMatchMedia(false);
    setHardware(16, 16);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');

    act(() => handle.motion.fire(true));
    expect(result.current.prefersReducedMotion).toBe(true);
    expect(result.current.performanceTier).toBe('reduced');

    act(() => handle.motion.fire(false));
    expect(result.current.prefersReducedMotion).toBe(false);
    expect(result.current.performanceTier).toBe('full');
  });

  it('transitions to "lite" when the connection emits a save-data change', () => {
    installMatchMedia(false);
    setHardware(16, 16);
    const conn = installConnection(false);
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');

    act(() => {
      conn.saveData = true;
      for (const listener of conn.__listeners) listener(new Event('change'));
    });
    expect(result.current.performanceTier).toBe('lite');
  });

  it('cleans up media-query and connection listeners on unmount', () => {
    const handle = installMatchMedia(false);
    setHardware(16, 16);
    const conn = installConnection(false);
    const { unmount } = renderHook(() => usePerformanceProfile());
    unmount();
    expect(handle.media.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    expect(handle.motion.media.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    expect(conn.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('covers navigator-undefined guard in getConnection and readLowHardware', () => {
    installMatchMedia(false);

    // Stub navigator to undefined so typeof navigator === 'undefined' paths are taken
    const origDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
      ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(globalThis) as object, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true, writable: true });

    try {
      const { result } = renderHook(() => usePerformanceProfile());
      // getConnection() returns null; readLowHardware() returns false (navigator is undefined)
      expect(result.current.saveDataEnabled).toBe(false);
      expect(result.current.performanceTier).toBe('full');
    } finally {
      if (origDescriptor) {
        Object.defineProperty(globalThis, 'navigator', origDescriptor);
      }
    }
  });

  it('tolerates browsers without navigator.connection', () => {
    installMatchMedia(false);
    setHardware(16, 16);
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('full');
    expect(result.current.saveDataEnabled).toBe(false);
  });

  it('falls back to webkit/moz connection objects when present', () => {
    installMatchMedia(false);
    setHardware(16, 16);
    const fake = {
      saveData: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    Object.defineProperty(navigator, 'webkitConnection', { configurable: true, value: fake });
    const { result } = renderHook(() => usePerformanceProfile());
    expect(result.current.performanceTier).toBe('lite');
    Object.defineProperty(navigator, 'webkitConnection', { configurable: true, value: undefined });
  });
});
