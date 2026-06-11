import { describe, expect, it } from 'vitest';

import { stepSimulation } from '../../src/physics/integrator';
import { addBody, addParticle, createSimState, findParticleIndexById } from '../../src/physics/simulation';

describe('createSimState', () => {
  it('creates an empty simulation state with given capacity', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 100 });
    expect(state.bodies.count).toBe(0);
    expect(state.particles.count).toBe(0);
    expect(state.particles.maxCount).toBe(100);
    expect(state.time).toBe(0);
    expect(state.bodies.x.length).toBe(5);
    expect(state.particles.x.length).toBe(100);
  });
});

describe('addBody', () => {
  it('adds a body and increments count', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    const idx = addBody(state, { id: 1, mass: 100, x: 5, y: 3, vx: 0, vy: 0 });
    expect(idx).toBe(0);
    expect(state.bodies.count).toBe(1);
    expect(state.bodies.mass[0]).toBe(100);
    expect(state.bodies.x[0]).toBe(5);
    expect(state.bodies.y[0]).toBe(3);
  });

  it('throws when capacity exceeded', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addBody(state, { id: 1, mass: 1, x: 0, y: 0, vx: 0, vy: 0 });
    expect(() => addBody(state, { id: 2, mass: 1, x: 0, y: 0, vx: 0, vy: 0 })).toThrow();
  });
});

describe('addParticle', () => {
  it('adds a particle and increments count', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    const idx = addParticle(state, {
      id: 42,
      x: 10,
      y: 0,
      vx: 0,
      vy: 1,
      fuel: 50,
      maxFuel: 50,
    });
    expect(idx).toBe(0);
    expect(state.particles.count).toBe(1);
    expect(state.particles.id[0]).toBe(42);
    expect(state.particles.fuel[0]).toBe(50);
    expect(state.particles.active[0]).toBe(1);
  });

  it('throws when capacity exceeded', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 1 });
    addParticle(state, {
      id: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      fuel: 0,
      maxFuel: 0,
    });
    expect(() =>
      addParticle(state, {
        id: 2,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fuel: 0,
        maxFuel: 0,
      }),
    ).toThrow();
  });
});

describe('integration with stepSimulation', () => {
  it('advances time by dt', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    stepSimulation(state, 0.1);
    expect(state.time).toBeCloseTo(0.1);
    stepSimulation(state, 0.1);
    expect(state.time).toBeCloseTo(0.2);
  });

  it('moves a particle in free space (no bodies)', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    addParticle(state, {
      id: 1,
      x: 0,
      y: 0,
      vx: 10,
      vy: 0,
      fuel: 100,
      maxFuel: 100,
    });
    stepSimulation(state, 1.0);
    expect(state.particles.x[0]).toBeCloseTo(10.0, 5);
    expect(state.particles.y[0]).toBeCloseTo(0.0, 5);
  });

  it('particle falls toward a body', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    addBody(state, { id: 1, mass: 100, x: 0, y: 0, vx: 0, vy: 0 });
    addParticle(state, {
      id: 2,
      x: 10,
      y: 0,
      vx: 0,
      vy: 0,
      fuel: 0,
      maxFuel: 0,
    });
    stepSimulation(state, 0.1);
    expect(state.particles.x[0]).toBeLessThan(10.0);
    expect(state.particles.vx[0]).toBeLessThan(0);
  });
});

describe('findParticleIndexById', () => {
  it('finds the index of an active particle by id', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 4 });
    addParticle(state, { id: 100, x: 0, y: 0, vx: 0, vy: 0, fuel: 1, maxFuel: 1 });
    addParticle(state, { id: 205, x: 1, y: 1, vx: 0, vy: 0, fuel: 1, maxFuel: 1 });
    expect(findParticleIndexById(state, 205)).toBe(1);
    expect(findParticleIndexById(state, 100)).toBe(0);
  });

  it('returns -1 for unknown ids and inactive particles', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 4 });
    addParticle(state, { id: 100, x: 0, y: 0, vx: 0, vy: 0, fuel: 1, maxFuel: 1 });
    expect(findParticleIndexById(state, 999)).toBe(-1);
    state.particles.active[0] = 0;
    expect(findParticleIndexById(state, 100)).toBe(-1);
  });
});
