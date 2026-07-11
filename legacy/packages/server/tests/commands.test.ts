import { OWNER_PLAYER1, OWNER_PLAYER2, spawnEntity, UnitType } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { applyPendingBurns, createMatch } from '../src/match';

/** Spawn a free (non-anchored) unit and return its particle index. */
function addUnit(match: ReturnType<typeof createMatch>, owner: number, unitType: number): number {
  const idx = spawnEntity(match.state, { owner, unitType, x: 1000, y: 0, vx: 0, vy: 0 });
  if (idx === -1) throw new Error('spawn failed');
  return idx;
}

describe('applyPendingBurns', () => {
  it('applies a burn issued by the owning player and clears the queue', () => {
    const match = createMatch(); // P1 Hegemony (energy), P2 Dominion (fuel)
    const idx = addUnit(match, OWNER_PLAYER1, UnitType.Monolith); // energy-based
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;
    const energy = match.state.energy[idx]!;

    match.pendingCommands.push({ entityId: id, dvx: 3, dvy: 0, slot: 1 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[idx]).toBeCloseTo(vx + 3);
    expect(match.state.energy[idx]).toBeCloseTo(energy - 3);
    expect(match.pendingCommands).toHaveLength(0);
  });

  it("drops a burn targeting another player's unit", () => {
    const match = createMatch();
    const idx = addUnit(match, OWNER_PLAYER1, UnitType.Monolith);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;

    match.pendingCommands.push({ entityId: id, dvx: 3, dvy: 0, slot: 2 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[idx]).toBe(vx);
  });

  it('drops burns for unknown ids and projectiles without throwing', () => {
    const match = createMatch();
    match.pendingCommands.push({ entityId: 999_999, dvx: 1, dvy: 0, slot: 1 });

    const idx = addUnit(match, OWNER_PLAYER2, UnitType.FrameA);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;
    match.state.unitType[idx] = UnitType.Projectile; // simulate a projectile in that slot
    match.pendingCommands.push({ entityId: id, dvx: 5, dvy: 0, slot: 2 });

    expect(() => applyPendingBurns(match)).not.toThrow();
    expect(match.state.sim.particles.vx[idx]).toBe(vx);
    expect(match.pendingCommands).toHaveLength(0);
  });

  it('drops a burn targeting an anchored base', () => {
    const match = createMatch();
    const baseIdx = 0; // first particle is player 1's base
    expect(match.state.unitType[baseIdx]).toBe(UnitType.Base);
    const id = match.state.sim.particles.id[baseIdx]!;
    const vx = match.state.sim.particles.vx[baseIdx]!;

    match.pendingCommands.push({ entityId: id, dvx: 5, dvy: 0, slot: 1 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[baseIdx]).toBe(vx);
  });
});
