import { describe, expect, it } from 'vitest';
import { createMatch } from '../src/match';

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
});
