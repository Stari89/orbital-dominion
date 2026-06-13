# Orbital Dominion

A faction-based **1v1 real-time strategy** game built on **realistic restricted n-body orbital mechanics**. Units are massless craft that coast, burn, and fight inside a live gravity field — a star, planets, moons, a gas giant, and comets all pulling on them at once. A browser client (Pixi.js) renders an authoritative simulation served by Bun, with the core physics and game logic shared verbatim between the two.

> Art direction: a minimalist radar / CRT command-screen aesthetic.

## The central idea: entities _are_ particles

There is no separate entity table. The simulation holds two parallel-array stores:

- **`bodies`** — massive objects (star, planets, moons, gas giant, comets) that _exert_ gravity.
- **`particles`** — massless units (ships, probes, projectiles) that are _affected_ by gravity but exert none.

A unit's entity index **is** its index into `particles`, and every ECS component (owner, hp, target, cooldown, …) is a typed array indexed the same way. Ships, probes, and projectiles are all "particles" distinguished only by their component values.

## Repository layout

Monorepo with npm workspaces. `@orbital-dominion/shared` is consumed as raw TypeScript (no build step needed for server/client to use it).

```
packages/
├── shared/   # physics (n-body), ECS, combat systems, network protocol, types
├── server/   # Bun: authoritative match loop, WebSocket server
└── client/   # browser: Pixi.js renderer, interpolation, input
docs/          # design specs and implementation plans
```

## Getting started

Prerequisites: **Node 24+** and **[Bun](https://bun.sh)** (the server uses `Bun.serve`).

```bash
npm install
```

There is no root dev orchestrator yet, so run the two processes separately. **Start the server first** — the client connects to `ws://localhost:4000` on load.

```bash
# Terminal 1 — authoritative server (WebSocket on :4000, ticks at 10 Hz)
cd packages/server && bun --watch src/main.ts

# Terminal 2 — client dev server (Vite on http://localhost:3000)
cd packages/client && npm run dev
```

Open <http://localhost:3000>: scroll to zoom, drag (middle/right mouse) to pan, click a body to select it.

## Scripts

Run from the repo root:

```bash
npm test          # Vitest across all workspaces (shared + server + client)
npm run typecheck # strict tsc over all three packages (via project references)
npm run build     # emit .d.ts for packages/shared
```

Single test file (from the package dir):

```bash
cd packages/shared && npx vitest run tests/physics/gravity.test.ts
```

## How it works today

The server `tickMatch` loop runs at **10 Hz** and, each tick: applies queued thrust → steps the physics integration → updates targeting → processes attacks → spawns/advances projectiles → serializes the **entire** state and broadcasts it as JSON to all clients. The client buffers these snapshots and renders interpolated positions on Pixi's ticker between updates.

The simulation is intended to be **fully deterministic**: no `Math.random()`, no Map/Set iteration-order dependence, fixed entity iteration. Thread any randomness through explicit seeded state.

### Known gaps (vs. the design intent)

The simulation is single-threaded (no Workers / SharedArrayBuffer yet), networking is whole-state snapshots (no delta compression or client-side prediction yet), and auth/ownership is stubbed (every client is told it's `player1`). See [`docs/`](docs/), and the **Design intent** and **Decision log** sections of [`CLAUDE.md`](CLAUDE.md), for the full design intent and rationale.

## Conventions

- Strict TypeScript, ESM everywhere, **no `any`**. `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` are on.
- Components are plain typed arrays + factory functions — **no classes**. Systems are pure functions `(state, dt) => void`.
- Files `kebab-case`, types `PascalCase`, functions/vars `camelCase`. Each directory has an `index.ts` barrel.
- Branches follow `<type>/<short-kebab-summary>` using Conventional Commit prefixes (`feat/`, `fix/`, `chore/`, `docs/`, …), matching the commit-message style.
