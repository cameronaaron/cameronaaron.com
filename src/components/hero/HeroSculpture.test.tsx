import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { gateLoopOnVisibility, type VisibilityGateHandlers } from '@/components/hero/visibility-gate';
import { usePerformanceProfile } from '@/hooks/usePerformanceProfile';
import HeroSculpture from './HeroSculpture';
import { SCENE_SECONDS, SCULPTURE_POINTS_URL, SCULPTURE_SCENES } from './hero-sculpture-engine';

vi.mock('@/hooks/usePerformanceProfile', () => ({ usePerformanceProfile: vi.fn() }));
vi.mock('@/components/hero/visibility-gate', () => ({ gateLoopOnVisibility: vi.fn() }));

const [HEART, HELIX, , , LOCK] = SCULPTURE_SCENES.map((scene) => scene.caption);
const profileFor = (performanceTier: string, isProfileReady = true) =>
  vi.mocked(usePerformanceProfile).mockReturnValue({ performanceTier, isProfileReady } as ReturnType<typeof usePerformanceProfile>);

let frame: FrameRequestCallback | null;
let resize: () => void;
let gate: VisibilityGateHandlers;
let clock: number;
const RealResizeObserver = globalThis.ResizeObserver;
const releaseGate = vi.fn();
const disconnect = vi.fn();
const context = {
  setTransform: vi.fn(), clearRect: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), arc: vi.fn(), fill: vi.fn(), fillStyle: '', globalAlpha: 1,
};

/** Run frames 50ms apart for this long. */
function play(seconds: number) {
  act(() => {
    for (let step = 0; step < seconds * 20; step += 1) {
      const next = frame;
      frame = null;
      clock += 50;
      next?.(clock);
    }
  });
}

async function renderInHero() {
  const view = render(
    <section aria-label="hero">
      <a href="#a" data-sculpture="lock"><span>Security</span></a>
      <a href="#b">Plain</a>
      <HeroSculpture />
    </section>,
  );
  await act(async () => {});
  return { ...view, figure: view.container.querySelector('figure')!, canvas: view.container.querySelector('canvas')! };
}

const caption = () => document.querySelector('.hero-sculpture-note span')!.textContent;
const paints = () => context.clearRect.mock.calls.length;

beforeEach(() => {
  vi.clearAllMocks();
  frame = null;
  clock = 0;
  profileFor('full');
  vi.mocked(gateLoopOnVisibility).mockImplementation((_, handlers) => {
    gate = handlers;
    return releaseGate;
  });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new Int8Array(5 * 3 * 4).fill(40).buffer }));
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 7; });
  vi.stubGlobal('cancelAnimationFrame', () => { frame = null; });
  // Assigned, not stubbed: vitest.setup defines it as non-configurable.
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) { resize = () => callback([], this); }
    observe() {}
    unobserve() {}
    disconnect = disconnect;
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(260);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
});

afterEach(() => {
  globalThis.ResizeObserver = RealResizeObserver;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HeroSculpture', () => {
  it('ships its slot in the server HTML, hidden until its points arrive', () => {
    const html = renderToString(<HeroSculpture />);
    expect(html).toContain('data-loaded="false"');
    expect(html).toContain(HEART);
    expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
  });

  it('loads the points at low priority and then shows itself', async () => {
    const { figure } = await renderInHero();
    expect(fetch).toHaveBeenCalledWith(SCULPTURE_POINTS_URL, expect.objectContaining({ priority: 'low' }));
    expect(figure.dataset.loaded).toBe('true');
    expect(frame).not.toBeNull();
  });

  it.each([
    ['a missing file', () => Promise.resolve({ ok: false, status: 404 })],
    ['no network', () => Promise.reject(new TypeError('offline'))],
  ])('stays out of the way after %s', async (_, answer) => {
    vi.mocked(fetch).mockImplementation(answer as typeof fetch);
    const { figure } = await renderInHero();
    expect(figure.dataset.loaded).toBe('false');
    expect(frame).toBeNull();
  });

  it('waits for the real device profile, so a phone never starts on the desktop default', async () => {
    profileFor('full', false);
    await renderInHero();
    expect(frame).toBeNull();
  });

  it('moves on to the next shape by itself', async () => {
    await renderInHero();
    play(SCENE_SECONDS - 0.5);
    expect(caption()).toBe(HEART);
    play(1);
    expect(caption()).toBe(HELIX);
  });

  it('takes the shape of the link under the pointer, holds it, and moves on after it leaves', async () => {
    await renderInHero();
    play(1);
    fireEvent.pointerOver(screen.getByText('Security'));
    expect(caption()).toBe(LOCK);
    play(SCENE_SECONDS * 2);
    expect(caption()).toBe(LOCK);
    fireEvent.pointerOver(screen.getByText('Plain'));
    play(SCENE_SECONDS + 0.5);
    expect(caption()).toBe(HEART);
  });

  it('answers the keyboard the same way', async () => {
    await renderInHero();
    fireEvent.focusIn(screen.getByText('Security'));
    expect(caption()).toBe(LOCK);
    fireEvent.focusOut(screen.getByText('Security'));
    play(SCENE_SECONDS + 0.5);
    expect(caption()).toBe(HEART);
  });

  it('parts round the pointer until it leaves', async () => {
    const { canvas } = await renderInHero();
    act(() => resize());
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 260, height: 300 } as DOMRect);
    play(4);
    const drawAt = () => { context.arc.mockClear(); play(0.05); return context.arc.mock.calls.map(([x, y]) => [x, y]); };
    const [[x, y]] = drawAt();
    fireEvent.pointerMove(screen.getByLabelText('hero'), { clientX: 100 + x + 8, clientY: 50 + y });
    expect(drawAt()[0][0]).toBeLessThan(x - 4);
    fireEvent.pointerLeave(screen.getByLabelText('hero'));
    expect(Math.abs(drawAt()[0][0] - x)).toBeLessThan(4);
  });

  it('pauses where it is and carries on from there', async () => {
    await renderInHero();
    play(1);
    fireEvent.click(screen.getByRole('button', { name: 'Pause the animation' }));
    expect(frame).toBeNull();
    expect(releaseGate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Play the animation' }));
    play(SCENE_SECONDS - 1.5);
    expect(caption()).toBe(HEART);
    play(1);
    expect(caption()).toBe(HELIX);
  });

  it('still changes shape on request while paused, in one paint', async () => {
    await renderInHero();
    fireEvent.click(screen.getByRole('button', { name: 'Pause the animation' }));
    const before = paints();
    fireEvent.pointerOver(screen.getByText('Security'));
    fireEvent.pointerOver(screen.getByText('Security'));
    expect(caption()).toBe(LOCK);
    expect(paints()).toBe(before + 1);
    expect(frame).toBeNull();
  });

  it.each(['reduced', 'lite'])('is a still shape with nothing to pause on the %s tier', async (tier) => {
    profileFor(tier);
    await renderInHero();
    act(() => resize());
    expect(paints()).toBe(1);
    expect(frame).toBeNull();
    expect(gateLoopOnVisibility).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.pointerOver(screen.getByText('Security'));
    expect(caption()).toBe(LOCK);
  });

  it('stops off screen and does not leap ahead when it returns', async () => {
    await renderInHero();
    play(1);
    act(() => gate.onPause());
    expect(frame).toBeNull();
    clock += 60_000;
    act(() => gate.onResume());
    play(1);
    expect(caption()).toBe(HEART);
  });

  it('counts a long stall as one short frame', async () => {
    await renderInHero();
    play(1);
    clock += 60_000;
    play(0.05);
    expect(caption()).toBe(HEART);
  });

  it.each([[1, 1], [3, 2], [0, 1]])('at a pixel ratio of %d draws at %d', async (devicePixelRatio, expected) => {
    vi.stubGlobal('devicePixelRatio', devicePixelRatio);
    const { canvas } = await renderInHero();
    act(() => resize());
    expect([canvas.width, canvas.height]).toEqual([260 * expected, 300 * expected]);
    expect(context.setTransform).toHaveBeenLastCalledWith(expected, 0, 0, expected, 0, 0);
  });

  it('does nothing without a 2D context', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await renderInHero();
    expect(frame).toBeNull();
  });

  it('cleans up after itself', async () => {
    const { unmount } = await renderInHero();
    const { signal } = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
    unmount();
    await waitFor(() => expect(signal!.aborted).toBe(true));
    expect(frame).toBeNull();
    expect(releaseGate).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
