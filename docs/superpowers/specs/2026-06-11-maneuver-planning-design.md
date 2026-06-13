# Maneuver Planning & Burn Execution — Design

**Date:** 2026-06-11
**Status:** Approved (autonomous session — user delegated design decisions)

## Problem

The simulation, combat, rendering, and networking all work, but the player cannot do anything: units are pre-placed and auto-fight, and no client UI issues commands. The `thrust` protocol message exists but nothing sends it, the server applies it without any ownership check, and every client is told it is `player1`.

This feature closes the interaction loop: **select your ship → plan a burn by dragging → see the predicted trajectory → release to execute**. It is the first real player verb, and it exercises the shared-simulation architecture as designed (client steps the same deterministic integrator the server runs).

## Goals

- Player can issue delta-v burns to ships they own, and only to ships they own.
- While planning, the client renders the predicted trajectory for the planned burn _and_ the current ballistic path, computed with the shared integrator.
- Server assigns real player identities (first connection → player 1, second → player 2, later → spectator) and validates command ownership.
- Fully deterministic prediction: same snapshot + same burn → same predicted path.

## Non-goals

- No autopilot / transfer planning / rendezvous solving.
- No client-side prediction-reconciliation of the _live_ sim (still interpolation-only).
- No queued/scheduled burns (burns execute on the next server tick).
- No auth beyond slot assignment; no reconnection to a previous slot.

## Design

### 1. Shared: trajectory prediction (`packages/shared/src/physics/prediction.ts`)

A pure, allocation-conscious prediction engine:

```ts
interface PredictionContext { /* pre-allocated scratch SimState: bodies + 1 particle */ }
createPredictionContext(maxBodies: number): PredictionContext

predictTrajectory(
  ctx: PredictionContext,
  sim: SimState,            // read-only source snapshot
  particleIndex: number,
  dvx: number, dvy: number, // burn applied at t=0 (0,0 = ballistic path)
  steps: number,            // integration steps of DT each
  stride: number,           // record every Nth point
): { points: Float64Array; count: number }  // x,y interleaved
```

- Copies bodies and the one particle into the scratch state, applies the burn delta-v to the particle velocity as given (budget clamping is the caller's job — the client clamps in the maneuver layer, the server in `applyBurn`), then runs `stepBodies` + a single-particle step loop for `steps` ticks of `DT`, recording every `stride`-th position.
- Bodies must be stepped too — moons and planets move meaningfully within the prediction horizon.
- Pure function of inputs; no RNG, no Map/Set iteration. Reuses the existing Velocity Verlet integrator path so predicted physics === server physics.
- Default horizon: 900 steps (90 s at DT = 0.1), stride 3 → 300 points. ~18 bodies × 900 steps is well under a millisecond; recomputing on every drag mousemove and every snapshot is fine.
- Prediction is ballistic-only: it ignores other ships' future burns, combat, and despawns. That is physically honest and clearly communicated by only drawing the path for the selected unit.

### 1b. Shared: burn application (`packages/shared/src/ecs/burn.ts`)

Hegemony units are energy-based (`fuel: 0` in `units.ts` — "they use energy for movement"), so burns cannot draw from fuel alone. A GameState-level command:

- `getBurnBudget(state, index)` — remaining delta-v budget: `energy[index]` if `maxEnergy[index] > 0`, else `sim.particles.fuel[index]`. One unit of energy buys one unit of delta-v.
- `applyBurn(state, index, dvx, dvy)` — clamps |Δv| to the budget, applies to velocity, deducts from the owning pool (energy or fuel). Same clamping rule as `applyThrust`; `applyThrust` remains as the raw SimState primitive. Energy-based movement deliberately shares the weapon-energy pool — moving trades off with shooting, which matches the faction design.

The server applies burns via `applyBurn`; the client uses `getBurnBudget` for drag clamping and HUD display.

### 2. Protocol: id-based burn command + real player identity

`packages/shared/src/network/protocol.ts`:

- Replace `{ type: 'thrust'; particleIndex; dvx; dvy }` with `{ type: 'burn'; entityId: number; dvx: number; dvy: number }`. Entity ids are stable; particle indices can be reused by projectile spawn slots, so an index captured at click time could point at a different particle by the time the server applies it.
- `joined` message gains `playerSlot: 1 | 2 | 0` (0 = spectator) alongside the existing `playerId` string.

### 3. Server: player slots + ownership validation

`packages/server/src/network/ws-server.ts`:

- Track slot assignment per socket (`Map<ServerWebSocket, number>`): first free slot of {1, 2} on open, slot 0 (spectator) otherwise. Slot freed on close. `joined` reports the assigned slot.
- `burn` handling: look up the socket's slot; spectators' commands are dropped with an `error` message. Queue `{ entityId, dvx, dvy, slot }` on the match.

`packages/server/src/match.ts`:

- `pendingCommands` becomes id-based. At tick time, each command resolves `entityId → particleIndex` (linear scan of active particles — ≤200, trivial), then validates:
  - particle exists and is active,
  - `state.owner[index]` matches the command's slot (OWNER_PLAYER1 / OWNER_PLAYER2),
  - `state.unitType[index]` is a ship, not a projectile.
  - Invalid commands are silently dropped (no error round-trip needed at tick time; the client UI already prevents them).
- Valid commands apply via `applyBurn` (budget clamping as described in 1b).

### 4. Client: drag-to-burn UX

`packages/client/src/input/` — a small maneuver state machine, kept as pure data + functions so it is unit-testable without Pixi:

- **Idle:** left-click selects nearest particle (existing behavior). Selecting any unit shows its ballistic path (faint line). HUD shows owner and "yours/enemy".
- **Planning:** left-button press _on the selected own unit_ (within the existing 5/zoom px pick radius) starts a burn drag instead of a re-select. While dragging:
  - Δv vector: direction = drag direction in world space; magnitude = drag length in screen px × `DV_PER_PIXEL` (constant, tuned so a ~100 px drag ≈ 2 units of Δv — meaningful against the ~20 units/s orbital speeds), clamped to the unit's remaining Δv budget (`getBurnBudget`). Screen-px magnitude keeps the gesture feel zoom-independent.
  - Render: an arrow from the ship along the Δv direction, the planned trajectory (bright line) and the ballistic path (faint line), both recomputed each frame from the latest snapshot.
  - HUD shows planned |Δv| and Δv budget remaining after the burn.
- **Commit:** mouse release sends `{ type: 'burn', entityId, dvx, dvy }`. **Cancel:** Escape during drag aborts without sending.
- Enemy/neutral units can be selected for inspection but never enter Planning.
- Burn drags use the left button only; camera pan stays on middle/right drag — no conflict.

### 5. Rendering: trajectory overlay (`packages/render`)

- `createTrajectoryVisual()` / `updateTrajectoryVisual(vis, points, count, camera, w, h, style)` — a Pixi `Graphics` polyline converting predicted world points to screen space each frame, consistent with how body/particle visuals work. Two style variants: `planned` (bright phosphor green) and `ballistic` (dim).
- Lives in `@orbital-dominion/render` next to the particle/body visuals; the client owns _when_ to show it, the render package owns _how_.

### 6. HUD additions (`packages/client/src/ui/hud.ts`)

- Selected panel: add owner ("YOURS" / "ENEMY" / "NEUTRAL") and HP.
- During planning: `ΔV: 3.2 | budget after: 91.8`.
- Top bar: show `YOU ARE: PLAYER 1` (or 2 / SPECTATOR) from the join message.

## Error handling

- Server: malformed/unknown entity ids, commands from spectators, commands for enemy or projectile entities → dropped (spectator case answers with an `error` message; the rest are silent drops since the UI prevents them and silence avoids feedback loops from stale snapshots).
- Client: selection of a despawned particle already cleared on snapshot apply (existing); a drag in progress on a unit that dies mid-drag is cancelled when the snapshot marks it inactive.
- `applyBurn` handles zero-budget and clamping.

## Testing

- **shared/burn:** `getBurnBudget` picks energy for energy units and fuel otherwise; `applyBurn` clamps to budget, deducts from the right pool, rejects inactive/zero-budget entities.
- **shared/prediction:** ballistic prediction over N steps matches actually stepping a cloned full sim N steps (the determinism contract); burn changes the path; stride/point-count math; context reuse produces identical results.
- **server:** slot assignment (1st→1, 2nd→2, 3rd→0, slot freed on disconnect); burn from owner applies thrust; burn for enemy unit / projectile / bad id / spectator does nothing.
- **client:** maneuver state-machine transitions (idle→planning→commit/cancel) as pure-function tests; Δv scaling and fuel clamp.
- **render:** trajectory visual point-transform smoke test (consistent with existing render test style).

## Constants

In shared (so both ends agree): `PREDICTION_STEPS = 900`, `PREDICTION_STRIDE = 3`. Client-only: `DV_PER_PIXEL = 0.02` (drag px → Δv; 100 px ≈ 2 Δv), adjustable after playtesting.
