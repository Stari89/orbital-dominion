# Solar System Aesthetics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render the star, planet, and moons as procedurally-shaded full-color pixel-art spheres with star-facing lighting and a zoom-driven level-of-detail system.

**Architecture:** A pure, DOM-free shading module (`body-shading.ts`) computes RGBA pixel buffers for a body at a given resolution, light direction, and seed — fully unit-testable in Node. A thin Pixi layer (`body-texture.ts`) blits those buffers onto canvases, wraps them in nearest-neighbor textures, and caches them keyed by `(bodyId, tier, lightBucket, cloudBucket)`. `body-sprite.ts` picks an LOD tier from the body's on-screen diameter, swaps the sprite's texture, and falls back to a simple "blip" disc when tiny. `main.ts` feeds the star's position in each frame so lighting tracks the orbit.

**Tech Stack:** TypeScript (strict), Pixi.js v8 (`Sprite`, `Texture`, `CanvasSource`), Vitest 3 for tests.

---

## Conventions for this plan

- **Run a single client test:** `cd packages/client && npx vitest run tests/renderer/<file>.test.ts`
- **Typecheck the client:** `cd packages/client && npx tsc --noEmit`
- **Commit target:** straight to `master` (hobby project — no branch/PR needed). Commit after each task.
- All new pure code lives in `packages/client/src/renderer/body-shading.ts` and is imported by the Pixi layers. Tests live under `packages/client/tests/renderer/`.

## File structure

| File                                                    | Responsibility                                                                                                                                           |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/client/src/renderer/body-shading.ts` (new)    | Pure math: kind/tier selection, light direction, value-noise, color ramps, `renderBodyPixels` (RGBA buffer), cache-key helpers. No DOM.                  |
| `packages/client/src/renderer/body-texture.ts` (new)    | Pixi/DOM: blit pixel buffers to canvases, nearest-neighbor textures, per-`(body,tier)` cache with re-render on light/cloud bucket change, glow textures. |
| `packages/client/src/renderer/body-sprite.ts` (rewrite) | `BodyVisual` = glow + body `Sprite` + blip `Graphics` + label. `createBodyVisual` / `updateBodyVisual` pick LOD and drive the texture cache.             |
| `packages/client/src/main.ts` (modify)                  | Resolve the star body each frame, pass its position into `updateBodyVisual`; remove the green color-matrix tint so full-color sprites read true.         |
| `packages/client/tests/renderer/*.test.ts` (new)        | Unit tests for every pure function in `body-shading.ts`.                                                                                                 |

---

### Task 1: Geometry, body kind, and LOD tier selection

**Files:**

- Create: `packages/client/src/renderer/body-shading.ts`
- Test: `packages/client/tests/renderer/body-shading.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/renderer/body-shading.test.ts`:

```ts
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
    expect(selectTier(300, 'moon')).toBe(128); // moon cap
  });
  it('exposes per-kind caps', () => {
    expect(maxTier('planet')).toBe(256);
    expect(maxTier('moon')).toBe(128);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/client && npx vitest run tests/renderer/body-shading.test.ts`
Expected: FAIL — cannot resolve `../../src/renderer/body-shading`.

- [ ] **Step 3: Implement the helpers**

Create `packages/client/src/renderer/body-shading.ts`:

```ts
export type BodyKind = 'star' | 'planet' | 'moon';

/** Classify a body by mass (matches the existing massToColor thresholds). */
export function bodyKind(mass: number): BodyKind {
  if (mass >= 10000) return 'star';
  if (mass >= 100) return 'planet';
  return 'moon';
}

/** Visual world-space radius from mass (log scale, clamped). */
export function massToRadius(mass: number): number {
  return Math.max(3, Math.min(30, Math.log10(mass + 1) * 6));
}

/** Smallest power of two >= n (n >= 1). */
export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Below this on-screen diameter (px) a body is drawn as a simple blip. */
export const BLIP_MAX_DIAMETER = 10;

/** Highest sprite resolution for a body kind. */
export function maxTier(kind: BodyKind): number {
  return kind === 'moon' ? 128 : 256;
}

/**
 * Choose a sprite resolution from the body's on-screen pixel diameter.
 * Returns 0 to mean "blip" (too small for a shaded sphere).
 */
export function selectTier(diameter: number, kind: BodyKind): number {
  if (diameter < BLIP_MAX_DIAMETER) return 0;
  const t = nextPow2(Math.ceil(diameter));
  return Math.max(16, Math.min(maxTier(kind), t));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd packages/client && npx vitest run tests/renderer/body-shading.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/renderer/body-shading.ts packages/client/tests/renderer/body-shading.test.ts
git commit -m "feat(client): body kind + LOD tier selection helpers"
```

---

### Task 2: Light direction and texture-cache keys

**Files:**

- Modify: `packages/client/src/renderer/body-shading.ts`
- Test: `packages/client/tests/renderer/light.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/renderer/light.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  lightDirection,
  lightBucket,
  cloudBucket,
  bodyTextureKey,
  LIGHT_BUCKETS,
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/client && npx vitest run tests/renderer/light.test.ts`
Expected: FAIL — exports not found.

- [ ] **Step 3: Implement**

Append to `packages/client/src/renderer/body-shading.ts`:

```ts
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Direction from a body toward the star, in the rasterizer's image space
 * (screen +y is DOWN, opposite world +y). A small +z keeps the lit limb
 * from being a razor edge. Returns a unit vector.
 */
export function lightDirection(starX: number, starY: number, bodyX: number, bodyY: number): Vec3 {
  let lx = starX - bodyX;
  let ly = bodyY - starY; // flip world-y (up) to image-y (down)
  const len = Math.hypot(lx, ly) || 1;
  lx /= len;
  ly /= len;
  const z = 0.25;
  const m = Math.hypot(lx, ly, z);
  return { x: lx / m, y: ly / m, z: z / m };
}

/** Number of quantized light-angle buckets used for texture caching. */
export const LIGHT_BUCKETS = 64;

/** Quantize a light direction's in-plane angle to a cache bucket. */
export function lightBucket(light: Vec3): number {
  const norm = (Math.atan2(light.y, light.x) + Math.PI) / (2 * Math.PI); // 0..1
  return Math.floor(norm * LIGHT_BUCKETS) % LIGHT_BUCKETS;
}

/** Quantize a cloud phase (any real) into [0, steps). */
export function cloudBucket(cloudPhase: number, steps = 64): number {
  const f = cloudPhase - Math.floor(cloudPhase);
  return Math.floor(f * steps) % steps;
}

/** Composite cache key for a body texture. */
export function bodyTextureKey(bodyId: number, tier: number, lb: number, cb: number): string {
  return `${bodyId}:${tier}:${lb}:${cb}`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd packages/client && npx vitest run tests/renderer/light.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/renderer/body-shading.ts packages/client/tests/renderer/light.test.ts
git commit -m "feat(client): star-facing light direction + texture cache keys"
```

---

### Task 3: Seeded value noise

**Files:**

- Modify: `packages/client/src/renderer/body-shading.ts`
- Test: `packages/client/tests/renderer/noise.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/renderer/noise.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/client && npx vitest run tests/renderer/noise.test.ts`
Expected: FAIL — `hash2`/`valueNoise` not exported.

- [ ] **Step 3: Implement**

Append to `packages/client/src/renderer/body-shading.ts`:

```ts
/** Deterministic hash in [0,1) from two coords + a seed. */
export function hash2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 53.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smoothed value noise in [0,1] from grid-interpolated hashes. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x),
    yi = Math.floor(y);
  const xf = x - xi,
    yf = y - yi;
  const tl = hash2(xi, yi, seed),
    tr = hash2(xi + 1, yi, seed);
  const bl = hash2(xi, yi + 1, seed),
    br = hash2(xi + 1, yi + 1, seed);
  const u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  return lerp(lerp(tl, tr, u), lerp(bl, br, u), v);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd packages/client && npx vitest run tests/renderer/noise.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/renderer/body-shading.ts packages/client/tests/renderer/noise.test.ts
git commit -m "feat(client): seeded value noise for body surfaces"
```

---

### Task 4: The pixel rasterizer (shading + surface features)

This is the core. `renderBodyPixels` returns an `RGBA` `Uint8ClampedArray` of length `res*res*4`, transparent outside the disc. It handles star (radial self-lit), planet (ocean/land + caps/atmosphere/clouds/city-lights), and moon (grey + craters). Surface features are gated by a `features` flag set, derived from the tier via `featuresForTier`.

**Files:**

- Modify: `packages/client/src/renderer/body-shading.ts`
- Test: `packages/client/tests/renderer/raster.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/renderer/raster.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { renderBodyPixels, featuresForTier, lightDirection, CITY_LIGHT } from '../../src/renderer/body-shading';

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
    const buf = renderBodyPixels({ res: 32, kind: 'planet', seed: 1, light: lightRight });
    expect(buf.length).toBe(32 * 32 * 4);
  });
  it('is transparent in the corner, opaque at the center', () => {
    const buf = renderBodyPixels({ res: 32, kind: 'planet', seed: 1, light: lightRight });
    expect(alphaAt(buf, 32, 0, 0)).toBe(0);
    expect(alphaAt(buf, 32, 16, 16)).toBe(255);
  });
  it('is deterministic for identical inputs', () => {
    const a = renderBodyPixels({ res: 32, kind: 'planet', seed: 5, light: lightRight });
    const b = renderBodyPixels({ res: 32, kind: 'planet', seed: 5, light: lightRight });
    expect(a).toEqual(b);
  });
  it('lights the star-facing hemisphere brighter', () => {
    const buf = renderBodyPixels({ res: 64, kind: 'planet', seed: 3, light: lightRight });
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

describe('night-side city lights', () => {
  it('appear only on the shadowed side at tier >= 128, and never below it', () => {
    let litCountHigh = 0;
    let litCountLow = 0;
    for (let seed = 0; seed < 24; seed++) {
      const hi = renderBodyPixels({
        res: 128,
        kind: 'planet',
        seed,
        light: lightRight,
        features: featuresForTier(128),
      });
      const lo = renderBodyPixels({ res: 32, kind: 'planet', seed, light: lightRight, features: featuresForTier(32) });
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/client && npx vitest run tests/renderer/raster.test.ts`
Expected: FAIL — `renderBodyPixels` / `featuresForTier` / `CITY_LIGHT` not exported.

- [ ] **Step 3: Implement**

Append to `packages/client/src/renderer/body-shading.ts`:

```ts
type Rgb = [number, number, number];

/** Color ramps, dark -> light (5 stops each). */
export const RAMPS = {
  ocean: ['#08203c', '#0e3a66', '#1a5e9c', '#2f88c6', '#6fb6e6'],
  land: ['#143f20', '#236a30', '#3f9a3c', '#73c452', '#aee27e'],
  moon: ['#2a2d31', '#4c5054', '#74787c', '#9aa0a4', '#cdd2d6'],
  star: ['#7a2a00', '#c25400', '#ff8c10', '#ffc23a', '#fff0b0'],
} as const;

/** Polar ice (caps), atmosphere rim, cloud, and night-side city-light colors. */
export const ICE: Rgb = [220, 235, 245];
export const ATMO: Rgb = [150, 210, 255];
export const CLOUD: Rgb = [235, 240, 245];
export const CITY_LIGHT: Rgb = [255, 216, 107];

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const RAMP_RGB: Record<keyof typeof RAMPS, Rgb[]> = {
  ocean: RAMPS.ocean.map(hexToRgb),
  land: RAMPS.land.map(hexToRgb),
  moon: RAMPS.moon.map(hexToRgb),
  star: RAMPS.star.map(hexToRgb),
};
function rampColor(name: keyof typeof RAMPS, idx: number): Rgb {
  const ramp = RAMP_RGB[name];
  const i = idx < 0 ? 0 : idx > ramp.length - 1 ? ramp.length - 1 : idx;
  return ramp[i]!;
}
function quantize(b: number, n: number): number {
  const k = Math.floor(b * n);
  return k < 0 ? 0 : k > n - 1 ? n - 1 : k;
}
function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export interface SurfaceFeatures {
  caps: boolean;
  atmosphere: boolean;
  clouds: boolean;
  cityLights: boolean;
}

/** Which surface features are visible at a given sprite tier. */
export function featuresForTier(tier: number): SurfaceFeatures {
  return {
    caps: tier >= 64,
    atmosphere: tier >= 64,
    clouds: tier >= 64,
    cityLights: tier >= 128,
  };
}

const NO_FEATURES: SurfaceFeatures = { caps: false, atmosphere: false, clouds: false, cityLights: false };

export interface RenderOptions {
  res: number;
  kind: BodyKind;
  seed: number;
  light: Vec3; // image-space unit vector (ignored for stars)
  features?: SurfaceFeatures;
  cloudPhase?: number; // drift offset for the cloud layer (default 0 = static)
}

/**
 * Rasterize a body to an RGBA buffer (length res*res*4). Transparent outside
 * the disc. Pure: identical inputs always yield identical output.
 */
export function renderBodyPixels(opts: RenderOptions): Uint8ClampedArray {
  const { res, kind, seed, light } = opts;
  const features = opts.features ?? NO_FEATURES;
  const cloudPhase = opts.cloudPhase ?? 0;
  const out = new Uint8ClampedArray(res * res * 4);
  const c = (res - 1) / 2;
  const r = res / 2 - 0.5;
  const f1 = res * 0.19,
    f2 = res * 0.092;

  for (let py = 0; py < res; py++) {
    for (let px = 0; px < res; px++) {
      const dx = (px - c) / r,
        dy = (py - c) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const dz = Math.sqrt(1 - d2);
      let rgb: Rgb;

      if (kind === 'star') {
        const br = 1 - Math.sqrt(d2);
        const nn = valueNoise(px / (res * 0.115) + seed, py / (res * 0.115) + seed, seed);
        rgb = rampColor('star', quantize(br * 0.9 + nn * 0.15, 5));
      } else {
        const rawLam = dx * light.x + dy * light.y + dz * light.z;
        const lam = rawLam < 0 ? 0 : rawLam;
        const b = Math.pow(lam, 0.85);
        const shade = quantize(b, 5);
        const nz =
          valueNoise(px / f1 + seed * 3.7, py / f1 + seed * 1.3, seed) * 0.65 +
          valueNoise(px / f2 + seed, py / f2, seed) * 0.35;

        if (kind === 'planet') {
          const land = nz > 0.52;
          let idx = shade;
          if (b > 0.92 && !land) idx = 4;
          rgb = rampColor(land ? 'land' : 'ocean', idx);

          // polar ice caps (by latitude)
          if (features.caps && Math.abs(dy) > 0.72) {
            rgb = mix(rgb, ICE, 0.6 * b + 0.2);
          }
          // atmosphere rim on the lit limb
          if (features.atmosphere && d2 > 0.86 && rawLam > 0.15) {
            rgb = mix(rgb, ATMO, 0.5);
          }
          // cloud layer (only on the lit side, scaled by brightness)
          if (features.clouds && rawLam > 0) {
            const cloud = valueNoise(px / (res * 0.14) + cloudPhase, py / (res * 0.14), seed + 99);
            if (cloud > 0.62) rgb = mix(rgb, CLOUD, Math.min(0.7, (cloud - 0.62) * 3) * b);
          }
          // night-side city lights on land
          if (features.cityLights && rawLam < -0.05 && land && hash2(px, py, seed + 7) > 0.93) {
            rgb = CITY_LIGHT;
          }
        } else {
          // moon: grey ramp with darker craters
          let idx = shade;
          if (nz > 0.78) idx = Math.max(0, idx - 2);
          rgb = rampColor('moon', idx);
        }
      }

      const o = (py * res + px) * 4;
      out[o] = rgb[0];
      out[o + 1] = rgb[1];
      out[o + 2] = rgb[2];
      out[o + 3] = 255;
    }
  }
  return out;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd packages/client && npx vitest run tests/renderer/raster.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Run the full body-shading test suite**

Run: `cd packages/client && npx vitest run tests/renderer/`
Expected: PASS (all four files green).

- [ ] **Step 6: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/renderer/body-shading.ts packages/client/tests/renderer/raster.test.ts
git commit -m "feat(client): procedural body rasterizer with shading + surface detail"
```

---

### Task 5: Pixi texture cache and glow textures

`body-texture.ts` is the DOM/Pixi boundary. There is one cache entry per `(bodyId, tier)`, each owning its own canvas + `CanvasSource` + `Texture`. The entry re-rasterizes only when the quantized light/cloud bucket changes (the `lastKey` check), so a slowly-orbiting body re-renders rarely. Glow textures are smooth radial gradients cached per color.

Verification is by typecheck here and by the end-to-end visual smoke in Task 7 (Pixi objects need a real browser/WebGL context, so they are not unit-tested).

**Files:**

- Create: `packages/client/src/renderer/body-texture.ts`

- [ ] **Step 1: Implement `body-texture.ts`**

Create `packages/client/src/renderer/body-texture.ts`:

```ts
import { Texture, CanvasSource } from 'pixi.js';
import type { BodyKind, Vec3 } from './body-shading';
import { renderBodyPixels, featuresForTier, lightBucket, cloudBucket, bodyTextureKey } from './body-shading';

interface Entry {
  canvas: HTMLCanvasElement;
  source: CanvasSource;
  texture: Texture;
  lastKey: string;
}

/**
 * Caches one texture per (bodyId, tier). Re-rasterizes in place only when the
 * light/cloud bucket changes. Each entry owns its own canvas so cached textures
 * never alias each other.
 */
export class BodyTextureCache {
  private entries = new Map<string, Entry>();

  get(bodyId: number, kind: BodyKind, seed: number, tier: number, light: Vec3, cloudPhase: number): Texture {
    const ek = `${bodyId}:${tier}`;
    let e = this.entries.get(ek);
    if (!e) {
      const canvas = document.createElement('canvas');
      canvas.width = tier;
      canvas.height = tier;
      const source = new CanvasSource({ resource: canvas });
      source.scaleMode = 'nearest';
      e = { canvas, source, texture: new Texture({ source }), lastKey: '' };
      this.entries.set(ek, e);
    }

    const key = bodyTextureKey(bodyId, tier, lightBucket(light), cloudBucket(cloudPhase));
    if (e.lastKey !== key) {
      const pixels = renderBodyPixels({
        res: tier,
        kind,
        seed,
        light,
        features: featuresForTier(tier),
        cloudPhase,
      });
      const ctx = e.canvas.getContext('2d')!;
      ctx.putImageData(new ImageData(pixels, tier, tier), 0, 0);
      e.source.update();
      e.lastKey = key;
    }
    return e.texture;
  }
}

const glowTextures = new Map<number, Texture>();

/** A soft radial-gradient glow texture for the given RGB color (smooth, cached). */
export function getGlowTexture(color: number): Texture {
  const hit = glowTextures.get(color);
  if (hit) return hit;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const r = size / 2;
  const cr = (color >> 16) & 255,
    cg = (color >> 8) & 255,
    cb = color & 255;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${cr},${cg},${cb},0.55)`);
  g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new Texture({ source: new CanvasSource({ resource: canvas }) });
  glowTextures.set(color, texture);
  return texture;
}
```

- [ ] **Step 2: Typecheck**

Run: `cd packages/client && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/renderer/body-texture.ts
git commit -m "feat(client): Pixi texture cache + glow textures for bodies"
```

---

### Task 6: Rewrite `body-sprite.ts` for LOD sprites + blip

`BodyVisual` becomes a container holding a glow sprite, the body sprite, a blip graphic, and the label. `updateBodyVisual` computes the on-screen diameter, selects the tier, and either shows the blip (tier 0) or swaps in the cached texture and sizes the sprite. Star bodies use a fixed light so they cache to a single texture per tier.

**Files:**

- Rewrite: `packages/client/src/renderer/body-sprite.ts`

- [ ] **Step 1: Replace the file contents**

Overwrite `packages/client/src/renderer/body-sprite.ts`:

```ts
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS, FONTS } from '../style/theme';
import type { BodyKind, Vec3 } from './body-shading';
import { bodyKind, massToRadius, selectTier, lightDirection } from './body-shading';
import { BodyTextureCache, getGlowTexture } from './body-texture';

export interface BodyVisual {
  container: Container;
  glow: Sprite;
  sprite: Sprite;
  blip: Graphics;
  label: Text;
  worldX: number;
  worldY: number;
  seed: number; // == body id; seeds the surface
  mass: number;
  kind: BodyKind;
  worldRadius: number;
}

const cache = new BodyTextureCache();
const STAR_LIGHT: Vec3 = { x: 1, y: 0, z: 0 }; // stars are self-lit; any constant works

function kindColor(kind: BodyKind): number {
  if (kind === 'star') return COLORS.star;
  if (kind === 'planet') return COLORS.planet;
  return COLORS.moon;
}

/** Create a visual for a celestial body. The texture is assigned on first update. */
export function createBodyVisual(id: number, mass: number, name?: string): BodyVisual {
  const container = new Container();
  const kind = bodyKind(mass);
  const color = kindColor(kind);

  const glow = new Sprite(getGlowTexture(color));
  glow.anchor.set(0.5);
  glow.alpha = 0.5;
  glow.visible = false;

  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  sprite.visible = false;

  const blip = new Graphics();
  blip.circle(0, 0, 3).fill({ color });
  blip.visible = false;

  const label = new Text({
    text: name ?? `B${id}`,
    style: { fontFamily: FONTS.mono, fontSize: FONTS.size, fill: COLORS.textDim },
  });
  label.anchor.set(0.5, 0);

  container.addChild(glow, sprite, blip, label);

  return {
    container,
    glow,
    sprite,
    blip,
    label,
    worldX: 0,
    worldY: 0,
    seed: id,
    mass,
    kind,
    worldRadius: massToRadius(mass),
  };
}

/**
 * Update a body's position and level-of-detail.
 * @param starX/@param starY world position of the dominant star (light source).
 */
export function updateBodyVisual(
  vis: BodyVisual,
  worldX: number,
  worldY: number,
  starX: number,
  starY: number,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  vis.worldX = worldX;
  vis.worldY = worldY;
  const pos = worldToScreen(camera, worldX, worldY, screenW, screenH);
  vis.container.x = pos.sx;
  vis.container.y = pos.sy;

  const margin = 50;
  vis.container.visible =
    pos.sx > -margin && pos.sx < screenW + margin && pos.sy > -margin && pos.sy < screenH + margin;

  const diameter = 2 * vis.worldRadius * camera.zoom;
  const tier = selectTier(diameter, vis.kind);

  if (tier === 0) {
    vis.blip.visible = true;
    vis.sprite.visible = false;
    vis.glow.visible = false;
    vis.label.y = 6;
    return;
  }

  const light = vis.kind === 'star' ? STAR_LIGHT : lightDirection(starX, starY, worldX, worldY);
  vis.sprite.texture = cache.get(vis.seed, vis.kind, vis.seed, tier, light, 0);
  vis.sprite.width = diameter;
  vis.sprite.height = diameter;
  vis.sprite.visible = true;

  vis.glow.width = diameter * 1.9;
  vis.glow.height = diameter * 1.9;
  vis.glow.visible = true;

  vis.blip.visible = false;
  vis.label.y = diameter / 2 + 4;
}
```

- [ ] **Step 2: Typecheck**

Run: `cd packages/client && npx tsc --noEmit`
Expected: errors only in `main.ts` (it still calls `updateBodyVisual` with the old 6-arg signature). That is fixed in Task 7. `body-sprite.ts` itself must be error-free.

- [ ] **Step 3: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/renderer/body-sprite.ts
git commit -m "feat(client): LOD body sprites with blip fallback and glow"
```

---

### Task 7: Wire the star light into `main.ts`, drop the green tint, visual smoke

`updateBodyVisual` now needs the star's position. Resolve the most-massive body each frame and pass its interpolated position. Also remove the `applyBloom` green color-matrix tint so the full-color sprites render with true colors.

**Files:**

- Modify: `packages/client/src/main.ts`

- [ ] **Step 1: Remove the green tint**

In `packages/client/src/main.ts`, delete `applyBloom` from the renderer import on line ~13 and remove the `applyBloom(worldContainer);` call (~line 43). The import block becomes:

```ts
import {
  createCamera,
  createGrid,
  updateGrid,
  createBodyVisual,
  updateBodyVisual,
  createParticleVisual,
  updateParticleVisual,
  setParticleSelected,
  createInterpolationState,
  pushSnapshot,
  setAlpha,
  getBodyPosition,
  getParticlePosition,
  screenToWorld,
} from './renderer';
```

And the grid setup becomes (no `applyBloom`):

```ts
const grid = createGrid();
worldContainer.addChild(grid);
```

- [ ] **Step 2: Add a star-index helper**

In `packages/client/src/main.ts`, add this helper above `boot()`:

```ts
function findStarIndex(sim: SimState): number {
  let best = 0;
  let bestMass = -Infinity;
  for (let i = 0; i < sim.bodies.count; i++) {
    const m = sim.bodies.mass[i]!;
    if (m > bestMass) {
      bestMass = m;
      best = i;
    }
  }
  return best;
}
```

- [ ] **Step 3: Pass the star position into `updateBodyVisual`**

In the body-update loop inside `app.ticker.add(...)`, replace the existing loop:

```ts
for (let i = 0; i < currentState.sim.bodies.count; i++) {
  const pos = getBodyPosition(interp, i);
  updateBodyVisual(bodyVisuals[i]!, pos.x, pos.y, camera, screenW, screenH);
}
```

with:

```ts
const starIndex = findStarIndex(currentState.sim);
const starPos = getBodyPosition(interp, starIndex);
for (let i = 0; i < currentState.sim.bodies.count; i++) {
  const pos = getBodyPosition(interp, i);
  updateBodyVisual(bodyVisuals[i]!, pos.x, pos.y, starPos.x, starPos.y, camera, screenW, screenH);
}
```

- [ ] **Step 4: Typecheck the whole client**

Run: `cd packages/client && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Run the full client test suite**

Run: `cd packages/client && npx vitest run`
Expected: PASS (renderer + network tests).

- [ ] **Step 6: Visual smoke — launch and observe**

Start the server and client (see the run procedure in memory / `CLAUDE.md`):

```bash
cd "D:/development/the-game" && bun packages/server/src/main.ts   # background
npm --prefix packages/client run dev                              # background
```

Open `http://localhost:3000` (or drive with Playwright) and confirm at the default zoom (≈5):

- The planet is a **full-color pixel sphere** with visible continents (not a flat disc), its **lit hemisphere faces Sol**, and the moon is a small cratered grey sphere.
- Colors are true (no global green wash).

Then verify LOD:

- **Zoom out** (scroll down) until bodies shrink — they should collapse to small **blips** (solid dots), not blurry circles.
- **Zoom in** (scroll up) on the planet — pixels get chunky and **night-side city lights / polar caps** become visible.

> Note: the client has a separate, pre-existing crash (`updateParticleVisual` on changing particle count) that can freeze the loop once combat projectiles spawn. It does not involve body rendering. If the view freezes, reload and capture observations promptly after connect, or pause the sim (Space) right after loading. Fixing that crash is out of scope for this plan.

- [ ] **Step 7: Commit**

```bash
cd "D:/development/the-game"
git add packages/client/src/main.ts
git commit -m "feat(client): drive body lighting from the star + drop green tint"
```

---

## Self-review

**Spec coverage:**

- Full-color pixel art, no scanlines → Task 4 ramps + Task 6 nearest-neighbor sprites; green tint removed in Task 7. ✓
- Hard 5-band shading → `quantize(b, 5)` in Task 4. ✓
- Direction-aware lighting `normalize(starPos − bodyPos)`, screen-Y flip → Task 2 `lightDirection` + Task 7 wiring. ✓
- Star self-lit, planet ocean/land, moon craters → Task 4 branches. ✓
- LOD by on-screen diameter, blip <10px, tiers 16/32/64/128/256, moon cap 128, chunky upscale past top tier → Task 1 `selectTier` + Task 6 (sprite sized to `diameter` while texture caps at tier). ✓
- Progressive detail: caps/atmosphere/clouds ≥64, city lights ≥128 → Task 4 `featuresForTier` + overlays. ✓
- Caching keyed by (bodyId, tier, light bucket, cloud bucket), re-render on bucket change → Task 5 `BodyTextureCache`. ✓
- Per-body glow + starfield → Task 5 `getGlowTexture` + Task 6; starfield already exists in the client. ✓
- Seeding cosmetic-stable per body → seed = body id throughout. ✓
- Out of scope (units, particle crash, zoom limits) → respected; particle crash called out in Task 7 smoke. ✓

**Cloud rotation:** the spec mentioned tick-derived cloud drift; this plan ships **static clouds** (`cloudPhase = 0`) to keep the render loop simple — `renderBodyPixels` and the cache already accept a `cloudPhase`, so animating later is a one-line change in `updateBodyVisual` (pass a tick-derived value). Flagged for the user.

**Placeholder scan:** none — every code step is complete.

**Type consistency:** `BodyKind`, `Vec3`, `selectTier`, `lightDirection`, `renderBodyPixels`, `featuresForTier`, `BodyTextureCache.get(bodyId, kind, seed, tier, light, cloudPhase)`, and the new `updateBodyVisual(vis, worldX, worldY, starX, starY, camera, screenW, screenH)` signature are consistent across tasks and call sites.
