import type { SimState } from '@orbital-dominion/shared';

/** A pair of snapshots to interpolate between */
export interface InterpolationState {
  prev: SimState | null;
  curr: SimState;
  alpha: number; // 0 = at curr (last tick), 1 = fully toward next (unused until next arrives)
}

/**
 * Clone the relevant arrays from a SimState (shallow copy of typed arrays via slice).
 */
function cloneSimState(state: SimState): SimState {
  return {
    bodies: {
      count: state.bodies.count,
      id: state.bodies.id.slice(),
      mass: state.bodies.mass.slice(),
      x: state.bodies.x.slice(),
      y: state.bodies.y.slice(),
      vx: state.bodies.vx.slice(),
      vy: state.bodies.vy.slice(),
      radius: state.bodies.radius.slice(),
      kind: state.bodies.kind.slice(),
    },
    particles: {
      count: state.particles.count,
      maxCount: state.particles.maxCount,
      id: state.particles.id.slice(),
      x: state.particles.x.slice(),
      y: state.particles.y.slice(),
      vx: state.particles.vx.slice(),
      vy: state.particles.vy.slice(),
      fuel: state.particles.fuel.slice(),
      maxFuel: state.particles.maxFuel.slice(),
      active: state.particles.active.slice(),
    },
    time: state.time,
  };
}

/**
 * Create interpolation state from an initial snapshot.
 */
export function createInterpolationState(initial: SimState): InterpolationState {
  return {
    prev: null,
    curr: cloneSimState(initial),
    alpha: 0,
  };
}

/**
 * Push a new simulation snapshot. Previous curr becomes prev.
 */
export function pushSnapshot(interp: InterpolationState, newState: SimState): void {
  interp.prev = interp.curr;
  interp.curr = cloneSimState(newState);
  interp.alpha = 0;
}

/**
 * Set interpolation alpha (0 = prev, 1 = curr).
 */
export function setAlpha(interp: InterpolationState, alpha: number): void {
  interp.alpha = Math.max(0, Math.min(1, alpha));
}

/**
 * Get interpolated position of a body.
 */
export function getBodyPosition(interp: InterpolationState, index: number): { x: number; y: number } {
  const validCurr = index < interp.curr.bodies.count;
  if (!interp.prev || index >= interp.prev.bodies.count) {
    // No prev sample — use curr if valid, else a safe zero.
    return validCurr ? { x: interp.curr.bodies.x[index]!, y: interp.curr.bodies.y[index]! } : { x: 0, y: 0 };
  }
  if (!validCurr) {
    // Body vanished in curr — hold at prev.
    return { x: interp.prev.bodies.x[index]!, y: interp.prev.bodies.y[index]! };
  }
  const a = interp.alpha;
  return {
    x: interp.prev.bodies.x[index]! * (1 - a) + interp.curr.bodies.x[index]! * a,
    y: interp.prev.bodies.y[index]! * (1 - a) + interp.curr.bodies.y[index]! * a,
  };
}

/**
 * Get interpolated position of a particle.
 */
export function getParticlePosition(interp: InterpolationState, index: number): { x: number; y: number } {
  const validCurr = index < interp.curr.particles.count;
  if (!interp.prev || index >= interp.prev.particles.count) {
    // No prev sample — use curr if valid, else a safe zero.
    return validCurr ? { x: interp.curr.particles.x[index]!, y: interp.curr.particles.y[index]! } : { x: 0, y: 0 };
  }
  if (!validCurr) {
    // Particle vanished in curr — hold at prev.
    return { x: interp.prev.particles.x[index]!, y: interp.prev.particles.y[index]! };
  }
  const a = interp.alpha;
  return {
    x: interp.prev.particles.x[index]! * (1 - a) + interp.curr.particles.x[index]! * a,
    y: interp.prev.particles.y[index]! * (1 - a) + interp.curr.particles.y[index]! * a,
  };
}
