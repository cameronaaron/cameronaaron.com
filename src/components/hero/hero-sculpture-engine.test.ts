import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { HERO_DISCIPLINES } from '@/components/hero/hero-logic';
import {
  BAKED_EXTENT,
  CAMERA_DISTANCE,
  DEPTH_EXTENT,
  DEPTH_TIERS,
  MORPH_SECONDS,
  MORPH_STAGGER,
  POINTER_RADIUS,
  POINT_DEPTH_SIZE,
  POINT_SIZE,
  SCULPTURE_POINTS_URL,
  SCULPTURE_SCENES,
  SMALLEST_POINT_SIZE,
  SPIN_RADIANS_PER_SECOND,
  SWAY_RADIANS,
  SWAY_RATE,
  SWIRL_REACH,
  TIER_ALPHA,
  advanceSculpture,
  createSculpture,
  drawSculpture,
  easeMorph,
  findSceneIndex,
  getDepthTier,
  getInk,
  getNextSceneIndex,
  getPointerPush,
  getSceneAngle,
  scatter,
  settleOnScene,
  startMorph,
  type Sculpture,
} from './hero-sculpture-engine';

const HEART = 0;
const HELIX = 1;
const ABSENT = { isActive: false, x: 0, y: 0 };

/** Two points per shape. Shape n's first point is (10n+10, 20, 30), its second the negative. */
function bakeTwoPointShapes(): ArrayBuffer {
  const bytes = SCULPTURE_SCENES.flatMap((_, scene) => [scene * 10 + 10, 20, 30, -(scene * 10 + 10), -20, -30]);
  return Int8Array.from(bytes).buffer;
}

const unit = (byte: number) => (byte / 127) * BAKED_EXTENT;

/** A sculpture whose points are exactly where a test puts them. */
function placePoints(points: number[]): Sculpture {
  const current = Float32Array.from(points);
  return {
    count: points.length / 3,
    shapes: new Float32Array(points.length * SCULPTURE_SCENES.length),
    origin: current.slice(),
    current,
    swirl: new Float32Array(points.length),
    sceneIndex: 0,
    morphStartedAt: 0,
  };
}

function recordDrawing() {
  const fills: Array<{ ink: string; alpha: number; dots: number[][] }> = [];
  let dots: number[][] = [];
  const context = {
    fillStyle: '',
    globalAlpha: 1,
    clearRect: vi.fn(),
    beginPath: () => { dots = []; },
    moveTo: vi.fn(),
    arc: (...dot: number[]) => dots.push(dot),
    fill: () => fills.push({ ink: context.fillStyle, alpha: context.globalAlpha, dots }),
  };
  return { context: context as unknown as CanvasRenderingContext2D, fills, spies: context };
}

describe('the baked points', () => {
  const file = readFileSync(resolve(process.cwd(), `public${SCULPTURE_POINTS_URL}`));
  const baked = Uint8Array.from(file).buffer;

  it('hold the same whole number of points for every shape', () => {
    const { count, shapes } = createSculpture(baked);
    expect(Number.isInteger(count)).toBe(true);
    expect(count).toBeGreaterThan(1000);
    expect(shapes).toHaveLength(count * 3 * SCULPTURE_SCENES.length);
  });

  it('run from top to bottom in every shape, so one pours into the next', () => {
    const { count, shapes } = createSculpture(baked);
    SCULPTURE_SCENES.forEach((scene, index) => {
      const meanHeight = (from: number, to: number) => {
        let sum = 0;
        for (let point = from; point < to; point += 1) sum += shapes[(index * count + point) * 3 + 1];
        return sum / (to - from);
      };
      expect(meanHeight(0, count / 2), scene.shape).toBeLessThan(meanHeight(count / 2, count));
    });
  });

  it('are shapes and not copies of each other', () => {
    const { count, shapes } = createSculpture(baked);
    const prints = SCULPTURE_SCENES.map((_, index) => shapes.slice(index * count * 3, (index + 1) * count * 3).join());
    expect(new Set(prints).size).toBe(SCULPTURE_SCENES.length);
  });
});

describe('scenes', () => {
  it('give every discipline in the hero a shape that exists, each its own', () => {
    const wanted = HERO_DISCIPLINES.map((discipline) => discipline.sculpture);
    wanted.forEach((shape) => expect(findSceneIndex(shape)).toBeGreaterThanOrEqual(0));
    expect(new Set(wanted).size).toBe(HERO_DISCIPLINES.length);
  });

  it('each say what their shape stands for, and spin only what reads from any side', () => {
    const captions = SCULPTURE_SCENES.map((scene) => scene.caption);
    captions.forEach((caption) => expect(caption.length).toBeGreaterThan(10));
    expect(new Set(captions).size).toBe(SCULPTURE_SCENES.length);
    expect(SCULPTURE_SCENES.filter((scene) => scene.spins).map((scene) => scene.shape)).toEqual(['helix', 'rocket']);
  });

  it('are found by shape, and an unknown or missing shape is -1', () => {
    expect(SCULPTURE_SCENES.map((scene) => findSceneIndex(scene.shape))).toEqual([0, 1, 2, 3, 4]);
    expect(findSceneIndex('teapot')).toBe(-1);
    expect(findSceneIndex(undefined)).toBe(-1);
  });

  it('follow each other and wrap round', () => {
    expect(SCULPTURE_SCENES.map((_, index) => getNextSceneIndex(index))).toEqual([1, 2, 3, 4, 0]);
  });

  it('spin the shapes that read from any side and sway the rest within their limit', () => {
    const [heart, helix] = SCULPTURE_SCENES;
    expect(getSceneAngle(helix, 0)).toBe(0);
    expect(getSceneAngle(helix, 10)).toBeCloseTo(10 * SPIN_RADIANS_PER_SECOND);
    expect(getSceneAngle(heart, 0)).toBeCloseTo(-SWAY_RADIANS);
    expect(getSceneAngle(heart, Math.PI / SWAY_RATE)).toBeCloseTo(SWAY_RADIANS);
    expect(getSceneAngle(heart, 1)).toBeCloseTo(-SWAY_RADIANS * Math.cos(SWAY_RATE));
  });
});

describe('createSculpture', () => {
  it('scales the bytes and starts the points scattered round the first shape', () => {
    const sculpture = createSculpture(bakeTwoPointShapes());
    expect(sculpture.count).toBe(2);
    expect(sculpture.shapes[0]).toBeCloseTo(unit(10));
    expect(sculpture.shapes[6]).toBeCloseTo(unit(20));
    expect(sculpture.swirl).toHaveLength(6);
    sculpture.swirl.forEach((stray, index) => {
      expect(stray).toBeCloseTo(scatter(index) * SWIRL_REACH);
      expect(sculpture.origin[index]).toBeCloseTo(stray * 2 + sculpture.shapes[index] * 0.4);
    });
    expect([...sculpture.current]).toEqual([...sculpture.origin]);
    expect(sculpture.current).not.toBe(sculpture.origin);
  });

  it('scatters over the whole range with no run of neighbours moving together', () => {
    const values = Array.from({ length: 3000 }, (_, index) => scatter(index));
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const drift = values.slice(1).reduce((sum, value, index) => sum + value * values[index], 0) / values.length;
    expect(Math.min(...values)).toBeGreaterThanOrEqual(-1);
    expect(Math.min(...values)).toBeLessThan(-0.95);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    expect(Math.max(...values)).toBeGreaterThan(0.95);
    expect(Math.abs(mean)).toBeLessThan(0.05);
    expect(Math.abs(drift)).toBeLessThan(0.05);
    expect(scatter(0)).toBe(scatter(0));
  });
});

describe('easeMorph', () => {
  it('holds at both ends and passes through the middle', () => {
    expect([-1, 0, 0.5, 1, 2].map(easeMorph)).toEqual([0, 0, 0.5, 1, 1]);
    expect(easeMorph(0.25)).toBeCloseTo(0.103515625);
  });
});

describe('advanceSculpture', () => {
  it('leaves every point at its origin when the morph begins', () => {
    const sculpture = createSculpture(bakeTwoPointShapes());
    advanceSculpture(sculpture, 0);
    sculpture.current.forEach((value, index) => expect(value).toBeCloseTo(sculpture.origin[index]));
  });

  it('puts every point on the turned, leaning shape once the morph is over', () => {
    const sculpture = createSculpture(bakeTwoPointShapes());
    startMorph(sculpture, HELIX, 5);
    advanceSculpture(sculpture, 5 + MORPH_SECONDS + 1);

    const angle = SPIN_RADIANS_PER_SECOND * (MORPH_SECONDS + 1);
    const { lean } = SCULPTURE_SCENES[HELIX];
    const [x, y, z] = [unit(20), unit(20), unit(30)];
    const turnedX = x * Math.cos(angle) + z * Math.sin(angle);
    const expected = [
      turnedX * Math.cos(lean) - y * Math.sin(lean),
      turnedX * Math.sin(lean) + y * Math.cos(lean),
      z * Math.cos(angle) - x * Math.sin(angle),
    ];
    expected.forEach((value, axis) => {
      expect(sculpture.current[axis]).toBeCloseTo(value);
      expect(sculpture.current[axis + 3]).toBeCloseTo(-value);
    });
  });

  it('sends the first point off before the last, straying between shapes', () => {
    const sculpture = createSculpture(bakeTwoPointShapes());
    const seconds = MORPH_SECONDS * 0.3;
    advanceSculpture(sculpture, seconds);

    const angle = getSceneAngle(SCULPTURE_SCENES[HEART], seconds);
    [0, 1].forEach((point) => {
      const at = point * 3;
      const [x, y, z] = [0, 1, 2].map((axis) => sculpture.shapes[at + axis]);
      const part = easeMorph((0.3 - (point / 2) * MORPH_STAGGER) / (1 - MORPH_STAGGER));
      const goal = [x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle)];
      goal.forEach((value, axis) => {
        const from = sculpture.origin[at + axis];
        const stray = sculpture.swirl[at + axis] * Math.sin(part * Math.PI);
        expect(sculpture.current[at + axis]).toBeCloseTo(from + (value - from) * part + stray);
      });
      expect(part).toBeGreaterThan(0);
    });
    expect(easeMorph(0.3 / (1 - MORPH_STAGGER))).toBeGreaterThan(easeMorph((0.3 - 0.25) / (1 - MORPH_STAGGER)));
  });

  it('turns round mid-morph without a jump', () => {
    const sculpture = createSculpture(bakeTwoPointShapes());
    advanceSculpture(sculpture, 0.9);
    const before = [...sculpture.current];
    startMorph(sculpture, HELIX, 0.9);
    advanceSculpture(sculpture, 0.9);
    sculpture.current.forEach((value, index) => expect(value).toBeCloseTo(before[index]));
  });

  it('settles on a shape at once, with nothing left to move', () => {
    const settled = createSculpture(bakeTwoPointShapes());
    settleOnScene(settled, HELIX, 3);
    const morphed = createSculpture(bakeTwoPointShapes());
    startMorph(morphed, HELIX, 3 - MORPH_SECONDS);
    advanceSculpture(morphed, 3);
    expect(settled.sceneIndex).toBe(HELIX);
    expect([...settled.current]).toEqual([...morphed.current]);
    const angle = SPIN_RADIANS_PER_SECOND * MORPH_SECONDS;
    expect(settled.current[2]).toBeCloseTo(unit(30) * Math.cos(angle) - unit(20) * Math.sin(angle));
  });

  it('writes into the buffers it was given', () => {
    const sculpture = createSculpture(bakeTwoPointShapes());
    const { origin, current } = sculpture;
    startMorph(sculpture, HELIX, 1);
    advanceSculpture(sculpture, 2);
    expect(sculpture.origin).toBe(origin);
    expect(sculpture.current).toBe(current);
  });
});

describe('getDepthTier', () => {
  it('splits the depth of a shape evenly and holds beyond it', () => {
    const step = (2 * DEPTH_EXTENT) / DEPTH_TIERS;
    const middles = [0, 1, 2, 3].map((tier) => -DEPTH_EXTENT + step * (tier + 0.5));
    expect(middles.map(getDepthTier)).toEqual([0, 1, 2, 3]);
    expect(getDepthTier(-9)).toBe(0);
    expect(getDepthTier(9)).toBe(DEPTH_TIERS - 1);
    expect(TIER_ALPHA).toHaveLength(DEPTH_TIERS);
  });
});

describe('getPointerPush', () => {
  it('pushes harder the closer the pointer is, and not at all from its edge out', () => {
    const near = POINTER_RADIUS / 4;
    const far = POINTER_RADIUS / 2;
    expect(getPointerPush(near * near) * near).toBeCloseTo((POINTER_RADIUS - near) * 0.6);
    expect(getPointerPush(far * far) * far).toBeCloseTo((POINTER_RADIUS - far) * 0.6);
    expect(getPointerPush(POINTER_RADIUS * POINTER_RADIUS)).toBe(0);
    expect(getPointerPush(9)).toBe(0);
    // Just past the edge the formula turns negative and would pull points in.
    expect(getPointerPush((POINTER_RADIUS * 1.2) ** 2)).toBe(0);
  });

  it('leaves a point exactly under the pointer alone instead of dividing by zero', () => {
    expect(getPointerPush(0)).toBe(0);
  });
});

describe('drawSculpture', () => {
  const view = { width: 200, height: 100, scale: 50, inks: ['ink', 'blue'] as const };

  it('gives two points in five the second ink', () => {
    expect([0, 1, 2, 3, 4, 5].map(getInk)).toEqual([1, 1, 0, 0, 0, 1]);
  });

  it('clears, then fills once per ink and tier, far tiers first and fainter', () => {
    const { context, fills, spies } = recordDrawing();
    drawSculpture(context, placePoints([0, 0, 0]), view, ABSENT);
    expect(spies.clearRect).toHaveBeenCalledWith(0, 0, 200, 100);
    expect(fills.map((fill) => fill.ink)).toEqual(['ink', 'blue', 'ink', 'blue', 'ink', 'blue', 'ink', 'blue']);
    expect(fills.map((fill) => fill.alpha)).toEqual(TIER_ALPHA.flatMap((alpha) => [alpha, alpha]));
  });

  it('draws each point once, in its own ink and tier, in perspective about the centre', () => {
    const { context, fills, spies } = recordDrawing();
    drawSculpture(context, placePoints([0.5, -0.4, 0.5, 0, 0, -0.5, 0.2, 0.3, 0.5]), view, ABSENT);
    expect(fills.map((fill) => fill.dots.length)).toEqual([0, 1, 0, 0, 0, 0, 1, 1]);

    const near = CAMERA_DISTANCE / (CAMERA_DISTANCE - 0.5);
    const [x, y, radius, from, to] = fills[7].dots[0];
    expect(x).toBeCloseTo(100 + 0.5 * near * 50);
    expect(y).toBeCloseTo(50 - 0.4 * near * 50);
    expect(radius).toBeCloseTo((POINT_SIZE + POINT_DEPTH_SIZE * 0.5) * 50, 6);
    expect([from, to]).toEqual([0, Math.PI * 2]);
    // Without the move, one path would join its dots with lines.
    const lastMove = spies.moveTo.mock.calls.at(-1)!;
    expect(lastMove[0]).toBeCloseTo(x + radius);
    expect(lastMove[1]).toBeCloseTo(y);
  });

  it('never asks for a negative radius, which canvas throws on and which stopped the loop once', () => {
    const { context, fills } = recordDrawing();
    drawSculpture(context, placePoints([0, 0, -3]), view, ABSENT);
    expect(POINT_SIZE + POINT_DEPTH_SIZE * -3).toBeLessThan(0);
    expect(fills[1].dots[0][2]).toBeCloseTo(SMALLEST_POINT_SIZE * 50, 6);
  });

  it('parts the points round the pointer, and only while it is there', () => {
    const points = [0.1, 0.2, 0];
    const drawWith = (pointer: typeof ABSENT) => {
      const { context, fills } = recordDrawing();
      drawSculpture(context, placePoints(points), view, pointer);
      return fills.flatMap((fill) => fill.dots)[0];
    };
    const [awayX, awayY] = [0.1 - 0.02, 0.2 - 0.05];
    const push = getPointerPush(awayX * awayX + awayY * awayY);
    const [x, y] = drawWith({ isActive: true, x: 0.02, y: 0.05 });
    expect(push).toBeGreaterThan(0);
    expect(x).toBeCloseTo(100 + (0.1 + awayX * push) * 50, 4);
    expect(y).toBeCloseTo(50 + (0.2 + awayY * push) * 50, 4);
    expect(drawWith({ isActive: false, x: 0.02, y: 0.05 })[0]).toBeCloseTo(105, 4);
  });
});
