# Entity Viewer — Design Spec

> **Status:** Design approved (brainstorm 2026-06-09). Scope: a standalone, browser-based viewer/sandbox for artists and testers to spawn a single celestial body and live-tweak its rendering parameters. Requires extracting the existing renderer into a shared package and making it parameter-driven. View-only (no persistence). Comet tail, atmosphere effects, preset export, server-backed sim, and non-celestial entities are explicitly out of scope.

## Goal

Give artists and testers a tool — separate from the game — where they can:

1. **Select a base entity** from a dropdown (V1: the eight celestial body kinds — star, planet, gas giant, desert, ice, moon, comet, asteroid).
2. **Spawn it** into a single-entity, centered scene rendered with the *real* game renderer.
3. **Tweak parameters live** (size, LOD, light direction, colors, biome, surface noise, clouds, night lights, glow, auto-rotate, …) and see the result update in real time.

The tool exists to iterate on look-and-feel fast, without launching the full game. It is **view-only**: nothing is saved or exported back into the game yet.

A secondary, equally important outcome: the renderer becomes **parameter-driven**. Every visual property that is hardcoded-per-kind today becomes an explicit input. The game keeps its current look by feeding the renderer the same values via a defaults factory.

## Key decisions (from brainstorm)

| Decision | Choice | Rationale |
| --- | --- | --- |
| Tool nature | Live sandbox, entity-centered | Watch the entity under motion (rotate, cloud drift), but with direct artist control. |
| Sim backend | **Local in-browser** | Zero-latency param edits; self-contained single process; still runs the real shared sim/render code. |
| Scene & lighting | **Entity + virtual-light slider** | One entity centered; lighting is a direct slider (not derived from a star's position); optional auto-rotate / cloud drift. |
| V1 entity set | 8 kinds incl. **comet + asteroid** (new) | Comet = irregular icy **nucleus only** (no tail in V1); asteroid = irregular rock. Both are pure-rasterizer silhouette work. |
| Output | **View-only, no persistence** | Lean V1; no game-facing config schema needed yet. |
| Code structure | **Extract `@the-game/render`** | The renderer is shared rendering logic, not client-app logic; both client and viewer import it. |
| UI layout | **Inspector (fixed left panel) + viewport** | Simplest to build; matches the CRT/terminal vibe; viewport stays unobstructed. |

## Architecture & packages

Two new workspace packages, plus a mechanical refactor of the existing renderer.

```
packages/
  shared/    (unchanged — pure sim)
  render/    NEW  @the-game/render   ← renderer extracted from client, made parameter-driven
  client/    (now imports @the-game/render instead of ./renderer)
  server/    (unchanged)
  viewer/    NEW  @the-game/viewer   ← the standalone tool (Vite app)
```

### `@the-game/render`

- Receives the current `client/src/renderer/*` files: `body-shading`, `body-texture`, `body-sprite`, `camera`, `grid`, `interpolation`, `particle-sprite`, and the `index.ts` barrel.
- Depends on `pixi.js` + `@the-game/shared`. `main` points at `src/index.ts` (raw TS, consumed unbuilt — same convention as `shared`).
- The client changes its renderer imports from `./renderer` → `@the-game/render`. No other client code moves.
- Existing renderer tests (`client/tests/renderer/*`) move with the code.

### `@the-game/viewer`

- A Vite app structured like the client (`vite` dev server, `pixi.js`, depends on `@the-game/render` + `@the-game/shared`).
- Runs its own minimal in-browser loop: a single-entity Pixi scene, a `ticker` advancing time-based motion (rotation, cloud drift), and a left-panel DOM UI whose controls write into a live `BodyParams` object that drives the renderer.
- No server, no networking.

**Why it's low-risk:** the extraction is a file-move + import-path update; `npm run typecheck` and the existing tests catch breakage. The game client behaves identically because it passes the same values it does today (see Regression lock below).

## Parameterizing the renderer

Today `renderBodyPixels` takes `{ res, kind, seed, light, features, cloudPhase }` and derives everything else from `kind` internally: the color ramp is a kind→`RAMPS` lookup, the land/ocean threshold is a hardcoded `0.52`, `TERMINATOR_WIDTH`/`SHADE_BANDS` are module constants, and visual size comes from mass. To make those live-editable they must become **inputs**.

### `BodyParams`

A single object carrying the full visual description of one body:

```ts
interface BodyParams {
  kind: BodyKind;                 // star | planet | gasgiant | desert | ice | moon | comet | asteroid
  seed: number;                   // surface-noise seed (reseed button)
  radius: number;                 // visual size (decoupled from mass)
  ramps: { base: Rgb[]; alt?: Rgb[] };          // editable color stops (e.g. land=base, ocean=alt)
  surface: {
    noiseScale: number;
    landThreshold: number;        // planet land/ocean split
    lumpiness: number;            // asteroid/comet silhouette irregularity (0 = disc)
  };
  shading: {
    terminatorWidth: number;
    shadeBands: number;
    ambient: number;              // dark-side brightness floor
  };
  features: {
    clouds: boolean; cloudDrift: number;
    cityLights: boolean;
    glow: boolean; glowColor: Rgb; glowIntensity: number;
    autoRotate: boolean; rotateSpeed: number;
  };
  light: Vec3;                    // fed by the virtual-light slider
}
```

(Exact field set is finalized during implementation; the above is the contract.)

### `renderBodyPixels` rewrite

`renderBodyPixels` is rewritten to read **only** from `BodyParams` — no internal kind→ramp lookups, no module-constant shading values. All current hardcoded behavior moves into a pure factory:

```ts
defaultParamsForKind(kind: BodyKind): BodyParams   // returns exactly today's look per kind
```

- **Game client:** calls `defaultParamsForKind(kind)` → pixel-identical output to today.
- **Viewer:** starts from `defaultParamsForKind(kind)`, then the UI mutates fields live.

Same code path, different source of params.

### Cache invalidation

The texture-cache key (`bodyId:tier:lightBucket:cloudBucket`) is extended with a **params-version counter** bumped on every edit, so any param change in the viewer forces a re-rasterize without hashing the whole object. The game (params never change after creation) sees a stable version and caches exactly as before.

## New kinds: comet & asteroid

Both break the "everything is a shaded disc" assumption (`d2 > 1` test) and need an **irregular silhouette**: the disc check becomes an angle-modulated radius,

```
r(θ) = 1 - lumpiness · noise(θ, seed)        // pixel inside if d² < r(θ)²
```

- **Asteroid** (kind id `6`) — lumpy rock. Reuses the existing rocky shading path (`moon`/`rust` ramps, crater/highland noise). Pure rasterizer, no sim. Adds `surface.lumpiness`.
- **Comet** (kind id `7`) — **V1: irregular icy nucleus only.** Same silhouette trick, icy ramp. No tail.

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

- **Top:** entity-kind dropdown (the 8 kinds). Selecting a kind resets the panel to `defaultParamsForKind(kind)`.
- **Below:** collapsible param groups, controls built from plain DOM (repo convention — "vanilla DOM for UI"). Every control writes into the live `BodyParams`, bumps the params-version, and the next ticker frame re-rasterizes.
- The panel is **kind-aware**: groups/controls irrelevant to the current kind are hidden (no city lights on a moon, no land threshold on a gas giant, lumpiness only on asteroid/comet).

### Control groups

1. **Geometry** — radius, LOD tier (Auto / forced 8–256), reseed button.
2. **Lighting** — light-direction angle (the virtual-light slider) + elevation (z), terminator width, shade bands, ambient (dark-side floor).
3. **Surface / Biome** — noise scale, land/ocean threshold (planet), lumpiness (asteroid/comet) — shown contextually per kind.
4. **Colors** — per-stop color pickers for the active ramp(s), preloaded with the kind's default ramp.
5. **Features** — clouds + drift speed, city lights, glow color/intensity, auto-rotate + speed (each gated to kinds where it applies).

## Determinism

The renderer is client-side and not bound by the sim's determinism rules, but body appearance must remain **stable**: same `BodyParams` → byte-identical output. No `Math.random()` in the rasterizer; surface noise stays seeded by `seed`. The reseed button changes `seed`, not the algorithm.

## Testing

Tests use Vitest and mirror `src/` per repo convention.

### `@the-game/render` (the testable core — pure functions)

- **Regression lock:** for every existing kind, `renderBodyPixels(defaultParamsForKind(kind))` equals the pre-refactor output (RGBA-buffer snapshot). Guarantees the game's look is unchanged by the refactor.
- **Determinism:** same `BodyParams` → byte-identical buffer.
- **Param wiring:** editing a ramp stop / threshold / terminator width changes the expected pixels; the cache key changes when the params-version bumps.
- **Silhouette:** asteroid/comet at `lumpiness = 0` ≈ a disc; `lumpiness > 0` carves the expected pixels transparent.
- Existing renderer tests move over and keep passing.

### `@the-game/viewer` (mostly manual — it's a visual tool)

- Unit-test the pure bits only: the `BodyParams` reducer (control edit → new params), kind-switch resetting to defaults, and which control groups are visible per kind.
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
