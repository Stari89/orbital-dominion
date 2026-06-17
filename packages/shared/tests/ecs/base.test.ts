import { describe, expect, it } from 'vitest';

import {
  addBody,
  BODY_KIND,
  canPlaceBaseOn,
  createGameState,
  getUnitStats,
  spawnBase,
  UnitType,
} from '../../src/index';

describe('Base unit stats', () => {
  it('registers a Base unit type with a large HP pool and no movement budget', () => {
    const stats = getUnitStats(UnitType.Base);
    expect(stats).toBeDefined();
    expect(stats!.hp).toBe(1000);
    expect(stats!.maxEnergy).toBe(0);
    expect(stats!.fuel).toBe(0);
    expect(stats!.mass).toBe(0);
  });
});

describe('canPlaceBaseOn', () => {
  it('rejects stars and gas giants, allows rocky/terrestrial/ice', () => {
    expect(canPlaceBaseOn(BODY_KIND.Star)).toBe(false);
    expect(canPlaceBaseOn(BODY_KIND.GasGiant)).toBe(false);
    expect(canPlaceBaseOn(BODY_KIND.Planet)).toBe(true);
    expect(canPlaceBaseOn(BODY_KIND.Moon)).toBe(true);
    expect(canPlaceBaseOn(BODY_KIND.Desert)).toBe(true);
    expect(canPlaceBaseOn(BODY_KIND.Ice)).toBe(true);
  });
});

describe('spawnBase', () => {
  it('spawns a Base anchored to a valid body, co-moving with it', () => {
    const state = createGameState({ maxBodies: 4, maxParticles: 8 });
    addBody(state.sim, { id: 0, mass: 1000, x: 200, y: 0, vx: 0, vy: 7, radius: 18, kind: BODY_KIND.Planet });

    const idx = spawnBase(state, { ownerId: 1, bodyIndex: 0, dx: 0, dy: 0 });

    expect(idx).toBeGreaterThanOrEqual(0);
    expect(state.unitType[idx]).toBe(UnitType.Base);
    expect(state.owner[idx]).toBe(1);
    expect(state.hp[idx]).toBe(1000);
    expect(state.anchorBody[idx]).toBe(0);
    expect(state.sim.particles.x[idx]).toBe(200);
    expect(state.sim.particles.vy[idx]).toBe(7);
  });

  it('throws when placed on a star or gas giant', () => {
    const state = createGameState({ maxBodies: 4, maxParticles: 8 });
    addBody(state.sim, { id: 0, mass: 9e9, x: 0, y: 0, vx: 0, vy: 0, radius: 90, kind: BODY_KIND.Star });
    expect(() => spawnBase(state, { ownerId: 1, bodyIndex: 0 })).toThrow();
  });
});
