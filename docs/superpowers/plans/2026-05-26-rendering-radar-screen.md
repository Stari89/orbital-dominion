# Plan #2: Rendering — Radar Command Screen

## Overview

Set up the client package with Pixi.js and build the primary game view: an orbital radar/command screen showing celestial bodies, player units, and Lagrange points. Client receives simulation snapshots from the server and interpolates between them at display refresh rate.

**Scope:** Client rendering only. No networking yet — we'll use a local simulation loop to drive the display until Plan #3+ adds the server.

## Architecture

```
packages/client/
├── src/
│   ├── main.ts              # Entry point, init Pixi app + game loop
│   ├── renderer/
│   │   ├── index.ts
│   │   ├── radar-view.ts    # Main orbital radar view (Pixi container)
│   │   ├── body-sprite.ts   # Renders celestial bodies (circles + label)
│   │   ├── particle-sprite.ts # Renders units/particles (dots + trail)
│   │   ├── grid.ts          # Background grid / coordinate markers
│   │   ├── camera.ts        # Pan/zoom controls
│   │   └── interpolation.ts # Lerp between sim snapshots
│   ├── input/
│   │   ├── index.ts
│   │   └── controls.ts      # Mouse/keyboard handlers
│   ├── ui/
│   │   ├── index.ts
│   │   └── hud.ts           # Minimal HUD (time, selected unit, pause)
│   └── style/
│       └── theme.ts         # CRT color palette, glow params
├── package.json
├── tsconfig.json
├── vite.config.ts
└── index.html
```

## Visual Style

- **Background**: Deep black (#0a0a0a)
- **Grid**: Faint green lines (#1a3a1a), concentric circles from system center
- **Bodies**: Bright circles — star (yellow), planets (blue-green), moons (grey)
- **Particles/units**: Small bright dots with short trails showing trajectory
- **Lagrange points**: Dim markers (×) at computed positions
- **Text**: Monospace, phosphor green (#33ff33), subtle scanline effect via shader
- **Glow**: Bloom filter on bright objects for CRT feel

## Dependencies

- `pixi.js` ^8.x (WebGL2 renderer)
- `@pixi/filter-glow` or custom bloom (evaluate at task time)
- `@orbital-dominion/shared` (workspace dependency for physics types)

---

## Task 1: Client Package Scaffold

**Files:**

- Create: `packages/client/package.json`
- Create: `packages/client/tsconfig.json`
- Create: `packages/client/vite.config.ts`
- Create: `packages/client/index.html`
- Create: `packages/client/src/main.ts`
- Create: `packages/client/src/style/theme.ts`

### package.json

```json
{
  "name": "@orbital-dominion/client",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "pixi.js": "^8.6.0",
    "@orbital-dominion/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.8.0",
    "vite": "^6.0.0"
  }
}
```

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"],
  "references": [{ "path": "../shared" }]
}
```

### vite.config.ts

```typescript
import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@orbital-dominion/shared': resolve(__dirname, '../shared/src'),
    },
  },
  server: {
    port: 3000,
    open: true,
  },
});
```

### index.html

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>The Game — Command Screen</title>
    <style>
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      html,
      body {
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: #0a0a0a;
      }
      canvas {
        display: block;
      }
    </style>
  </head>
  <body>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

### src/style/theme.ts

```typescript
/** CRT radar color palette */
export const COLORS = {
  background: 0x0a0a0a,
  grid: 0x1a3a1a,
  gridBright: 0x2a5a2a,
  text: 0x33ff33,
  textDim: 0x1a8a1a,
  star: 0xffdd44,
  planet: 0x44aaaa,
  moon: 0x888888,
  particle: 0x33ff33,
  particleTrail: 0x1a661a,
  lagrange: 0x336633,
  selection: 0x66ffaa,
  warning: 0xff4444,
} as const;

export const FONTS = {
  mono: '"Courier New", "Lucida Console", monospace',
  size: 12,
} as const;
```

### src/main.ts (minimal — just boots Pixi)

```typescript
import { Application } from 'pixi.js';
import { COLORS } from './style/theme';

async function boot(): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: window,
    backgroundColor: COLORS.background,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);
}

boot();
```

### Steps

1. Create all files above
2. Run `npm install` from repo root
3. Run `npx tsc --noEmit -p packages/client/tsconfig.json` — must pass
4. Commit: `feat: scaffold client package with Pixi.js`

---

## Task 2: Camera System (Pan/Zoom)

**Files:**

- Create: `packages/client/src/renderer/camera.ts`
- Create: `packages/client/src/renderer/index.ts`

### camera.ts

Implement a camera that maps world-space coordinates to screen-space:

```typescript
export interface Camera {
  x: number; // center of view in world coords
  y: number;
  zoom: number; // pixels per world unit
  minZoom: number;
  maxZoom: number;
}

export function createCamera(): Camera;
export function worldToScreen(
  cam: Camera,
  wx: number,
  wy: number,
  screenW: number,
  screenH: number,
): { sx: number; sy: number };
export function screenToWorld(
  cam: Camera,
  sx: number,
  sy: number,
  screenW: number,
  screenH: number,
): { wx: number; wy: number };
export function panCamera(cam: Camera, dx: number, dy: number): void;
export function zoomCamera(
  cam: Camera,
  factor: number,
  pivotSx: number,
  pivotSy: number,
  screenW: number,
  screenH: number,
): void;
```

Key behaviors:

- Zoom pivots around mouse position (not center)
- Pan works in screen space (drag moves the view)
- Zoom clamped between minZoom and maxZoom

### Steps

1. Implement camera.ts
2. Export from renderer/index.ts
3. Typecheck passes
4. Commit: `feat: add camera system with pan/zoom`

---

## Task 3: Background Grid

**Files:**

- Create: `packages/client/src/renderer/grid.ts`

### grid.ts

Draw a polar grid (concentric circles + radial lines) centered on the system barycenter. Grid adapts to zoom level — shows more/fewer rings as you zoom in/out.

```typescript
import { Graphics } from 'pixi.js';
import type { Camera } from './camera';

export function createGrid(): Graphics;
export function updateGrid(grid: Graphics, camera: Camera, screenW: number, screenH: number): void;
```

Behavior:

- Concentric circles at regular world-unit intervals (e.g., every 10, 50, 100 units depending on zoom)
- Radial lines every 30° or 45°
- Brighten every 5th ring
- Grid color from theme (dim green)
- Recalculates only when camera changes

### Steps

1. Implement grid.ts
2. Integrate into main.ts (add grid to stage)
3. Typecheck passes
4. Commit: `feat: add polar background grid`

---

## Task 4: Body Rendering

**Files:**

- Create: `packages/client/src/renderer/body-sprite.ts`

### body-sprite.ts

Render massive bodies (stars, planets, moons) as filled circles with a label.

```typescript
import { Container, Graphics, Text } from 'pixi.js';
import type { Camera } from './camera';

export interface BodyVisual {
  container: Container;
  graphic: Graphics;
  label: Text;
  worldX: number;
  worldY: number;
}

export function createBodyVisual(id: number, mass: number, name?: string): BodyVisual;
export function updateBodyVisual(vis: BodyVisual, camera: Camera, screenW: number, screenH: number): void;
```

Behavior:

- Circle radius proportional to log(mass) — so stars are big, moons are small, but not absurdly so
- Color determined by mass range (star > planet > moon)
- Label shows name/id in monospace, positioned below
- Position updated each frame from interpolated sim state

### Steps

1. Implement body-sprite.ts
2. Typecheck passes
3. Commit: `feat: add body rendering with mass-scaled circles`

---

## Task 5: Particle/Unit Rendering with Trails

**Files:**

- Create: `packages/client/src/renderer/particle-sprite.ts`

### particle-sprite.ts

Render particles (ships/satellites) as small dots with velocity trails.

```typescript
import { Container, Graphics } from 'pixi.js';
import type { Camera } from './camera';

export interface ParticleVisual {
  container: Container;
  dot: Graphics;
  trail: Graphics;
  positions: Array<{ x: number; y: number }>; // ring buffer for trail
  trailHead: number;
}

export function createParticleVisual(id: number): ParticleVisual;
export function updateParticleVisual(
  vis: ParticleVisual,
  worldX: number,
  worldY: number,
  camera: Camera,
  screenW: number,
  screenH: number,
): void;
```

Behavior:

- Small bright dot (3-5px)
- Trail: last N positions rendered as fading line segments
- Trail length configurable (default ~30 positions)
- Inactive particles hidden
- Selected particle gets highlight ring

### Steps

1. Implement particle-sprite.ts
2. Typecheck passes
3. Commit: `feat: add particle rendering with velocity trails`

---

## Task 6: Interpolation System

**Files:**

- Create: `packages/client/src/renderer/interpolation.ts`

### interpolation.ts

Interpolate between two simulation snapshots for smooth rendering between server ticks.

```typescript
import type { SimState } from '@orbital-dominion/shared';

/** A pair of snapshots to interpolate between */
export interface InterpolationState {
  prev: SimState;
  curr: SimState;
  alpha: number; // 0 = prev, 1 = curr
}

export function createInterpolationState(initial: SimState): InterpolationState;
export function pushSnapshot(interp: InterpolationState, newState: SimState): void;
export function setAlpha(interp: InterpolationState, alpha: number): void;

/** Get interpolated position of a body */
export function getBodyPosition(interp: InterpolationState, index: number): { x: number; y: number };

/** Get interpolated position of a particle */
export function getParticlePosition(interp: InterpolationState, index: number): { x: number; y: number };
```

Behavior:

- Linear interpolation between prev and curr positions
- Alpha computed as (time since last tick) / (tick interval)
- On new snapshot: prev = curr, curr = new, alpha resets to 0
- Handles body count changes gracefully (new bodies appear, don't interpolate)

### Steps

1. Implement interpolation.ts
2. Write unit test `packages/client/src/renderer/interpolation.test.ts` (basic lerp correctness)
3. Typecheck + tests pass
4. Commit: `feat: add tick interpolation for smooth rendering`

---

## Task 7: Input Controls

**Files:**

- Create: `packages/client/src/input/controls.ts`
- Create: `packages/client/src/input/index.ts`

### controls.ts

Handle mouse/keyboard input for camera control and unit selection.

```typescript
import type { Camera } from '../renderer/camera';

export interface InputState {
  isDragging: boolean;
  lastMouseX: number;
  lastMouseY: number;
  selectedParticle: number | null;
}

export function createInputState(): InputState;
export function bindInputHandlers(
  canvas: HTMLCanvasElement,
  camera: Camera,
  inputState: InputState,
  getScreenSize: () => { w: number; h: number },
): () => void; // returns cleanup function
```

Controls:

- **Middle mouse drag** or **right-click drag**: Pan camera
- **Scroll wheel**: Zoom (pivot on cursor)
- **Left click**: Select particle nearest to cursor (within threshold)
- **Escape**: Deselect
- **Space**: Pause/unpause (sets flag, doesn't control sim directly)

### Steps

1. Implement controls.ts
2. Export from input/index.ts
3. Typecheck passes
4. Commit: `feat: add mouse/keyboard input controls`

---

## Task 8: HUD Overlay

**Files:**

- Create: `packages/client/src/ui/hud.ts`
- Create: `packages/client/src/ui/index.ts`

### hud.ts

Minimal DOM-based HUD showing game state info.

```typescript
export interface HudState {
  time: number;
  paused: boolean;
  selectedId: number | null;
  fps: number;
}

export function createHud(): HTMLElement;
export function updateHud(root: HTMLElement, state: HudState): void;
```

Shows:

- Current sim time (top-left)
- FPS counter (top-right)
- Pause indicator (center-top, flashing)
- Selected unit info (bottom-left): id, position, velocity magnitude, fuel

Style: Positioned absolutely over canvas, monospace green text, semi-transparent dark background on text blocks.

### Steps

1. Implement hud.ts
2. Export from ui/index.ts
3. Typecheck passes
4. Commit: `feat: add HUD overlay`

---

## Task 9: Main Loop Integration

**Files:**

- Modify: `packages/client/src/main.ts`

### main.ts

Wire everything together into a working render loop with a local simulation (no server yet).

```typescript
// Boot sequence:
// 1. Init Pixi app
// 2. Create a demo sim state (planet + moon + a few particles in orbit)
// 3. Create camera, grid, body visuals, particle visuals
// 4. Create interpolation state
// 5. Bind input handlers
// 6. Create HUD
// 7. Start render loop:
//    - Accumulate time, step sim at fixed rate (TICK_RATE)
//    - Push snapshot to interpolation
//    - Compute alpha
//    - Update all visuals from interpolated positions
//    - Update grid from camera
//    - Update HUD
```

Demo scenario:

- Star (mass 50000) at center
- Planet (mass 1000) orbiting at r=100
- Moon (mass 10) orbiting planet at r=20
- 3 satellites in various orbits
- Player can pan/zoom, select units, watch orbits evolve

### Steps

1. Implement full main.ts
2. Run `npm run dev` from packages/client — should show the radar screen with orbiting bodies
3. Verify: bodies orbit, particles trail, zoom/pan works, HUD updates
4. Typecheck passes
5. Commit: `feat: integrate radar command screen with live simulation`

---

## Task 10: Visual Polish — Glow & Scanlines

**Files:**

- Create: `packages/client/src/renderer/effects.ts`
- Modify: `packages/client/src/main.ts`

### effects.ts

Add CRT-style post-processing:

```typescript
import { Filter } from 'pixi.js';

export function createBloomFilter(): Filter;
export function createScanlineFilter(): Filter; // optional, subtle
```

Behavior:

- Bloom/glow on bright objects (bodies, particle dots)
- Very subtle scanline overlay (optional, can be toggled)
- Keep it performant — use built-in Pixi filters or simple custom shaders

### Steps

1. Implement effects.ts (bloom filter at minimum)
2. Apply to main stage in main.ts
3. Verify visually
4. Commit: `feat: add CRT glow effect`

---

## Summary

10 tasks. After completion:

- Full client package with Pixi.js rendering
- Orbital radar view with pan/zoom camera
- Bodies and particles rendered with CRT aesthetic
- Smooth interpolation between sim ticks
- Input handling (pan, zoom, select)
- HUD overlay
- Local simulation driving the display (no server needed yet)

This gives us a playable visual prototype — watch orbits, zoom around, select units.
