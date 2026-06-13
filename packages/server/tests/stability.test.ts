import { G } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { createMatch, tickMatch } from '../src/match';
describe('system stability', () => {
  it('stays bound for 3000 ticks', () => {
    const m = createMatch();
    for (let i = 0; i < 3000; i++) tickMatch(m);
    const b = m.state.sim.bodies;
    const idx = (id: number) => [...Array(b.count)].findIndex((_, k) => b.id[k] === id);
    const gi = idx(4);
    for (let k = 0; k < b.count; k++) {
      expect(Number.isFinite(b.x[k]!)).toBe(true);
      expect(Number.isFinite(b.y[k]!)).toBe(true);
    }
    // Gas-giant moons (ids 5-8) stay well inside the giant's Hill sphere (~562u).
    for (let id = 5; id <= 8; id++) {
      const k = idx(id);
      expect(Math.hypot(b.x[k]! - b.x[gi]!, b.y[k]! - b.y[gi]!)).toBeLessThan(400);
    }
    // Comets (ids 10-12) are the most perturbation-prone bodies; confirm each is
    // still gravitationally bound to the star (eccentricity < 1, i.e. not ejected).
    const s = idx(0);
    const GM = G * b.mass[s]!;
    for (const id of [10, 11, 12]) {
      const c = idx(id);
      const rx = b.x[c]! - b.x[s]!,
        ry = b.y[c]! - b.y[s]!;
      const vx = b.vx[c]! - b.vx[s]!,
        vy = b.vy[c]! - b.vy[s]!;
      const r = Math.hypot(rx, ry);
      const eps = (vx * vx + vy * vy) / 2 - GM / r; // specific orbital energy
      const h = rx * vy - ry * vx; // specific angular momentum
      const e = Math.sqrt(1 + (2 * eps * h * h) / (GM * GM));
      expect(e).toBeLessThan(1);
    }
  });
});
