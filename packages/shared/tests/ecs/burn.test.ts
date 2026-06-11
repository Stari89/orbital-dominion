import { describe, expect, it } from 'vitest';

import {
  applyBurn,
  createGameState,
  getBurnBudget,
  OWNER_PLAYER1,
  OWNER_PLAYER2,
  spawnEntity,
  UnitType,
} from '../../src/index';

function makeState() {
  const state = createGameState({ maxBodies: 2, maxParticles: 8 });
  // Monolith: energy-based (maxEnergy 100, fuel 0)
  const energyIdx = spawnEntity(state, {
    owner: OWNER_PLAYER1,
    unitType: UnitType.Monolith,
    x: 0,
    y: 0,
    vx: 1,
    vy: 0,
  });
  // FrameA: fuel-based (fuel 60, maxEnergy 0)
  const fuelIdx = spawnEntity(state, {
    owner: OWNER_PLAYER2,
    unitType: UnitType.FrameA,
    x: 10,
    y: 0,
    vx: 0,
    vy: 1,
  });
  return { state, energyIdx, fuelIdx };
}

describe('getBurnBudget', () => {
  it('returns energy for energy-based units and fuel for fuel-based units', () => {
    const { state, energyIdx, fuelIdx } = makeState();
    expect(getBurnBudget(state, energyIdx)).toBe(100); // Monolith maxEnergy
    expect(getBurnBudget(state, fuelIdx)).toBe(60); // FrameA fuel
  });
});

describe('applyBurn', () => {
  it('applies delta-v and deducts energy for an energy-based unit', () => {
    const { state, energyIdx } = makeState();
    const ok = applyBurn(state, energyIdx, 3, 4); // |dv| = 5
    expect(ok).toBe(true);
    expect(state.sim.particles.vx[energyIdx]).toBeCloseTo(4); // 1 + 3
    expect(state.sim.particles.vy[energyIdx]).toBeCloseTo(4); // 0 + 4
    expect(state.energy[energyIdx]).toBeCloseTo(95);
    // spawnEntity mirrors maxEnergy into particle fuel at spawn time; the burn
    // must not touch that mirror — energy is the authoritative pool.
    expect(state.sim.particles.fuel[energyIdx]).toBe(100);
  });

  it('applies delta-v and deducts fuel for a fuel-based unit', () => {
    const { state, fuelIdx } = makeState();
    const ok = applyBurn(state, fuelIdx, 0, -2);
    expect(ok).toBe(true);
    expect(state.sim.particles.vy[fuelIdx]).toBeCloseTo(-1); // 1 - 2
    expect(state.sim.particles.fuel[fuelIdx]).toBeCloseTo(58);
  });

  it('clamps the burn to the remaining budget', () => {
    const { state, fuelIdx } = makeState();
    state.sim.particles.fuel[fuelIdx] = 5;
    applyBurn(state, fuelIdx, 30, 40); // |dv| = 50, budget 5 → scale 0.1
    expect(state.sim.particles.vx[fuelIdx]).toBeCloseTo(3);
    expect(state.sim.particles.vy[fuelIdx]).toBeCloseTo(1 + 4);
    expect(state.sim.particles.fuel[fuelIdx]).toBeCloseTo(0);
  });

  it('rejects inactive and zero-budget entities', () => {
    const { state, energyIdx, fuelIdx } = makeState();
    state.sim.particles.active[energyIdx] = 0;
    expect(applyBurn(state, energyIdx, 1, 0)).toBe(false);

    state.sim.particles.fuel[fuelIdx] = 0;
    expect(applyBurn(state, fuelIdx, 1, 0)).toBe(false);
    expect(state.sim.particles.vx[fuelIdx]).toBe(0); // unchanged
  });

  it('treats a zero-magnitude burn as a successful no-op', () => {
    const { state, fuelIdx } = makeState();
    expect(applyBurn(state, fuelIdx, 0, 0)).toBe(true);
    expect(state.sim.particles.fuel[fuelIdx]).toBe(60);
  });
});
