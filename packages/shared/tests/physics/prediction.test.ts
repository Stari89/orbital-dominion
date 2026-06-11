import { describe, expect, it } from 'vitest';

import type { SimState } from '../../src/index';
import {
  addBody,
  addParticle,
  createPredictionContext,
  createSimState,
  DT,
  predictTrajectory,
  stepSimulation,
} from '../../src/index';

/** Star + planet + two particles; deterministic fixture built fresh each call. */
function buildSim(): SimState {
  const sim = createSimState({ maxBodies: 4, maxParticles: 4 });
  addBody(sim, { id: 0, mass: 100_000, x: 0, y: 0, vx: 0, vy: 0 });
  addBody(sim, { id: 1, mass: 1_000, x: 300, y: 0, vx: 0, vy: 5.77 });
  addParticle(sim, { id: 10, x: 100, y: 0, vx: 0, vy: 10, fuel: 20, maxFuel: 20 });
  addParticle(sim, { id: 11, x: -150, y: 0, vx: 0, vy: -8, fuel: 20, maxFuel: 20 });
  return sim;
}

describe('predictTrajectory', () => {
  it('ballistic prediction matches stepping the real sim exactly (determinism contract)', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(4);
    const { points, count } = predictTrajectory(ctx, sim, 1, 0, 0, 90, 3);

    expect(count).toBe(30);

    // Step an identical sim for 90 ticks, recording particle 1 every 3rd step.
    const ref = buildSim();
    let k = 0;
    for (let s = 1; s <= 90; s++) {
      stepSimulation(ref, DT);
      if (s % 3 === 0) {
        // Exact equality: prediction must run the same FP operations.
        expect(points[k * 2]).toBe(ref.particles.x[1]);
        expect(points[k * 2 + 1]).toBe(ref.particles.y[1]);
        k++;
      }
    }
    expect(k).toBe(count);
  });

  it('does not mutate the source sim', () => {
    const sim = buildSim();
    const before = { x: sim.particles.x[0]!, vx: sim.particles.vx[0]!, bodyX: sim.bodies.x[1]! };
    predictTrajectory(createPredictionContext(4), sim, 0, 5, 0, 30, 3);
    expect(sim.particles.x[0]).toBe(before.x);
    expect(sim.particles.vx[0]).toBe(before.vx);
    expect(sim.bodies.x[1]).toBe(before.bodyX);
    expect(sim.time).toBe(0);
  });

  it('a burn changes the predicted path', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(4);
    const ballistic = predictTrajectory(ctx, sim, 0, 0, 0, 30, 3);
    const lastX = ballistic.points[ballistic.count * 2 - 2]!;
    const burned = predictTrajectory(ctx, sim, 0, 3, 0, 30, 3);
    expect(burned.points[burned.count * 2 - 2]).not.toBe(lastX);
  });

  it('reusing the context produces identical results', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(4);
    const first = predictTrajectory(ctx, sim, 0, 1, 2, 60, 3);
    const copy = Array.from(first.points.subarray(0, first.count * 2));
    const second = predictTrajectory(ctx, sim, 0, 1, 2, 60, 3);
    expect(Array.from(second.points.subarray(0, second.count * 2))).toEqual(copy);
  });

  it('throws if the sim has more bodies than the context capacity', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(1);
    expect(() => predictTrajectory(ctx, sim, 0, 0, 0, 3, 1)).toThrow(/PredictionContext/);
  });
});
