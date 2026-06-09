import { describe, expect, it } from 'vitest';

import type { BodyKind } from '../src/body-shading';
import { featuresForTier, renderBodyPixels } from '../src/body-shading';

// Deterministic FNV-1a hash over the RGBA buffer — tiny, stable, detects any pixel change.
function hashPixels(px: Uint8ClampedArray): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < px.length; i++) {
    h ^= px[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const TIER = 128;
const LIGHT = { x: 0.6, y: -0.3, z: 0.74 }; // fixed baseline light
const SEED = 5;
const KINDS: BodyKind[] = ['star', 'planet', 'gasgiant', 'desert', 'ice', 'moon'];

// EXPECTED is filled in Step 2 from the first run of the CURRENT code.
const EXPECTED: Record<string, string> = {
  star: 'ea3aff3a',
  planet: '5c141f67',
  gasgiant: 'd41fa0da',
  desert: 'c0c516a',
  ice: '2c31dc9f',
  moon: '39fefbed',
};

describe('renderer regression baseline', () => {
  for (const kind of KINDS) {
    it(`stable pixels for ${kind}`, () => {
      const px = renderBodyPixels({
        res: TIER,
        kind,
        seed: SEED,
        light: LIGHT,
        features: featuresForTier(TIER),
        cloudPhase: 0,
      });
      const h = hashPixels(px);
       
      console.log(`BASELINE ${kind} = ${h}`);
      expect(h).toBe(EXPECTED[kind]);
    });
  }
});
