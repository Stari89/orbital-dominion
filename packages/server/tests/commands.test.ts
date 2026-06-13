import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { applyPendingBurns, createMatch } from '../src/match';

/** First particle index owned by `owner` (createMatch spawns P1 units first). */
function ownedIndex(match: ReturnType<typeof createMatch>, owner: number): number {
  for (let i = 0; i < match.state.sim.particles.count; i++) {
    if (match.state.owner[i] === owner) return i;
  }
  throw new Error('no unit for owner');
}

describe('applyPendingBurns', () => {
  it('applies a burn issued by the owning player and clears the queue', () => {
    const match = createMatch();
    const idx = ownedIndex(match, OWNER_PLAYER1);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;
    const energy = match.state.energy[idx]!; // P1 = Hegemony, energy-based

    match.pendingCommands.push({ entityId: id, dvx: 3, dvy: 0, slot: 1 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[idx]).toBeCloseTo(vx + 3);
    expect(match.state.energy[idx]).toBeCloseTo(energy - 3);
    expect(match.pendingCommands).toHaveLength(0);
  });

  it("drops a burn targeting another player's unit", () => {
    const match = createMatch();
    const idx = ownedIndex(match, OWNER_PLAYER1);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;

    match.pendingCommands.push({ entityId: id, dvx: 3, dvy: 0, slot: 2 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[idx]).toBe(vx);
  });

  it('drops burns for unknown ids and projectiles without throwing', () => {
    const match = createMatch();
    match.pendingCommands.push({ entityId: 999_999, dvx: 1, dvy: 0, slot: 1 });

    const idx = ownedIndex(match, OWNER_PLAYER2);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;
    match.state.unitType[idx] = UnitType.Projectile; // simulate a projectile in that slot
    match.pendingCommands.push({ entityId: id, dvx: 5, dvy: 0, slot: 2 });

    expect(() => applyPendingBurns(match)).not.toThrow();
    expect(match.state.sim.particles.vx[idx]).toBe(vx);
    expect(match.pendingCommands).toHaveLength(0);
  });
});
