# Copilot Instructions

## Project Overview

**The Game** — a single-player real-time strategy game running in the browser.

- **Genre**: RTS with scripted missions/waves (no opponent AI in the traditional sense — enemies come in pre-designed waves)
- **Platform**: Web (HTML5 Canvas)
- **Tech stack**: TypeScript, no framework/engine — vanilla Canvas 2D rendering
- **Art style**: Minimalist/retro — simple geometric shapes, pixel-art-inspired palette

## Architecture

```
src/
  core/          # Game loop, timing, input handling
  entities/      # Units, buildings, projectiles — all game objects
  systems/       # ECS-style systems: movement, combat, rendering, AI
  maps/          # Level/wave definitions (data-driven)
  ui/            # HUD, menus, selection boxes
  assets/        # Sprite data, color palettes, sound definitions
  utils/         # Math helpers, spatial grid, object pool
index.html       # Entry point
```

### Key patterns

- **Entity-Component-System (ECS)**: Game objects are entities with attached components. Systems iterate over entities with matching components each frame.
- **Data-driven levels**: Wave/mission configs are plain TypeScript objects or JSON — no logic in level files.
- **Fixed timestep game loop**: Physics/logic runs at a fixed tick rate; rendering interpolates. This keeps behavior deterministic regardless of frame rate.
- **Spatial hashing**: For collision/range queries — O(1) neighbor lookup instead of brute force.

## Conventions

- **No classes for components** — use plain interfaces/types and factory functions.
- **Systems are pure functions**: `(world: World, dt: number) => void`. Side effects go through the World API.
- **Immutable config data** — anything in `maps/` or `assets/` is `as const` / `readonly`.
- **Barrel exports** — each directory has an `index.ts` re-exporting its public API.
- **File naming**: kebab-case for files, PascalCase for types, camelCase for functions/variables.
- **No `any`** — strict TypeScript throughout. Use `unknown` + type guards when needed.

## Build & Dev

```bash
npm install          # install deps
npm run dev          # start dev server (Vite)
npm run build        # production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run test         # Vitest (all tests)
npm run test -- --run src/systems/combat.test.ts   # single test file
```

## Decision Log

| Decision | Rationale |
|----------|-----------|
| No game engine/framework | Keep bundle small, full control over rendering and ECS |
| Vite for bundling | Fast HMR, native TS support, zero config |
| Vitest for testing | Same config as Vite, fast, good TS support |
| ECS over OOP inheritance | Composable, cache-friendly iteration, easy to add new behaviors |
| Canvas 2D over WebGL | Sufficient for minimalist art style, simpler API |
