/**
 * The hero sculpture: one cloud of points that pours from shape to shape.
 *
 * The shapes are baked (scripts/generate/generate-hero-sculpture.py). This file
 * only turns them, blends one into the next, and paints them. A frame writes
 * into buffers made once in `createSculpture` and allocates nothing (§2.8).
 */

export type SculptureShape = 'heart' | 'helix' | 'brain' | 'rocket' | 'lock';

export interface SculptureScene {
  shape: SculptureShape;
  /** What the shape stands for, shown beside it. */
  caption: string;
  /** Tilt towards the right, in radians, applied after the turn. */
  lean: number;
  /** Shapes that read from any side turn all the way round; the rest sway. */
  spins: boolean;
}

/** In the order the shapes are baked. */
export const SCULPTURE_SCENES: readonly SculptureScene[] = [
  { shape: 'heart', caption: 'Trained to restart hearts', lean: 0, spins: false },
  { shape: 'helix', caption: 'Made a genome tool 92× faster', lean: 0.35, spins: true },
  { shape: 'brain', caption: 'Studied how minds wander', lean: 0, spins: false },
  { shape: 'rocket', caption: 'Did space medicine at SpaceX', lean: 0.47, spins: true },
  { shape: 'lock', caption: 'Locks down browsers and phones', lean: 0, spins: false },
];

export const SCULPTURE_POINTS_URL = '/sculpture/hero-points.bin';
/** The size, in sculpture units, that a baked byte of 127 stands for. */
export const BAKED_EXTENT = 1.5;
export const MORPH_SECONDS = 1.9;
export const SCENE_SECONDS = 6.2;
export const SPIN_RADIANS_PER_SECOND = 0.6;
export const SWAY_RADIANS = 0.42;
export const SWAY_RATE = 0.7;
/** The last point leaves this far into a morph, which is what makes it pour. */
export const MORPH_STAGGER = 0.5;
export const CAMERA_DISTANCE = 4.2;
/** Points this close to the pointer, in sculpture units, move out of its way. */
export const POINTER_RADIUS = 0.42;
export const POINTER_RADIUS_SQ = POINTER_RADIUS * POINTER_RADIUS;
export const DEPTH_TIERS = 4;
export const DEPTH_EXTENT = 0.6;
export const TIER_ALPHA: readonly number[] = [0.3, 0.52, 0.78, 1];
/** Two points in every five take the second ink. */
export const INK_CYCLE = 5;
export const SECOND_INK_SHARE = 2;
export const POINT_SIZE = 0.0084;
export const POINT_DEPTH_SIZE = 0.0046;
/** A point far behind the shape would otherwise shrink past zero, and `arc` throws on that. */
export const SMALLEST_POINT_SIZE = 0.003;
export const SWIRL_REACH = 0.55;
const FULL_CIRCLE = Math.PI * 2;

export interface Sculpture {
  count: number;
  /** Every shape's points, back to back. */
  shapes: Float32Array;
  /** Where each point was when the current morph began. */
  origin: Float32Array;
  /** Where each point is now. */
  current: Float32Array;
  /** How far each point strays from the straight line between two shapes. */
  swirl: Float32Array;
  sceneIndex: number;
  morphStartedAt: number;
}

export interface SculptureView {
  width: number;
  height: number;
  /** Pixels per sculpture unit. */
  scale: number;
  inks: readonly [string, string];
}

/** The pointer in sculpture units from the centre, or absent. */
export interface SculpturePointer {
  isActive: boolean;
  x: number;
  y: number;
}

/** Turn the baked bytes into a sculpture whose points start scattered. */
export function createSculpture(baked: ArrayBuffer): Sculpture {
  const bytes = new Int8Array(baked);
  const length = bytes.length / SCULPTURE_SCENES.length;
  const shapes = Float32Array.from(bytes, (byte) => (byte / 127) * BAKED_EXTENT);
  const swirl = Float32Array.from({ length }, (_, index) => scatter(index) * SWIRL_REACH);
  const origin = Float32Array.from(swirl, (offset, index) => offset * 2 + shapes[index] * 0.4);
  return { count: length / 3, shapes, origin, current: origin.slice(), swirl, sceneIndex: 0, morphStartedAt: 0 };
}

/** A fixed spread over -1 to 1 with no visible pattern, so every visit opens the same way. */
export function scatter(index: number): number {
  const noise = Math.sin((index + 1) * 12.9898) * 43758.5453;
  return (noise - Math.floor(noise)) * 2 - 1;
}

export function findSceneIndex(shape: string | undefined): number {
  return SCULPTURE_SCENES.findIndex((scene) => scene.shape === shape);
}

export function getNextSceneIndex(sceneIndex: number): number {
  return (sceneIndex + 1) % SCULPTURE_SCENES.length;
}

/** Send every point towards another shape from wherever it is, even mid-morph. */
export function startMorph(sculpture: Sculpture, sceneIndex: number, seconds: number): void {
  sculpture.origin.set(sculpture.current);
  sculpture.sceneIndex = sceneIndex;
  sculpture.morphStartedAt = seconds;
}

/** Take a shape at once, for visitors who asked for no motion. */
export function settleOnScene(sculpture: Sculpture, sceneIndex: number, seconds: number): void {
  startMorph(sculpture, sceneIndex, seconds - MORPH_SECONDS);
  advanceSculpture(sculpture, seconds);
}

export function getSceneAngle(scene: SculptureScene, seconds: number): number {
  return scene.spins ? SPIN_RADIANS_PER_SECOND * seconds : -SWAY_RADIANS * Math.cos(SWAY_RATE * seconds);
}

/** Ease with no jump in speed at either end, held at 0 and 1 outside them. */
export function easeMorph(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return t * t * t * (t * (6 * t - 15) + 10);
}

/** Move every point to where it belongs at `seconds`. */
export function advanceSculpture(sculpture: Sculpture, seconds: number): void {
  const { count, shapes, origin, current, swirl, sceneIndex } = sculpture;
  const scene = SCULPTURE_SCENES[sceneIndex];
  const elapsed = seconds - sculpture.morphStartedAt;
  const angle = getSceneAngle(scene, elapsed);
  const turnCos = Math.cos(angle);
  const turnSin = Math.sin(angle);
  const leanCos = Math.cos(scene.lean);
  const leanSin = Math.sin(scene.lean);
  const morph = elapsed / MORPH_SECONDS;
  const shapeStart = sceneIndex * count * 3;

  for (let index = 0; index < count; index += 1) {
    const at = index * 3;
    const x = shapes[shapeStart + at];
    const y = shapes[shapeStart + at + 1];
    const z = shapes[shapeStart + at + 2];
    const turnedX = x * turnCos + z * turnSin;
    const part = easeMorph((morph - (index / count) * MORPH_STAGGER) / (1 - MORPH_STAGGER));
    const stray = Math.sin(part * Math.PI);

    current[at] = blend(origin[at], turnedX * leanCos - y * leanSin, part) + swirl[at] * stray;
    current[at + 1] = blend(origin[at + 1], turnedX * leanSin + y * leanCos, part) + swirl[at + 1] * stray;
    current[at + 2] = blend(origin[at + 2], z * turnCos - x * turnSin, part) + swirl[at + 2] * stray;
  }
}

function blend(from: number, to: number, part: number): number {
  return from + (to - from) * part;
}

export function getDepthTier(depth: number): number {
  const tier = Math.floor(((depth + DEPTH_EXTENT) / (2 * DEPTH_EXTENT)) * DEPTH_TIERS);
  return Math.min(DEPTH_TIERS - 1, Math.max(0, tier));
}

/** How far to push a point, as a multiple of its offset from the pointer. */
export function getPointerPush(distanceSq: number): number {
  if (distanceSq >= POINTER_RADIUS_SQ || distanceSq === 0) return 0;
  const distance = Math.sqrt(distanceSq);
  return ((POINTER_RADIUS - distance) * 0.6) / distance;
}

/** Paint the cloud with one fill per ink and depth tier, far points first (§2.7). */
export function drawSculpture(
  context: CanvasRenderingContext2D,
  { count, current }: Sculpture,
  { width, height, scale, inks }: SculptureView,
  pointer: SculpturePointer,
): void {
  context.clearRect(0, 0, width, height);
  for (let batch = 0; batch < DEPTH_TIERS * 2; batch += 1) {
    const tier = batch >> 1;
    const ink = batch % 2;
    context.fillStyle = inks[ink];
    context.globalAlpha = TIER_ALPHA[tier];
    context.beginPath();
    for (let index = 0; index < count; index += 1) {
      const at = index * 3;
      const depth = current[at + 2];
      if (getInk(index) !== ink || getDepthTier(depth) !== tier) continue;
      const near = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth);
      let x = current[at] * near;
      let y = current[at + 1] * near;
      if (pointer.isActive) {
        const awayX = x - pointer.x;
        const awayY = y - pointer.y;
        const push = getPointerPush(awayX * awayX + awayY * awayY);
        x += awayX * push;
        y += awayY * push;
      }
      const radius = Math.max(SMALLEST_POINT_SIZE, POINT_SIZE + POINT_DEPTH_SIZE * depth) * scale;
      const pixelX = width / 2 + x * scale;
      const pixelY = height / 2 + y * scale;
      context.moveTo(pixelX + radius, pixelY);
      context.arc(pixelX, pixelY, radius, 0, FULL_CIRCLE);
    }
    context.fill();
  }
}

export function getInk(index: number): number {
  return index % INK_CYCLE < SECOND_INK_SHARE ? 1 : 0;
}
