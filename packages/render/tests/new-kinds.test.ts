import { describe, expect, it } from 'vitest';

import { featuresForTier, renderBodyPixels } from '../src/body-shading';
import { defaultParamsForPreset } from '../src/presets';

const TIER = 64;

function opaqueCount(px: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i]! > 0) n++;
  return n;
}

describe('irregular silhouette', () => {
  it('asteroid (lumpiness>0) covers fewer pixels than the same body at lumpiness 0', () => {
    const base = defaultParamsForPreset('asteroid');
    if (base.kind !== 'rocky') throw new Error('expected rocky');
    const lumpy = renderBodyPixels({ res: TIER, params: base, features: featuresForTier(TIER), cloudPhase: 0 });
    const round = renderBodyPixels({
      res: TIER,
      params: { ...base, lumpiness: 0 },
      features: featuresForTier(TIER),
      cloudPhase: 0,
    });
    expect(opaqueCount(lumpy)).toBeLessThan(opaqueCount(round));
  });

  it('comet renders an opaque nucleus', () => {
    const comet = defaultParamsForPreset('comet');
    const px = renderBodyPixels({ res: TIER, params: comet, features: featuresForTier(TIER), cloudPhase: 0 });
    expect(opaqueCount(px)).toBeGreaterThan(0);
  });

  it('is deterministic — same params produce identical buffers', () => {
    const c = defaultParamsForPreset('comet');
    const a = renderBodyPixels({ res: TIER, params: c, features: featuresForTier(TIER), cloudPhase: 0 });
    const b = renderBodyPixels({ res: TIER, params: c, features: featuresForTier(TIER), cloudPhase: 0 });
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
