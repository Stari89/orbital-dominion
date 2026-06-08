import { describe, expect, it } from 'vitest';

import {
  bodyTextureKey,
  cloudBucket,
  LIGHT_BUCKETS,
  lightBucket,
  lightDirection,
} from '../../src/renderer/body-shading';

describe('lightDirection (image-space: +y is down)', () => {
  it('a body left of the star is lit on its right (+x)', () => {
    const l = lightDirection(0, 0, -100, 0); // star at origin, body to the left
    expect(l.x).toBeGreaterThan(0.9);
    expect(Math.abs(l.y)).toBeLessThan(0.01);
  });
  it('a body above the star (world +y) is lit on its bottom (image +y)', () => {
    const l = lightDirection(0, 0, 0, 100);
    expect(l.y).toBeGreaterThan(0.9);
  });
  it('is a unit vector', () => {
    const l = lightDirection(0, 0, 37, -12);
    expect(Math.hypot(l.x, l.y, l.z)).toBeCloseTo(1, 5);
  });
});

describe('bucketing + keys', () => {
  it('lightBucket is in range and stable', () => {
    const l = lightDirection(0, 0, -100, 0);
    const b = lightBucket(l);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(b).toBeLessThan(LIGHT_BUCKETS);
    expect(lightBucket(l)).toBe(b);
  });
  it('cloudBucket wraps fractional phase into [0, steps)', () => {
    expect(cloudBucket(0)).toBe(0);
    expect(cloudBucket(2.5, 64)).toBe(32);
  });
  it('bodyTextureKey is a stable composite string', () => {
    expect(bodyTextureKey(3, 64, 10, 5)).toBe('3:64:10:5');
  });
});
