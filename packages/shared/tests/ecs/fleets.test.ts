import { describe, expect, it } from 'vitest';

import { spawnFleet } from '../../src/ecs/fleets';
import { createGameState } from '../../src/ecs/game-state';
import { Faction, UnitType } from '../../src/ecs/types';

function state() {
  return createGameState({ maxBodies: 4, maxParticles: 100 });
}

describe('spawnFleet', () => {
  it('spawns the Hegemony starter fleet at the anchor with the given owner', () => {
    const s = state();
    spawnFleet(s, { ownerId: 1, faction: Faction.Hegemony, anchor: { x: 100, y: 0, vx: 0, vy: 5 } });
    expect(s.sim.particles.count).toBe(4); // 2 Monolith, Prism, Obelisk
    for (let i = 0; i < s.sim.particles.count; i++) {
      expect(s.owner[i]).toBe(1);
    }
    expect(Array.from(s.unitType.subarray(0, 4))).toContain(UnitType.Monolith);
    expect(Array.from(s.unitType.subarray(0, 4))).toContain(UnitType.Obelisk);
  });

  it('spawns the Dominion starter fleet (7 frames)', () => {
    const s = state();
    spawnFleet(s, { ownerId: 2, faction: Faction.Dominion, anchor: { x: 0, y: 0, vx: 0, vy: 0 } });
    expect(s.sim.particles.count).toBe(7);
  });

  it('throws for a faction with no defined fleet (Collective)', () => {
    const s = state();
    expect(() =>
      spawnFleet(s, { ownerId: 1, faction: Faction.Collective, anchor: { x: 0, y: 0, vx: 0, vy: 0 } }),
    ).toThrow();
  });
});
