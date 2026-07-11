import { describe, expect, it } from 'vitest';

import { computeL1, computeL2, computeL3, computeL4, computeL5 } from '../../src/physics/lagrange';

describe('Lagrange points for two-body system', () => {
  const m1 = 1000;
  const m2 = 1;
  const x1 = 0;
  const y1 = 0;
  const x2 = 100;
  const y2 = 0;

  it('L1 is between the two bodies, closer to the smaller one', () => {
    const l1 = computeL1(m1, x1, y1, m2, x2, y2);
    expect(l1.x).toBeGreaterThan(x1);
    expect(l1.x).toBeLessThan(x2);
    expect(l1.x).toBeGreaterThan(50);
    expect(l1.y).toBeCloseTo(0, 5);
  });

  it('L2 is beyond the smaller body, away from the larger', () => {
    const l2 = computeL2(m1, x1, y1, m2, x2, y2);
    expect(l2.x).toBeGreaterThan(x2);
    expect(l2.y).toBeCloseTo(0, 5);
  });

  it('L3 is beyond the larger body, opposite side from smaller', () => {
    const l3 = computeL3(m1, x1, y1, m2, x2, y2);
    expect(l3.x).toBeLessThan(x1);
    expect(l3.y).toBeCloseTo(0, 5);
  });

  it('L4 is at 60 degrees ahead of smaller body', () => {
    const l4 = computeL4(m1, x1, y1, m2, x2, y2);
    const d12 = 100;
    const d1L4 = Math.sqrt((l4.x - x1) ** 2 + (l4.y - y1) ** 2);
    const d2L4 = Math.sqrt((l4.x - x2) ** 2 + (l4.y - y2) ** 2);
    expect(d1L4).toBeCloseTo(d12, 1);
    expect(d2L4).toBeCloseTo(d12, 1);
    expect(l4.y).toBeGreaterThan(0);
  });

  it('L5 is at 60 degrees behind smaller body', () => {
    const l5 = computeL5(m1, x1, y1, m2, x2, y2);
    const d12 = 100;
    const d1L5 = Math.sqrt((l5.x - x1) ** 2 + (l5.y - y1) ** 2);
    const d2L5 = Math.sqrt((l5.x - x2) ** 2 + (l5.y - y2) ** 2);
    expect(d1L5).toBeCloseTo(d12, 1);
    expect(d2L5).toBeCloseTo(d12, 1);
    expect(l5.y).toBeLessThan(0);
  });
});
