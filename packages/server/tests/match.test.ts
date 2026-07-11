import { Faction, G, UnitType } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { createMatch, DEFAULT_ROSTER, resolveFaction, SELECTABLE_FACTIONS, tickMatch } from '../src/match';

describe('createMatch', () => {
  it('produces zero net momentum so the system does not drift off-screen', () => {
    const { state } = createMatch();
    const b = state.sim.bodies;
    let px = 0;
    let py = 0;
    for (let i = 0; i < b.count; i++) {
      px += b.mass[i]! * b.vx[i]!;
      py += b.mass[i]! * b.vy[i]!;
    }
    expect(Math.abs(px)).toBeLessThan(1e-6);
    expect(Math.abs(py)).toBeLessThan(1e-6);
  });

  function bodyIndexById(b: { count: number; id: Float64Array }, id: number): number {
    for (let i = 0; i < b.count; i++) if (b.id[i] === id) return i;
    throw new Error(`body ${id} not found`);
  }

  it('gives the planet a ~4.5-min orbit', () => {
    const b = createMatch().state.sim.bodies;
    const s = bodyIndexById(b, 0); // star
    const p = bodyIndexById(b, 1); // planet
    const dist = Math.hypot(b.x[p]! - b.x[s]!, b.y[p]! - b.y[s]!);
    const relSpeed = Math.hypot(b.vx[p]! - b.vx[s]!, b.vy[p]! - b.vy[s]!);
    const periodSeconds = (2 * Math.PI * dist) / relSpeed;
    expect(periodSeconds).toBeGreaterThan(240);
    expect(periodSeconds).toBeLessThan(320);
  });

  it('keeps the moon well inside the planet Hill sphere (bound)', () => {
    const b = createMatch().state.sim.bodies;
    const s = bodyIndexById(b, 0);
    const p = bodyIndexById(b, 1);
    const m = bodyIndexById(b, 2);
    const aPlanet = Math.hypot(b.x[p]! - b.x[s]!, b.y[p]! - b.y[s]!);
    const hill = aPlanet * Math.cbrt(b.mass[p]! / (3 * b.mass[s]!));
    const moonDist = Math.hypot(b.x[m]! - b.x[p]!, b.y[m]! - b.y[p]!);
    expect(moonDist / hill).toBeLessThan(0.5);
  });

  it('has 13 bodies', () => {
    expect(createMatch().state.sim.bodies.count).toBe(13);
  });

  it("keeps the gas giant's 4 moons inside its Hill sphere", () => {
    const b = createMatch().state.sim.bodies;
    const s = bodyIndexById(b, 0); // star
    const g = bodyIndexById(b, 4); // gas giant
    const aG = Math.hypot(b.x[g]! - b.x[s]!, b.y[g]! - b.y[s]!);
    const hill = aG * Math.cbrt(b.mass[g]! / (3 * b.mass[s]!));
    for (let id = 5; id <= 8; id++) {
      const m = bodyIndexById(b, id);
      const d = Math.hypot(b.x[m]! - b.x[g]!, b.y[m]! - b.y[g]!);
      expect(d / hill).toBeLessThan(0.5);
    }
  });

  it('puts the 3 comets on eccentric orbits (0.7 < e < 0.97)', () => {
    const b = createMatch().state.sim.bodies;
    const s = bodyIndexById(b, 0);
    const GM = G * b.mass[s]!;
    for (const id of [10, 11, 12]) {
      const c = bodyIndexById(b, id);
      const rx = b.x[c]! - b.x[s]!,
        ry = b.y[c]! - b.y[s]!;
      const vx = b.vx[c]! - b.vx[s]!,
        vy = b.vy[c]! - b.vy[s]!;
      const r = Math.hypot(rx, ry);
      const eps = (vx * vx + vy * vy) / 2 - GM / r; // specific orbital energy
      const h = rx * vy - ry * vx; // specific angular momentum
      const e = Math.sqrt(1 + (2 * eps * h * h) / (GM * GM));
      expect(e).toBeGreaterThan(0.7);
      expect(e).toBeLessThan(0.97);
    }
  });
});

describe('createMatch roster', () => {
  it('still defaults to Hegemony (owner 1) vs Dominion (owner 2)', () => {
    const { state } = createMatch();
    expect(DEFAULT_ROSTER[0]).toMatchObject({ ownerId: 1, faction: Faction.Hegemony });
    expect(DEFAULT_ROSTER[1]).toMatchObject({ ownerId: 2, faction: Faction.Dominion });
    expect(state.owner[0]).toBe(1); // owner 1 units spawned first
    expect(state.players.map((p) => p.id)).toEqual([1, 2]);
  });

  it('spawns from a custom roster (Dominion as owner 1)', () => {
    const { state } = createMatch([
      { ownerId: 1, faction: Faction.Dominion },
      { ownerId: 2, faction: Faction.Hegemony },
    ]);
    expect(state.owner[0]).toBe(1);
    expect(state.unitType[0]).toBe(UnitType.Base); // each player now starts with a base
    expect(state.players[0]).toMatchObject({ id: 1, faction: Faction.Dominion });
  });
});

describe('createMatch bases', () => {
  it('spawns exactly one base per player and no fleet units', () => {
    const { state } = createMatch();
    expect(state.sim.particles.count).toBe(DEFAULT_ROSTER.length);
    for (let i = 0; i < state.sim.particles.count; i++) {
      expect(state.unitType[i]).toBe(UnitType.Base);
    }
    expect(Array.from(state.owner.subarray(0, 2))).toEqual([1, 2]);
  });

  it('anchors each base to a body that can host it', () => {
    const { state } = createMatch();
    for (let i = 0; i < state.sim.particles.count; i++) {
      const b = state.anchorBody[i]!;
      expect(b).toBeGreaterThanOrEqual(0);
      const kind = state.sim.bodies.kind[b]!;
      expect(kind).not.toBe(0); // not a star
      expect(kind).not.toBe(3); // not a gas giant
    }
  });

  it('keeps each base glued to its body across ticks', () => {
    const match = createMatch();
    const { state } = match;
    for (let t = 0; t < 30; t++) tickMatch(match);
    for (let i = 0; i < state.sim.particles.count; i++) {
      const b = state.anchorBody[i]!;
      expect(state.sim.particles.x[i]).toBeCloseTo(state.sim.bodies.x[b]! + state.anchorDx[i]!, 6);
      expect(state.sim.particles.y[i]).toBeCloseTo(state.sim.bodies.y[b]! + state.anchorDy[i]!, 6);
    }
  });
});

describe('resolveFaction', () => {
  it('passes a concrete faction through unchanged', () => {
    expect(resolveFaction(Faction.Hegemony, () => 0)).toBe(Faction.Hegemony);
  });
  it('maps "random" deterministically via rng across the selectable set', () => {
    expect(SELECTABLE_FACTIONS).toEqual([Faction.Hegemony, Faction.Dominion]);
    expect(resolveFaction('random', () => 0)).toBe(Faction.Hegemony);
    expect(resolveFaction('random', () => 0.99)).toBe(Faction.Dominion);
  });
});
