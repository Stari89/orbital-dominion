# Viewer Kind / Preset / Parameter Model — Design Spec

> **Status:** Design approved (brainstorm 2026-06-10). Scope: restructure the Entity Viewer's body model into a two-level **kind → preset** selection, and tighten per-kind parameters so each kind carries only what it uses. Refactors `@orbital-dominion/render` (types + preset registry), the client's kind→params wiring, and the viewer (store + panel). Builds on the shipped v1 viewer (`2026-06-09-entity-viewer-design.md`). Realizes Notes 1 & 2 from `entity-viewer-v2-notes.md`.

## Goal

Two coupled improvements to the Entity Viewer's body model:

1. **Two-level selection (Note 1):** replace the single flat "preset" dropdown with a **kind** dropdown (the 5 render-kinds) plus a **preset** dropdown scoped to that kind. Selecting `rocky` populates `desert · ice · moon · asteroid`. Presets are easy to add (data), so future preset libraries (e.g. star → `red giant · brown dwarf · neutron …`) drop in without new code paths.
2. **Per-kind parameter relevance (Note 2):** each kind exposes **only the parameters it actually uses**. A star is self-lit, so it has no shading / terminator / light controls at all — at the type level, not just hidden in the UI.

The renderer's discriminated-union type-safety (hardened in v1) is preserved throughout.

## Key decisions (from brainstorm)

| #                | Decision                                         | Choice                                                                                              |
| ---------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Taxonomy         | Kind dropdown = the 5 **render-kinds**           | `star · terrestrial · rocky · gasgiant · comet` (matches the renderer 1:1)                          |
| Param strictness | **Type-level (strict)**                          | each kind's variant contains only its real fields; composed via mixins to stay DRY                  |
| Structure        | **Approach 1 — typed registry**                  | composed discriminated union + kind-grouped `PRESETS_BY_KIND`; keeps compile-time type safety       |
| ECS fit          | **Prefab idiom**                                 | entity carries a cheap kind/preset id; heavy params live in the shared registry, not per-entity SoA |
| D1               | Preset data = **kind-default + overrides**       | a preset specifies only its diffs from its kind's defaults                                          |
| D2               | Preset ids = **stable, sensible strings**        | artist helpers, but named so the game _could_ reference them later (ECS-prefab path)                |
| D3               | Registry lives in **`@orbital-dominion/render`** | shared by game + viewer                                                                             |
| Glow             | **Dropped**                                      | `BodyParams.glow` is unused by both renderer and viewer (dead field, like `cloudDrift`)             |

## Parameter model (Note 2)

Each field shared by ≥2 kinds becomes a **mixin**; everything else is kind-unique. The composition is verified against the field-sharing matrix below.

### Mixins

```ts
interface BodyBase {
  seed: number;
  radius: number;
} // all 5
interface Sunlit {
  light: Vec3;
  shading: { terminatorWidth: number; shadeBands: number; ambient: number };
} // terrestrial, rocky, gasgiant, comet
interface Noisy {
  noiseScale: number;
} // terrestrial, rocky
interface Irregular {
  lumpiness: number;
} // rocky, comet
interface Ramped {
  ramp: Rgb[];
} // rocky, gasgiant
```

### Variants

```ts
interface StarParams extends BodyBase {
  kind: 'star';
  corona: Rgb[];
  luminosity: number;
}
interface TerrestrialParams extends BodyBase, Sunlit, Noisy {
  kind: 'terrestrial';
  oceanRamp: Rgb[];
  landRamp: Rgb[];
  landThreshold: number;
  clouds: boolean;
  cityLights: boolean;
}
interface RockyParams extends BodyBase, Sunlit, Noisy, Irregular, Ramped {
  kind: 'rocky';
  craters: boolean;
  highlands: boolean;
}
interface GasGiantParams extends BodyBase, Sunlit, Ramped {
  kind: 'gasgiant';
  bandScale: number;
}
interface CometParams extends BodyBase, Sunlit, Irregular {
  kind: 'comet';
  iceRamp: Rgb[];
}

type BodyParams = StarParams | TerrestrialParams | RockyParams | GasGiantParams | CometParams;
```

### Field-sharing matrix (source of truth)

| field                                                            | star | terrestrial | rocky | gasgiant | comet | placement          |
| ---------------------------------------------------------------- | :--: | :---------: | :---: | :------: | :---: | ------------------ |
| `seed`, `radius`                                                 |  ✓   |      ✓      |   ✓   |    ✓     |   ✓   | `BodyBase`         |
| `light`, `shading`                                               |  ·   |      ✓      |   ✓   |    ✓     |   ✓   | `Sunlit`           |
| `noiseScale`                                                     |  ·   |      ✓      |   ✓   |    ·     |   ·   | `Noisy`            |
| `lumpiness`                                                      |  ·   |      ·      |   ✓   |    ·     |   ✓   | `Irregular`        |
| `ramp`                                                           |  ·   |      ·      |   ✓   |    ✓     |   ·   | `Ramped`           |
| `corona`, `luminosity`                                           |  ✓   |      ·      |   ·   |    ·     |   ·   | star-unique        |
| `oceanRamp`, `landRamp`, `landThreshold`, `clouds`, `cityLights` |  ·   |      ✓      |   ·   |    ·     |   ·   | terrestrial-unique |
| `craters`, `highlands`                                           |  ·   |      ·      |   ✓   |    ·     |   ·   | rocky-unique       |
| `bandScale`                                                      |  ·   |      ·      |   ·   |    ✓     |   ·   | gasgiant-unique    |
| `iceRamp`                                                        |  ·   |      ·      |   ·   |    ·     |   ✓   | comet-unique       |

**Headline change:** `star` no longer extends `Sunlit` — it has no `light`/`shading` fields. The four lit kinds share `Sunlit`, so terminator/bands/ambient/light-angle exist for them and only them. `glow` is removed entirely.

## Preset registry & resolution (Note 1)

Lives in `@orbital-dominion/render`. Presets are **kind defaults + per-preset overrides**.

```ts
type RenderKind = 'star' | 'terrestrial' | 'rocky' | 'gasgiant' | 'comet';
type ParamsForKind<K extends RenderKind> = Extract<BodyParams, { kind: K }>;

/** Full default params for a kind (reproduces v1's per-kind look). */
function defaultsForKind<K extends RenderKind>(kind: K): ParamsForKind<K>;

interface PresetDef<K extends RenderKind> {
  id: string; // stable, e.g. 'desert', 'main-sequence'
  label: string; // UI label, e.g. 'Desert'
  overrides: Partial<ParamsForKind<K>>;
}

const PRESETS_BY_KIND: { [K in RenderKind]: PresetDef<K>[] };

/** Resolve a (kind, presetId) to a fresh, deep-cloned BodyParams. */
function paramsFor(kind: RenderKind, presetId: string): BodyParams; // = clone(defaultsForKind(kind)) merged with the preset's overrides
function presetsForKind(kind: RenderKind): PresetDef<RenderKind>[];
const RENDER_KINDS: readonly RenderKind[]; // dropdown order
const RENDER_KIND_LABELS: Record<RenderKind, string>; // 'Star','Terrestrial','Rocky','Gas Giant','Comet'
```

### Preset content (v1 parity)

| kind        | presets (id)                        | differentiator (overrides)                                                                                                                                    |
| ----------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| star        | `main-sequence`                     | (kind defaults)                                                                                                                                               |
| terrestrial | `earthlike`                         | (kind defaults)                                                                                                                                               |
| rocky       | `desert`, `ice`, `moon`, `asteroid` | `desert`: rust ramp, highlands on · `ice`: ice ramp, highlands on · `moon`: grey ramp, highlands off · `asteroid`: grey ramp, highlands off, `lumpiness 0.35` |
| gasgiant    | `banded`                            | (kind defaults)                                                                                                                                               |
| comet       | `comet`                             | (kind defaults)                                                                                                                                               |

`defaultsForKind` carries the exact values v1 used (ramps, `terminatorWidth 0.12`, `shadeBands 4`, `noiseScale 0.19`, radii, etc.), so the resolved params for the game's bodies are unchanged.

**Resolution contract:** `paramsFor` returns a **deep clone** — the viewer mutates its working params freely without corrupting the shared registry.

## Game integration

The client maps the sim's numeric `bodies.kind` to a `(kind, presetId)` pair and resolves via `paramsFor`:

| sim kind id | →   | `(kind, presetId)`         |
| ----------- | --- | -------------------------- |
| 0 star      | →   | `(star, main-sequence)`    |
| 1 planet    | →   | `(terrestrial, earthlike)` |
| 2 moon      | →   | `(rocky, moon)`            |
| 3 gasgiant  | →   | `(gasgiant, banded)`       |
| 4 desert    | →   | `(rocky, desert)`          |
| 5 ice       | →   | `(rocky, ice)`             |

This replaces the v1 flat `PRESET_BY_KIND` map + `defaultParamsForPreset`. Output is pixel-identical (see Testing). Glow halo continues to come from `kindColor(kind)` in `body-sprite.ts` — unchanged.

## Viewer panel & store

**Store** (`packages/viewer/src/params-store.ts`): selection state becomes **`{ kind: RenderKind, presetId: string }`**.

- `selectKind(kind)` → set kind, reset `presetId` to that kind's first preset, set params to `paramsFor(kind, firstPresetId)`, bump version.
- `selectPreset(presetId)` → set params to `paramsFor(currentKind, presetId)`, bump version.
- `set(fn)`, `params()`, `version()`, `subscribe()` unchanged. Add `kind()` and `presetId()` accessors.

**Panel** (`packages/viewer/src/panel.ts`): two `<select>`s at the top.

- Kind select → `RENDER_KINDS` (labels from `RENDER_KIND_LABELS`); on change → `selectKind`.
- Preset select → `presetsForKind(kind)`; repopulated whenever kind changes; on change → `selectPreset`.
- **Mixin-driven control groups:** small reusable builders, one per mixin, plus kind-unique builders. A kind assembles the blocks its variant has:
  - `BodyBase` → **Geometry** (radius, seed)
  - `Sunlit` → **Lighting** (light angle, terminator, bands, ambient)
  - `Noisy` → noise-scale control · `Irregular` → lumpiness · `Ramped` → base-ramp picker
  - kind-unique → star: luminosity + corona ramp; terrestrial: ocean/land ramps + land threshold + clouds + city lights; rocky: craters + highlands; gasgiant: band scale; comet: ice ramp.
- Groups **rebuild on kind or preset change** (params shape/values change), **never on field edits** (preserves the v1 slider-drag fix). The control-block `store.set` updates keep the `q.kind === '…'` guards for type-safe writes.

## Testing

- **Renderer regression stays green with the SAME golden hashes.** Removing `glow` (never rendered) and stripping `star`'s `shading`/`light` (the star branch already ignores them) do not change any pixel. The existing `regression.test.ts` is updated only to build params via `paramsFor(...)`; the `EXPECTED` hashes are unchanged. This is the game-identity safety net.
- **Registry tests:** every `PresetDef` in `PRESETS_BY_KIND` resolves (via `paramsFor`) to a valid variant of its kind (correct `kind`, all required fields present); `paramsFor` returns a deep clone (mutating the result does not change a subsequent resolution); default+override merge produces the expected fields (e.g. `desert` ⇒ rust ramp + highlands true + lumpiness 0).
- **Store tests:** `selectKind` resets to the kind's first preset and swaps params; `selectPreset` stays within the kind; both bump version and notify.
- **Panel tests (pure bits):** given a kind, the expected set of control blocks is present (e.g. star has Geometry + luminosity + corona, and NO Lighting group; rocky has Geometry + Lighting + noise + lumpiness + ramp + craters/highlands).
- `npm run typecheck`, `npm run test`, `npm run lint` all green.

## Out of scope

- New preset **content** beyond v1 parity (red giant, brown dwarf, neutron, additional terrestrial/gasgiant presets) — a later brainstorm.
- Rendering/tuning the **glow halo** in the viewer (glow is dropped from params, not added to the viewer).
- Comet **tail**, **atmosphere** — still deferred.
- Any change to the authoritative sim (`@orbital-dominion/shared`) — this is render/client/viewer only. (A future ECS step could store a preset id per body; not part of this work.)
