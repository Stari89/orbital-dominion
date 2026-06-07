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
