import { describe, expect, it } from 'vitest';

import { hash2, valueNoise } from '../../src/renderer/body-shading';

describe('hash2', () => {
  it('returns values in [0,1)', () => {
    for (let i = 0; i < 50; i++) {
      const h = hash2(i * 1.3, i * 0.7, 42);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });
  it('is deterministic', () => {
    expect(hash2(3, 4, 7)).toBe(hash2(3, 4, 7));
  });
});

describe('valueNoise', () => {
  it('returns values in [0,1]', () => {
    for (let i = 0; i < 50; i++) {
      const n = valueNoise(i * 0.31, i * 0.57, 1);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
  });
  it('is deterministic for the same inputs', () => {
    expect(valueNoise(2.5, 3.5, 9)).toBe(valueNoise(2.5, 3.5, 9));
  });
  it('changes with the seed', () => {
    expect(valueNoise(2.5, 3.5, 1)).not.toBe(valueNoise(2.5, 3.5, 2));
  });
});
