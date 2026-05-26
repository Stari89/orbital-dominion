# Copilot Instructions

## Project Overview

**The Game** — a faction-based 1v1 RTS with realistic orbital mechanics.

- **Genre**: Real-time strategy. Colony defense, orbital combat, 3 asymmetric factions.
- **Platform**: Web browser (client) + Bun server (authoritative simulation)
- **Networking**: Client-server with WebSockets. Server authoritative, client-side prediction.
- **Art style**: Minimalist/retro — radar command screen aesthetic, CRT terminal vibes, Pixi.js rendering.

## Architecture

Monorepo with workspaces:

```
the-game/
├── packages/
│   ├── shared/          # ECS, physics (n-body), game logic, types
│   ├── server/          # Bun: authoritative sim, WebSocket, AI, match lifecycle
│   └── client/          # Browser: Pixi.js renderer, input, UI, prediction
├── docs/                # Design specs and implementation plans
├── package.json         # Workspace root
└── vite.config.ts       # Client build config
```

### Key patterns

- **Custom parallel ECS**: Components as typed arrays on SharedArrayBuffer. Systems run in Worker threads (server) for parallel processing.
- **Shared simulation code**: Physics and game logic in `packages/shared/` runs identically on server and client (prediction).
- **Authoritative server**: Server processes commands, advances sim, sends state. Client predicts for responsiveness, reconciles with server.
- **Restricted n-body physics**: Few massive bodies (star, planet, moons) orbit each other. All player units are massless, affected by gravity but don't exert it.
- **Fixed timestep game loop**: Physics/logic at fixed tick rate.
- **Deterministic simulation**: The simulation MUST be fully deterministic — same inputs produce identical outputs on every run, every machine. This means: no `Math.random()` in sim code (use seeded PRNG), fixed iteration order over entities, no dependency on Map/Set iteration order, no floating-point non-determinism from parallel reduction. All randomness uses an explicit seed passed through game state.

## Conventions

- **No classes for components** — use plain interfaces/types and factory functions.
- **Systems are pure functions**: `(world: World, dt: number) => void`. Side effects go through the World API.
- **Immutable config data** — use `as const` / `readonly` for game configuration.
- **Barrel exports** — each directory has an `index.ts` re-exporting its public API.
- **File naming**: kebab-case for files, PascalCase for types, camelCase for functions/variables.
- **No `any`** — strict TypeScript throughout. Use `unknown` + type guards when needed.

## Build & Dev

```bash
# From repo root
npm install              # install all workspace deps
npm run dev              # start client dev server (Vite) + game server
npm run build            # production build (all packages)
npm run lint             # ESLint (all packages)
npm run typecheck        # tsc --noEmit (all packages)
npm run test             # Vitest (all packages)
npm run test -- --run packages/shared/src/physics/nbody.test.ts  # single test file
```

## Decision Log

| Decision | Rationale |
|----------|-----------|
| Monorepo workspaces | Share physics/ECS code between client and server |
| Bun server | Fast TS runtime, native Worker threads, no compile step |
| Custom ECS with typed arrays | Parallel system execution, cache-friendly, SharedArrayBuffer for Workers |
| Pixi.js for rendering | WebGL-backed 2D, good for many sprites/shapes, future-proofed visuals |
| Vanilla DOM for UI | Menus/HUD don't need a framework at this scale |
| WebSockets | Simple, bidirectional, well-supported for real-time game state |
| Server authoritative + client prediction | Cheat-proof, multiplayer-ready, shared simulation code |
| Plain TS physics (no WebGPU) | Runs on server + client identically. Optimize later if needed. |
| Vite for client | Fast HMR, native TS, good ecosystem |
| Vitest for testing | Vite-integrated, fast, good TS support |
