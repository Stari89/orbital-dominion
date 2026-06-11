import { DT } from './constants';
import { stepBodies, stepParticles } from './integrator';
import { createSimState } from './simulation';
import type { SimState } from './types';

/** Default prediction horizon: 900 steps of DT (90 s at 10 Hz). */
export const PREDICTION_STEPS = 900;
/** Record every 3rd position → 300 points at the default horizon. */
export const PREDICTION_STRIDE = 3;

/**
 * Reusable scratch space for trajectory prediction: a private SimState holding
 * copies of the bodies plus the one particle being predicted, and the output
 * point buffer. Create once, reuse every frame — no per-call allocation.
 */
export interface PredictionContext {
  scratch: SimState;
  points: Float64Array;
}

export function createPredictionContext(maxBodies: number): PredictionContext {
  return {
    scratch: createSimState({ maxBodies, maxParticles: 1 }),
    points: new Float64Array(2 * Math.floor(PREDICTION_STEPS / PREDICTION_STRIDE)),
  };
}

/**
 * Predict the trajectory of one particle, optionally after an instantaneous
 * burn at t=0. Steps a scratch copy of the bodies plus the single particle
 * with the same Velocity Verlet integrator the live sim uses, so predicted
 * physics matches server physics exactly. Ballistic-only: ignores other
 * ships' future burns, combat, and despawns. The burn delta-v is applied as
 * given — budget clamping is the caller's responsibility.
 *
 * Returns every `stride`-th position as interleaved x,y pairs. The returned
 * array is owned by the context and overwritten by the next call.
 */
export function predictTrajectory(
  ctx: PredictionContext,
  sim: SimState,
  particleIndex: number,
  dvx: number,
  dvy: number,
  steps: number = PREDICTION_STEPS,
  stride: number = PREDICTION_STRIDE,
): { points: Float64Array; count: number } {
  const { scratch } = ctx;
  const bodyCount = sim.bodies.count;
  if (bodyCount > scratch.bodies.id.length) {
    throw new Error(`PredictionContext capacity ${scratch.bodies.id.length} < ${bodyCount} bodies`);
  }

  scratch.bodies.count = bodyCount;
  scratch.bodies.mass.set(sim.bodies.mass.subarray(0, bodyCount));
  scratch.bodies.x.set(sim.bodies.x.subarray(0, bodyCount));
  scratch.bodies.y.set(sim.bodies.y.subarray(0, bodyCount));
  scratch.bodies.vx.set(sim.bodies.vx.subarray(0, bodyCount));
  scratch.bodies.vy.set(sim.bodies.vy.subarray(0, bodyCount));

  scratch.particles.count = 1;
  scratch.particles.x[0] = sim.particles.x[particleIndex]!;
  scratch.particles.y[0] = sim.particles.y[particleIndex]!;
  scratch.particles.vx[0] = sim.particles.vx[particleIndex]! + dvx;
  scratch.particles.vy[0] = sim.particles.vy[particleIndex]! + dvy;
  scratch.particles.active[0] = 1;

  const maxPoints = Math.floor(steps / stride);
  if (ctx.points.length < maxPoints * 2) {
    ctx.points = new Float64Array(maxPoints * 2);
  }
  const points = ctx.points;

  let count = 0;
  for (let s = 1; s <= steps; s++) {
    stepBodies(scratch, DT);
    stepParticles(scratch, DT);
    if (s % stride === 0) {
      points[count * 2] = scratch.particles.x[0]!;
      points[count * 2 + 1] = scratch.particles.y[0]!;
      count++;
    }
  }

  return { points, count };
}
