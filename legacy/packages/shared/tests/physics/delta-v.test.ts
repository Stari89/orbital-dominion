import { describe, expect, it } from 'vitest';

import { applyThrust } from '../../src/physics/delta-v';
import { addParticle, createSimState } from '../../src/physics/simulation';

describe('applyThrust', () => {
  it('applies delta-v and reduces fuel', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 100, maxFuel: 100 });

    const applied = applyThrust(state, { particleIndex: 0, dvx: 3, dvy: 4 });

    expect(applied).toBe(true);
    expect(state.particles.vx[0]).toBeCloseTo(3, 10);
    expect(state.particles.vy[0]).toBeCloseTo(4, 10);
    expect(state.particles.fuel[0]).toBeCloseTo(95, 10);
  });

  it('clamps thrust when fuel is insufficient', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 3, maxFuel: 100 });

    const applied = applyThrust(state, { particleIndex: 0, dvx: 3, dvy: 4 });

    expect(applied).toBe(true);
    const appliedMag = Math.sqrt(state.particles.vx[0]! ** 2 + state.particles.vy[0]! ** 2);
    expect(appliedMag).toBeCloseTo(3, 5);
    expect(state.particles.fuel[0]).toBeCloseTo(0, 10);
  });

  it('returns false for inactive particles', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 100, maxFuel: 100 });
    state.particles.active[0] = 0;

    const applied = applyThrust(state, { particleIndex: 0, dvx: 1, dvy: 0 });

    expect(applied).toBe(false);
    expect(state.particles.vx[0]).toBe(0);
  });

  it('returns false when fuel is zero', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 0, maxFuel: 100 });

    const applied = applyThrust(state, { particleIndex: 0, dvx: 1, dvy: 0 });

    expect(applied).toBe(false);
    expect(state.particles.vx[0]).toBe(0);
  });
});
