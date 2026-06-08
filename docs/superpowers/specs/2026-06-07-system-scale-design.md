# Star System Scale — Design Spec

> **Status:** Design approved (brainstorm 2026-06-07). Two parts: (1) concrete rescale of the current Sol/Varek-7/Kael system for a more realistic _feel_, and (2) the generation **rules** those values generalize into, for future systems.

## Goal

Make the star system feel like real space — small bodies in a large void, a star that dwarfs its planets, and a moon that reads as a separate companion — while keeping orbital motion lively (a few-minute planet orbit) and not disturbing the existing combat-scale tuning around the planet.

## Decisions (from brainstorm)

- **Spacious:** the planet should appear ~2% of its orbit radius (bodies are specks; lots of void). Achieved by **expanding orbital distances**, not shrinking bodies — so the _spatial_ scale near the planet (body sizes, weapon ranges, unit spacing) is untouched. (Gravity _strength_ near the planet does change — see the heavier-planet decision below — which is a separate, energetic concern.)
- **Fast orbit:** planet orbits the star in ~4.5 min.
- **Big star:** Sol's visual radius ≈ 5× the planet's.
- **Separated moon:** the moon orbits clearly off the planet (not hugging it), and stays gravitationally bound.
- **Fast orbit + separated moon** are physically coupled through the Hill sphere; we keep both by making the **planet heavier** (enlarges the moon's stable zone) rather than lightening the star. Accepted cost: stronger gravity near the planet → unit/projectile delta-v needs retuning later (out of scope here).

## Part 1 — Current system values

`G` stays `0.1`. New per-body values:

| Body        | kind   | mass (was → now)       | orbit radius (was → now)  | visual radius (was → now) |
| ----------- | ------ | ---------------------- | ------------------------- | ------------------------- |
| **Sol**     | star   | 50,000 → **3,900,000** | center (0,0)              | ~30 → **90**              |
| **Varek-7** | planet | 1,000 → **66,600**     | 100 → **900** (from Sol)  | 18 (unchanged)            |
| **Kael**    | moon   | ~10 → **50**           | 20 → **70** (from planet) | 6.25 (unchanged)          |

Derived (circular-orbit) velocities, matching the existing `createMatch` convention (`v = sqrt(G·M_central / r)`, moon velocity added to planet velocity):

- Planet: `vy = sqrt(0.1 · 3,900,000 / 900) ≈ 20.8`
- Moon: `moonV = sqrt(0.1 · 66,600 / 70) ≈ 9.75`; spawned at `x = 900 + 70 = 970`, `vy = 20.8 + 9.75 ≈ 30.55`

The existing **net-momentum pin** in `createMatch` still runs after placement, so the system stays centered.

Sanity checks:

- **Planet period:** `T = 2π·sqrt(900³ / (0.1·(3.9M+66.6k))) ≈ 269 s ≈ 4.5 min.` ✓
- **Spaciousness:** planet visual radius 18 / orbit 900 = **2%**. ✓
- **Moon stability:** planet Hill radius `r_H = 900·(66,600 / (3·3.9M))^(1/3) ≈ 161`. Moon at 70 = **0.44·r_H** → bound (rule: keep < ~0.4–0.45·r_H). ✓
- **Visual separation:** moon orbit 70 > planet radius 18 + moon radius 6.25 + margin. ✓

**Accepted cost (out of scope to fix here):** gravity near the planet rises by `G·m_planet`: 100 → 6,660 (~**66×**), so units/projectiles operating near the planet need ~`sqrt(66) ≈ 8×` more delta-v/fuel. Tracked as a follow-up. **Lever:** the required planet mass scales with `(moon_distance)³`, so a moon at ~55 instead of 70 cuts the planet mass (and the retune) to ~5×. We chose 70 for the separation; revisit if the retune proves painful.

## Part 2 — The architectural change: decouple visual size & kind from mass

Today a body's **kind** (`bodyKind(mass)`) and **visual radius** (`massToRadius(mass)`) are both derived from physics mass. The new values break that:

- A 66,600-mass planet would classify as a _star_ (mass ≥ 10,000 threshold) and render as one.
- The log-scale size formula clamps at 30, so a 3.9M-mass star and a 66.6k-mass planet would render nearly the same size — Sol could not be 5× the planet.

**Fix:** carry **explicit `radius` (visual, world units) and `kind` per body**, independent of mass. Mass stays purely physical (gravity); radius and kind are authored data.

Concretely:

- `Body` (`packages/shared/src/physics/types.ts`) gains `radius: number` and `kind: number` (0 = star, 1 = planet, 2 = moon).
- `SimState.bodies` (the typed-array store) gains parallel arrays `radius: Float64Array` and `kind: Uint8Array`; `createSimState` allocates them and `addBody` writes them.
- `SerializedSimState.bodies` gains `radius: number[]` and `kind: number[]`; server `serializeState` and client `deserializeState` include them.
- Client `createBodyVisual` takes the body's `kind` and `radius` directly (from the snapshot) instead of calling `bodyKind`/`massToRadius`. `main.ts` passes them through; `findStarIndex` can use `kind === 0` instead of max-mass.
- `body-shading.ts`: the `BodyKind` type stays (string union used by the rasterizer); a small mapper turns the numeric `kind` (0/1/2) into `'star'|'planet'|'moon'`. `bodyKind(mass)` and `massToRadius(mass)` are no longer used for bodies — remove them (or, if any test/other caller remains, leave the pure functions but stop using them in the body path).

The physics simulation ignores `radius`/`kind` — bodies remain point masses for gravity.

## Part 3 — Generation rules (for future systems)

These generalize the values above into authoring rules a future system generator (or hand-author) follows. They are **guidelines for choosing data**, not runtime code in this spec.

1. **Bodies are specks.** A planet's visual radius ≈ 1–3% of its orbital radius (orbital distances ≈ 30–100× body radii).
2. **Stars dwarf planets.** Star visual radius ≈ 4–6× the largest planet's visual radius. (Capped for playability, not literal realism.)
3. **Visual radius is authored, not mass-derived.** Choose it for readability/aesthetics.
4. **Orbital pace via star mass.** Pick star mass so the main planet's period `T = 2π·sqrt(r³/(G·M_star))` lands in a target band (~3–6 min).
5. **Moon stability (key rule).** A moon's orbit around its planet must be `< ~0.4 · r_Hill`, where `r_Hill = a_planet · (m_planet / (3·m_star))^(1/3)`; and `> planet_radius + moon_radius + margin` for visual separation.
6. **Planet mass couples to moons + fast orbits.** To host a moon at distance `d` with a fast planet orbit, `m_planet ≥ 3·m_star·(d / (0.4·a_planet))³`. Heavier planet ⇒ stronger local gravity ⇒ unit delta-v near it scales as `sqrt(G·m_planet)`. Budget this against unit tuning.
7. **Pin net momentum.** Zero the system's total momentum so it never drifts off-screen (already implemented in `createMatch`).
8. **Determinism.** All system parameters are explicit authored data (or seeded generation), never derived from non-deterministic sources at runtime.

## Affected files

- `packages/shared/src/physics/types.ts` — `Body` + `SimState.bodies` add `radius`, `kind`.
- `packages/shared/src/physics/simulation.ts` — `createSimState` allocates the new arrays; `addBody` writes them.
- `packages/shared/src/network/protocol.ts` — `SerializedSimState.bodies` add `radius`, `kind`.
- `packages/shared/src/network/deserialize.ts` — deserialize the new arrays.
- `packages/server/src/match.ts` — `serializeState` includes them; `createMatch` uses the new masses/orbits/radii/kinds.
- `packages/shared/src/physics/constants.ts` — update the now-stale "r=100, ~90 s" comment on `G`.
- `packages/client/src/renderer/body-sprite.ts` — `createBodyVisual(kind, radius, name)` instead of mass-derived helpers.
- `packages/client/src/main.ts` — pass `kind`/`radius`; `findStarIndex` → kind-based.
- `packages/client/src/renderer/body-shading.ts` — numeric-kind→string mapper; drop `bodyKind`/`massToRadius` from the body path.

## Out of scope

- Retuning unit/projectile delta-v and fuel for the stronger local gravity (separate task).
- A procedural system **generator** — we hand-author the current system now; Part 3 documents the rules a generator will later follow.
- Multiple planets / asteroid belts / additional moons.
- Integrator/tick-rate changes — 10 Hz looks adequate for these dynamics; revisit only if close orbits visibly jitter.

## Testing

- **Server unit test (extend `match.test.ts`):** net momentum still ≈ 0; planet orbital period within ~4–5 min (`2π·sqrt(r³/(G·M_star))`); moon orbit radius < 0.45 × planet Hill radius (encodes the stability rule).
- **Determinism:** `createMatch` produces identical body arrays across runs (it already does — fixed inputs).
- **Visual smoke:** launch, confirm Sol clearly dwarfs Varek-7, the moon sits visibly off the planet, the system stays centered, and the planet visibly orbits over a few minutes. **Simulate a few minutes and confirm the moon stays bound** (the stability check that motivated the heavier planet).
