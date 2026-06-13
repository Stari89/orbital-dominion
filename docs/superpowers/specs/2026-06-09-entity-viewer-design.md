# Entity Viewer — Design Spec

> **Status:** Design approved (brainstorm 2026-06-09). Scope: a standalone, browser-based viewer/sandbox for artists and testers to spawn a single celestial body and live-tweak its rendering parameters. Requires extracting the existing renderer into a shared package and making it parameter-driven. View-only (no persistence). Comet tail, atmosphere effects, preset export, server-backed sim, and non-celestial entities are explicitly out of scope.

## Goal

Give artists and testers a tool — separate from the game — where they can:

1. **Select a base entity** from a dropdown (V1: eight celestial body presets — star, planet, gas giant, desert, ice, moon, comet, asteroid).
2. **Spawn it** into a single-entity, centered scene rendered with the _real_ game renderer.
3. **Tweak parameters live** (size, LOD, light direction, colors, biome, surface noise, clouds, night lights, glow, auto-rotate, …) and see the result update in real time.

The tool exists to iterate on look-and-feel fast, without launching the full game. It is **view-only**: nothing is saved or exported back into the game yet.

A secondary, equally important outcome: the renderer becomes **parameter-driven**. Every visual property that is hardcoded-per-kind today becomes an explicit input. The game keeps its current look by feeding the renderer the same values via a defaults factory.

## Key decisions (from brainstorm)

| Decision         | Choice                                      | Rationale                                                                                                                                           |
| ---------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tool nature      | Live sandbox, entity-centered               | Watch the entity under motion (rotate, cloud drift), but with direct artist control.                                                                |
| Sim backend      | **Local in-browser**                        | Zero-latency param edits; self-contained single process; still runs the real shared sim/render code.                                                |
| Scene & lighting | **Entity + virtual-light slider**           | One entity centered; lighting is a direct slider (not derived from a star's position); optional auto-rotate / cloud drift.                          |
| V1 entity set    | 8 **presets** incl. comet + asteroid (new)  | 8 selectable presets; comet = irregular icy **nucleus only** (no tail in V1); asteroid = irregular rock.                                            |
| Param modeling   | **Discriminated union, shared base**        | Each render-kind carries only its own params (star→luminosity, gas giant→rings, comet→tail); avoids a flat god-object.                              |
| Taxonomy         | **Render-kinds + presets**                  | 5 render-kind variants (`star`, `terrestrial`, `rocky`, `gasgiant`, `comet`); Desert/Ice/Moon/Asteroid are presets over the shared `rocky` variant. |
| Output           | **View-only, no persistence**               | Lean V1; no game-facing config schema needed yet.                                                                                                   |
| Code structure   | **Extract `@orbital-dominion/render`**      | The renderer is shared rendering logic, not client-app logic; both client and viewer import it.                                                     |
| UI layout        | **Inspector (fixed left panel) + viewport** | Simplest to build; matches the CRT/terminal vibe; viewport stays unobstructed.                                                                      |

## Architecture & packages

Two new workspace packages, plus a mechanical refactor of the existing renderer.

```
packages/
  shared/    (unchanged — pure sim)
  render/    NEW  @orbital-dominion/render   ← renderer extracted from client, made parameter-driven
  client/    (now imports @orbital-dominion/render instead of ./renderer)
  server/    (unchanged)
  viewer/    NEW  @orbital-dominion/viewer   ← the standalone tool (Vite app)
```

### `@orbital-dominion/render`

- Receives the current `client/src/renderer/*` files: `body-shading`, `body-texture`, `body-sprite`, `camera`, `grid`, `interpolation`, `particle-sprite`, and the `index.ts` barrel.
- Depends on `pixi.js` + `@orbital-dominion/shared`. `main` points at `src/index.ts` (raw TS, consumed unbuilt — same convention as `shared`).
- The client changes its renderer imports from `./renderer` → `@orbital-dominion/render`. No other client code moves.
- Existing renderer tests (`client/tests/renderer/*`) move with the code.

### `@orbital-dominion/viewer`

- A Vite app structured like the client (`vite` dev server, `pixi.js`, depends on `@orbital-dominion/render` + `@orbital-dominion/shared`).
- Runs its own minimal in-browser loop: a single-entity Pixi scene, a `ticker` advancing time-based motion (rotation, cloud drift), and a left-panel DOM UI whose controls write into a live `BodyParams` object that drives the renderer.
- No server, no networking.

**Why it's low-risk:** the extraction is a file-move + import-path update; `npm run typecheck` and the existing tests catch breakage. The game client behaves identically because it passes the same values it does today (see Regression lock below).

## Parameterizing the renderer

Today `renderBodyPixels` takes `{ res, kind, seed, light, features, cloudPhase }` and derives everything else from `kind` internally: the color ramp is a kind→`RAMPS` lookup, the land/ocean threshold is a hardcoded `0.52`, `TERMINATOR_WIDTH`/`SHADE_BANDS` are module constants, and visual size comes from mass. To make those live-editable they must become **inputs**.

### `BodyParams` — discriminated union over render-kind

A single flat interface would be a god-object: most fields are irrelevant to any given kind (`luminosity` on a moon, `landThreshold` on a star), and nothing prevents nonsensical combinations. Instead, params are a **discriminated union with a shared base**, keyed on the render-kind discriminant `kind`.

```ts
interface BodyParamsBase {
  // truly universal across all kinds
  seed: number; // surface-noise seed (reseed button)
  radius: number; // visual size (decoupled from mass)
  light: Vec3; // fed by the virtual-light slider
  shading: { terminatorWidth: number; shadeBands: number; ambient: number };
  glow: { color: Rgb; intensity: number };
}

interface StarParams extends BodyParamsBase {
  kind: 'star';
  corona: Rgb[];
  luminosity: number;
}
interface TerrestrialParams extends BodyParamsBase {
  kind: 'terrestrial';
  oceanRamp: Rgb[];
  landRamp: Rgb[];
  landThreshold: number;
  noiseScale: number;
  clouds: boolean;
  cloudDrift: number;
  cityLights: boolean;
}
interface RockyParams extends BodyParamsBase {
  kind: 'rocky';
  ramp: Rgb[];
  noiseScale: number;
  craters: boolean;
  highlands: boolean;
  lumpiness: number;
}
interface GasGiantParams extends BodyParamsBase {
  kind: 'gasgiant';
  ramp: Rgb[];
  bandScale: number; /* rings?: … (deferred) */
}
interface CometParams extends BodyParamsBase {
  kind: 'comet';
  iceRamp: Rgb[];
  lumpiness: number; /* tail?: … (deferred) */
}

type BodyParams = StarParams | TerrestrialParams | RockyParams | GasGiantParams | CometParams;
```

`kind` is the discriminant, so `switch (p.kind)` is exhaustively type-checked, the renderer's existing per-kind branches map 1:1 to the variants, and the UI builds its controls from whichever variant is active. (Exact field set is finalized during implementation; the above is the contract.)

### Render-kinds vs presets (the two-level taxonomy)

The five **render-kinds** above are the only real render paths. The viewer dropdown and the game, however, work in terms of **8 presets** — named default-params:

| Preset    | Render-kind   | Distinguished by                       |
| --------- | ------------- | -------------------------------------- |
| Star      | `star`        | —                                      |
| Planet    | `terrestrial` | ocean+land ramps, clouds, city lights  |
| Gas Giant | `gasgiant`    | band ramp                              |
| Desert    | `rocky`       | rust ramp, highlands on                |
| Ice       | `rocky`       | ice ramp                               |
| Moon      | `rocky`       | grey ramp, highlands off               |
| Asteroid  | `rocky`       | `lumpiness > 0` (irregular silhouette) |
| Comet     | `comet`       | ice ramp, `lumpiness > 0`              |

Adding a new rocky biome later is a **one-line preset**, not a new render-kind + render branch + UI.

### `renderBodyPixels` rewrite

`renderBodyPixels(params: BodyParams)` is rewritten to read **only** from the union — no internal kind→ramp lookups, no module-constant shading values. All current hardcoded behavior moves into a pure preset factory:

```ts
type Preset = 'star' | 'planet' | 'gasgiant' | 'desert' | 'ice' | 'moon' | 'asteroid' | 'comet';
defaultParamsForPreset(preset: Preset): BodyParams   // returns exactly today's look for existing presets
```

- **Game client:** maps the sim's numeric `bodies.kind` to a preset (the role `bodyKindFromId` plays today) and calls `defaultParamsForPreset` → pixel-identical output to today.
- **Viewer:** starts from `defaultParamsForPreset(preset)`, then the UI mutates fields of the active variant live.

Same code path, different source of params.

### Cache invalidation

The texture-cache key (`bodyId:tier:lightBucket:cloudBucket`) is extended with a **params-version counter** bumped on every edit, so any param change in the viewer forces a re-rasterize without hashing the whole object. The game (params never change after creation) sees a stable version and caches exactly as before.

## New kinds: comet & asteroid

Both break the "everything is a shaded disc" assumption (`d2 > 1` test) and need an **irregular silhouette**: the disc check becomes an angle-modulated radius, driven by the `lumpiness` param,

```
r(θ) = 1 - lumpiness · noise(θ, seed)        // pixel inside if d² < r(θ)²
```

- **Asteroid** — **not a new render-kind**, just a `rocky` preset with `lumpiness > 0`. The silhouette support is added to the `rocky` render path; asteroid is then a one-line preset. Pure rasterizer, no sim.
- **Comet** — a **new render-kind** (`comet`). **V1: irregular icy nucleus only** (icy ramp + `lumpiness`, same silhouette support). It is its own variant because its eventual params (`tail`, deferred) differ from rocky.

The sim's numeric `kind` field gains ids for any presets the _game_ needs to place (e.g. comet); the viewer itself selects presets directly and does not depend on the numeric ids.

### Deferred to a later pass (recorded here so the framework leaves room)

- **Comet tail** — implemented via **sim-particle emission** (approach b): emit massless particles from the nucleus each tick, advected away from the light/solar-wind direction, reusing the shared particle system. Deferred along with atmosphere physics/effects.
- **Atmosphere** — rim glow / scattering on the lit limb.

The `BodyParams`/kind design must not preclude adding a `tail` sub-object and an atmosphere block later.

## The viewer app (layout A — inspector)

A standalone Vite app: fixed **left inspector panel** + **viewport**.

### Viewport

- A Pixi `Application` (like the client) showing one entity centered on the existing CRT-grid background.
- A `ticker` advances time-based motion: auto-rotate (advances the surface phase over time) and cloud drift.
- A zoom-to-fit default plus a zoom control; zoom feeds the LOD tier selection (`selectTier`), so artists can inspect every LOD.

### Left panel

- **Top:** preset dropdown (the 8 presets). Selecting a preset resets the panel to `defaultParamsForPreset(preset)` — which also determines the active render-kind variant.
- **Below:** collapsible param groups, controls built from plain DOM (repo convention — "vanilla DOM for UI"). Every control writes into the live `BodyParams`, bumps the params-version, and the next ticker frame re-rasterizes.
- The panel is **variant-aware**: it renders only the controls present on the active union variant (no city lights on a `rocky` body, no land threshold on `gasgiant`, `lumpiness` only on `rocky`/`comet`). This falls out of the discriminated union — the control set _is_ the variant's field set.

### Control groups

1. **Geometry** — radius, LOD tier (Auto / forced 8–256), reseed button.
2. **Lighting** — light-direction angle (the virtual-light slider) + elevation (z), terminator width, shade bands, ambient (dark-side floor).
3. **Surface** — variant-specific: `noiseScale` + `landThreshold` (terrestrial), `noiseScale` + `craters`/`highlands`/`lumpiness` (rocky), `lumpiness` (comet), `bandScale` (gasgiant).
4. **Colors** — per-stop color pickers for the active variant's ramp(s), preloaded with the preset's default ramp.
5. **Features** — clouds + drift speed, city lights (terrestrial), glow color/intensity, auto-rotate + speed, `luminosity` (star) — each present only on the variants that declare them.

## Determinism

The renderer is client-side and not bound by the sim's determinism rules, but body appearance must remain **stable**: same `BodyParams` → byte-identical output. No `Math.random()` in the rasterizer; surface noise stays seeded by `seed`. The reseed button changes `seed`, not the algorithm.

## Testing

Tests use Vitest and mirror `src/` per repo convention.

### `@orbital-dominion/render` (the testable core — pure functions)

- **Regression lock:** for every existing preset (star, planet, gas giant, desert, ice, moon), `renderBodyPixels(defaultParamsForPreset(preset))` equals the pre-refactor output (RGBA-buffer snapshot). Guarantees the game's look is unchanged by the refactor.
- **Determinism:** same `BodyParams` → byte-identical buffer.
- **Param wiring:** editing a ramp stop / threshold / terminator width changes the expected pixels; the cache key changes when the params-version bumps.
- **Discriminated union:** `defaultParamsForPreset` returns the variant whose `kind` matches the preset's render-kind (e.g. Desert/Ice/Moon/Asteroid → `rocky`).
- **Silhouette:** `rocky`/`comet` at `lumpiness = 0` ≈ a disc; `lumpiness > 0` carves the expected pixels transparent.
- Existing renderer tests move over and keep passing.

### `@orbital-dominion/viewer` (mostly manual — it's a visual tool)

- Unit-test the pure bits only: the `BodyParams` reducer (control edit → new params), preset-switch resetting to defaults, and which controls a given variant exposes.
- Visuals are verified by **running the tool** and looking.

### Tooling

- `npm run typecheck` extended to include `packages/render` and `packages/viewer`.
- Lint/format already cover `packages/*/src` via the existing flat config.

## Out of scope for V1

Recorded as planned follow-ups:

- Comet **tail** (sim-particle, approach b) and **atmosphere** physics/effects.
- **Persistence / preset export** — view-only for now.
- **Server-backed sim** — local in-browser only.
- **Non-celestial entities** (ships, projectiles) — the `BodyParams`/kind framework is built to extend, but V1 is celestial bodies only.
