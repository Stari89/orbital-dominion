# Client main.ts Decomposition — Design

**Date:** 2026-06-11
**Status:** Approved
**Scope:** `packages/client/src/` — structural refactor, zero behavior change.

## Problem

`packages/client/src/main.ts` is a 483-line monolith. Its single `boot()` function mixes
six responsibilities:

1. Pixi app bootstrap and scene setup (app, camera, world container, grid, trajectory visuals)
2. Visual pool management (`rebuildVisuals`, `reconcileParticleVisuals`, selection highlight)
3. Snapshot/session lifecycle (`currentState`, `playerSlot`, `pausedBy`, interpolation buffer,
   prediction context, `applyState`)
4. Network message handler wiring (`conn.onJoined`, `onSnapshot`, `onPaused`, …)
5. Game input: particle selection (click), burn-drag (mousedown/move/up + `suppressClick`),
   layered Escape / Space keyboard handling, pause toggle
6. Per-frame render loop: FPS counter, grid, interpolated body/particle updates, trajectory
   previews, HUD model assembly, pause-menu updates

Consequences: none of the decision logic (particle picking, Escape layering, snapshot-driven
drag cancellation, HUD model assembly) can be unit-tested without mocking Pixi and the DOM,
and every new client feature grows the same closure.

## Goal

Split `main.ts` into focused modules following the existing codebase conventions
(plain state objects + `createXState()` factories + pure functions mutating state — no
classes), so that decision logic is unit-testable without Pixi/DOM. `main.ts` becomes a
thin composition root (~100 lines). **No behavior change.**

## Non-goals

- No new features, no rendering changes, no networking changes.
- No changes to `@orbital-dominion/shared` or `@orbital-dominion/render` beyond what imports require
  (expected: none).
- Client-side prediction, delta networking, etc. remain future work.

## Module structure

All paths relative to `packages/client/src/`.

| Module               | Contents                                                                                                                                                                                                                                                                                                                                         | Unit-testable without Pixi/DOM?                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `scene.ts`           | `createScene(app)` → `{ camera, worldContainer, grid, ballisticVis, plannedVis, arrowVis, bodyVisuals, particleVisuals }`; `rebuildVisuals(scene, sim)`; `reconcileParticleVisuals(scene, count)`; `setSelectionHighlight(scene, idx, on)`. Owns `PRESET_BY_KIND` and `BODY_NAMES`.                                                              | No — this _is_ the Pixi layer                       |
| `session.ts`         | `createSession()` → `{ currentState, playerSlot, pausedBy, interp, predCtx, lastSnapshotTime }`; `applySnapshot(session, state, initial, deps)` where `deps = { rebuildVisuals(sim), reconcileParticles(count), clearSelection() }` (narrow callbacks, stubable). Encodes the die-mid-drag burn cancellation and stale-selection clearing rules. | Yes — stub deps                                     |
| `input/selection.ts` | Pure `pickParticle(sim, wx, wy, maxDist): number \| null` (nearest active particle within threshold); select/deselect helpers operating on `InputState` + a highlight callback.                                                                                                                                                                  | Yes                                                 |
| `input/keyboard.ts`  | Pure `resolveEscape(maneuverPhase, selectedParticle): 'cancel-burn' \| 'deselect' \| 'toggle-pause'` (the layered-Escape rule); `bindGameKeys(...)` wrapper that binds Escape/Space with capture + preventDefault, dispatching on the pure function. Pause-toggle decision (`shouldRequestPause` / reuse of `canResume`) stays pure.             | Pure part yes                                       |
| `game-input.ts`      | `bindGameMouse(canvas, deps)` — mousedown/mousemove/mouseup/click bindings for burn-drag + selection, including the `suppressClick` rule (the click following a burn mouseup must not re-select). Returns a cleanup function (mirrors `bindInputHandlers`).                                                                                      | Binding layer only; logic delegated to pure modules |
| `loop.ts`            | `createRenderLoop(deps)` → ticker callback: FPS counter, grid update, interpolated visual updates, trajectory preview, HUD + pause-menu updates. Pure helpers extracted: `buildHudModel(...)` (incl. owner classification) and `createFpsCounter()`.                                                                                             | `buildHudModel`, FPS counter yes                    |
| `main.ts`            | Composition root: boot Pixi app, `createScene`, `createSession`, input state, connection, HUD, pause menu; wires connection handlers to `applySnapshot`/pause state; registers loop on `app.ticker`. Preserves the dev-only `window.__game` hook.                                                                                                | —                                                   |

`input/index.ts` barrel gains the new `selection`/`keyboard` exports; existing
`controls.ts` (camera pan/zoom) and `maneuver.ts` are untouched.

## Data flow

- **Network → session:** `conn.onJoined`/`onSnapshot` (wired in `main.ts`) call
  `deserializeState` then `applySnapshot(session, state, initial, deps)`. `deps` are bound in
  `main.ts` to scene/input operations. Pause messages mutate `inputState.paused` /
  `session.pausedBy` exactly as today.
- **Input → network:** mouse/keyboard bindings receive narrow deps (`getState()`, `send`,
  `camera`, `maneuver`, `inputState`, `session`) from the composition root; burn commit on
  mouseup sends the same `burn` message.
- **Loop:** reads session + scene + input state each frame; no module holds a reference to
  another module's internals beyond the state objects passed in.

## Error handling

Unchanged. `conn.onError` still logs to console; no new failure modes are introduced
(structural refactor only).

## Testing

New unit tests in `packages/client/tests/` mirroring `src/`:

- `input/selection.test.ts` — `pickParticle`: nearest-wins, inactive particles skipped,
  threshold respected, empty state.
- `input/keyboard.test.ts` — `resolveEscape` layering: planning → cancel-burn;
  selected → deselect; otherwise → toggle-pause.
- `session.test.ts` — `applySnapshot`: initial vs incremental (rebuild vs push), particle
  pool reconcile call, die-mid-drag cancels planning, out-of-range selection cleared,
  `lastSnapshotTime` updated.
- `loop` helpers — `buildHudModel` (owner yours/enemy/neutral, planning budget math),
  FPS counter rollover.

Existing tests (maneuver, connection, pause-menu, and all other workspaces) must stay green.

## Verification

`npm run test`, `npm run typecheck`, `npm run lint` all pass; manual run (Bun server +
Vite client) confirming identical behavior: camera pan/zoom, selection, burn-drag with
trajectory preview, Escape layering, Space pause, pause menu resume/quit, HUD values.

## Branch

`feature/client-decomposition` off `master`; PR to `master` when done.
