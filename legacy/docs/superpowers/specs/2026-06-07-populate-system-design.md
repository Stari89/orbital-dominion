# Populate the Star System — Design Spec

> **Status:** Design approved (brainstorm 2026-06-07). Expands the single planet+moon into a full system: 4 planets (one a gas giant with 4 moons, two small rocky worlds), the existing ocean world + moon, and 3 comets on eccentric orbits. Adds new render kinds so the body types look distinct. Builds on the scale spec (`2026-06-07-system-scale-design.md`) and its generation rules.

## Goal

Make the system feel populated and varied: a dominant star, an inner rocky world, the ocean home world, a banded gas giant with a family of 4 moons, a cold outer world, and 3 comets streaking through on elongated orbits — all following the established scale/Hill-sphere rules, all visually distinct.

## Body roster

`G = 0.1`, star `Sol` mass `3,900,000` at origin (unchanged). Visual radius and kind are explicit per body (decoupled from mass — see scale spec). Circular orbital velocity `v = sqrt(G·M_central / r)` (relative to the primary; moons add the planet's velocity), matching `createMatch` convention.

| id    | body        | kind       | mass      | orbit (from primary)             | visual r | period   | notes                                      |
| ----- | ----------- | ---------- | --------- | -------------------------------- | -------- | -------- | ------------------------------------------ |
| 0     | Sol         | star       | 3,900,000 | center                           | 90       | —        | wobbles ~90u around barycenter (see below) |
| 1     | (desert)    | desert     | 500       | 450 (Sol)                        | 11       | ~1.6 min | inner rocky, fast                          |
| 2     | Varek-7     | ocean      | 66,600    | 900 (Sol)                        | 18       | ~4.5 min | home world                                 |
| 3     | Kael        | moon       | 50        | 70 (Varek-7)                     | 6.25     | ~29 s    | existing                                   |
| 4     | (gas giant) | gasgiant   | 150,000   | 2400 (Sol)                       | 42       | ~20 min  | heaviest planet; 4 moons                   |
| 5–8   | gg moons ×4 | moon       | 40 each   | 65 / 125 / 185 / 245 (gas giant) | 5        | —        | staggered, all bound                       |
| 9     | (icy)       | ice        | 500       | 3800 (Sol)                       | 10       | ~39 min  | cold outer world                           |
| 10–12 | comets ×3   | ice (tiny) | 1 each    | eccentric (see below)            | 2.5      | varies   | streak past Sol                            |

**13 bodies total.** `createGameState`'s `maxBodies` is currently 10 → **bump to 18** for headroom.

Names: the desert/icy/gas-giant/comets get placeholder names in `BODY_NAMES` (client) — e.g. `['Sol','Varek-7','Kael', ...]` is keyed by body order; extend it (or fall back to `Body N`). Exact names are cosmetic and can be chosen at implementation.

### Comets (eccentric orbits)

Comets are tiny bodies (mass 1 → negligible gravity, but still gravitationally _affected_). Each is placed at **aphelion** with a tangential velocity from the vis-viva equation, producing an ellipse that swings in toward Sol and back out:

```
a_semi = (r_peri + r_aph) / 2
v_aphelion = sqrt(G · M_sol · (2 / r_aph − 1 / a_semi))   // tangential (perpendicular to the Sol→comet radius)
```

| comet | perihelion | aphelion | start angle | eccentricity |
| ----- | ---------- | -------- | ----------- | ------------ |
| 1     | 250        | 2600     | 30°         | ~0.82        |
| 2     | 500        | 4000     | 160°        | ~0.78        |
| 3     | 150        | 5200     | 255°        | ~0.94        |

Placed at `r_aph·(cos θ, sin θ)` with velocity `v_aphelion` perpendicular to that radius (counterclockwise). Different angles/orientations give visual variety. Comets render as small pale-icy dots (the `ice` kind at tiny radius — see Rendering); **tails are out of scope** (a later `comet` kind could add a Sol-pointing tail).

### Why these masses / distances (generation rules applied)

- **Gas giant is the heaviest planet (150,000 ≈ 2.3× Varek-7)** — gas giants should dominate. Placed far out (2400) so its large Hill radius (`2400·(150000/(3·3.9M))^(1/3) ≈ 560`) holds 4 well-spread moons (out to 245 = ~0.44·Hill, each clearing its 42-radius disc) while its tug on the inner planets falls off with distance.
- **Heavy giant ⇒ the star wobbles** ~`2400·150000/(3.9M+150000) ≈ 89` units around the system barycenter, and the other planets feel perturbation. This is authentic n-body behaviour; the momentum-pin keeps the whole system centered. **Stability over a match is verified by simulation** (Testing) and tuned (mass/orbit) only if a body is actually ejected.
- **Inner rocky fast, outer icy slow** — periods follow `2π·sqrt(r³/(G·M_sol))` with the fixed star mass.
- **Spacious** — every body is ~0.3–2.7% of its orbit radius.
- **Momentum pinned** — the existing net-momentum-cancel in `createMatch` runs over all bodies (incl. comets) so the system never drifts.

## Rendering: new body kinds

Extend `BODY_KIND` (shared `physics/types.ts`) and the client renderer. Current ids: `Star:0, Planet:1, Moon:2`. Add:

```
GasGiant: 3, Desert: 4, Ice: 5
```

(Comets reuse `Ice` at tiny radius — no separate kind this pass. Gas-giant moons reuse `Moon`.)

Client `body-shading.ts`:

- `bodyKindFromId` maps `3→'gasgiant'`, `4→'desert'`, `5→'ice'` (alongside existing 0/1/2). The `BodyKind` string union gains `'gasgiant' | 'desert' | 'ice'`.
- New color ramps (5 stops each, dark→light): `gas` (brown→cream, e.g. `#5a3a1a…#f5e7c0`), `rust`/desert (`#3a1505…#e0a877`), `ice` (pale grey-blue, e.g. `#2a2d31…#cdd2d6`).
- `renderBodyPixels` gains branches:
  - **gasgiant** — horizontal latitude bands (no continents): combine the sphere-shading band index with a `sin(latitude·freq + noise)` stripe offset into the `gas` ramp.
  - **desert / ice** — a shared "rocky" surface: value-noise patches (lighter highlands, darker craters) into the `rust` / `ice` ramp respectively (like the moon branch but with the chosen ramp and a lighter-patch term).
- `kindColor` (body-sprite blip color) gains entries for the new kinds (gas→amber, desert→rust, ice→pale).
- The existing LOD / terminator / chunky-pixel behaviour applies unchanged to all kinds (they all go through `renderBodyPixels` + `selectTier`).

Server `match.ts` sets each body's `kind` + `radius` explicitly (the pipeline from the scale work already carries them).

## Affected files

- `packages/shared/src/physics/types.ts` — extend `BODY_KIND` (GasGiant/Desert/Ice).
- `packages/server/src/match.ts` — add the new bodies (desert, gas giant + 4 moons, icy, 3 comets) with masses/orbits/radii/kinds; bump `maxBodies` to 18 (in `createGameState`).
- `packages/client/src/renderer/body-shading.ts` — extend `BodyKind` union, `bodyKindFromId`, ramps (`gas`/`rust`/`ice`), `renderBodyPixels` branches (gasgiant, rocky desert/ice).
- `packages/client/src/renderer/body-sprite.ts` — `kindColor` entries for new kinds.
- `packages/client/src/main.ts` — extend `BODY_NAMES` (or rely on the `Body N` fallback).
- `packages/server/tests/match.test.ts` — extend with assertions for the new bodies (count, gas-giant Hill room for its moons, comet eccentricity, momentum still ~0).
- `packages/client/tests/renderer/body-shading.test.ts` — extend `bodyKindFromId` test for 3/4/5.

## Out of scope

- **Comet tails** (a `comet` render kind with a Sol-pointing tail) — comets are simple icy dots for now.
- **Unit delta-v retune** near the heavy bodies (carried over from the scale spec).
- Procedural generation — bodies are hand-authored in `createMatch`; the generation _rules_ (scale spec Part 3) are followed, not codified into a generator.
- Asteroid belt, rings, additional star.

## Testing

- **Server unit tests (`match.test.ts`):** body count == 13; net momentum ≈ 0 (still); gas-giant Hill radius vs its 4 moon distances (each moon < 0.45·Hill → bound); each comet's orbit is eccentric (compute eccentricity from position + vis-viva energy/angular-momentum → e in a sane (0.7, 0.97) band); planet periods in expected bands. Deterministic (`createMatch` fixed inputs).
- **Client unit test:** `bodyKindFromId` maps 3/4/5 to `'gasgiant'/'desert'/'ice'`.
- **Pure rasterizer:** `renderBodyPixels` for the new kinds returns a correctly-sized opaque-in-disc buffer; gas giant shows horizontal banding (e.g. rows differ in a banded pattern), desert/ice use their ramps (sample a center pixel's color family).
- **Visual smoke:** launch; zoom across the system and confirm: distinct looks (banded gas giant, rust desert world, pale icy world, comets as icy specks); the gas giant's 4 moons are visible and spread; comets visibly travel on elongated paths (fast near Sol, slow at aphelion). **Simulate several minutes** and confirm nothing is ejected — the gas giant's moons stay bound, the comets stay on their ellipses, and the planets remain bound to Sol (tune masses/orbits if not).
