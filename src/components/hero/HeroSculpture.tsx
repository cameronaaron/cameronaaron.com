'use client';

import { useEffect, useRef, useState } from 'react';

import {
  SCENE_SECONDS,
  SCULPTURE_POINTS_URL,
  SCULPTURE_SCENES,
  advanceSculpture,
  createSculpture,
  drawSculpture,
  findSceneIndex,
  getNextSceneIndex,
  settleOnScene,
  startMorph,
  type Sculpture,
  type SculpturePointer,
  type SculptureView,
} from '@/components/hero/hero-sculpture-engine';
import { gateLoopOnVisibility } from '@/components/hero/visibility-gate';
import { usePerformanceProfile } from '@/hooks/usePerformanceProfile';

/** A tab that was asleep resumes where it was instead of leaping ahead. */
const LONGEST_FRAME_SECONDS = 0.1;

/**
 * The point sculpture beside the name. It pours from shape to shape on its own,
 * takes the shape of whichever discipline the visitor points at or tabs to, and
 * parts around the pointer.
 *
 * It is decoration around a hero that is complete without it: the points load
 * after hydration, a failed load leaves the space empty, and nothing here is an
 * LCP candidate. Frames touch refs and reused buffers only (§3.1); React hears
 * about a new shape once every few seconds, to change the caption. It stops off
 * screen (§3.7) and on request (WCAG 2.2.2). The `reduced` and `lite` tiers get
 * a still shape that changes without moving.
 */
export default function HeroSculpture() {
  const { performanceTier, isProfileReady } = usePerformanceProfile();
  const isStillTier = performanceTier === 'reduced' || performanceTier === 'lite';
  const [isPaused, setIsPaused] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const isStill = isStillTier || isPaused;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sculptureRef = useRef<Sculpture | null>(null);
  const playbackRef = useRef({ seconds: 0, nextSceneAt: SCENE_SECONDS });

  useEffect(() => {
    const controller = new AbortController();
    fetch(SCULPTURE_POINTS_URL, { signal: controller.signal, priority: 'low' })
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
      .then((baked) => {
        sculptureRef.current = createSculpture(baked);
        setIsLoaded(true);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const sculpture = sculptureRef.current;
    const context = canvas.getContext('2d');
    const section = canvas.closest('section');
    if (!isLoaded || !isProfileReady || !sculpture || !context || !section) return undefined;

    const playback = playbackRef.current;
    const pointer: SculpturePointer = { isActive: false, x: 0, y: 0 };
    const styles = getComputedStyle(canvas);
    const view: SculptureView = {
      width: 0,
      height: 0,
      scale: 0,
      inks: [styles.getPropertyValue('--color-foreground'), styles.getPropertyValue('--color-primary')],
    };
    let frameId = 0;
    let lastFrameAt: number | null = null;
    let isHeld = false;

    const paint = () => drawSculpture(context, sculpture, view, pointer);

    const showScene = (next: number) => {
      if (next === sculpture.sceneIndex) return;
      setSceneIndex(next);
      if (isStill) {
        settleOnScene(sculpture, next, playback.seconds);
        paint();
      } else {
        startMorph(sculpture, next, playback.seconds);
      }
    };

    const tick = (now: number) => {
      const frameSeconds = lastFrameAt === null ? 0 : (now - lastFrameAt) / 1000;
      lastFrameAt = now;
      playback.seconds += Math.min(frameSeconds, LONGEST_FRAME_SECONDS);
      if (isHeld) playback.nextSceneAt = playback.seconds + SCENE_SECONDS;
      if (playback.seconds >= playback.nextSceneAt) {
        playback.nextSceneAt = playback.seconds + SCENE_SECONDS;
        showScene(getNextSceneIndex(sculpture.sceneIndex));
      }
      advanceSculpture(sculpture, playback.seconds);
      paint();
      frameId = requestAnimationFrame(tick);
    };

    const stop = () => cancelAnimationFrame(frameId);
    const start = () => {
      lastFrameAt = null;
      frameId = requestAnimationFrame(tick);
    };

    const resizeObserver = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      view.width = canvas.clientWidth;
      view.height = canvas.clientHeight;
      view.scale = Math.min(view.width / 2.6, view.height / 3);
      canvas.width = Math.round(view.width * ratio);
      canvas.height = Math.round(view.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint();
    });
    resizeObserver.observe(canvas);

    const handlePoint = (event: Event) => {
      const link = (event.target as Element).closest<HTMLElement>('[data-sculpture]');
      isHeld = link !== null;
      if (link) showScene(findSceneIndex(link.dataset.sculpture));
    };
    const handleMove = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      pointer.isActive = true;
      pointer.x = (event.clientX - bounds.left - bounds.width / 2) / view.scale;
      pointer.y = (event.clientY - bounds.top - bounds.height / 2) / view.scale;
    };
    const handleLeave = () => {
      isHeld = false;
      pointer.isActive = false;
    };

    section.addEventListener('pointerover', handlePoint, { passive: true });
    section.addEventListener('focusin', handlePoint, { passive: true });
    section.addEventListener('focusout', handleLeave, { passive: true });
    section.addEventListener('pointerleave', handleLeave, { passive: true });

    let releaseGate: (() => void) | undefined;
    if (isStill) {
      if (isStillTier) settleOnScene(sculpture, sculpture.sceneIndex, playback.seconds);
    } else {
      section.addEventListener('pointermove', handleMove, { passive: true });
      releaseGate = gateLoopOnVisibility(canvas, { onResume: start, onPause: stop });
      start();
    }

    return () => {
      stop();
      releaseGate?.();
      resizeObserver.disconnect();
      section.removeEventListener('pointerover', handlePoint);
      section.removeEventListener('focusin', handlePoint);
      section.removeEventListener('focusout', handleLeave);
      section.removeEventListener('pointerleave', handleLeave);
      section.removeEventListener('pointermove', handleMove);
    };
  }, [isLoaded, isProfileReady, isStill, isStillTier]);

  return (
    <figure className="hero-sculpture" data-loaded={isLoaded}>
      <canvas ref={canvasRef} className="hero-sculpture-canvas" aria-hidden="true" />
      <figcaption className="hero-sculpture-note">
        <span>{SCULPTURE_SCENES[sceneIndex].caption}</span>
        {isStillTier ? null : (
          <button
            type="button"
            className="hero-sculpture-toggle"
            aria-label={isPaused ? 'Play the animation' : 'Pause the animation'}
            onClick={() => setIsPaused((current) => !current)}
          >
            <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
              <path d={isPaused ? 'M2.5 1v10l8-5z' : 'M2 1h3v10H2zM7 1h3v10H7z'} />
            </svg>
          </button>
        )}
      </figcaption>
    </figure>
  );
}
