import { describe, expect, it } from 'vitest';

import type { Vec3 } from '../src/body-shading';
import {
  CITY_LIGHT,
  featuresForTier,
  lightDirection,
  renderBodyPixels,
  type SurfaceFeatures,
} from '../src/body-shading';
import { paramsFor, type RenderKind } from '../src/presets';

// The old renderBodyPixels took a kind enum; map it to the like-named preset
// (overriding seed/light) so these tests keep their original intent.
const PRESET_FOR_KIND: Record<string, { kind: RenderKind; presetId: string }> = {
  planet: { kind: 'terrestrial', presetId: 'earthlike' },
  gasgiant: { kind: 'gasgiant', presetId: 'banded' },
  desert: { kind: 'rocky', presetId: 'desert' },
  ice: { kind: 'rocky', presetId: 'ice' },
};
function render(
  res: number,
  kind: keyof typeof PRESET_FOR_KIND,
  seed: number,
  light: Vec3,
  features: SurfaceFeatures = featuresForTier(0),
): Uint8ClampedArray {
  const sel = PRESET_FOR_KIND[kind]!;
  const params = { ...paramsFor(sel.kind, sel.presetId), seed, light };
  return renderBodyPixels({ res, params, features, cloudPhase: 0 });
}

function alphaAt(buf: Uint8ClampedArray, res: number, px: number, py: number): number {
  return buf[(py * res + px) * 4 + 3]!;
}
function brightnessOfColumns(buf: Uint8ClampedArray, res: number, from: number, to: number): number {
  let sum = 0;
  for (let py = 0; py < res; py++) {
    for (let px = from; px < to; px++) {
      const o = (py * res + px) * 4;
      if (buf[o + 3]! > 0) sum += buf[o]! + buf[o + 1]! + buf[o + 2]!;
    }
  }
  return sum;
}

const lightRight = lightDirection(0, 0, -100, 0); // lights the +x (right) side

describe('renderBodyPixels', () => {
  it('produces an RGBA buffer of the right size', () => {
    const buf = render(32, 'planet', 1, lightRight);
    expect(buf.length).toBe(32 * 32 * 4);
  });
  it('is transparent in the corner, opaque at the center', () => {
    const buf = render(32, 'planet', 1, lightRight);
    expect(alphaAt(buf, 32, 0, 0)).toBe(0);
    expect(alphaAt(buf, 32, 16, 16)).toBe(255);
  });
  it('is deterministic for identical inputs', () => {
    const a = render(32, 'planet', 5, lightRight);
    const b = render(32, 'planet', 5, lightRight);
    expect(a).toEqual(b);
  });
  it('lights the star-facing hemisphere brighter', () => {
    const buf = render(64, 'planet', 3, lightRight);
    const left = brightnessOfColumns(buf, 64, 0, 32);
    const right = brightnessOfColumns(buf, 64, 32, 64);
    expect(right).toBeGreaterThan(left);
  });
});

describe('featuresForTier', () => {
  it('reveals more detail at higher tiers', () => {
    expect(featuresForTier(32).cityLights).toBe(false);
    expect(featuresForTier(64).clouds).toBe(true);
    expect(featuresForTier(128).cityLights).toBe(true);
  });
});

describe('new body kinds', () => {
  const light = lightDirection(0, 0, -100, 0); // lit on +x
  function centerRGB(buf: Uint8ClampedArray, res: number) {
    const o = (res * Math.floor(res / 2) + Math.floor(res / 2)) * 4;
    return [buf[o]!, buf[o + 1]!, buf[o + 2]!];
  }
  it('renders gas giant / desert / ice with the right size and opacity', () => {
    for (const kind of ['gasgiant', 'desert', 'ice'] as const) {
      const buf = render(32, kind, 2, light);
      expect(buf.length).toBe(32 * 32 * 4);
      const o = (32 * 16 + 16) * 4;
      expect(buf[o + 3]).toBe(255); // center opaque
    }
  });
  it('desert reads warm (r > b), ice reads cool (b >= r)', () => {
    const d = centerRGB(render(32, 'desert', 2, light), 32);
    expect(d[0]).toBeGreaterThan(d[2]);
    const i = centerRGB(render(32, 'ice', 2, light), 32);
    expect(i[2]).toBeGreaterThanOrEqual(i[0]);
  });
  it('gas giant is banded (rows differ)', () => {
    const res = 48;
    const buf = render(res, 'gasgiant', 2, light);
    const rowAvg = (ry: number) => {
      let sum = 0,
        n = 0;
      for (let px = 0; px < res; px++) {
        const o = (ry * res + px) * 4;
        if (buf[o + 3]! > 0) {
          sum += buf[o]!;
          n++;
        }
      }
      return n ? sum / n : 0;
    };
    expect(Math.abs(rowAvg(18) - rowAvg(30))).toBeGreaterThan(4);
  });
});

describe('night-side city lights', () => {
  it('appear only on the shadowed side at tier >= 128, and never below it', () => {
    let litCountHigh = 0;
    let litCountLow = 0;
    for (let seed = 0; seed < 24; seed++) {
      const hi = render(128, 'planet', seed, lightRight, featuresForTier(128));
      const lo = render(32, 'planet', seed, lightRight, featuresForTier(32));
      for (let py = 0; py < 128; py++)
        for (let px = 0; px < 128; px++) {
          const o = (py * 128 + px) * 4;
          if (
            hi[o] === CITY_LIGHT[0] &&
            hi[o + 1] === CITY_LIGHT[1] &&
            hi[o + 2] === CITY_LIGHT[2] &&
            hi[o + 3] === 255
          ) {
            litCountHigh++;
            expect(px).toBeLessThan(64); // left half = night (light comes from +x)
          }
        }
      for (let i = 0; i < lo.length; i += 4) {
        if (lo[i] === CITY_LIGHT[0] && lo[i + 1] === CITY_LIGHT[1] && lo[i + 2] === CITY_LIGHT[2] && lo[i + 3] === 255)
          litCountLow++;
      }
    }
    expect(litCountHigh).toBeGreaterThan(0); // some lights across the seeds
    expect(litCountLow).toBe(0); // none at low tier
  });
});
