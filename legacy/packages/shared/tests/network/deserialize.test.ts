import { describe, expect, it } from 'vitest';

import { deserializeState, Faction, UnitType } from '../../src/index';
import type { SerializedSimState } from '../../src/network/protocol';

const serializedState: SerializedSimState = {
  bodies: {
    count: 1,
    id: [0],
    mass: [50000],
    x: [100],
    y: [200],
    vx: [3],
    vy: [4],
    radius: [90],
    kind: [0],
  },
  particles: {
    count: 2,
    maxCount: 8,
    id: [100, 101],
    x: [10, 20],
    y: [30, 40],
    vx: [1, 2],
    vy: [3, 4],
    fuel: [50, 60],
    maxFuel: [70, 80],
    active: [1, 0],
  },
  owner: [1, 2],
  unitType: [UnitType.Probe, UnitType.Monolith],
  hp: [90, 180],
  maxHp: [100, 200],
  energy: [25, 40],
  maxEnergy: [50, 60],
  target: [-1, -1],
  cooldown: [0, 0],
  weaponType: [0, 0],
  projectileSource: [-1, -1],
  projectileDamage: [0, 0],
  projectileLifetime: [0, 0],
  projectileTarget: [-1, -1],
  anchorBody: [-1, 0],
  anchorDx: [0, 5],
  anchorDy: [0, -3],
  time: 12,
  tick: 34,
  players: [
    { id: 1, faction: Faction.Collective, minerals: 500, drift: 100, alive: true },
    { id: 2, faction: Faction.Hegemony, minerals: 450, drift: 80, alive: false },
  ],
};

describe('deserializeState', () => {
  it('should restore game state component arrays and player state', () => {
    const state = deserializeState(serializedState);

    expect(state.sim.bodies.count).toBe(1);
    expect(state.sim.bodies.id).toBeInstanceOf(Float64Array);
    expect(state.sim.particles.active).toBeInstanceOf(Uint8Array);
    expect(state.sim.particles.active[1]).toBe(0);

    expect(state.owner).toBeInstanceOf(Uint8Array);
    expect(Array.from(state.owner)).toEqual([1, 2]);
    expect(Array.from(state.unitType)).toEqual([UnitType.Probe, UnitType.Monolith]);
    expect(Array.from(state.hp)).toEqual([90, 180]);
    expect(Array.from(state.maxHp)).toEqual([100, 200]);
    expect(Array.from(state.energy)).toEqual([25, 40]);
    expect(Array.from(state.maxEnergy)).toEqual([50, 60]);

    expect(state.anchorBody).toBeInstanceOf(Int32Array);
    expect(Array.from(state.anchorBody)).toEqual([-1, 0]);
    expect(Array.from(state.anchorDx)).toEqual([0, 5]);
    expect(Array.from(state.anchorDy)).toEqual([0, -3]);

    expect(state.tick).toBe(34);
    expect(state.players).toEqual([
      { id: 1, faction: Faction.Collective, minerals: 500, drift: 100, alive: true },
      { id: 2, faction: Faction.Hegemony, minerals: 450, drift: 80, alive: false },
    ]);
  });
});
