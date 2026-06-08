import { describe, it, expect } from 'vitest';
import { createMatch, tickMatch } from '../src/match';
describe('system stability', () => {
  it('stays bound for 3000 ticks', () => {
    const m = createMatch();
    for (let i = 0; i < 3000; i++) tickMatch(m);
    const b = m.state.sim.bodies;
    const gi = [...Array(b.count)].findIndex((_, k) => b.id[k] === 4);
    for (let k = 0; k < b.count; k++) { expect(Number.isFinite(b.x[k]!)).toBe(true); expect(Number.isFinite(b.y[k]!)).toBe(true); }
    for (let id = 5; id <= 8; id++) {
      const k = [...Array(b.count)].findIndex((_, j) => b.id[j] === id);
      expect(Math.hypot(b.x[k]! - b.x[gi]!, b.y[k]! - b.y[gi]!)).toBeLessThan(400);
    }
  });
});
