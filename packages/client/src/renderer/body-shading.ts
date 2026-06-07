export type BodyKind = 'star' | 'planet' | 'moon';

/** Classify a body by mass (matches the existing massToColor thresholds). */
export function bodyKind(mass: number): BodyKind {
  if (mass >= 10000) return 'star';
  if (mass >= 100) return 'planet';
  return 'moon';
}

/** Visual world-space radius from mass (log scale, clamped). */
export function massToRadius(mass: number): number {
  return Math.max(3, Math.min(30, Math.log10(mass + 1) * 6));
}

/** Smallest power of two >= n (n >= 1). */
export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Below this on-screen diameter (px) a body is drawn as a simple blip. */
export const BLIP_MAX_DIAMETER = 10;

/** Highest sprite resolution for a body kind. */
export function maxTier(kind: BodyKind): number {
  return kind === 'moon' ? 128 : 256;
}

/**
 * Choose a sprite resolution from the body's on-screen pixel diameter.
 * Returns 0 to mean "blip" (too small for a shaded sphere).
 */
export function selectTier(diameter: number, kind: BodyKind): number {
  if (diameter < BLIP_MAX_DIAMETER) return 0;
  const t = nextPow2(Math.ceil(diameter));
  return Math.max(16, Math.min(maxTier(kind), t));
}

export interface Vec3 { x: number; y: number; z: number; }

/**
 * Direction from a body toward the star, in the rasterizer's image space
 * (screen +y is DOWN, opposite world +y). A small +z keeps the lit limb
 * from being a razor edge. Returns a unit vector.
 */
export function lightDirection(starX: number, starY: number, bodyX: number, bodyY: number): Vec3 {
  let lx = starX - bodyX;
  let ly = bodyY - starY; // flip world-y (up) to image-y (down)
  const len = Math.hypot(lx, ly) || 1;
  lx /= len; ly /= len;
  const z = 0.25;
  const m = Math.hypot(lx, ly, z);
  return { x: lx / m, y: ly / m, z: z / m };
}

/** Number of quantized light-angle buckets used for texture caching. */
export const LIGHT_BUCKETS = 64;

/** Quantize a light direction's in-plane angle to a cache bucket. */
export function lightBucket(light: Vec3): number {
  const norm = (Math.atan2(light.y, light.x) + Math.PI) / (2 * Math.PI); // 0..1
  return Math.floor(norm * LIGHT_BUCKETS) % LIGHT_BUCKETS;
}

/** Quantize a cloud phase (any real) into [0, steps). */
export function cloudBucket(cloudPhase: number, steps = 64): number {
  const f = cloudPhase - Math.floor(cloudPhase);
  return Math.floor(f * steps) % steps;
}

/** Composite cache key for a body texture. */
export function bodyTextureKey(bodyId: number, tier: number, lb: number, cb: number): string {
  return `${bodyId}:${tier}:${lb}:${cb}`;
}

/** Deterministic hash in [0,1) from two coords + a seed. */
export function hash2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 53.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smoothed value noise in [0,1] from grid-interpolated hashes. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const tl = hash2(xi, yi, seed), tr = hash2(xi + 1, yi, seed);
  const bl = hash2(xi, yi + 1, seed), br = hash2(xi + 1, yi + 1, seed);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  return lerp(lerp(tl, tr, u), lerp(bl, br, u), v);
}
