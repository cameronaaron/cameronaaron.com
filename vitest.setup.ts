import React from 'react';
import { afterEach, beforeAll, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
// Visibility is "on screen" by default, as jsdom lays nothing out. A real
// vi.fn so a test can return false to exercise the "not scrolled here yet"
// branch of whatever is gated on it; src/hooks/use-in-view.test.tsx unmocks
// it to test the hook itself against a fake IntersectionObserver.
vi.mock('@/hooks/useInView', () => ({
  useInView: vi.fn(() => true),
}));

vi.mock('next/image', () => ({
  default: ({ priority: _priority, unoptimized: _unoptimized, ...props }: Record<string, unknown>) =>
    React.createElement('img', props),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
}));

vi.mock('next/dynamic', () => ({
  default: () => {
    const DynamicComponent = (props: Record<string, unknown>) =>
      React.createElement('div', { 'data-testid': 'dynamic-component' }, props.children);

    return DynamicComponent;
  },
}));

vi.mock('next/font/google', () => ({
  Atkinson_Hyperlegible_Next: () => ({ className: 'mock-atkinson-hyperlegible-next' }),
  Newsreader: () => ({ variable: 'mock-newsreader' }),
}));

vi.mock('lenis', () => ({
  default: class Lenis {
    raf() {}

    destroy() {}
  },
}));

beforeAll(() => {
  if (typeof window === 'undefined') return;

  const listeners = new Map<string, Set<(event: Event) => void>>();

  const matchMedia = vi.fn().mockImplementation((query: string) => {
    const mediaListeners = listeners.get(query) ?? new Set<(event: Event) => void>();
    listeners.set(query, mediaListeners);

    return {
      matches: false,
      media: query,
      onchange: null,
      addListener: (handler: (event: Event) => void) => mediaListeners.add(handler),
      removeListener: (handler: (event: Event) => void) => mediaListeners.delete(handler),
      addEventListener: (_type: string, handler: (event: Event) => void) => mediaListeners.add(handler),
      removeEventListener: (_type: string, handler: (event: Event) => void) => mediaListeners.delete(handler),
      dispatchEvent: (event: Event) => {
        mediaListeners.forEach((handler) => handler(event));
        return true;
      },
    };
  });

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: matchMedia,
  });

  // usePerformanceProfile's low-hardware check falls back to jsdom's
  // navigator.hardwareConcurrency/deviceMemory, which (unlike matchMedia
  // above) jsdom mirrors from the real host — deterministic per-machine, but
  // not across machines. That let a test pass on a >4-core dev box and fail
  // on a CI runner with fewer cores (rendered nothing — see
  // section-transitions.test.tsx's history). Pin both to comfortably above
  // every LOW_HARDWARE_* threshold so every test defaults to 'full' tier
  // unless it explicitly overrides these via Object.defineProperty, the way
  // use-performance-profile.test.tsx already does for its own assertions.
  Object.defineProperty(navigator, 'hardwareConcurrency', {
    configurable: true,
    value: 8,
  });
  Object.defineProperty(navigator, 'deviceMemory', {
    configurable: true,
    value: 8,
  });

  const requestAnimationFrameMock = vi.fn(() => 1);
  const cancelAnimationFrameMock = vi.fn();

  Object.defineProperty(window, 'requestAnimationFrame', {
    writable: true,
    value: requestAnimationFrameMock,
  });

  Object.defineProperty(window, 'cancelAnimationFrame', {
    writable: true,
    value: cancelAnimationFrameMock,
  });

  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    writable: true,
    value: requestAnimationFrameMock,
  });

  Object.defineProperty(globalThis, 'cancelAnimationFrame', {
    writable: true,
    value: cancelAnimationFrameMock,
  });

  class ResizeObserver {
    observe() {}

    unobserve() {}

    disconnect() {}
  }

  Object.defineProperty(globalThis, 'ResizeObserver', {
    writable: true,
    value: ResizeObserver,
  });

  // jsdom has no IntersectionObserver. Components that gate a rAF loop on
  // visibility (gateLoopOnVisibility — the hero particle canvases) construct one
  // in their effect; without this stub the effect throws before it can draw.
  // Inert by default (never fires); a test that needs to drive intersection
  // stubs its own, as visibility-gate.test.ts does.
  class IntersectionObserver {
    observe() {}

    unobserve() {}

    disconnect() {}

    takeRecords() {
      return [];
    }
  }

  Object.defineProperty(globalThis, 'IntersectionObserver', {
    writable: true,
    configurable: true, // a test may vi.stubGlobal its own driving double
    value: IntersectionObserver,
  });

  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    writable: true,
    value: vi.fn(() => ({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      setTransform: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      // Shaped like the real ImageData so pixel-writing code runs for real.
      createImageData: vi.fn((width: number, height: number) => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      })),
      putImageData: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
    })),
  });

  // jsdom in this vitest setup doesn't implement Storage — Node's own global
  // `localStorage` (opt-in, file-backed) shadows it instead and throws/warns
  // without --localstorage-file. Polyfill a plain in-memory Storage so any
  // component/hook can read and write localStorage in tests.
  class MemoryStorage {
    private store = new Map<string, string>();

    getItem(key: string): string | null {
      return this.store.has(key) ? this.store.get(key)! : null;
    }

    setItem(key: string, value: string): void {
      this.store.set(key, String(value));
    }

    removeItem(key: string): void {
      this.store.delete(key);
    }

    clear(): void {
      this.store.clear();
    }

    key(index: number): string | null {
      return Array.from(this.store.keys())[index] ?? null;
    }

    get length(): number {
      return this.store.size;
    }
  }

  Object.defineProperty(window, 'localStorage', {
    writable: true,
    value: new MemoryStorage(),
  });

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      controller: {},
      register: vi.fn().mockResolvedValue({
        scope: '/',
        installing: {
          state: 'installed',
          addEventListener: vi.fn((event: string, callback: () => void) => {
            if (event === 'statechange') callback();
          }),
          postMessage: vi.fn(),
        },
        addEventListener: vi.fn(),
      }),
      addEventListener: vi.fn(),
    },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
