import { describe, expect, it } from 'vitest';
import { bodyKind, bodyKindFromId, massToRadius, nextPow2, selectTier, maxTier } from '../../src/renderer/body-shading';

describe('bodyKindFromId', () => {
  it('maps numeric kind ids to kind strings', () => {
    expect(bodyKindFromId(0)).toBe('star');
    expect(bodyKindFromId(1)).toBe('planet');
    expect(bodyKindFromId(2)).toBe('moon');
    expect(bodyKindFromId(3)).toBe('gasgiant');
    expect(bodyKindFromId(4)).toBe('desert');
    expect(bodyKindFromId(5)).toBe('ice');
  });
});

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
  it('picks a texture ~PIXEL_SCALE(4)x smaller than display, snapped to a power of two', () => {
    expect(selectTier(12, 'planet')).toBe(8);     // 12/4=3 -> nextPow2 4 -> clamp to 8
    expect(selectTier(40, 'planet')).toBe(16);    // 40/4=10 -> 16
    expect(selectTier(200, 'planet')).toBe(64);   // 200/4=50 -> 64
    expect(selectTier(2000, 'planet')).toBe(256); // 2000/4=500 -> 512 clamps to 256
    expect(selectTier(2000, 'moon')).toBe(128);   // moon cap
  });
  it('always picks a texture smaller than the display size (upscaled = chunky pixels)', () => {
    for (const d of [40, 120, 400, 1000]) {
      expect(selectTier(d, 'planet')).toBeLessThan(d);
    }
  });
  it('exposes per-kind caps', () => {
    expect(maxTier('planet')).toBe(256);
    expect(maxTier('moon')).toBe(128);
  });
});
