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
});
