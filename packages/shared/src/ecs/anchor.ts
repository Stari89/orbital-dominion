import type { GameState } from './types';

/**
 * Glue anchored units to their body. For each particle with `anchorBody >= 0`,
 * overwrite its position with the body's position plus the unit's fixed offset,
 * and set its velocity to the body's velocity. Free particles (anchorBody = -1)
 * are left untouched. Run once per tick, immediately after physics integration.
 */
export function applyAnchors(state: GameState): void {
  const { sim } = state;
  const { bodies, particles } = sim;
  for (let i = 0; i < particles.count; i++) {
    const b = state.anchorBody[i]!;
    if (b < 0) continue;
    particles.x[i] = bodies.x[b]! + state.anchorDx[i]!;
    particles.y[i] = bodies.y[b]! + state.anchorDy[i]!;
    particles.vx[i] = bodies.vx[b]!;
    particles.vy[i] = bodies.vy[b]!;
  }
}
