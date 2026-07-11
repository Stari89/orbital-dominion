import { describe, expect, it } from 'vitest';

import { addBody, addParticle, applyAnchors, createGameState } from '../../src/index';

describe('applyAnchors', () => {
  it('snaps an anchored particle to its body position + offset and matches body velocity', () => {
    const state = createGameState({ maxBodies: 4, maxParticles: 8 });
    addBody(state.sim, { id: 0, mass: 1000, x: 100, y: 50, vx: 2, vy: -1, radius: 10, kind: 1 });
    const p = addParticle(state.sim, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 0, maxFuel: 0 });
    state.anchorBody[p] = 0;
    state.anchorDx[p] = 5;
    state.anchorDy[p] = -3;

    applyAnchors(state);

    expect(state.sim.particles.x[p]).toBe(105);
    expect(state.sim.particles.y[p]).toBe(47);
    expect(state.sim.particles.vx[p]).toBe(2);
    expect(state.sim.particles.vy[p]).toBe(-1);
  });

  it('leaves free particles (anchorBody = -1) untouched', () => {
    const state = createGameState({ maxBodies: 4, maxParticles: 8 });
    addBody(state.sim, { id: 0, mass: 1000, x: 100, y: 50, vx: 2, vy: -1, radius: 10, kind: 1 });
    const p = addParticle(state.sim, { id: 1, x: 7, y: 9, vx: 1, vy: 1, fuel: 0, maxFuel: 0 });

    applyAnchors(state);

    expect(state.sim.particles.x[p]).toBe(7);
    expect(state.sim.particles.y[p]).toBe(9);
    expect(state.sim.particles.vx[p]).toBe(1);
  });
});
