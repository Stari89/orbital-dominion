# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Orbital Dominion** — a faction-based 1v1 RTS with realistic restricted n-body orbital mechanics. Web client (Pixi.js) + authoritative Bun server, sharing simulation code.

This file documents how the code **actually works today** and where it diverges from the original design intent. That intent, and the rationale behind the key technical choices, are captured in [Design intent](#design-intent) and [Decision log](#decision-log) at the end of this file.

## Commands

Run from the repo root unless noted. Dependencies: `npm install`.

```bash
npm run test                  # Vitest across all workspaces (shared + server + client)
npm run typecheck             # tsc -b over server + client (pulls in shared via project refs)
npm run lint                  # ESLint over packages/*/src/
npm run build                 # emit .d.ts for packages/shared only

# Single test file (run from the package dir):
cd packages/shared && npx vitest run tests/physics/gravity.test.ts
cd packages/shared && npx vitest tests/physics/gravity.test.ts   # watch mode

# Run individual pieces:
cd packages/server && bun --watch src/main.ts   # WS server on ws://localhost:4000, ticks at 10Hz
cd packages/client && npx vite                   # Vite dev server; connects to ws://localhost:4000
```

Orchestrated dev (one command, prefixed logs, Ctrl-C kills all):

```bash
npm run dev        # server (:4000) + client (:3000)
npm run dev:all    # the above + viewer (:3001)
npm run dev:viewer # viewer alone
```

The server requires **Bun** (uses `Bun.serve`, `bun --watch`). The client and shared package run under Node/Vite. Tests live in `packages/<pkg>/tests/` mirroring `src/`, not alongside source.

## Architecture

Monorepo with npm workspaces: `@orbital-dominion/shared`, `@orbital-dominion/server`, `@orbital-dominion/client`, `@orbital-dominion/render`, and `@orbital-dominion/viewer`. `@orbital-dominion/render` is the extracted Pixi renderer — shared rendering logic (`renderBodyPixels`, `BodyParams`, presets, sprites, camera, grid) depended on by both client and viewer. `@orbital-dominion/viewer` is a standalone Vite tool for artists/testers to spawn a single celestial body and live-tweak its render params (view-only, no simulation). Shared is consumed as raw TypeScript (`main` points at `src/index.ts`), so no build step is needed for server/client to use it.

### Entities _are_ particles (the central idea)

There is no separate entity table. The simulation (`packages/shared/src/physics`) holds two parallel-array stores in `SimState`: `bodies` (massive: star/planet/moon, exert gravity) and `particles` (massless units — affected by gravity, exert none). **A unit's entity index is its index into `sim.particles`.** All ECS component arrays in `GameState` (`packages/shared/src/ecs/types.ts` — `owner`, `unitType`, `hp`, `target`, `cooldown`, `projectileDamage`, …) are typed arrays indexed by that same particle index. `spawnEntity` calls `addParticle` and writes the returned index across every component array.

Consequence: projectiles, ships, and probes are all "particles" distinguished only by their `unitType`/component values. Adding a component = adding a typed array to `createGameState` _and_ a field to `SerializedSimState` _and_ the (de)serialize maps.

### Server tick loop

`tickMatch` (`packages/server/src/match.ts`) is the heartbeat, run via `setInterval` at `TICK_RATE` (10Hz) — **single-threaded, no Workers or SharedArrayBuffer despite the design doc.** Each tick, in order: apply queued thrust commands → `stepSimulation` (physics integration) → `updateTargeting` → `processAttacks` (returns projectile spawn requests) → `spawnProjectiles` → `tickProjectiles` → increment tick → serialize full state and broadcast. The combat systems live in `packages/shared/src/ecs/combat/` and follow the `(state, dt) => void` pure-function convention.

### Networking

Whole-state snapshots, no delta compression or client prediction yet. The server serializes the entire `GameState` to plain arrays (`SerializedSimState`) every tick and `broadcast`s JSON to all clients (`ws-server.ts`). Protocol message types (`ClientMessage`/`ServerMessage`) are defined in `packages/shared/src/network/protocol.ts` and shared by both ends. The client (`packages/client/src/main.ts`) deserializes, pushes snapshots into an interpolation buffer, and renders interpolated positions on Pixi's ticker between the 10Hz updates. The server assigns player slots per socket (first connection → player 1, second → player 2, later → spectators) and reports the slot in the `joined` message. Clients issue id-based `burn` commands; the server validates ownership and unit type at tick time (`applyPendingBurns` in `match.ts`) before applying delta-v via `applyBurn` (energy-based units spend energy, others fuel). The client previews burns with `predictTrajectory` (`packages/shared/src/physics/prediction.ts`), which steps a scratch copy of the sim with the same integrator — predicted paths match server physics exactly. No further auth exists; slots are first-come-first-served.

### Determinism

The sim is intended to be fully deterministic (see [Design intent](#design-intent)). No seeded PRNG infrastructure exists yet, but **do not introduce `Math.random()`, Map/Set iteration-order dependence, or non-fixed entity iteration into sim/combat code** — thread randomness through explicit seeded state instead.

## Conventions

- Components are plain typed arrays + factory functions — **no classes**. Systems are pure functions mutating state through the store APIs.
- Strict TS, `"type": "module"` everywhere, no `any` (use `unknown` + type guards when a type genuinely isn't known). `tsconfig` enables `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` — hence the `!` non-null assertions on typed-array reads throughout the renderer/serializer.
- Immutable config data — use `as const` / `readonly` for game configuration.
- Each directory has an `index.ts` barrel; import cross-package via `@orbital-dominion/shared` (and `@orbital-dominion/render` for shared rendering API). Note `match.ts` reaches into deep paths like `@orbital-dominion/shared/src/ecs/game-state` for things not re-exported from the root barrel — prefer adding to the barrel when exposing new shared API.
- Files kebab-case, types PascalCase, functions/vars camelCase.

## Docs

`docs/superpowers/` holds design specs (`specs/`) and implementation plans (`plans/`) — read the relevant spec/plan before extending gameplay, physics, or rendering.

## Design intent

The sections above describe how the code behaves **today**; the points below are the original design goals — several not yet realized (divergences are called out inline above).

- **Game:** a 1v1 RTS of colony defense and orbital combat between **three asymmetric factions**. Minimalist/retro presentation — a radar command-screen with CRT-terminal vibes, rendered with Pixi.js.
- **Parallel ECS:** components as typed arrays backed by `SharedArrayBuffer`, with systems running across **Worker threads** on the server. _(Today the server is single-threaded — see [Server tick loop](#server-tick-loop).)_
- **Shared simulation:** the physics and game logic in `packages/shared/` are meant to run **identically** on server and client so the client can predict and reconcile against the authoritative server. _(Today the client only interpolates snapshots — no prediction; see [Networking](#networking).)_
- **Fixed-timestep, fully deterministic sim:** same inputs → identical outputs on every machine. No `Math.random()` in sim code (use a seeded PRNG), fixed iteration order over entities, no Map/Set iteration-order dependence, no floating-point non-determinism from parallel reduction. _(No seeded-PRNG infrastructure exists yet — see [Determinism](#determinism).)_

## Decision log

| Decision                                 | Rationale                                                                  |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| Monorepo workspaces                      | Share physics/ECS code between client and server                           |
| Bun server                               | Fast TS runtime, native Worker threads, no compile step                    |
| Custom ECS with typed arrays             | Parallel system execution, cache-friendly, `SharedArrayBuffer` for Workers |
| Pixi.js for rendering                    | WebGL-backed 2D, good for many sprites/shapes, future-proofed visuals      |
| Vanilla DOM for UI                       | Menus/HUD don't need a framework at this scale                             |
| WebSockets                               | Simple, bidirectional, well-supported for real-time game state             |
| Server authoritative + client prediction | Cheat-proof, multiplayer-ready, shared simulation code                     |
| Plain TS physics (no WebGPU)             | Runs on server + client identically; optimize later if needed              |
| Vite for client                          | Fast HMR, native TS, good ecosystem                                        |
| Vitest for testing                       | Vite-integrated, fast, good TS support                                     |
