import { describe, expect, it } from 'vitest';

import {
  beginPlanning,
  cancelPlanning,
  computeBurn,
  createManeuverState,
  DV_PER_PIXEL,
  updatePlanning,
} from '../../src/input/maneuver';

describe('maneuver state machine', () => {
  it('starts idle and transitions through planning back to idle', () => {
    const ms = createManeuverState();
    expect(ms.phase).toBe('idle');

    beginPlanning(ms, 3, 10, 20);
    expect(ms.phase).toBe('planning');
    expect(ms.particleIndex).toBe(3);
    expect(ms.currentWorldX).toBe(10); // drag starts with zero delta

    updatePlanning(ms, 15, 24);
    expect(ms.currentWorldX).toBe(15);
    expect(ms.currentWorldY).toBe(24);

    cancelPlanning(ms);
    expect(ms.phase).toBe('idle');
    expect(ms.particleIndex).toBe(-1);
  });

  it('ignores updatePlanning while idle', () => {
    const ms = createManeuverState();
    updatePlanning(ms, 5, 5);
    expect(ms.phase).toBe('idle');
    expect(ms.currentWorldX).toBe(0);
  });
});

describe('computeBurn', () => {
  it('scales magnitude by screen pixels (zoom-independent gesture)', () => {
    const ms = createManeuverState();
    beginPlanning(ms, 0, 0, 0);
    updatePlanning(ms, 100, 0); // 100 world units

    // zoom 1 → 100 px → 100 * DV_PER_PIXEL
    expect(computeBurn(ms, 1, 1000).mag).toBeCloseTo(100 * DV_PER_PIXEL);
    // zoom 2 → 200 px → twice the Δv for the same world drag
    expect(computeBurn(ms, 2, 1000).mag).toBeCloseTo(200 * DV_PER_PIXEL);
  });

  it('preserves drag direction and clamps to the budget', () => {
    const ms = createManeuverState();
    beginPlanning(ms, 0, 0, 0);
    updatePlanning(ms, 300, 400); // direction (0.6, 0.8), 500 world units

    const plan = computeBurn(ms, 1, 1); // 500 px * 0.02 = 10 → clamped to 1
    expect(plan.mag).toBeCloseTo(1);
    expect(plan.dvx).toBeCloseTo(0.6);
    expect(plan.dvy).toBeCloseTo(0.8);
  });

  it('returns a zero plan for zero drag or zero budget', () => {
    const ms = createManeuverState();
    beginPlanning(ms, 0, 5, 5);
    expect(computeBurn(ms, 1, 100).mag).toBe(0);
    updatePlanning(ms, 50, 5);
    expect(computeBurn(ms, 1, 0).mag).toBe(0);
  });
});
