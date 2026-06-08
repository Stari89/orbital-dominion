import { G, MIN_DIST_SQ } from './constants';

/**
 * Compute gravitational accelerations between massive bodies (mutual N-body).
 * Results written into ax, ay arrays (zeroed internally before computation).
 */
export function computeBodyAccelerations(
  count: number,
  mass: Float64Array,
  x: Float64Array,
  y: Float64Array,
  ax: Float64Array,
  ay: Float64Array,
): void {
  ax.fill(0);
  ay.fill(0);

  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const dx = x[j]! - x[i]!;
      const dy = y[j]! - y[i]!;
      const distSq = Math.max(dx * dx + dy * dy, MIN_DIST_SQ);
      const dist = Math.sqrt(distSq);
      const forceMag = G / distSq;

      const ux = dx / dist;
      const uy = dy / dist;

      ax[i]! += forceMag * mass[j]! * ux;
      ay[i]! += forceMag * mass[j]! * uy;

      ax[j]! -= forceMag * mass[i]! * ux;
      ay[j]! -= forceMag * mass[i]! * uy;
    }
  }
}

/**
 * Compute gravitational accelerations on massless particles from all bodies.
 * Particles do not affect each other or the bodies.
 * Results written into ax, ay arrays (zeroed internally before computation).
 */
export function computeParticleAccelerations(
  bodyCount: number,
  bodyMass: Float64Array,
  bodyX: Float64Array,
  bodyY: Float64Array,
  particleCount: number,
  px: Float64Array,
  py: Float64Array,
  active: Uint8Array,
  ax: Float64Array,
  ay: Float64Array,
): void {
  ax.fill(0);
  ay.fill(0);

  for (let i = 0; i < particleCount; i++) {
    if (!active[i]) continue;

    for (let b = 0; b < bodyCount; b++) {
      const dx = bodyX[b]! - px[i]!;
      const dy = bodyY[b]! - py[i]!;
      const distSq = Math.max(dx * dx + dy * dy, MIN_DIST_SQ);
      const dist = Math.sqrt(distSq);
      const accelMag = (G * bodyMass[b]!) / distSq;

      ax[i]! += accelMag * (dx / dist);
      ay[i]! += accelMag * (dy / dist);
    }
  }
}
