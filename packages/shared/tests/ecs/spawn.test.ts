import { describe, expect, it } from 'vitest';

import { createGameState } from '../../src/ecs/game-state';
import { spawnEntity } from '../../src/ecs/spawn';
import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '../../src/ecs/types';

describe('spawnEntity', () => {
  it('should spawn a unit and fill all component arrays', () => {
    const state = createGameState({ maxBodies: 5, maxParticles: 10 });
    const idx = spawnEntity(state, {
      owner: OWNER_PLAYER1,
      unitType: UnitType.Monolith,
      x: 10,
      y: 20,
      vx: 1,
      vy: 2,
    });

    expect(idx).toBe(0);
    expect(state.sim.particles.count).toBe(1);
    expect(state.sim.particles.x[0]).toBe(10);
    expect(state.sim.particles.y[0]).toBe(20);
    expect(state.sim.particles.active[0]).toBe(1);
    expect(state.owner[0]).toBe(OWNER_PLAYER1);
    expect(state.unitType[0]).toBe(UnitType.Monolith);
    expect(state.hp[0]).toBe(200); // Monolith HP
    expect(state.maxHp[0]).toBe(200);
    expect(state.energy[0]).toBe(100); // Monolith energy
    expect(state.maxEnergy[0]).toBe(100);
  });

  it('should use energy as fuel for Hegemony units', () => {
    const state = createGameState({ maxBodies: 5, maxParticles: 10 });
    spawnEntity(state, {
      owner: OWNER_PLAYER1,
      unitType: UnitType.Prism, // fuel:0, maxEnergy:150
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    });

    expect(state.sim.particles.fuel[0]).toBe(150); // energy used as fuel
    expect(state.sim.particles.maxFuel[0]).toBe(150);
  });

  it('should use fuel directly for Dominion units', () => {
    const state = createGameState({ maxBodies: 5, maxParticles: 10 });
    spawnEntity(state, {
      owner: OWNER_PLAYER2,
      unitType: UnitType.FrameA, // fuel:60, maxEnergy:0
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    });

    expect(state.sim.particles.fuel[0]).toBe(60);
    expect(state.energy[0]).toBe(0);
  });

  it('should return -1 for invalid unit type', () => {
    const state = createGameState({ maxBodies: 5, maxParticles: 10 });
    const idx = spawnEntity(state, {
      owner: OWNER_PLAYER1,
      unitType: 255 as UnitType, // invalid
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    });
    expect(idx).toBe(-1);
  });

  it('should return -1 when at capacity', () => {
    const state = createGameState({ maxBodies: 5, maxParticles: 2 });
    spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Probe, x: 0, y: 0, vx: 0, vy: 0 });
    spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Probe, x: 1, y: 1, vx: 0, vy: 0 });
    const idx = spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Probe, x: 2, y: 2, vx: 0, vy: 0 });
    expect(idx).toBe(-1);
    expect(state.sim.particles.count).toBe(2);
  });
});
