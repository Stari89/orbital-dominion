# Entity Viewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone browser tool (`@orbital-dominion/viewer`) where artists/testers spawn a single celestial body and live-tweak its rendering parameters, by first extracting the renderer into a shared `@orbital-dominion/render` package and making it parameter-driven.

**Architecture:** Extract `client/src/renderer/*` into a new `@orbital-dominion/render` workspace package. Rewrite `renderBodyPixels` to take a discriminated-union `BodyParams` (5 render-kinds: star/terrestrial/rocky/gasgiant/comet) instead of deriving look from a kind enum; a `defaultParamsForPreset` factory reproduces today's look (8 presets) so the game is pixel-identical. Then a new Vite app imports `@orbital-dominion/render` + `@orbital-dominion/shared` and runs an in-browser single-entity scene with a DOM inspector panel.

**Tech Stack:** TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Pixi.js v8, Vite, Vitest, npm workspaces with TS project references.

**Source of truth:** `docs/superpowers/specs/2026-06-09-entity-viewer-design.md`.

**Conventions to honor throughout:**

- No classes for components; pure functions + typed data. No `Math.random()` in the rasterizer.
- Each dir has an `index.ts` barrel. Files kebab-case, types PascalCase, functions camelCase.
- Commit after every task. Branch is `feature/entity-viewer` (already created). Never merge to master.
- Verify with `npm run typecheck`, `npm run test`, `npm run lint` from repo root.

---

## File Structure

**Phase 1 — extract `@orbital-dominion/render`:**

- Create `packages/render/package.json`, `packages/render/tsconfig.json`, `packages/render/src/index.ts`
- Move (git mv) `packages/client/src/renderer/*.ts` → `packages/render/src/*.ts`
- Move `packages/client/tests/renderer/*` → `packages/render/tests/*`
- Modify `packages/client/src/main.ts` (import from `@orbital-dominion/render`), `packages/client/package.json` (dep), `packages/client/tsconfig.json` (reference), `packages/client/vite.config.ts` (alias)
- Modify root `package.json` (typecheck command)

**Phase 2 — parameterize the renderer (all in `packages/render/src`):**

- Create `body-params.ts` (the `BodyParams` union + `BodyParamsBase` + variants)
- Create `presets.ts` (`Preset` type, `defaultParamsForPreset`)
- Modify `body-shading.ts` (`renderBodyPixels` now takes `BodyParams`; constants become defaults)
- Modify `body-texture.ts` (cache key includes a params-version), `body-sprite.ts` (carries `BodyParams`)
- Create `packages/render/tests/regression.test.ts`

**Phase 3 — new kinds (in `packages/render/src`):**

- Modify `body-shading.ts` (silhouette via `lumpiness`; `comet` render-kind branch)
- Modify `presets.ts` (add `asteroid`, `comet` presets)

**Phase 4 — `@orbital-dominion/viewer`:**

- Create `packages/viewer/{package.json,tsconfig.json,vite.config.ts,index.html}`
- Create `packages/viewer/src/{main.ts,scene.ts,params-store.ts,panel.ts,controls.ts}`
- Create `packages/viewer/tests/params-store.test.ts`
- Modify root `package.json` (typecheck includes viewer)

---

# Phase 1 — Extract `@orbital-dominion/render`

> Pure mechanical move. Zero behavior change. The game must look and run identically afterward.

### Task 1: Scaffold the `@orbital-dominion/render` package

**Files:**

- Create: `packages/render/package.json`
- Create: `packages/render/tsconfig.json`

- [ ] **Step 1: Create `packages/render/package.json`**

```json
{
  "name": "@orbital-dominion/render",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "pixi.js": "^8.6.0",
    "@orbital-dominion/shared": "*"
  },
  "devDependencies": {
    "typescript": "^5.8.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: Create `packages/render/tsconfig.json`** (mirrors client tsconfig — needs DOM libs because the renderer uses canvas/ImageData)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "composite": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"],
  "references": [{ "path": "../shared" }]
}
```

- [ ] **Step 3: Install so the workspace symlink is created**

Run: `npm install`
Expected: completes without error; `node_modules/@orbital-dominion/render` symlink exists.

- [ ] **Step 4: Commit**

```bash
git add packages/render/package.json packages/render/tsconfig.json package-lock.json
git commit -m "chore: scaffold @orbital-dominion/render package"
```

---

### Task 2: Move the renderer files into `@orbital-dominion/render`

**Files:**

- Move: `packages/client/src/renderer/{body-shading,body-texture,body-sprite,camera,grid,interpolation,particle-sprite,index}.ts` → `packages/render/src/`
- Move: `packages/client/tests/renderer/*` → `packages/render/tests/`
- Modify: `packages/client/src/main.ts`, `packages/client/package.json`, `packages/client/tsconfig.json`, `packages/client/vite.config.ts`
- Modify: root `package.json`

- [ ] **Step 1: Move the renderer source files (preserve history)**

```bash
git mv packages/client/src/renderer/body-shading.ts packages/render/src/body-shading.ts
git mv packages/client/src/renderer/body-texture.ts packages/render/src/body-texture.ts
git mv packages/client/src/renderer/body-sprite.ts packages/render/src/body-sprite.ts
git mv packages/client/src/renderer/camera.ts packages/render/src/camera.ts
git mv packages/client/src/renderer/grid.ts packages/render/src/grid.ts
git mv packages/client/src/renderer/interpolation.ts packages/render/src/interpolation.ts
git mv packages/client/src/renderer/particle-sprite.ts packages/render/src/particle-sprite.ts
git mv packages/client/src/renderer/index.ts packages/render/src/index.ts
```

- [ ] **Step 2: Move the renderer tests**

```bash
git mv packages/client/tests/renderer/body-shading.test.ts packages/render/tests/body-shading.test.ts
```

(If other files exist under `packages/client/tests/renderer/`, move them too. Then remove the now-empty `packages/client/tests/renderer/` and `packages/client/src/renderer/` dirs if git left them.)

- [ ] **Step 3: Fix the moved test's import paths**

In `packages/render/tests/body-shading.test.ts`, the import changes from `../../src/renderer/body-shading` to `../src/body-shading`:

```ts
import { bodyKind, bodyKindFromId, massToRadius, maxTier, nextPow2, selectTier } from '../src/body-shading';
```

- [ ] **Step 4: Point the client at the new package — `packages/client/package.json`**

Add `@orbital-dominion/render` to dependencies:

```json
  "dependencies": {
    "pixi.js": "^8.6.0",
    "@orbital-dominion/shared": "*",
    "@orbital-dominion/render": "*"
  },
```

- [ ] **Step 5: Add the Vite alias — `packages/client/vite.config.ts`**

```ts
import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@orbital-dominion/shared': resolve(__dirname, '../shared/src'),
      '@orbital-dominion/render': resolve(__dirname, '../render/src'),
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
```

- [ ] **Step 6: Add the TS project reference — `packages/client/tsconfig.json`**

```json
  "references": [{ "path": "../shared" }, { "path": "../render" }]
```

- [ ] **Step 7: Update client imports — `packages/client/src/main.ts`**

Change the two renderer imports (lines ~8–25) from `./renderer` to `@orbital-dominion/render`:

```ts
import type { BodyVisual, InterpolationState, ParticleVisual } from '@orbital-dominion/render';
import {
  bodyKindFromId,
  createBodyVisual,
  createCamera,
  createGrid,
  createInterpolationState,
  createParticleVisual,
  getBodyPosition,
  getParticlePosition,
  pushSnapshot,
  screenToWorld,
  setAlpha,
  setParticleSelected,
  updateBodyVisual,
  updateGrid,
  updateParticleVisual,
} from '@orbital-dominion/render';
```

Then search the rest of the client for any other `./renderer` import and repoint it:

Run: `grep -rn "from './renderer'\|from '\.\./renderer'\|renderer/" packages/client/src`
Expected: no remaining matches after fixes.

- [ ] **Step 8: Add render to the root typecheck — root `package.json`**

```json
    "typecheck": "tsc -b packages/server packages/client",
```

No change needed here yet — `tsc -b packages/client` transitively builds `../render` via the new reference. (Viewer is added in Phase 4.)

- [ ] **Step 9: Run install, typecheck, and tests**

Run: `npm install && npm run typecheck && npm run test`
Expected: typecheck passes; the moved `body-shading.test.ts` runs green from its new location; no client test references a missing `./renderer`.

- [ ] **Step 10: Run the game and confirm it is visually unchanged**

Run the server and client (see CLAUDE.md), open `http://localhost:3000`, confirm the system renders exactly as before (planet + moons + grid + HUD).

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "refactor: extract renderer into @orbital-dominion/render package"
```

---

# Phase 2 — Parameterize the renderer

> Introduce `BodyParams` (discriminated union) and `defaultParamsForPreset`, then rewrite `renderBodyPixels` to read only from params. A regression test locks the game's look.

### Task 3: Capture a regression baseline of the CURRENT renderer

> Do this BEFORE refactoring so we have a golden master of today's pixels.

**Files:**

- Create: `packages/render/tests/regression.test.ts`

- [ ] **Step 1: Write the baseline test against the current (old-signature) `renderBodyPixels`**

```ts
import { describe, expect, it } from 'vitest';

import type { BodyKind } from '../src/body-shading';
import { featuresForTier, renderBodyPixels } from '../src/body-shading';

// Deterministic FNV-1a hash over the RGBA buffer — tiny, stable, good enough to detect any pixel change.
function hashPixels(px: Uint8ClampedArray): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < px.length; i++) {
    h ^= px[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const TIER = 128;
const LIGHT = { x: 0.6, y: -0.3, z: 0.74 }; // fixed, normalized-ish baseline light
const SEED = 5;
const KINDS: BodyKind[] = ['star', 'planet', 'gasgiant', 'desert', 'ice', 'moon'];

// EXPECTED is filled in Step 2 from the first run of the CURRENT code.
const EXPECTED: Record<string, string> = {};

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
      // eslint-disable-next-line no-console
      console.log(`BASELINE ${kind} = ${h}`);
      expect(h).toBe(EXPECTED[kind]);
    });
  }
});
```

- [ ] **Step 2: Run it to capture the baseline hashes**

Run: `cd packages/render && npx vitest run tests/regression.test.ts`
Expected: FAILS (EXPECTED is empty), printing `BASELINE star = …`, `BASELINE planet = …`, etc. Copy each printed hash into the `EXPECTED` object:

```ts
const EXPECTED: Record<string, string> = {
  star: '<paste>',
  planet: '<paste>',
  gasgiant: '<paste>',
  desert: '<paste>',
  ice: '<paste>',
  moon: '<paste>',
};
```

- [ ] **Step 3: Re-run to confirm green**

Run: `cd packages/render && npx vitest run tests/regression.test.ts`
Expected: PASS (6 tests). These hashes are now the golden master of today's look.

- [ ] **Step 4: Commit**

```bash
git add packages/render/tests/regression.test.ts
git commit -m "test: lock renderer output with regression baseline hashes"
```

---

### Task 4: Define the `BodyParams` discriminated union

**Files:**

- Create: `packages/render/src/body-params.ts`
- Modify: `packages/render/src/index.ts` (export it)

- [ ] **Step 1: Create `packages/render/src/body-params.ts`**

```ts
import type { Vec3 } from './body-shading';

export type Rgb = [number, number, number];

/** The five real render paths. */
export type RenderKind = 'star' | 'terrestrial' | 'rocky' | 'gasgiant' | 'comet';

/** Fields shared by every body, regardless of render-kind. */
export interface BodyParamsBase {
  seed: number;
  radius: number;
  light: Vec3;
  shading: { terminatorWidth: number; shadeBands: number; ambient: number };
  glow: { color: Rgb; intensity: number };
}

export interface StarParams extends BodyParamsBase {
  kind: 'star';
  corona: Rgb[];
  luminosity: number;
}
export interface TerrestrialParams extends BodyParamsBase {
  kind: 'terrestrial';
  oceanRamp: Rgb[];
  landRamp: Rgb[];
  landThreshold: number;
  noiseScale: number;
  clouds: boolean;
  cloudDrift: number;
  cityLights: boolean;
}
export interface RockyParams extends BodyParamsBase {
  kind: 'rocky';
  ramp: Rgb[];
  noiseScale: number;
  craters: boolean;
  highlands: boolean;
  lumpiness: number;
}
export interface GasGiantParams extends BodyParamsBase {
  kind: 'gasgiant';
  ramp: Rgb[];
  bandScale: number;
}
export interface CometParams extends BodyParamsBase {
  kind: 'comet';
  iceRamp: Rgb[];
  lumpiness: number;
}

export type BodyParams = StarParams | TerrestrialParams | RockyParams | GasGiantParams | CometParams;
```

- [ ] **Step 2: Export from the barrel — append to `packages/render/src/index.ts`**

```ts
export type {
  BodyParams,
  BodyParamsBase,
  CometParams,
  GasGiantParams,
  RenderKind,
  Rgb,
  RockyParams,
  StarParams,
  TerrestrialParams,
} from './body-params';
```

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: PASS (types only, no usage yet).

- [ ] **Step 4: Commit**

```bash
git add packages/render/src/body-params.ts packages/render/src/index.ts
git commit -m "feat: add BodyParams discriminated union"
```

---

### Task 5: Implement `defaultParamsForPreset`

> Reproduces today's per-kind look as explicit params. Ramp values are copied verbatim from the existing `RAMPS` in `body-shading.ts` so the regression test passes.

**Files:**

- Create: `packages/render/src/presets.ts`
- Create: `packages/render/tests/presets.test.ts`
- Modify: `packages/render/src/index.ts`

- [ ] **Step 1: Write the failing test — `packages/render/tests/presets.test.ts`**

```ts
import { describe, expect, it } from 'vitest';

import { defaultParamsForPreset, PRESETS } from '../src/presets';

describe('defaultParamsForPreset', () => {
  it('maps rocky presets to the rocky render-kind', () => {
    expect(defaultParamsForPreset('desert').kind).toBe('rocky');
    expect(defaultParamsForPreset('ice').kind).toBe('rocky');
    expect(defaultParamsForPreset('moon').kind).toBe('rocky');
    expect(defaultParamsForPreset('asteroid').kind).toBe('rocky');
  });

  it('maps planet to terrestrial and keeps star/gasgiant/comet distinct', () => {
    expect(defaultParamsForPreset('planet').kind).toBe('terrestrial');
    expect(defaultParamsForPreset('star').kind).toBe('star');
    expect(defaultParamsForPreset('gasgiant').kind).toBe('gasgiant');
    expect(defaultParamsForPreset('comet').kind).toBe('comet');
  });

  it('asteroid and comet have a non-zero lumpiness; moon does not', () => {
    const moon = defaultParamsForPreset('moon');
    const asteroid = defaultParamsForPreset('asteroid');
    if (moon.kind !== 'rocky' || asteroid.kind !== 'rocky') throw new Error('expected rocky');
    expect(moon.lumpiness).toBe(0);
    expect(asteroid.lumpiness).toBeGreaterThan(0);
  });

  it('exposes all 8 presets', () => {
    expect(PRESETS).toEqual(['star', 'planet', 'gasgiant', 'desert', 'ice', 'moon', 'asteroid', 'comet']);
  });
});
```

- [ ] **Step 2: Run to confirm it fails**

Run: `cd packages/render && npx vitest run tests/presets.test.ts`
Expected: FAIL — `presets` module not found.

- [ ] **Step 3: Create `packages/render/src/presets.ts`**

```ts
import type { BodyParams, Rgb } from './body-params';
import type { Vec3 } from './body-shading';

export type Preset = 'star' | 'planet' | 'gasgiant' | 'desert' | 'ice' | 'moon' | 'asteroid' | 'comet';

export const PRESETS: Preset[] = ['star', 'planet', 'gasgiant', 'desert', 'ice', 'moon', 'asteroid', 'comet'];

// Ramps copied verbatim from the original RAMPS in body-shading.ts (dark -> light).
const hexToRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const ramp = (hexes: string[]): Rgb[] => hexes.map(hexToRgb);

const OCEAN = ramp(['#08203c', '#0e3a66', '#1a5e9c', '#2f88c6', '#6fb6e6']);
const LAND = ramp(['#143f20', '#236a30', '#3f9a3c', '#73c452', '#aee27e']);
const MOON = ramp(['#2a2d31', '#4c5054', '#74787c', '#9aa0a4', '#cdd2d6']);
const STAR = ramp(['#7a2a00', '#c25400', '#ff8c10', '#ffc23a', '#fff0b0']);
const GAS = ramp(['#5a3a1a', '#8a5a2a', '#c79a5a', '#e8c98a', '#f5e7c0']);
const RUST = ramp(['#3a1505', '#6a2e10', '#a0552a', '#c8824a', '#e0a877']);
const ICE = ramp(['#2b3340', '#4a5666', '#74879c', '#a6c0d4', '#e0eef6']);

const LIGHT_DEFAULT: Vec3 = { x: 0.6, y: -0.3, z: 0.74 };

// Shading defaults equal to the old module constants (TERMINATOR_WIDTH=0.12, SHADE_BANDS=4).
const baseDefaults = (radius: number, glow: Rgb) => ({
  seed: 1,
  radius,
  light: { ...LIGHT_DEFAULT },
  shading: { terminatorWidth: 0.12, shadeBands: 4, ambient: 0 },
  glow: { color: glow, intensity: 0.5 },
});

export function defaultParamsForPreset(preset: Preset): BodyParams {
  switch (preset) {
    case 'star':
      return { ...baseDefaults(30, [255, 200, 60]), kind: 'star', corona: STAR, luminosity: 1 };
    case 'planet':
      return {
        ...baseDefaults(18, [80, 140, 220]),
        kind: 'terrestrial',
        oceanRamp: OCEAN,
        landRamp: LAND,
        landThreshold: 0.52,
        noiseScale: 0.19,
        clouds: true,
        cloudDrift: 0,
        cityLights: true,
      };
    case 'gasgiant':
      return { ...baseDefaults(24, [217, 184, 122]), kind: 'gasgiant', ramp: GAS, bandScale: 7 };
    case 'desert':
      return {
        ...baseDefaults(14, [181, 102, 58]),
        kind: 'rocky',
        ramp: RUST,
        noiseScale: 0.19,
        craters: true,
        highlands: true,
        lumpiness: 0,
      };
    case 'ice':
      return {
        ...baseDefaults(14, [185, 194, 200]),
        kind: 'rocky',
        ramp: ICE,
        noiseScale: 0.19,
        craters: true,
        highlands: true,
        lumpiness: 0,
      };
    case 'moon':
      return {
        ...baseDefaults(8, [120, 124, 128]),
        kind: 'rocky',
        ramp: MOON,
        noiseScale: 0.19,
        craters: true,
        highlands: false,
        lumpiness: 0,
      };
    case 'asteroid':
      return {
        ...baseDefaults(6, [120, 124, 128]),
        kind: 'rocky',
        ramp: MOON,
        noiseScale: 0.19,
        craters: true,
        highlands: false,
        lumpiness: 0.35,
      };
    case 'comet':
      return {
        ...baseDefaults(6, [200, 220, 255]),
        kind: 'comet',
        iceRamp: ICE,
        lumpiness: 0.3,
      };
  }
}
```

- [ ] **Step 4: Export from barrel — append to `packages/render/src/index.ts`**

```ts
export type { Preset } from './presets';
export { defaultParamsForPreset, PRESETS } from './presets';
```

- [ ] **Step 5: Run the test**

Run: `cd packages/render && npx vitest run tests/presets.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add packages/render/src/presets.ts packages/render/src/index.ts packages/render/tests/presets.test.ts
git commit -m "feat: add presets + defaultParamsForPreset"
```

---

### Task 6: Rewrite `renderBodyPixels` to consume `BodyParams`

> This is the core refactor. The function reads ramps/thresholds/shading from params instead of internal constants. The regression test (Task 3) guarantees identical output for existing presets.

**Files:**

- Modify: `packages/render/src/body-shading.ts`
- Modify: `packages/render/tests/regression.test.ts`

- [ ] **Step 1: Replace the helpers + add the new types**

In `body-shading.ts`, keep these UNCHANGED: `Vec3`, `lightDirection`, `lightBucket`, `cloudBucket`, `bodyTextureKey`, `hash2`, `valueNoise`, `nextPow2`, `selectTier`, `featuresForTier`, `SurfaceFeatures`, `massToRadius`, `bodyKind`, `bodyKindFromId`, `BodyKind`, `maxTier`, `MIN_TIER`, `PIXEL_SCALE`, `BLIP_MAX_DIAMETER`, `LIGHT_BUCKETS`.

Delete the now-unused old internals: `RAMPS`, `RAMP_RGB`, the old name-keyed `rampColor`, `hexToRgb`, `SHADE_BANDS`, `TERMINATOR_WIDTH`, `NO_FEATURES`, the old `RenderOptions` interface, and the old `renderBodyPixels`.

Add the new helpers, exported colors, and the request type at the top of the rasterizer section:

```ts
import type { BodyParams, Rgb } from './body-params';

const quantize = (b: number, n: number): number => {
  const k = Math.floor(b * n);
  return k < 0 ? 0 : k > n - 1 ? n - 1 : k;
};
const rampColor = (rampArr: Rgb[], idx: number): Rgb => {
  const i = idx < 0 ? 0 : idx > rampArr.length - 1 ? rampArr.length - 1 : idx;
  return rampArr[i]!;
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const CLOUD: Rgb = [235, 240, 245];
export const CITY_LIGHT: Rgb = [255, 216, 107];

export interface RenderRequest {
  res: number;
  params: BodyParams;
  features: SurfaceFeatures;
  cloudPhase: number;
}
```

- [ ] **Step 2: Write the complete `renderBodyPixels`**

Add the full function (this is the entire per-pixel loop — the ramp source, `landThreshold`, `terminatorWidth`, `shadeBands`, `ambient`, and the silhouette test all come from `p`):

```ts
export function renderBodyPixels(req: RenderRequest): Uint8ClampedArray {
  const { res, params: p, features, cloudPhase } = req;
  const out = new Uint8ClampedArray(res * res * 4);
  const c = (res - 1) / 2;
  const r = res / 2 - 0.5;
  const noiseScale =
    p.kind === 'star' ? 0.115 : p.kind === 'gasgiant' ? 0.19 : ((p as { noiseScale?: number }).noiseScale ?? 0.19);
  const f1 = res * noiseScale;
  const f2 = res * 0.092;
  // lumpiness is only present on rocky/comet variants
  const lumpiness = p.kind === 'rocky' || p.kind === 'comet' ? p.lumpiness : 0;

  for (let py = 0; py < res; py++) {
    for (let px = 0; px < res; px++) {
      const dx = (px - c) / r;
      const dy = (py - c) / r;
      const d2 = dx * dx + dy * dy;

      // Irregular silhouette: shrink the disc radius by angle-modulated noise.
      let limit = 1;
      if (lumpiness > 0) {
        const ang = Math.atan2(dy, dx);
        const edge = valueNoise(Math.cos(ang) * 3 + p.seed, Math.sin(ang) * 3 + p.seed, p.seed);
        limit = (1 - lumpiness * edge) ** 2;
      }
      if (d2 > limit) continue;
      const dz = Math.sqrt(Math.max(0, 1 - d2));
      let rgb: Rgb;

      if (p.kind === 'star') {
        const br = 1 - Math.sqrt(d2);
        const nn = valueNoise(px / (res * 0.115) + p.seed, py / (res * 0.115) + p.seed, p.seed);
        rgb = rampColor(p.corona, quantize((br * 0.9 + nn * 0.15) * p.luminosity, 5));
      } else {
        const light = p.light;
        const rawLam = dx * light.x + dy * light.y + dz * light.z;
        const tw = p.shading.terminatorWidth;
        const bands = p.shading.shadeBands;
        const t = rawLam <= 0 ? 0 : Math.min(1, rawLam / tw);
        const level = Math.round(t * (bands - 1));
        let shade = Math.round((level / (bands - 1)) * 4);
        // ambient floor lifts the dark side
        if (p.shading.ambient > 0) shade = Math.max(shade, Math.round(p.shading.ambient * 4));
        const nz =
          valueNoise(px / f1 + p.seed * 3.7, py / f1 + p.seed * 1.3, p.seed) * 0.65 +
          valueNoise(px / f2 + p.seed, py / f2, p.seed) * 0.35;

        if (p.kind === 'terrestrial') {
          const land = nz > p.landThreshold;
          rgb = rampColor(land ? p.landRamp : p.oceanRamp, shade);
          if (features.clouds && p.clouds && rawLam > 0) {
            const cloud = valueNoise(px / (res * 0.14) + cloudPhase, py / (res * 0.14), p.seed + 99);
            if (cloud > 0.62) rgb = mix(rgb, CLOUD, Math.min(0.7, (cloud - 0.62) * 3) * t);
          }
          if (features.cityLights && p.cityLights && rawLam < -0.05 && land && hash2(px, py, p.seed + 7) > 0.93) {
            rgb = CITY_LIGHT;
          }
        } else if (p.kind === 'gasgiant') {
          const band = Math.floor(((Math.sin(dy * p.bandScale + nz * 3) + 1) / 2) * 3) - 1;
          rgb = rampColor(p.ramp, Math.max(0, Math.min(4, shade + band)));
        } else if (p.kind === 'comet') {
          let idx = shade;
          if (nz > 0.78) idx = Math.max(0, idx - 2);
          rgb = rampColor(p.iceRamp, idx);
        } else {
          // rocky
          let idx = shade;
          if (p.craters && nz > 0.78) idx = Math.max(0, idx - 2);
          else if (p.highlands && nz < 0.4) idx = Math.min(4, idx + 1);
          rgb = rampColor(p.ramp, idx);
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

Delete the now-unused old internals: `RAMPS`, `RAMP_RGB`, `rampColor` (old name-keyed version), `hexToRgb`, `SHADE_BANDS`, `TERMINATOR_WIDTH`, `NO_FEATURES`, the old `RenderOptions` interface, and the old `renderBodyPixels`. Keep `SurfaceFeatures`/`featuresForTier`. Remove the now-stale `BodyKind` from the rasterizer's logic if unused (but keep `bodyKind`/`bodyKindFromId`/`BodyKind` type — they're still used to map sim kind → preset; see Task 7 of Phase 4 wiring).

- [ ] **Step 3: Update the regression test to the new signature**

In `packages/render/tests/regression.test.ts`, replace the call with the preset-driven one, overriding seed/light to the baseline values so it is comparable to the captured hashes:

```ts
import { defaultParamsForPreset, type Preset } from '../src/presets';

const PRESET_FOR_KIND: Record<string, Preset> = {
  star: 'star',
  planet: 'planet',
  gasgiant: 'gasgiant',
  desert: 'desert',
  ice: 'ice',
  moon: 'moon',
};

// inside the it():
const base = defaultParamsForPreset(PRESET_FOR_KIND[kind]!);
const params = { ...base, seed: SEED, light: LIGHT };
const px = renderBodyPixels({ res: TIER, params, features: featuresForTier(TIER), cloudPhase: 0 });
```

(Keep `EXPECTED` exactly as captured in Task 3.)

- [ ] **Step 4: Run the regression test — the proof of zero behavior change**

Run: `cd packages/render && npx vitest run tests/regression.test.ts`
Expected: PASS for star/planet/gasgiant/desert/ice/moon — byte-identical to the pre-refactor baseline.

> If a kind mismatches, the refactor changed its look. Diff the new branch against the original logic for that kind until the hash matches. Do NOT update EXPECTED.

- [ ] **Step 5: Commit**

```bash
git add packages/render/src/body-shading.ts packages/render/tests/regression.test.ts
git commit -m "refactor: renderBodyPixels reads from BodyParams (regression-locked)"
```

---

### Task 7: Update the texture cache + body-sprite to carry `BodyParams`

**Files:**

- Modify: `packages/render/src/body-texture.ts`
- Modify: `packages/render/src/body-sprite.ts`
- Modify: `packages/client/src/main.ts`

- [ ] **Step 1: Cache key includes a params-version — `body-texture.ts`**

Change `BodyTextureCache.get` to accept `params: BodyParams` and a `paramsVersion: number`, fold the version into the key, and pass `params` to `renderBodyPixels`:

```ts
import type { BodyParams } from './body-params';
import { bodyTextureKey, cloudBucket, featuresForTier, lightBucket, renderBodyPixels } from './body-shading';

  get(bodyId: number, params: BodyParams, tier: number, cloudPhase: number, paramsVersion: number): Texture {
    const ek = `${bodyId}:${tier}`;
    let e = this.entries.get(ek);
    if (!e) {
      const canvas = document.createElement('canvas');
      canvas.width = tier;
      canvas.height = tier;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('2D canvas context unavailable for body texture');
      const source = new CanvasSource({ resource: canvas });
      source.scaleMode = 'nearest';
      e = { canvas, ctx, source, texture: new Texture({ source }), lastKey: '' };
      this.entries.set(ek, e);
    }
    const key = `${bodyTextureKey(bodyId, tier, lightBucket(params.light), cloudBucket(cloudPhase))}:${paramsVersion}`;
    if (e.lastKey !== key) {
      const pixels = renderBodyPixels({ res: tier, params, features: featuresForTier(tier), cloudPhase });
      e.ctx.putImageData(new ImageData(pixels as unknown as Uint8ClampedArray<ArrayBuffer>, tier, tier), 0, 0);
      e.source.update();
      e.lastKey = key;
    }
    return e.texture;
  }
```

- [ ] **Step 2: `body-sprite.ts` carries params instead of kind/seed**

`BodyVisual` gains `params: BodyParams` and `paramsVersion: number` (replacing `seed`/`kind` as the texture inputs; keep `kind` only if a consumer still needs it for labels). `createBodyVisual` takes `(id, params, radius, name?)`. `updateBodyVisual` derives `light` from params (the game still overrides it from the star direction) and calls the new cache signature:

```ts
import type { BodyParams } from './body-params';

export interface BodyVisual {
  container: Container;
  glow: Sprite;
  sprite: Sprite;
  blip: Graphics;
  label: Text;
  worldX: number;
  worldY: number;
  params: BodyParams;
  paramsVersion: number;
  worldRadius: number;
}
```

In `updateBodyVisual`, replace the texture fetch:

```ts
// star is self-lit; others are lit from the star direction (game) — write it into params.light
if (vis.params.kind !== 'star') {
  vis.params = { ...vis.params, light: lightDirection(starX, starY, worldX, worldY) };
}
vis.sprite.texture = cache.get(/* bodyId */ vis.params.seed, vis.params, tier, 0, vis.paramsVersion);
```

(Use the body id you already pass to `createBodyVisual` as the cache `bodyId`; keep a `seed`/`id` field if needed. Glow color comes from `vis.params.glow.color` — convert the `Rgb` to a packed number for `getGlowTexture`.)

- [ ] **Step 3: Update `createBodyVisual` callers — `client/src/main.ts`**

Where the client builds body visuals (around line 86–92), map the sim's numeric kind to a preset and build params:

```ts
import { bodyKindFromId, createBodyVisual, defaultParamsForPreset, type Preset } from '@orbital-dominion/render';

const PRESET_BY_KIND: Record<number, Preset> = {
  0: 'star',
  1: 'planet',
  2: 'moon',
  3: 'gasgiant',
  4: 'desert',
  5: 'ice',
};

for (let i = 0; i < sim.bodies.count; i++) {
  const id = sim.bodies.id[i]!;
  const preset = PRESET_BY_KIND[sim.bodies.kind[i]!] ?? 'planet';
  const params = { ...defaultParamsForPreset(preset), seed: id, radius: sim.bodies.radius[i]! };
  const vis = createBodyVisual(id, params, sim.bodies.radius[i]!, BODY_NAMES[i] ?? `Body ${id}`);
  worldContainer.addChild(vis.container);
  bodyVisuals.push(vis);
}
```

Add `defaultParamsForPreset` and `Preset` to the `@orbital-dominion/render` import list. The game sets `paramsVersion` to a constant `0` (params never change at runtime).

- [ ] **Step 4: Typecheck + regression + run the game**

Run: `npm run typecheck && npm run test`
Expected: PASS (regression still green).
Then run the game and confirm bodies look identical to before.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: thread BodyParams through cache, body-sprite, and client"
```

---

# Phase 3 — New kinds

> The silhouette + comet branch were already added to `renderBodyPixels` in Task 6. Now lock them with tests; the presets already exist (Task 5).

### Task 8: Test the irregular silhouette and comet branch

**Files:**

- Create: `packages/render/tests/new-kinds.test.ts`

- [ ] **Step 1: Write the tests**

```ts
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
```

- [ ] **Step 2: Run the tests**

Run: `cd packages/render && npx vitest run tests/new-kinds.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 3: Commit**

```bash
git add packages/render/tests/new-kinds.test.ts
git commit -m "test: cover irregular silhouette + comet nucleus"
```

---

# Phase 4 — The viewer app

### Task 9: Scaffold `@orbital-dominion/viewer` and render one body

**Files:**

- Create: `packages/viewer/package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `packages/viewer/src/main.ts`, `packages/viewer/src/scene.ts`
- Modify: root `package.json`

- [ ] **Step 1: `packages/viewer/package.json`**

```json
{
  "name": "@orbital-dominion/viewer",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "pixi.js": "^8.6.0",
    "@orbital-dominion/shared": "*",
    "@orbital-dominion/render": "*"
  },
  "devDependencies": {
    "typescript": "^5.8.0",
    "vite": "^6.0.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: `packages/viewer/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"],
  "references": [{ "path": "../shared" }, { "path": "../render" }]
}
```

- [ ] **Step 3: `packages/viewer/vite.config.ts`**

```ts
import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@orbital-dominion/shared': resolve(__dirname, '../shared/src'),
      '@orbital-dominion/render': resolve(__dirname, '../render/src'),
    },
  },
  server: { port: 3001, open: false },
});
```

- [ ] **Step 4: `packages/viewer/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Entity Viewer</title>
    <style>
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      html,
      body {
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: #0a0a0a;
        font-family: ui-monospace, monospace;
      }
      #app {
        display: flex;
        width: 100%;
        height: 100%;
      }
      #panel {
        width: 320px;
        height: 100%;
        overflow-y: auto;
        background: #0d140d;
        border-right: 1px solid #2a3a2a;
        color: #7cfc7c;
        padding: 8px;
      }
      #viewport {
        flex: 1;
        position: relative;
      }
      canvas {
        display: block;
      }
      .group {
        border: 1px solid #2a3a2a;
        margin-bottom: 6px;
      }
      .group > summary {
        cursor: pointer;
        padding: 4px 6px;
        color: #aef0ae;
      }
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 3px 6px;
        font-size: 12px;
      }
      .row label {
        color: #6aa66a;
      }
      select,
      input[type='range'],
      input[type='color'],
      input[type='number'] {
        background: #0a0f0a;
        color: #cdeccd;
        border: 1px solid #2a3a2a;
      }
    </style>
  </head>
  <body>
    <div id="app">
      <div id="panel"></div>
      <div id="viewport"></div>
    </div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 5: `packages/viewer/src/scene.ts` — Pixi viewport for one body**

```ts
import { Application, Container, Sprite } from 'pixi.js';
import type { BodyParams } from '@orbital-dominion/render';
import { BodyTextureCache, selectTier } from '@orbital-dominion/render';

export interface Scene {
  app: Application;
  setParams: (p: BodyParams, version: number) => void;
  setZoom: (z: number) => void;
}

export async function createScene(host: HTMLElement): Promise<Scene> {
  const app = new Application();
  await app.init({ resizeTo: host, backgroundColor: 0x0a0a0a, antialias: false });
  host.appendChild(app.canvas);

  const container = new Container();
  app.stage.addChild(container);
  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  container.addChild(sprite);

  const cache = new BodyTextureCache();
  let params: BodyParams | null = null;
  let version = 0;
  let zoom = 6;
  let cloudPhase = 0;

  const center = (): void => {
    container.x = app.renderer.width / 2;
    container.y = app.renderer.height / 2;
  };

  app.ticker.add((ticker) => {
    if (!params) return;
    center();
    cloudPhase += ticker.deltaMS / 1000;
    const diameter = 2 * params.radius * zoom;
    const tier = selectTier(diameter, 'planet'); // viewer always uses the larger cap
    if (tier === 0) return;
    sprite.texture = cache.get(params.seed, params, tier, cloudPhase, version);
    sprite.width = diameter;
    sprite.height = diameter;
  });

  return {
    app,
    setParams: (p, v) => {
      params = p;
      version = v;
    },
    setZoom: (z) => {
      zoom = z;
    },
  };
}
```

> NOTE: `selectTier`'s second arg is a `BodyKind`; pass `'planet'` so the viewer can reach the 256 cap for all bodies. If `BodyTextureCache`/`selectTier` are not yet exported from `@orbital-dominion/render`'s barrel, add them in `packages/render/src/index.ts`.

- [ ] **Step 6: Ensure render barrel exports what the viewer needs**

In `packages/render/src/index.ts`, confirm/add:

```ts
export { renderBodyPixels, selectTier, featuresForTier, lightDirection } from './body-shading';
export { BodyTextureCache, getGlowTexture } from './body-texture';
```

- [ ] **Step 7: `packages/viewer/src/main.ts` — boot with a default body**

```ts
import { defaultParamsForPreset } from '@orbital-dominion/render';
import { createScene } from './scene';

async function boot(): Promise<void> {
  const host = document.getElementById('viewport')!;
  const scene = await createScene(host);
  scene.setParams(defaultParamsForPreset('planet'), 1);
}

void boot();
```

- [ ] **Step 8: Add viewer to root typecheck — root `package.json`**

```json
    "typecheck": "tsc -b packages/server packages/client packages/viewer",
```

- [ ] **Step 9: Install, typecheck, run**

Run: `npm install && npm run typecheck`
Expected: PASS.
Run: `npm --prefix packages/viewer run dev` and open `http://localhost:3001`.
Expected: a shaded planet renders centered on the dark background. **Look at it.**

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: scaffold @orbital-dominion/viewer rendering one body"
```

---

### Task 10: Params store (preset switching + edits) — pure, tested

**Files:**

- Create: `packages/viewer/src/params-store.ts`
- Create: `packages/viewer/tests/params-store.test.ts`

- [ ] **Step 1: Write the failing test — `packages/viewer/tests/params-store.test.ts`**

```ts
import { describe, expect, it } from 'vitest';

import { createStore } from '../src/params-store';

describe('params store', () => {
  it('selecting a preset replaces params and bumps version', () => {
    const s = createStore('planet');
    const v0 = s.version();
    s.selectPreset('moon');
    expect(s.params().kind).toBe('rocky');
    expect(s.version()).toBeGreaterThan(v0);
  });

  it('editing a field mutates params immutably and bumps version', () => {
    const s = createStore('planet');
    const before = s.params();
    const v0 = s.version();
    s.set((p) => ({ ...p, radius: 99 }));
    expect(s.params().radius).toBe(99);
    expect(s.params()).not.toBe(before);
    expect(s.version()).toBe(v0 + 1);
  });

  it('notifies subscribers on change', () => {
    const s = createStore('planet');
    let calls = 0;
    s.subscribe(() => {
      calls++;
    });
    s.set((p) => ({ ...p, radius: 10 }));
    expect(calls).toBe(1);
  });
});
```

- [ ] **Step 2: Run to confirm it fails**

Run: `cd packages/viewer && npx vitest run tests/params-store.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `packages/viewer/src/params-store.ts`**

```ts
import type { BodyParams } from '@orbital-dominion/render';
import { defaultParamsForPreset, type Preset } from '@orbital-dominion/render';

export interface Store {
  params: () => BodyParams;
  version: () => number;
  preset: () => Preset;
  selectPreset: (preset: Preset) => void;
  set: (fn: (p: BodyParams) => BodyParams) => void;
  subscribe: (fn: () => void) => void;
}

export function createStore(initial: Preset): Store {
  let preset = initial;
  let params: BodyParams = defaultParamsForPreset(initial);
  let version = 1;
  const subs: Array<() => void> = [];
  const notify = (): void => {
    for (const f of subs) f();
  };

  return {
    params: () => params,
    version: () => version,
    preset: () => preset,
    selectPreset: (p) => {
      preset = p;
      params = defaultParamsForPreset(p);
      version++;
      notify();
    },
    set: (fn) => {
      params = fn(params);
      version++;
      notify();
    },
    subscribe: (fn) => {
      subs.push(fn);
    },
  };
}
```

- [ ] **Step 4: Run the test**

Run: `cd packages/viewer && npx vitest run tests/params-store.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/viewer/src/params-store.ts packages/viewer/tests/params-store.test.ts
git commit -m "feat: viewer params store with preset switching"
```

---

### Task 11: Inspector panel + controls wired to the store

**Files:**

- Create: `packages/viewer/src/controls.ts` (small DOM control helpers)
- Create: `packages/viewer/src/panel.ts` (builds the variant-aware panel)
- Modify: `packages/viewer/src/main.ts` (wire store ↔ panel ↔ scene)

- [ ] **Step 1: `packages/viewer/src/controls.ts` — typed DOM helpers**

```ts
export function rangeRow(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onInput: (v: number) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('label');
  l.textContent = label;
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.addEventListener('input', () => onInput(Number(input.value)));
  row.append(l, input);
  return row;
}

export function checkboxRow(label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('label');
  l.textContent = label;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  row.append(l, input);
  return row;
}

export function group(title: string): HTMLDetailsElement {
  const d = document.createElement('details');
  d.className = 'group';
  d.open = true;
  const s = document.createElement('summary');
  s.textContent = title;
  d.append(s);
  return d;
}
```

- [ ] **Step 2: `packages/viewer/src/panel.ts` — variant-aware rebuild**

```ts
import type { BodyParams } from '@orbital-dominion/render';
import { PRESETS, type Preset } from '@orbital-dominion/render';
import { checkboxRow, group, rangeRow } from './controls';
import type { Store } from './params-store';

export function buildPanel(host: HTMLElement, store: Store): void {
  const render = (): void => {
    host.replaceChildren();

    // Preset picker
    const presetSel = document.createElement('select');
    for (const p of PRESETS) {
      const o = document.createElement('option');
      o.value = p;
      o.textContent = p;
      if (p === store.preset()) o.selected = true;
      presetSel.append(o);
    }
    presetSel.addEventListener('change', () => store.selectPreset(presetSel.value as Preset));
    host.append(presetSel);

    const p = store.params();

    // Geometry
    const geo = group('Geometry');
    geo.append(rangeRow('radius', p.radius, 2, 40, 1, (v) => store.set((q) => ({ ...q, radius: v }))));
    geo.append(rangeRow('seed', p.seed, 0, 64, 1, (v) => store.set((q) => ({ ...q, seed: v }))));
    host.append(geo);

    // Lighting (angle of the virtual light in the image plane)
    const lit = group('Lighting');
    const ang = Math.atan2(p.light.y, p.light.x);
    lit.append(
      rangeRow('light angle', ang, -Math.PI, Math.PI, 0.01, (a) =>
        store.set((q) => {
          const z = q.light.z;
          const xy = Math.sqrt(Math.max(0, 1 - z * z));
          return { ...q, light: { x: Math.cos(a) * xy, y: Math.sin(a) * xy, z } };
        }),
      ),
    );
    lit.append(
      rangeRow('terminator', p.shading.terminatorWidth, 0.02, 0.6, 0.01, (v) =>
        store.set((q) => ({ ...q, shading: { ...q.shading, terminatorWidth: v } })),
      ),
    );
    lit.append(
      rangeRow('bands', p.shading.shadeBands, 2, 8, 1, (v) =>
        store.set((q) => ({ ...q, shading: { ...q.shading, shadeBands: v } })),
      ),
    );
    lit.append(
      rangeRow('ambient', p.shading.ambient, 0, 1, 0.05, (v) =>
        store.set((q) => ({ ...q, shading: { ...q.shading, ambient: v } })),
      ),
    );
    host.append(lit);

    // Variant-specific surface controls
    appendSurface(host, p, store);
  };

  store.subscribe(render);
  render();
}

function appendSurface(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Surface');
  if (p.kind === 'terrestrial') {
    g.append(
      rangeRow('land threshold', p.landThreshold, 0.2, 0.8, 0.01, (v) =>
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, landThreshold: v } : q)),
      ),
    );
    g.append(
      checkboxRow('clouds', p.clouds, (v) => store.set((q) => (q.kind === 'terrestrial' ? { ...q, clouds: v } : q))),
    );
    g.append(
      checkboxRow('city lights', p.cityLights, (v) =>
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, cityLights: v } : q)),
      ),
    );
  } else if (p.kind === 'rocky') {
    g.append(
      checkboxRow('craters', p.craters, (v) => store.set((q) => (q.kind === 'rocky' ? { ...q, craters: v } : q))),
    );
    g.append(
      checkboxRow('highlands', p.highlands, (v) => store.set((q) => (q.kind === 'rocky' ? { ...q, highlands: v } : q))),
    );
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) =>
        store.set((q) => (q.kind === 'rocky' ? { ...q, lumpiness: v } : q)),
      ),
    );
  } else if (p.kind === 'comet') {
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) =>
        store.set((q) => (q.kind === 'comet' ? { ...q, lumpiness: v } : q)),
      ),
    );
  } else if (p.kind === 'gasgiant') {
    g.append(
      rangeRow('band scale', p.bandScale, 2, 14, 1, (v) =>
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, bandScale: v } : q)),
      ),
    );
  } else if (p.kind === 'star') {
    g.append(
      rangeRow('luminosity', p.luminosity, 0.3, 2, 0.05, (v) =>
        store.set((q) => (q.kind === 'star' ? { ...q, luminosity: v } : q)),
      ),
    );
  }
  host.append(g);
}
```

- [ ] **Step 2b: Export `PRESETS`/`Preset` confirmation** — already exported in Phase 2 Task 5 Step 4. No action if present.

- [ ] **Step 3: Wire it all in `packages/viewer/src/main.ts`**

```ts
import { createScene } from './scene';
import { createStore } from './params-store';
import { buildPanel } from './panel';

async function boot(): Promise<void> {
  const host = document.getElementById('viewport')!;
  const panelHost = document.getElementById('panel')!;
  const scene = await createScene(host);
  const store = createStore('planet');

  const sync = (): void => scene.setParams(store.params(), store.version());
  store.subscribe(sync);
  buildPanel(panelHost, store);
  sync();
}

void boot();
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (The `q.kind === …` guards inside `store.set` are required by the discriminated union — they make each edit type-safe.)

- [ ] **Step 5: Run and drive it manually**

Run: `npm --prefix packages/viewer run dev`, open `http://localhost:3001`.
Verify, **looking at the screen** each time:

- Switching the preset dropdown to `moon`, `gasgiant`, `comet`, `asteroid`, `star`, `ice`, `desert` re-renders the correct body and the Surface group shows only that variant's controls.
- Dragging **light angle** sweeps the terminator.
- Dragging **terminator**, **bands**, **ambient** changes shading live.
- `lumpiness` (rocky/comet) makes the silhouette irregular.
- `land threshold`, `clouds`, `city lights` affect the planet.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: viewer inspector panel with variant-aware controls"
```

---

### Task 12: Colors group + auto-rotate + zoom control

**Files:**

- Modify: `packages/viewer/src/controls.ts` (color-ramp row), `packages/viewer/src/panel.ts` (Colors + Features groups), `packages/viewer/src/scene.ts` (auto-rotate, zoom), `packages/viewer/src/main.ts` (zoom UI)

- [ ] **Step 1: Add a ramp editor to `controls.ts`**

```ts
import type { Rgb } from '@orbital-dominion/render';

const toHex = (c: Rgb): string => '#' + c.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

export function rampRow(label: string, ramp: Rgb[], onChange: (next: Rgb[]) => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('label');
  l.textContent = label;
  row.append(l);
  ramp.forEach((stop, i) => {
    const input = document.createElement('input');
    input.type = 'color';
    input.value = toHex(stop);
    input.addEventListener('input', () => {
      const next = ramp.slice();
      next[i] = fromHex(input.value);
      onChange(next);
    });
    row.append(input);
  });
  return row;
}
```

- [ ] **Step 2: Add Colors + Features groups in `panel.ts`** (append after `appendSurface`)

```ts
import { rampRow } from './controls';

function appendColors(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Colors');
  if (p.kind === 'terrestrial') {
    g.append(
      rampRow('land', p.landRamp, (r) => store.set((q) => (q.kind === 'terrestrial' ? { ...q, landRamp: r } : q))),
    );
    g.append(
      rampRow('ocean', p.oceanRamp, (r) => store.set((q) => (q.kind === 'terrestrial' ? { ...q, oceanRamp: r } : q))),
    );
  } else if (p.kind === 'rocky') {
    g.append(rampRow('ramp', p.ramp, (r) => store.set((q) => (q.kind === 'rocky' ? { ...q, ramp: r } : q))));
  } else if (p.kind === 'gasgiant') {
    g.append(rampRow('ramp', p.ramp, (r) => store.set((q) => (q.kind === 'gasgiant' ? { ...q, ramp: r } : q))));
  } else if (p.kind === 'comet') {
    g.append(rampRow('ice', p.iceRamp, (r) => store.set((q) => (q.kind === 'comet' ? { ...q, iceRamp: r } : q))));
  } else if (p.kind === 'star') {
    g.append(rampRow('corona', p.corona, (r) => store.set((q) => (q.kind === 'star' ? { ...q, corona: r } : q))));
  }
  host.append(g);
}
```

Call `appendColors(host, p, store);` at the end of `render()` in `buildPanel`.

- [ ] **Step 3: Auto-rotate + zoom in `scene.ts`**

Add to the `Scene` interface and implementation: a `setAutoRotate(on: boolean, speed: number)` and use it to advance an extra seed-independent rotation by drifting `cloudPhase`-style time into the existing surface (V1 simple approach: auto-rotate toggles whether `cloudPhase` advances; expose `setZoom`). Add a zoom `<input type="range">` in `main.ts` calling `scene.setZoom(v)`.

```ts
// scene.ts additions
let autoRotate = true;
// in ticker: if (autoRotate) cloudPhase += ticker.deltaMS / 1000; else cloudPhase stays
// expose: setAutoRotate: (on) => { autoRotate = on; }
```

```ts
// main.ts — add a zoom slider above the panel
import { rangeRow } from './controls';
panelHost.append(rangeRow('zoom', 6, 1, 20, 0.5, (v) => scene.setZoom(v)));
```

- [ ] **Step 4: Typecheck + run + look**

Run: `npm run typecheck`
Expected: PASS.
Run the viewer; verify color pickers change ramps live, zoom changes the body's on-screen size (and thus LOD crispness), and auto-rotate animates clouds/surface.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: viewer color ramps, zoom, and auto-rotate"
```

---

### Task 13: Final verification pass

**Files:** none (verification only), plus any small fixes surfaced.

- [ ] **Step 1: Full workspace checks**

Run: `npm run typecheck && npm run test && npm run lint && npm run format:check`
Expected: all PASS. Fix any lint/format issues (`npm run lint:fix && npm run format`), re-run.

- [ ] **Step 2: Game regression — run the real game**

Run the server + client, open `http://localhost:3000`, confirm bodies are visually identical to before the refactor (the regression test already guarantees pixel equality, this is the human confirmation).

- [ ] **Step 3: Viewer smoke — all 8 presets**

Run `npm --prefix packages/viewer run dev`, open `http://localhost:3001`, click through all 8 presets and exercise each control group. Confirm no console errors.

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "chore: final lint/format + verification fixes"
```

- [ ] **Step 5: Push and open a PR** (per the repo git workflow — never merge to master; the user merges)

```bash
git push -u origin feature/entity-viewer
gh pr create --fill --base master
```

---

## Self-Review notes (for the author/executor)

- **Spec coverage:** package extraction (Tasks 1–2), `BodyParams` union (Task 4), presets + `defaultParamsForPreset` (Task 5), `renderBodyPixels` refactor with regression lock (Tasks 3, 6), cache/sprite/client threading (Task 7), irregular silhouette + comet (Tasks 6, 8), viewer scaffold (Task 9), store (Task 10), inspector panel + variant-aware controls (Task 11), colors/zoom/auto-rotate (Task 12), verification + PR (Task 13). Out-of-scope items (tail, atmosphere, persistence, server sim) are intentionally absent.
- **Determinism:** no `Math.random()` introduced; silhouette + surface use seeded `valueNoise`/`hash2`. Determinism asserted in Task 8 Step 1.
- **Type consistency:** `renderBodyPixels` everywhere takes `{ res, params, features, cloudPhase }`; `BodyTextureCache.get(bodyId, params, tier, cloudPhase, paramsVersion)`; store API `params()/version()/preset()/selectPreset()/set()/subscribe()` consistent across Tasks 10–12; discriminated-union edits always guarded by `q.kind === …`.
