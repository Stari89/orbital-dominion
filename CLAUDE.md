# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**The Game** — a faction-based 1v1 RTS with realistic restricted n-body orbital mechanics. Web client (Pixi.js) + authoritative Bun server, sharing simulation code.

See `.github/copilot-instructions.md` for the project's design intent, conventions, and decision log. This file documents how the code **actually works today** and where it diverges from that intent.

## Commands

Run from the repo root unless noted. Dependencies: `npm install`.

```bash
npm run test                  # Vitest across workspace (shared + client tests)
npm run typecheck             # tsc -b packages/shared (project references)
npm run lint                  # ESLint over packages/*/src/
npm run build                 # emit .d.ts for packages/shared only

# Single test file (run from the package dir):
cd packages/shared && npx vitest run tests/physics/gravity.test.ts
cd packages/shared && npx vitest tests/physics/gravity.test.ts   # watch mode

# Run the pieces (no root orchestrator yet — `npm run dev` is a TODO stub):
cd packages/server && bun --watch src/main.ts   # WS server on ws://localhost:4000, ticks at 10Hz
cd packages/client && npx vite                   # Vite dev server; connects to ws://localhost:4000
```

The server requires **Bun** (uses `Bun.serve`, `bun --watch`). The client and shared package run under Node/Vite. Tests live in `packages/<pkg>/tests/` mirroring `src/`, not alongside source.

## Architecture

Monorepo with npm workspaces: `@the-game/shared`, `@the-game/server`, `@the-game/client`. Shared is consumed as raw TypeScript (`main` points at `src/index.ts`), so no build step is needed for server/client to use it.

### Entities *are* particles (the central idea)

There is no separate entity table. The simulation (`packages/shared/src/physics`) holds two parallel-array stores in `SimState`: `bodies` (massive: star/planet/moon, exert gravity) and `particles` (massless units — affected by gravity, exert none). **A unit's entity index is its index into `sim.particles`.** All ECS component arrays in `GameState` (`packages/shared/src/ecs/types.ts` — `owner`, `unitType`, `hp`, `target`, `cooldown`, `projectileDamage`, …) are typed arrays indexed by that same particle index. `spawnEntity` calls `addParticle` and writes the returned index across every component array.

Consequence: projectiles, ships, and probes are all "particles" distinguished only by their `unitType`/component values. Adding a component = adding a typed array to `createGameState` *and* a field to `SerializedSimState` *and* the (de)serialize maps.

### Server tick loop

`tickMatch` (`packages/server/src/match.ts`) is the heartbeat, run via `setInterval` at `TICK_RATE` (10Hz) — **single-threaded, no Workers or SharedArrayBuffer despite the design doc.** Each tick, in order: apply queued thrust commands → `stepSimulation` (physics integration) → `updateTargeting` → `processAttacks` (returns projectile spawn requests) → `spawnProjectiles` → `tickProjectiles` → increment tick → serialize full state and broadcast. The combat systems live in `packages/shared/src/ecs/combat/` and follow the `(state, dt) => void` pure-function convention.

### Networking

Whole-state snapshots, no delta compression or client prediction yet. The server serializes the entire `GameState` to plain arrays (`SerializedSimState`) every tick and `broadcast`s JSON to all clients (`ws-server.ts`). Protocol message types (`ClientMessage`/`ServerMessage`) are defined in `packages/shared/src/network/protocol.ts` and shared by both ends. The client (`packages/client/src/main.ts`) deserializes, pushes snapshots into an interpolation buffer, and renders interpolated positions on Pixi's ticker between the 10Hz updates. Auth/ownership is stubbed — `join` is a no-op and every client is told it's `player1`.

### Determinism

The sim is intended to be fully deterministic (see copilot-instructions). No seeded PRNG infrastructure exists yet, but **do not introduce `Math.random()`, Map/Set iteration-order dependence, or non-fixed entity iteration into sim/combat code** — thread randomness through explicit seeded state instead.

## Conventions (enforced, beyond the doc)

- Components are plain typed arrays + factory functions — **no classes**. Systems are pure functions mutating state through the store APIs.
- Strict TS, `"type": "module"` everywhere, no `any`. `tsconfig` enables `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` — hence the `!` non-null assertions on typed-array reads throughout the renderer/serializer.
- Each directory has an `index.ts` barrel; import cross-package via `@the-game/shared`. Note `match.ts` reaches into deep paths like `@the-game/shared/src/ecs/game-state` for things not re-exported from the root barrel — prefer adding to the barrel when exposing new shared API.
- Files kebab-case, types PascalCase, functions/vars camelCase.

## Docs

`docs/superpowers/` holds design specs (`specs/`) and implementation plans (`plans/`) — read the relevant spec/plan before extending gameplay, physics, or rendering.
