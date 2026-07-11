# Viewer Kind / Preset / Parameter Model — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the body model into mixin-composed per-kind params (a star has no shading/light) and a kind-grouped preset registry, and give the viewer a two-level kind→preset selection.

**Architecture:** `@orbital-dominion/render` gets a mixin-composed discriminated union (`BodyBase · Sunlit · Noisy · Irregular · Ramped`) and a `PRESETS_BY_KIND` registry of kind-default+override presets resolved by `paramsFor(kind, presetId)`, replacing the flat `Preset`/`defaultParamsForPreset`. The client maps sim-kind → `(kind, presetId)`. The viewer store holds `{kind, presetId}` and the panel renders two dropdowns + mixin-driven control groups. The renderer regression test stays green on the SAME hashes (dropping the dead `glow` field and star's unused shading/light changes no pixels).

**Tech Stack:** TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Pixi.js v8, Vite, Vitest, npm workspaces.

**Source of truth:** `docs/superpowers/specs/2026-06-10-viewer-kind-preset-model-design.md`.

**Branch:** `feature/viewer-kind-preset-model` (already created off `feature/entity-viewer`). Commit after each task. **Do not push** (a freeze is in effect until 18:00 today; the human pushes). No `Co-Authored-By`/"Generated with Claude" trailers.

---

## File Structure

- `packages/render/src/body-params.ts` — **rewrite**: mixins + variants, drop `glow`.
- `packages/render/src/presets.ts` — **rewrite**: `RenderKind`, `defaultsForKind`, `PresetDef`, `PRESETS_BY_KIND`, `paramsFor`, `presetsForKind`, `RENDER_KINDS`, `RENDER_KIND_LABELS`. Remove `Preset`/`defaultParamsForPreset`/`PRESETS`.
- `packages/render/src/index.ts` — **modify** exports.
- `packages/render/tests/regression.test.ts` — **modify** call site (EXPECTED hashes unchanged).
- `packages/render/tests/presets.test.ts` — **rewrite** for the registry.
- `packages/client/src/main.ts` — **modify** the kind→params wiring.
- `packages/viewer/src/params-store.ts` — **rewrite**: `{kind, presetId}` selection.
- `packages/viewer/src/panel.ts` — **rewrite**: two dropdowns + mixin-driven groups.
- `packages/viewer/src/main.ts` — **modify** `createStore` call.
- `packages/viewer/tests/params-store.test.ts` — **rewrite** for the new store.

`body-shading.ts`, `body-texture.ts`, `body-sprite.ts`, `controls.ts`, `scene.ts` need **no change** (verified: none reads `glow`; the renderer's non-star branch is already guarded so it only touches `shading`/`light` for non-star kinds; `body-sprite` adds `light` only in its non-star ternary branch).

---

## Task 1 — Render package: mixin model + preset registry + game wiring

> Atomic core. Removing `defaultParamsForPreset` breaks the client immediately, so the render types, registry, render-package tests, and client wiring all change together and the task ends with the whole workspace green.

**Files:**

- Rewrite: `packages/render/src/body-params.ts`
- Rewrite: `packages/render/src/presets.ts`
- Modify: `packages/render/src/index.ts`
- Modify: `packages/render/tests/regression.test.ts`
- Rewrite: `packages/render/tests/presets.test.ts`
- Modify: `packages/client/src/main.ts`

- [ ] **Step 1: Rewrite `packages/render/src/body-params.ts`** (mixins + variants, `glow` dropped)

```ts
import type { Vec3 } from './body-shading';

export type Rgb = [number, number, number];

/** The five real render paths. */
export type RenderKind = 'star' | 'terrestrial' | 'rocky' | 'gasgiant' | 'comet';

// --- Mixins: any field shared by >=2 kinds lives here ---
export interface BodyBase {
  seed: number;
  radius: number;
}
export interface Sunlit {
  light: Vec3;
  shading: { terminatorWidth: number; shadeBands: number; ambient: number };
}
export interface Noisy {
  noiseScale: number;
}
export interface Irregular {
  lumpiness: number;
}
export interface Ramped {
  ramp: Rgb[];
}

// --- Per-kind variants ---
export interface StarParams extends BodyBase {
  kind: 'star';
  corona: Rgb[];
  luminosity: number;
}
export interface TerrestrialParams extends BodyBase, Sunlit, Noisy {
  kind: 'terrestrial';
  oceanRamp: Rgb[];
  landRamp: Rgb[];
  landThreshold: number;
  clouds: boolean;
  cityLights: boolean;
}
export interface RockyParams extends BodyBase, Sunlit, Noisy, Irregular, Ramped {
  kind: 'rocky';
  craters: boolean;
  highlands: boolean;
}
export interface GasGiantParams extends BodyBase, Sunlit, Ramped {
  kind: 'gasgiant';
  bandScale: number;
}
export interface CometParams extends BodyBase, Sunlit, Irregular {
  kind: 'comet';
  iceRamp: Rgb[];
}

export type BodyParams = StarParams | TerrestrialParams | RockyParams | GasGiantParams | CometParams;

/** All params except stars — i.e. the kinds that carry the `Sunlit` mixin. */
export type SunlitParams = Exclude<BodyParams, { kind: 'star' }>;
```

- [ ] **Step 2: Rewrite `packages/render/src/presets.ts`** (registry + resolution)

```ts
import type { BodyParams, RenderKind, Rgb } from './body-params';
import type { Vec3 } from './body-shading';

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
const SHADING = { terminatorWidth: 0.12, shadeBands: 4, ambient: 0 };

export type ParamsForKind<K extends RenderKind> = Extract<BodyParams, { kind: K }>;

/** Full default params for a kind — reproduces v1's per-kind look. */
function defaultsForKind(kind: RenderKind): BodyParams {
  switch (kind) {
    case 'star':
      return { kind: 'star', seed: 1, radius: 30, corona: STAR, luminosity: 1 };
    case 'terrestrial':
      return {
        kind: 'terrestrial',
        seed: 1,
        radius: 18,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        noiseScale: 0.19,
        oceanRamp: OCEAN,
        landRamp: LAND,
        landThreshold: 0.52,
        clouds: true,
        cityLights: true,
      };
    case 'rocky':
      return {
        kind: 'rocky',
        seed: 1,
        radius: 8,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        noiseScale: 0.19,
        ramp: MOON,
        craters: true,
        highlands: false,
        lumpiness: 0,
      };
    case 'gasgiant':
      return {
        kind: 'gasgiant',
        seed: 1,
        radius: 24,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        ramp: GAS,
        bandScale: 7,
      };
    case 'comet':
      return {
        kind: 'comet',
        seed: 1,
        radius: 6,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        iceRamp: ICE,
        lumpiness: 0.3,
      };
  }
}

export interface PresetDef<K extends RenderKind = RenderKind> {
  id: string;
  label: string;
  overrides: Partial<ParamsForKind<K>>;
}

/** Kind-grouped preset registry. First entry per kind is that kind's default. */
export const PRESETS_BY_KIND: { [K in RenderKind]: PresetDef<K>[] } = {
  star: [{ id: 'main-sequence', label: 'Main sequence', overrides: {} }],
  terrestrial: [{ id: 'earthlike', label: 'Earth-like', overrides: {} }],
  rocky: [
    { id: 'moon', label: 'Moon', overrides: {} },
    { id: 'desert', label: 'Desert', overrides: { ramp: RUST, highlands: true, radius: 14 } },
    { id: 'ice', label: 'Ice', overrides: { ramp: ICE, highlands: true, radius: 14 } },
    { id: 'asteroid', label: 'Asteroid', overrides: { lumpiness: 0.35, radius: 6 } },
  ],
  gasgiant: [{ id: 'banded', label: 'Banded', overrides: {} }],
  comet: [{ id: 'comet', label: 'Comet', overrides: {} }],
};

export const RENDER_KINDS: readonly RenderKind[] = ['star', 'terrestrial', 'rocky', 'gasgiant', 'comet'];
export const RENDER_KIND_LABELS: Record<RenderKind, string> = {
  star: 'Star',
  terrestrial: 'Terrestrial',
  rocky: 'Rocky',
  gasgiant: 'Gas Giant',
  comet: 'Comet',
};

export function presetsForKind(kind: RenderKind): PresetDef[] {
  return PRESETS_BY_KIND[kind] as PresetDef[];
}

/** Resolve (kind, presetId) to a fresh, deep-cloned BodyParams. Throws on unknown id. */
export function paramsFor(kind: RenderKind, presetId: string): BodyParams {
  const def = PRESETS_BY_KIND[kind].find((p) => p.id === presetId);
  if (!def) throw new Error(`unknown preset ${kind}/${presetId}`);
  // structuredClone both sides so callers never mutate the shared module constants (ramps).
  return { ...structuredClone(defaultsForKind(kind)), ...structuredClone(def.overrides) } as BodyParams;
}
```

- [ ] **Step 3: Update `packages/render/src/index.ts` exports**

Remove the old preset exports and the `Preset` type; add the new ones. The body-params export block gains `SunlitParams`. Concretely, the two relevant export lines become:

```ts
export type {
  BodyParams,
  BodyParamsBase, // <-- REMOVE this line (BodyParamsBase no longer exists)
  ...
} from './body-params';
```

Replace the whole `body-params` type export block with:

```ts
export type {
  BodyBase,
  BodyParams,
  CometParams,
  GasGiantParams,
  Irregular,
  Noisy,
  Ramped,
  RenderKind,
  Rgb,
  RockyParams,
  StarParams,
  Sunlit,
  SunlitParams,
  TerrestrialParams,
} from './body-params';
```

And replace the presets export line(s) (`export type { Preset } ...` and `export { defaultParamsForPreset, PRESETS } ...`) with:

```ts
export type { ParamsForKind, PresetDef } from './presets';
export { paramsFor, PRESETS_BY_KIND, presetsForKind, RENDER_KIND_LABELS, RENDER_KINDS } from './presets';
```

- [ ] **Step 4: Update `packages/render/tests/regression.test.ts`** to resolve via `paramsFor` (EXPECTED hashes UNCHANGED)

Keep `hashPixels`, `TIER`, `LIGHT`, `SEED`, and the `EXPECTED` constants exactly. Replace the `KINDS`/`PRESET_FOR_KIND` setup and the per-test param construction with:

```ts
import { featuresForTier, renderBodyPixels } from '../src/body-shading';
import { paramsFor, type RenderKind } from '../src/presets';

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
      // Match the captured baseline: fixed seed for all; fixed light for the lit kinds (star ignores light).
      const params = base.kind === 'star' ? { ...base, seed: SEED } : { ...base, seed: SEED, light: LIGHT };
      const px = renderBodyPixels({ res: TIER, params, features: featuresForTier(TIER), cloudPhase: 0 });
      expect(hashPixels(px)).toBe(EXPECTED[c.label]);
    });
  }
});
```

(If `EXPECTED` is keyed by those labels already — it is: `star/planet/gasgiant/desert/ice/moon` — no hash edits are needed. Do NOT change any hash value.)

- [ ] **Step 5: Rewrite `packages/render/tests/presets.test.ts`** for the registry

```ts
import { describe, expect, it } from 'vitest';

import type { RenderKind } from '../src/body-params';
import { paramsFor, PRESETS_BY_KIND, presetsForKind, RENDER_KINDS } from '../src/presets';

describe('preset registry', () => {
  it('every preset resolves to a valid variant of its kind', () => {
    for (const kind of RENDER_KINDS) {
      for (const def of PRESETS_BY_KIND[kind]) {
        const p = paramsFor(kind, def.id);
        expect(p.kind).toBe(kind);
      }
    }
  });

  it('rocky presets differ as specified', () => {
    const moon = paramsFor('rocky', 'moon');
    const desert = paramsFor('rocky', 'desert');
    const asteroid = paramsFor('rocky', 'asteroid');
    if (moon.kind !== 'rocky' || desert.kind !== 'rocky' || asteroid.kind !== 'rocky')
      throw new Error('expected rocky');
    expect(moon.highlands).toBe(false);
    expect(moon.lumpiness).toBe(0);
    expect(desert.highlands).toBe(true);
    expect(asteroid.lumpiness).toBeGreaterThan(0);
  });

  it('star has no shading/light fields', () => {
    const star = paramsFor('star', 'main-sequence');
    expect('shading' in star).toBe(false);
    expect('light' in star).toBe(false);
  });

  it('paramsFor returns a fresh deep clone (mutation does not leak)', () => {
    const a = paramsFor('rocky', 'desert');
    if (a.kind !== 'rocky') throw new Error('expected rocky');
    a.ramp[0] = [1, 2, 3];
    a.shading.shadeBands = 99;
    const b = paramsFor('rocky', 'desert');
    if (b.kind !== 'rocky') throw new Error('expected rocky');
    expect(b.ramp[0]).not.toEqual([1, 2, 3]);
    expect(b.shading.shadeBands).toBe(4);
  });

  it('presetsForKind lists the kind presets; throws on unknown id', () => {
    expect(presetsForKind('rocky').map((p) => p.id)).toEqual(['moon', 'desert', 'ice', 'asteroid']);
    expect(() => paramsFor('rocky', 'nope')).toThrow();
  });
});

// Keeps `RenderKind` import referenced for editors; harmless.
const _kindCheck: RenderKind = 'star';
void _kindCheck;
```

- [ ] **Step 6: Update `packages/client/src/main.ts`** kind→params wiring

Change the `@orbital-dominion/render` import to drop `defaultParamsForPreset`/`Preset` and add `paramsFor`/`RenderKind` (keep `bodyKindFromId`, `createBodyVisual`, and the rest). Replace the `PRESET_BY_KIND` map and the params construction:

```ts
import {
  bodyKindFromId,
  createBodyVisual,
  paramsFor,
  type RenderKind /* …existing… */,
} from '@orbital-dominion/render';

const PRESET_BY_KIND: Record<number, { kind: RenderKind; presetId: string }> = {
  0: { kind: 'star', presetId: 'main-sequence' },
  1: { kind: 'terrestrial', presetId: 'earthlike' },
  2: { kind: 'rocky', presetId: 'moon' },
  3: { kind: 'gasgiant', presetId: 'banded' },
  4: { kind: 'rocky', presetId: 'desert' },
  5: { kind: 'rocky', presetId: 'ice' },
};
```

And in the body-build loop, replace the `defaultParamsForPreset(...)` line:

```ts
const id = sim.bodies.id[i]!;
const kind = bodyKindFromId(sim.bodies.kind[i]!);
const radius = sim.bodies.radius[i]!;
const sel = PRESET_BY_KIND[sim.bodies.kind[i]!] ?? { kind: 'terrestrial' as const, presetId: 'earthlike' };
const params = { ...paramsFor(sel.kind, sel.presetId), seed: id, radius };
const vis = createBodyVisual(id, kind, radius, params, BODY_NAMES[i] ?? `Body ${id}`);
```

(`createBodyVisual(id, kind, radius, params, name)` keeps its v1 signature — `kind` is the `BodyKind` from `bodyKindFromId`, used for glow/blip/LOD; `params` drives the texture.)

- [ ] **Step 7: Verify the whole workspace is green**

Run: `npm run typecheck && npm run test && npm run lint`
Expected: typecheck clean (server+client+viewer); **renderer regression 6/6 with unchanged hashes**; new `presets.test.ts` passes; lint zero warnings.

> If a regression hash mismatches, the resolved params for that body differ from v1 — diff `defaultsForKind`+overrides against the v1 `defaultParamsForPreset` values until it matches. Do NOT edit EXPECTED.

- [ ] **Step 8: Commit**

```bash
git add packages/render/src/body-params.ts packages/render/src/presets.ts packages/render/src/index.ts \
        packages/render/tests/regression.test.ts packages/render/tests/presets.test.ts \
        packages/client/src/main.ts
git commit -m "feat: mixin param model + kind-grouped preset registry (game wiring)"
```

---

## Task 2 — Viewer store: `{kind, presetId}` selection

**Files:**

- Rewrite: `packages/viewer/src/params-store.ts`
- Rewrite: `packages/viewer/tests/params-store.test.ts`

- [ ] **Step 1: Write the failing test `packages/viewer/tests/params-store.test.ts`**

```ts
import { describe, expect, it } from 'vitest';

import { createStore } from '../src/params-store';

describe('params store', () => {
  it('starts at the given kind+preset', () => {
    const s = createStore('terrestrial', 'earthlike');
    expect(s.kind()).toBe('terrestrial');
    expect(s.presetId()).toBe('earthlike');
    expect(s.params().kind).toBe('terrestrial');
  });

  it('selectKind switches kind, resets to that kind first preset, bumps version', () => {
    const s = createStore('terrestrial', 'earthlike');
    const v0 = s.version();
    s.selectKind('rocky');
    expect(s.kind()).toBe('rocky');
    expect(s.presetId()).toBe('moon'); // first rocky preset
    expect(s.params().kind).toBe('rocky');
    expect(s.version()).toBeGreaterThan(v0);
  });

  it('selectPreset stays within the kind and swaps params', () => {
    const s = createStore('rocky', 'moon');
    s.selectPreset('desert');
    const p = s.params();
    if (p.kind !== 'rocky') throw new Error('expected rocky');
    expect(s.presetId()).toBe('desert');
    expect(p.highlands).toBe(true);
  });

  it('set edits params immutably and bumps version; notifies subscribers', () => {
    const s = createStore('terrestrial', 'earthlike');
    let calls = 0;
    s.subscribe(() => {
      calls++;
    });
    const before = s.params();
    const v0 = s.version();
    s.set((p) => ({ ...p, radius: 99 }));
    expect(s.params().radius).toBe(99);
    expect(s.params()).not.toBe(before);
    expect(s.version()).toBe(v0 + 1);
    expect(calls).toBe(1);
  });
});
```

- [ ] **Step 2: Run it — confirm FAIL**

Run: `cd packages/viewer && npx vitest run tests/params-store.test.ts`
Expected: FAIL (signature/behavior mismatch).

- [ ] **Step 3: Rewrite `packages/viewer/src/params-store.ts`**

```ts
import type { BodyParams, RenderKind } from '@orbital-dominion/render';
import { paramsFor, presetsForKind } from '@orbital-dominion/render';

export interface Store {
  params: () => BodyParams;
  version: () => number;
  kind: () => RenderKind;
  presetId: () => string;
  selectKind: (kind: RenderKind) => void;
  selectPreset: (presetId: string) => void;
  set: (fn: (p: BodyParams) => BodyParams) => void;
  subscribe: (fn: () => void) => void;
}

export function createStore(initialKind: RenderKind, initialPresetId: string): Store {
  let kind = initialKind;
  let presetId = initialPresetId;
  let params: BodyParams = paramsFor(kind, presetId);
  let version = 1;
  const subs: (() => void)[] = [];
  const notify = (): void => {
    for (const f of subs) f();
  };

  return {
    params: () => params,
    version: () => version,
    kind: () => kind,
    presetId: () => presetId,
    selectKind: (k) => {
      kind = k;
      presetId = presetsForKind(k)[0]!.id;
      params = paramsFor(kind, presetId);
      version++;
      notify();
    },
    selectPreset: (id) => {
      presetId = id;
      params = paramsFor(kind, id);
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

- [ ] **Step 4: Run the test — PASS**

Run: `cd packages/viewer && npx vitest run tests/params-store.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/viewer/src/params-store.ts packages/viewer/tests/params-store.test.ts
git commit -m "feat: viewer store with kind+preset selection"
```

---

## Task 3 — Viewer panel: two dropdowns + mixin-driven groups

**Files:**

- Rewrite: `packages/viewer/src/panel.ts`
- Modify: `packages/viewer/src/main.ts`

- [ ] **Step 1: Rewrite `packages/viewer/src/panel.ts`**

```ts
import type { BodyParams, RenderKind, SunlitParams } from '@orbital-dominion/render';
import { presetsForKind, RENDER_KIND_LABELS, RENDER_KINDS } from '@orbital-dominion/render';

import { checkboxRow, group, rampRow, rangeRow } from './controls';
import type { Store } from './params-store';

export function buildPanel(host: HTMLElement, store: Store): void {
  host.replaceChildren();

  // --- Kind dropdown (static) ---
  const kindSel = document.createElement('select');
  for (const k of RENDER_KINDS) {
    const o = document.createElement('option');
    o.value = k;
    o.textContent = RENDER_KIND_LABELS[k];
    if (k === store.kind()) o.selected = true;
    kindSel.append(o);
  }
  kindSel.addEventListener('change', () => {
    if ((RENDER_KINDS as readonly string[]).includes(kindSel.value)) {
      store.selectKind(kindSel.value as RenderKind);
    }
  });
  host.append(kindSel);

  // --- Preset dropdown (repopulated when kind changes) ---
  const presetSel = document.createElement('select');
  const fillPresets = (): void => {
    presetSel.replaceChildren();
    for (const def of presetsForKind(store.kind())) {
      const o = document.createElement('option');
      o.value = def.id;
      o.textContent = def.label;
      if (def.id === store.presetId()) o.selected = true;
      presetSel.append(o);
    }
  };
  presetSel.addEventListener('change', () => {
    store.selectPreset(presetSel.value);
  });
  host.append(presetSel);
  fillPresets();

  // --- Control groups (rebuilt on kind/preset change, never on field edits) ---
  const groupsHost = document.createElement('div');
  host.append(groupsHost);

  const rebuildGroups = (): void => {
    groupsHost.replaceChildren();
    const p = store.params();
    geometryGroup(groupsHost, p, store);
    if (p.kind !== 'star') lightingGroup(groupsHost, p, store);
    kindGroup(groupsHost, p, store);
  };

  let lastKind = store.kind();
  let lastPreset = store.presetId();
  store.subscribe(() => {
    if (store.kind() !== lastKind || store.presetId() !== lastPreset) {
      if (store.kind() !== lastKind) {
        kindSel.value = store.kind();
        fillPresets();
      }
      presetSel.value = store.presetId();
      lastKind = store.kind();
      lastPreset = store.presetId();
      rebuildGroups();
    }
  });

  rebuildGroups();
}

// BodyBase — every kind.
function geometryGroup(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Geometry');
  g.append(
    rangeRow('radius', p.radius, 2, 40, 1, (v) => {
      store.set((q) => ({ ...q, radius: v }));
    }),
  );
  g.append(
    rangeRow('seed', p.seed, 0, 64, 1, (v) => {
      store.set((q) => ({ ...q, seed: v }));
    }),
  );
  host.append(g);
}

// Sunlit — terrestrial, rocky, gasgiant, comet (never star).
function lightingGroup(host: HTMLElement, p: SunlitParams, store: Store): void {
  const g = group('Lighting');
  const ang = Math.atan2(p.light.y, p.light.x);
  g.append(
    rangeRow('light angle', ang, -Math.PI, Math.PI, 0.01, (a) => {
      store.set((q) => {
        if (q.kind === 'star') return q;
        const z = q.light.z;
        const xy = Math.sqrt(Math.max(0, 1 - z * z));
        return { ...q, light: { x: Math.cos(a) * xy, y: Math.sin(a) * xy, z } };
      });
    }),
  );
  g.append(
    rangeRow('terminator', p.shading.terminatorWidth, 0.02, 0.6, 0.01, (v) => {
      store.set((q) => (q.kind === 'star' ? q : { ...q, shading: { ...q.shading, terminatorWidth: v } }));
    }),
  );
  g.append(
    rangeRow('bands', p.shading.shadeBands, 2, 8, 1, (v) => {
      store.set((q) => (q.kind === 'star' ? q : { ...q, shading: { ...q.shading, shadeBands: v } }));
    }),
  );
  g.append(
    rangeRow('ambient', p.shading.ambient, 0, 1, 0.05, (v) => {
      store.set((q) => (q.kind === 'star' ? q : { ...q, shading: { ...q.shading, ambient: v } }));
    }),
  );
  host.append(g);
}

// Kind-unique fields + the smaller mixins (Noisy / Irregular / Ramped), grouped per kind.
function kindGroup(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Surface');
  if (p.kind === 'star') {
    g.append(
      rangeRow('luminosity', p.luminosity, 0.3, 2, 0.05, (v) => {
        store.set((q) => (q.kind === 'star' ? { ...q, luminosity: v } : q));
      }),
    );
    g.append(
      rampRow('corona', p.corona, (r) => {
        store.set((q) => (q.kind === 'star' ? { ...q, corona: r } : q));
      }),
    );
  } else if (p.kind === 'terrestrial') {
    g.append(
      rangeRow('noise scale', p.noiseScale, 0.05, 0.4, 0.01, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, noiseScale: v } : q));
      }),
    );
    g.append(
      rangeRow('land threshold', p.landThreshold, 0.2, 0.8, 0.01, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, landThreshold: v } : q));
      }),
    );
    g.append(
      checkboxRow('clouds', p.clouds, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, clouds: v } : q));
      }),
    );
    g.append(
      checkboxRow('city lights', p.cityLights, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, cityLights: v } : q));
      }),
    );
    g.append(
      rampRow('land', p.landRamp, (r) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, landRamp: r } : q));
      }),
    );
    g.append(
      rampRow('ocean', p.oceanRamp, (r) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, oceanRamp: r } : q));
      }),
    );
  } else if (p.kind === 'rocky') {
    g.append(
      rangeRow('noise scale', p.noiseScale, 0.05, 0.4, 0.01, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, noiseScale: v } : q));
      }),
    );
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, lumpiness: v } : q));
      }),
    );
    g.append(
      checkboxRow('craters', p.craters, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, craters: v } : q));
      }),
    );
    g.append(
      checkboxRow('highlands', p.highlands, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, highlands: v } : q));
      }),
    );
    g.append(
      rampRow('ramp', p.ramp, (r) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, ramp: r } : q));
      }),
    );
  } else if (p.kind === 'gasgiant') {
    g.append(
      rangeRow('band scale', p.bandScale, 2, 14, 1, (v) => {
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, bandScale: v } : q));
      }),
    );
    g.append(
      rampRow('ramp', p.ramp, (r) => {
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, ramp: r } : q));
      }),
    );
  } else {
    // comet
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) => {
        store.set((q) => (q.kind === 'comet' ? { ...q, lumpiness: v } : q));
      }),
    );
    g.append(
      rampRow('ice', p.iceRamp, (r) => {
        store.set((q) => (q.kind === 'comet' ? { ...q, iceRamp: r } : q));
      }),
    );
  }
  host.append(g);
}
```

- [ ] **Step 2: Update `packages/viewer/src/main.ts`** to seed the store with kind+preset

Change only the `createStore('planet')` call (everything else — scene, View group with zoom + animate clouds — stays):

```ts
const store = createStore('terrestrial', 'earthlike');
```

- [ ] **Step 3: Typecheck + build**

Run: `npm run typecheck && npm --prefix packages/viewer run build`
Expected: both PASS. (The `q.kind === 'star' ? q : …` and `q.kind === '<kind>' ? … : q` guards keep every `store.set` type-safe against the union. `lightingGroup` takes `SunlitParams`, and it's only called after `p.kind !== 'star'`, which narrows `p` to exactly that type.)

- [ ] **Step 4: Run the viewer and drive it (manual)**

Run: `npm --prefix packages/viewer run dev`, open `http://localhost:3001`. Verify, **looking at the screen**:

- Two dropdowns: kind (`Star · Terrestrial · Rocky · Gas Giant · Comet`) and preset (scoped to the kind).
- Selecting **Rocky** populates `Moon · Desert · Ice · Asteroid`; each renders correctly and Asteroid is visibly lumpy.
- Selecting **Star** shows **no Lighting group** (no terminator/bands/ambient/light-angle), and shows luminosity + corona.
- The other kinds show the Lighting group; field edits (sliders, ramps) update live without resetting; switching kind/preset rebuilds the groups.

- [ ] **Step 5: Commit**

```bash
git add packages/viewer/src/panel.ts packages/viewer/src/main.ts
git commit -m "feat: viewer two-level kind/preset dropdowns + per-kind controls"
```

---

## Task 4 — Final verification

**Files:** none (verification), plus any small fixes surfaced.

- [ ] **Step 1: Full workspace gates**

Run: `npm run typecheck && npm run test && npm run lint`
Expected: all PASS — typecheck clean; renderer regression 6/6 (unchanged hashes); render `presets.test.ts`, viewer `params-store.test.ts`, and all prior tests green; lint zero warnings. If `prettier --check` is run, ensure the touched files are formatted (`npx prettier --write` the changed files only — do NOT reformat unrelated pre-existing files).

- [ ] **Step 2: Game regression (manual)**

Run the server (`bun packages/server/src/main.ts`) + client (`npm --prefix packages/client run dev`), open `http://localhost:3000`, confirm the bodies render exactly as before (the regression test already guarantees pixel-equality; this is the human confirmation that the `(kind,presetId)` wiring resolved correctly).

- [ ] **Step 3: Viewer smoke — all 5 kinds (manual)**

Run the viewer, click through all 5 kinds and their presets; confirm star has no lighting controls, the silhouette/lumpiness works for rocky+comet, and no console errors.

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "chore: final verification fixes for kind/preset model"
```

> Do NOT push (freeze until 18:00). Leave the branch local; the human pushes and handles the PR (this branch is stacked on `feature/entity-viewer` / PR #4).

---

## Self-Review notes (author)

- **Spec coverage:** mixin model + drop glow (Task 1 Step 1); registry + `paramsFor` + kind-default/overrides + labels (Task 1 Step 2); index exports (Step 3); regression unchanged-hashes (Step 4); registry tests incl. deep-clone + star-has-no-shading (Step 5); game `(kind,presetId)` wiring (Step 6); store `{kind,presetId}` (Task 2); two dropdowns + mixin-driven groups + star-has-no-Lighting (Task 3); verification (Task 4). Out-of-scope items (new preset content, glow rendering, comet tail/atmosphere, sim changes) are absent.
- **Type consistency:** `paramsFor(kind, presetId)`, `presetsForKind(kind)`, `RENDER_KINDS`, `RENDER_KIND_LABELS`, `SunlitParams`, store `kind()/presetId()/selectKind/selectPreset` are used identically across tasks. `createBodyVisual(id, kind, radius, params, name)` keeps its v1 signature. `body-shading`/`body-texture`/`body-sprite`/`scene`/`controls` are unchanged and remain compatible (no `glow` reads; non-star narrowing intact).
- **Determinism:** no `Math.random`; `structuredClone` is the only new global (available in browser + Node ≥18). Render output unchanged for game bodies (regression lock).
