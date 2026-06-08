import { describe, expect, it } from 'vitest';

import { G } from '../../src/physics/constants';
import { applyThrust } from '../../src/physics/delta-v';
import { stepSimulation } from '../../src/physics/integrator';
import { addBody, addParticle, createSimState } from '../../src/physics/simulation';

describe('full orbital scenario: planet-moon with satellite', () => {
  it('satellite maintains stable orbit around planet while moon orbits', () => {
    const state = createSimState({ maxBodies: 10, maxParticles: 200 });

    // Planet at origin, large mass
    addBody(state, { id: 1, mass: 10000, x: 0, y: 0, vx: 0, vy: 0 });

    // Moon orbiting planet at distance 50
    const moonR = 50;
    const moonV = Math.sqrt((G * 10000) / moonR);
    addBody(state, { id: 2, mass: 10, x: moonR, y: 0, vx: 0, vy: moonV });

    // Satellite in low orbit around planet at distance 10
    const satR = 10;
    const satV = Math.sqrt((G * 10000) / satR);
    addParticle(state, { id: 100, x: satR, y: 0, vx: 0, vy: satV, fuel: 50, maxFuel: 50 });

    // Run for 10000 steps at dt=0.001 (10 time units)
    const dt = 0.001;
    for (let i = 0; i < 10000; i++) {
      stepSimulation(state, dt);
    }

    // Satellite should still be roughly at distance 10 from planet
    const satDist = Math.sqrt(state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2);
    expect(satDist).toBeGreaterThan(8);
    expect(satDist).toBeLessThan(12);

    // Moon should still be roughly at distance 50 from planet
    const moonDist = Math.sqrt(state.bodies.x[1]! ** 2 + state.bodies.y[1]! ** 2);
    expect(moonDist).toBeGreaterThan(45);
    expect(moonDist).toBeLessThan(55);
  });

  it('satellite can perform a burn to change orbit', () => {
    const state = createSimState({ maxBodies: 10, maxParticles: 200 });

    addBody(state, { id: 1, mass: 10000, x: 0, y: 0, vx: 0, vy: 0 });

    // Satellite in circular orbit at r=10
    const r = 10;
    const v = Math.sqrt((G * 10000) / r);
    addParticle(state, { id: 100, x: r, y: 0, vx: 0, vy: v, fuel: 50, maxFuel: 50 });

    // Run for a bit to confirm stable orbit
    const dt = 0.001;
    for (let i = 0; i < 1000; i++) {
      stepSimulation(state, dt);
    }
    const dist1 = Math.sqrt(state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2);
    expect(dist1).toBeCloseTo(r, 0);

    // Apply prograde burn
    const speed = Math.sqrt(state.particles.vx[0]! ** 2 + state.particles.vy[0]! ** 2);
    const ux = state.particles.vx[0]! / speed;
    const uy = state.particles.vy[0]! / speed;
    applyThrust(state, { particleIndex: 0, dvx: ux * 5, dvy: uy * 5 });

    // Run for more steps — orbit should now be elliptical
    for (let i = 0; i < 5000; i++) {
      stepSimulation(state, dt);
    }

    // Find max distance during extended run
    let maxDist = 0;
    for (let i = 0; i < 5000; i++) {
      stepSimulation(state, dt);
      const d = Math.sqrt(state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2);
      if (d > maxDist) maxDist = d;
    }

    // Max distance should be significantly higher than original orbit
    expect(maxDist).toBeGreaterThan(r * 1.5);
    // Fuel should have been consumed
    expect(state.particles.fuel[0]).toBeCloseTo(45, 0);
  });
});
