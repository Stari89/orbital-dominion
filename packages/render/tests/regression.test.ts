import { describe, expect, it } from 'vitest';

import { featuresForTier, renderBodyPixels } from '../src/body-shading';
import { paramsFor, type RenderKind } from '../src/presets';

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

// EXPECTED is filled in Step 2 from the first run of the CURRENT code.
const EXPECTED: Record<string, string> = {
  star: 'ea3aff3a',
  planet: '5c141f67',
  gasgiant: 'd41fa0da',
  desert: 'c0c516a',
  ice: '2c31dc9f',
  moon: '39fefbed',
};

const CASES: { label: string; kind: RenderKind; presetId: string }[] = [
  { label: 'star', kind: 'star', presetId: 'main-sequence' },
  { label: 'planet', kind: 'terrestrial', presetId: 'earthlike' },
  { label: 'gasgiant', kind: 'gasgiant', presetId: 'banded' },
  { label: 'desert', kind: 'rocky', presetId: 'desert' },
  { label: 'ice', kind: 'rocky', presetId: 'ice' },
  { label: 'moon', kind: 'rocky', presetId: 'moon' },
];

describe('renderer regression baseline', () => {
  for (const c of CASES) {
    it(`stable pixels for ${c.label}`, () => {
      const base = paramsFor(c.kind, c.presetId);
      const params = base.kind === 'star' ? { ...base, seed: SEED } : { ...base, seed: SEED, light: LIGHT };
      const px = renderBodyPixels({ res: TIER, params, features: featuresForTier(TIER), cloudPhase: 0 });
      expect(hashPixels(px)).toBe(EXPECTED[c.label]);
    });
  }
});
