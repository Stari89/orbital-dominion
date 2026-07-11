# Main Base — Design Spec

> **Status:** First playable-unit slice. Scope intentionally minimal: introduce the base
> as an entity with HP, render it, make it selectable. Production, ground defenses, fog,
> and faction-specific colony variants are explicitly out of scope (future slices).

## Context

The game currently spawns a hardcoded **starter fleet** of ships per player around the
planet, but has **no "base"/"colony" entity** — despite the gameplay design
([`2026-05-26-gameplay-design.md`](2026-05-26-gameplay-design.md)) centering on a main
colony that anchors the economy, produces units, and is the destruction-victory target.

This slice introduces the **main base** as the first real playable unit: a stationary
structure sitting on a celestial body, owned by a player, with an HP pool, selectable to
inspect. It is the foundation everything later (production, defenses, victory) builds on.

## Decisions (from brainstorming)

- **Scope:** Base entity + selection + HP only. No production, defenses, radar/fog yet.
- **Physics:** Base is **anchored to a body** — its position tracks the body every tick so
  it stays "on" its colony world as that world orbits the star.
- **Starter fleet:** **Replaced.** `createMatch` no longer spawns the fleet; each player
  starts with a single base. (`spawnFleet` stays in the codebase for later reuse.)
- **Placement constraint:** A base may sit only on **Terrestrial, Rocky/Moon, Desert, or
  Ice/Comet** bodies. It may **not** be placed on a **Star** or **Gas Giant**.

## Architecture

### 1. New unit type + stats (`packages/shared/src/ecs`)

- `types.ts`: add `Base` to the `UnitType` enum in the generic range (e.g. `Base: 2`).
- `units.ts`: add a `UnitStats` entry for `Base` — high HP (e.g. `1000`), `maxEnergy: 0`,
  `fuel: 0`, `mass: 0` (anchored → physics-irrelevant), a placeholder `sensorRange`, and
  `cost: { minerals: 0, drift: 0 }` (pre-built at match start). No weapon entry (no combat).

### 2. Anchor mechanism (`packages/shared/src/ecs/anchor.ts` — new)

Add three parallel component arrays to `GameState` (and `createGameState`):

- `anchorBody: Int32Array` — index of the body this entity is glued to (`-1` = free, the
  default for all normal units/projectiles).
- `anchorDx: Float64Array`, `anchorDy: Float64Array` — fixed world-space offset from the
  body center.

New pure system `applyAnchors(state)`:

> For each particle with `anchorBody[i] >= 0`: set its position to
> `bodies.{x,y}[anchorBody] + {anchorDx,anchorDy}[i]` and its velocity to the body's
> velocity. This overrides whatever gravity integration produced for that particle.

Called in `tickMatch` **immediately after `stepSimulation`** (before targeting/combat), so
the base is snapped back onto its world each tick. Setting velocity = body velocity keeps
the value coherent for any consumer (prediction, future client-side use).

### 3. Placement validation (`packages/shared/src/ecs`)

`canPlaceBaseOn(kind: BodyKind): boolean` — returns `true` for Terrestrial, Moon/Rocky,
Desert, Ice; `false` for Star and Gas Giant. Used by spawn logic; throws if a base is
spawned on an invalid body, so misconfiguration fails loudly.

### 4. Spawning bases (`packages/shared/src/ecs` + `packages/server/src/match.ts`)

Add a `spawnBase(state, { ownerId, bodyIndex, dx, dy })` helper that validates the body
kind via `canPlaceBaseOn`, spawns a `Base` entity via the existing `spawnEntity` at the
body's position + offset (co-moving with the body), and sets the anchor components.

In `createMatch`:

- Remove the `spawnFleet` loop.
- Spawn one base per roster entry. **Player 1 → the planet** (Varek-7, body index 1);
  **Player 2 → the moon** (Kael, body index 2). Both are valid placeable kinds and sit near
  each other for early testing. (Body assignment is easy to revisit; surfaced here for
  review.)
- The existing barycenter-correction loop at the end of `createMatch` still runs; anchored
  bases are re-snapped every tick regardless, so it does not affect them.

### 5. Serialization (`packages/shared/src/network`)

Follow the documented convention (component → `GameState` + `SerializedSimState` + both
maps): add `anchorBody` / `anchorDx` / `anchorDy` to `SerializedSimState`, `serializeState`
(`match.ts`), and `deserializeState`. Keeps the wire state symmetric and future-proofs
client-side prediction. Cost is negligible (3 numbers × a handful of entities).

### 6. Client rendering + interaction (`packages/client`, `packages/render`)

- **Distinct visual:** thread `unitType` (or a derived `isBase` flag) into
  `updateParticleVisual` so a base draws differently from a ship — e.g. a larger green
  square/diamond outline with no motion trail (it doesn't move relative to its world).
  Selection ring logic is reused unchanged.
- **Selection + info:** already works. `pickParticle` finds the base by proximity;
  `applySelection` highlights it; `buildHudModel`/`updateHud` already display owner + HP +
  maxHp. No new HUD code required (verify the base reads sensibly — `Δv 0` is acceptable, or
  suppress the Δv line for zero-budget units as a small polish).

### 7. Burn safety (`packages/server/src/match.ts`)

`applyPendingBurns` must **ignore burns targeting anchored units** (`anchorBody[idx] >= 0`),
alongside the existing projectile guard. Bases are selectable but not maneuverable; even
without this the anchor re-snap would cancel the burn, but the explicit guard is the correct
rule and avoids wasting a player's fuel/energy budget.

## Data Flow

```
createMatch → spawnBase (per player) → sets unitType=Base, hp, anchorBody/dx/dy
tickMatch:  applyPendingBurns (skips anchored) → stepSimulation → applyAnchors (snap base to body)
            → targeting/combat (base has no weapon) → serialize (incl. anchor fields) → broadcast
client:     deserialize → interpolate → render base as distinct icon; click to select → HUD shows HP
```

## Testing

- **shared/ecs:**
  - `spawnBase` creates a `Base` with correct HP and anchor components; rejects invalid body
    kinds (Star, Gas Giant).
  - `applyAnchors` snaps an anchored particle to `bodyPos + offset` and sets velocity to the
    body's velocity; leaves free particles (`anchorBody = -1`) untouched.
  - `canPlaceBaseOn` returns expected booleans per kind.
- **shared/network:** serialize → deserialize round-trips the three anchor arrays.
- **server/match:**
  - `createMatch` spawns exactly one base per player and **no** fleet units.
  - After several `tickMatch` calls, each base's position still equals its body's position +
    offset (it tracks the orbiting world, doesn't drift off on its own trajectory).
  - `applyPendingBurns` does not move an anchored base when a burn is queued for it.
- **client:** existing selection/HUD tests still pass; add coverage that a base index is
  pickable and reports HP (extend fixtures if needed).

## Out of Scope (future slices)

Unit production from the base; ground defenses / colony weapons; sensor range & fog of war;
faction-specific colony infrastructure; destruction-victory wiring (base death → player
loss); placing bases on different/asymmetric bodies as a balance decision.
