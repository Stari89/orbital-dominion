import { describe, expect, it } from 'vitest';
import { bodyKind, massToRadius, nextPow2, selectTier, maxTier } from '../../src/renderer/body-shading';

describe('bodyKind', () => {
  it('classifies by mass thresholds', () => {
    expect(bodyKind(50000)).toBe('star');
    expect(bodyKind(1000)).toBe('planet');
    expect(bodyKind(10)).toBe('moon');
  });
});

describe('massToRadius', () => {
  it('is clamped to 3..30', () => {
    expect(massToRadius(0)).toBe(3);
    expect(massToRadius(1e9)).toBe(30);
  });
});

describe('nextPow2', () => {
  it('rounds up to a power of two', () => {
    expect(nextPow2(16)).toBe(16);
    expect(nextPow2(17)).toBe(32);
    expect(nextPow2(10)).toBe(16);
  });
});

describe('selectTier', () => {
  it('returns 0 (blip) below the threshold', () => {
    expect(selectTier(5, 'planet')).toBe(0);
    expect(selectTier(9.9, 'moon')).toBe(0);
  });
  it('snaps to a power-of-two tier, clamped to [16, maxTier]', () => {
    expect(selectTier(12, 'planet')).toBe(16);
    expect(selectTier(40, 'planet')).toBe(64);
    expect(selectTier(300, 'planet')).toBe(256); // nextPow2(300)=512 clamps to 256
    expect(selectTier(300, 'moon')).toBe(128);    // moon cap
  });
  it('exposes per-kind caps', () => {
    expect(maxTier('planet')).toBe(256);
    expect(maxTier('moon')).toBe(128);
  });
});
