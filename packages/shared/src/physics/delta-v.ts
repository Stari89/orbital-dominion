import type { SimState, ThrustCommand } from './types';

/**
 * Apply a thrust command to a particle, consuming fuel proportional to delta-v magnitude.
 * If fuel is insufficient, thrust is clamped to available fuel.
 * Returns false if the particle is inactive or has zero fuel.
 */
export function applyThrust(state: SimState, cmd: ThrustCommand): boolean {
  const { particles } = state;
  const i = cmd.particleIndex;

  if (!particles.active[i]) return false;

  const fuel = particles.fuel[i]!;
  if (fuel <= 0) return false;

  const requestedMag = Math.sqrt(cmd.dvx * cmd.dvx + cmd.dvy * cmd.dvy);
  if (requestedMag === 0) return true;

  const actualMag = Math.min(requestedMag, fuel);
  const scale = actualMag / requestedMag;

  const dvx = cmd.dvx * scale;
  const dvy = cmd.dvy * scale;

  particles.vx[i]! += dvx;
  particles.vy[i]! += dvy;
  particles.fuel[i] = fuel - actualMag;

  return true;
}
