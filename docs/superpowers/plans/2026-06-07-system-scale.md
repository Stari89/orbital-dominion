# Star System Scale Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rescale the Sol/Varek-7/Kael system for a realistic feel — a dominant star, a tiny planet on a wide ~4.5-min orbit, and a separated-but-bound moon — by decoupling each body's visual size and kind from its physics mass.

**Architecture:** Add explicit `radius` (visual, world units) and `kind` (0=star, 1=planet, 2=moon) to bodies, threaded through the physics store, serialization, and the client renderer; then set the new masses/orbits/radii/kinds in `createMatch`. The client renders from `kind`/`radius` instead of deriving them from mass.

**Tech Stack:** TypeScript (strict), Bun (server), Pixi.js v8 (client), Vitest 3.

---

## Conventions

- **Commit straight to `master`** (hobby project, no branch/PR).
- Typecheck a package: `cd packages/<pkg> && npx tsc --noEmit`. Tests: `cd packages/<pkg> && npx vitest run`.
- `<pkg>` is `shared`, `server`, or `client`.
- Spec: `docs/superpowers/specs/2026-06-07-system-scale-design.md`.

## File structure

| File                                                | Change                                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `packages/shared/src/physics/types.ts`              | `BODY_KIND` const; `Body.radius?`/`Body.kind?`; `SimState.bodies` add `radius`/`kind` arrays |
| `packages/shared/src/physics/simulation.ts`         | allocate + write the new arrays (with defaults)                                              |
| `packages/shared/src/physics/index.ts`              | export `BODY_KIND`                                                                           |
| `packages/shared/src/network/protocol.ts`           | `SerializedSimState.bodies` add `radius`/`kind`                                              |
| `packages/shared/src/network/deserialize.ts`        | deserialize the new arrays                                                                   |
| `packages/shared/tests/network/deserialize.test.ts` | fixture gains `radius`/`kind`                                                                |
| `packages/client/src/renderer/interpolation.ts`     | `cloneSimState` clones the new arrays                                                        |
| `packages/server/src/match.ts`                      | `serializeState` includes them; `createMatch` sets new scale values                          |
| `packages/shared/src/physics/constants.ts`          | update stale `G` comment                                                                     |
| `packages/server/tests/match.test.ts`               | add period + Hill-sphere assertions                                                          |
| `packages/client/src/renderer/body-shading.ts`      | add `bodyKindFromId`                                                                         |
| `packages/client/src/renderer/body-sprite.ts`       | `createBodyVisual(id, kind, radius, name)`                                                   |
| `packages/client/src/main.ts`                       | pass kind/radius; kind-based `findStarIndex`                                                 |

---

### Task 1: Plumb `radius` + `kind` through the body pipeline

This is one cohesive type change — every site that constructs a `SimState.bodies` or `SerializedSimState.bodies` must move together, so they're all in this task. New fields default (planet kind, radius 1) so existing callers and `createMatch` keep working; real values come in Task 2.

**Files:** all the shared files above, plus `client/src/renderer/interpolation.ts` and `server/src/match.ts` (serializeState only).

- [ ] **Step 1: Add `BODY_KIND` + fields to `types.ts`**

In `packages/shared/src/physics/types.ts`, add the const after the file's opening comment (top of file) and extend `Body` and `SimState.bodies`:

```ts
/** Body kind ids — visual/gameplay classification, independent of physics mass. */
export const BODY_KIND = { Star: 0, Planet: 1, Moon: 2 } as const;
```

In `interface Body`, add two optional fields after `vy`:

```ts
  vy: number;
  /** Visual radius in world units (cosmetic; defaults to 1 if omitted). */
  radius?: number;
  /** BODY_KIND id (0=star,1=planet,2=moon; defaults to planet if omitted). */
  kind?: number;
```

In `interface SimState`, inside `bodies`, add after `vy`:

```ts
vy: Float64Array;
radius: Float64Array;
kind: Uint8Array;
```

- [ ] **Step 2: Allocate + write the arrays in `simulation.ts`**

In `packages/shared/src/physics/simulation.ts`, change the type import line to also import the `BODY_KIND` value:

```ts
import type { SimState, Body, Particle } from './types';
import { BODY_KIND } from './types';
```

In `createSimState`, inside the `bodies:` object, add after `vy: new Float64Array(config.maxBodies),`:

```ts
      vy: new Float64Array(config.maxBodies),
      radius: new Float64Array(config.maxBodies),
      kind: new Uint8Array(config.maxBodies),
```

In `addBody`, after `state.bodies.vy[idx] = body.vy;`, add:

```ts
state.bodies.vy[idx] = body.vy;
state.bodies.radius[idx] = body.radius ?? 1;
state.bodies.kind[idx] = body.kind ?? BODY_KIND.Planet;
```

- [ ] **Step 3: Export `BODY_KIND` from the physics barrel**

In `packages/shared/src/physics/index.ts`, add a line:

```ts
export { BODY_KIND } from './types';
```

- [ ] **Step 4: Add fields to the wire format + deserialize**

In `packages/shared/src/network/protocol.ts`, inside `SerializedSimState.bodies`, add after `vy: number[];`:

```ts
    vy: number[];
    radius: number[];
    kind: number[];
```

In `packages/shared/src/network/deserialize.ts`, inside the `bodies:` object, add after `vy: Float64Array.from(data.bodies.vy),`:

```ts
      vy: Float64Array.from(data.bodies.vy),
      radius: Float64Array.from(data.bodies.radius),
      kind: Uint8Array.from(data.bodies.kind),
```

- [ ] **Step 5: Update the deserialize test fixture**

In `packages/shared/tests/network/deserialize.test.ts`, inside `bodies` (count 1), add after `vy: [4],`:

```ts
    vy: [4],
    radius: [90],
    kind: [0],
```

- [ ] **Step 6: Serialize the arrays (server)**

In `packages/server/src/match.ts`, inside `serializeState`'s `bodies:` object, add after the `vy:` line:

```ts
      vy: Array.from(sim.bodies.vy.subarray(0, sim.bodies.count)),
      radius: Array.from(sim.bodies.radius.subarray(0, sim.bodies.count)),
      kind: Array.from(sim.bodies.kind.subarray(0, sim.bodies.count)),
```

- [ ] **Step 7: Clone the arrays in interpolation (client)**

In `packages/client/src/renderer/interpolation.ts`, inside `cloneSimState`'s `bodies:` object, add after `vy: state.bodies.vy.slice(),`:

```ts
      vy: state.bodies.vy.slice(),
      radius: state.bodies.radius.slice(),
      kind: state.bodies.kind.slice(),
```

- [ ] **Step 8: Typecheck + test all three packages**

Run each; all must pass:

```
cd packages/shared && npx tsc --noEmit && npx vitest run
cd packages/server && npx tsc --noEmit && npx vitest run
cd packages/client && npx tsc --noEmit && npx vitest run
```

Expected: shared, server, client all typecheck clean; all existing tests pass (the deserialize test now carries radius/kind; `addBody` callers are unaffected because the fields are optional).

- [ ] **Step 9: Commit**

```bash
cd "D:/development/the-game"
git add -A
git commit -m "feat: thread per-body radius + kind through the data pipeline"
```

---

### Task 2: Rescale the system in `createMatch` (TDD via physics asserts)

**Files:**

- Test: `packages/server/tests/match.test.ts`
- Modify: `packages/server/src/match.ts`, `packages/shared/src/physics/constants.ts`

- [ ] **Step 1: Add failing physics tests**

In `packages/server/tests/match.test.ts`, add this helper and two `it` blocks inside the existing `describe('createMatch', ...)`:

```ts
function bodyIndexById(b: { count: number; id: Float64Array }, id: number): number {
  for (let i = 0; i < b.count; i++) if (b.id[i] === id) return i;
  throw new Error(`body ${id} not found`);
}

it('gives the planet a ~4.5-min orbit', () => {
  const b = createMatch().state.sim.bodies;
  const s = bodyIndexById(b, 0); // star
  const p = bodyIndexById(b, 1); // planet
  const dist = Math.hypot(b.x[p]! - b.x[s]!, b.y[p]! - b.y[s]!);
  const relSpeed = Math.hypot(b.vx[p]! - b.vx[s]!, b.vy[p]! - b.vy[s]!);
  const periodSeconds = (2 * Math.PI * dist) / relSpeed;
  expect(periodSeconds).toBeGreaterThan(240);
  expect(periodSeconds).toBeLessThan(320);
});

it('keeps the moon well inside the planet Hill sphere (bound)', () => {
  const b = createMatch().state.sim.bodies;
  const s = bodyIndexById(b, 0);
  const p = bodyIndexById(b, 1);
  const m = bodyIndexById(b, 2);
  const aPlanet = Math.hypot(b.x[p]! - b.x[s]!, b.y[p]! - b.y[s]!);
  const hill = aPlanet * Math.cbrt(b.mass[p]! / (3 * b.mass[s]!));
  const moonDist = Math.hypot(b.x[m]! - b.x[p]!, b.y[m]! - b.y[p]!);
  expect(moonDist / hill).toBeLessThan(0.5);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd packages/server && npx vitest run tests/match.test.ts`
Expected: FAIL — current period ≈ 90s (not in 240–320) and moon/Hill ≈ 1.06 (not < 0.5).

- [ ] **Step 3: Set the new scale values in `createMatch`**

In `packages/server/src/match.ts`, `createMatch` currently adds the three bodies like:

```ts
addBody(state.sim, { id: 0, mass: 50000, x: 0, y: 0, vx: 0, vy: 0 });

const planetR = 100;
const planetV = Math.sqrt((G * 50000) / planetR);
addBody(state.sim, { id: 1, mass: 1000, x: planetR, y: 0, vx: 0, vy: planetV });

const moonR = 20;
const moonV = Math.sqrt((G * 1000) / moonR);
addBody(state.sim, { id: 2, mass: 10, x: planetR + moonR, y: 0, vx: 0, vy: planetV + moonV });
```

Replace that block with (also add `BODY_KIND` to the `@orbital-dominion/shared` import at the top of the file):

```ts
const STAR_MASS = 3_900_000;
const PLANET_MASS = 66_600;
addBody(state.sim, { id: 0, mass: STAR_MASS, x: 0, y: 0, vx: 0, vy: 0, radius: 90, kind: BODY_KIND.Star });

const planetR = 900;
const planetV = Math.sqrt((G * STAR_MASS) / planetR);
addBody(state.sim, {
  id: 1,
  mass: PLANET_MASS,
  x: planetR,
  y: 0,
  vx: 0,
  vy: planetV,
  radius: 18,
  kind: BODY_KIND.Planet,
});

const moonR = 70;
const moonV = Math.sqrt((G * PLANET_MASS) / moonR);
addBody(state.sim, {
  id: 2,
  mass: 50,
  x: planetR + moonR,
  y: 0,
  vx: 0,
  vy: planetV + moonV,
  radius: 6.25,
  kind: BODY_KIND.Moon,
});
```

Add `BODY_KIND` to the existing top-of-file import from `@orbital-dominion/shared` (it's a value export, so it goes in the value import list alongside `addBody`, `G`, etc.):

```ts
import {
  addBody,
  applyThrust,
  DT,
  G,
  stepSimulation,
  TICK_RATE,
  createGameState,
  spawnEntity,
  BODY_KIND,
  OWNER_PLAYER1,
  OWNER_PLAYER2,
  UnitType,
  Faction,
  updateTargeting,
  processAttacks,
  spawnProjectiles,
  tickProjectiles,
} from '@orbital-dominion/shared';
```

(The unit `spawnEntity` calls below this block already use `planetR`/`planetV`, so they automatically follow the planet to its new orbit. Units near the now-heavy planet will fall toward it — that's the accepted, out-of-scope "unit retune" cost; it does not affect this task's tests.)

- [ ] **Step 4: Run to verify the tests pass**

Run: `cd packages/server && npx vitest run tests/match.test.ts`
Expected: PASS — the momentum test, the period test (~272s), and the Hill test (~0.44) all green.

- [ ] **Step 5: Update the stale `G` comment**

In `packages/shared/src/physics/constants.ts`, replace the `G` doc comment:

```ts
/**
 * Gravitational constant scaled for game units. Orbital periods are tuned via
 * each body's mass + orbit radius (see createMatch), not via G.
 */
export const G = 0.1;
```

- [ ] **Step 6: Typecheck shared + server**

Run: `cd packages/shared && npx tsc --noEmit` then `cd packages/server && npx tsc --noEmit`
Expected: clean.

- [ ] **Step 7: Commit**

```bash
cd "D:/development/the-game"
git add -A
git commit -m "feat: rescale system (wide orbit, heavy planet, big star, separated moon)"
```

> Note: after this commit the client still derives kind/size from mass, so the heavy planet transiently renders as a star. Task 3 fixes the client to read `kind`/`radius`.

---

### Task 3: Render bodies from `kind` + `radius` (client)

**Files:**

- Modify: `packages/client/src/renderer/body-shading.ts`, `packages/client/src/renderer/body-sprite.ts`, `packages/client/src/main.ts`
- Test: `packages/client/tests/renderer/body-shading.test.ts`

- [ ] **Step 1: Add a failing test for `bodyKindFromId`**

In `packages/client/tests/renderer/body-shading.test.ts`, add to the imports and add a describe block:

```ts
import { bodyKind, massToRadius, nextPow2, selectTier, maxTier, bodyKindFromId } from '../../src/renderer/body-shading';
```

```ts
describe('bodyKindFromId', () => {
  it('maps numeric kind ids to kind strings', () => {
    expect(bodyKindFromId(0)).toBe('star');
    expect(bodyKindFromId(1)).toBe('planet');
    expect(bodyKindFromId(2)).toBe('moon');
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd packages/client && npx vitest run tests/renderer/body-shading.test.ts`
Expected: FAIL — `bodyKindFromId` is not exported.

- [ ] **Step 3: Implement `bodyKindFromId`**

In `packages/client/src/renderer/body-shading.ts`, add after the `bodyKind` function:

```ts
/** Map a numeric BODY_KIND id (0=star,1=planet,2=moon) to the kind string. */
export function bodyKindFromId(kind: number): BodyKind {
  if (kind === 0) return 'star';
  if (kind === 2) return 'moon';
  return 'planet';
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `cd packages/client && npx vitest run tests/renderer/body-shading.test.ts`
Expected: PASS.

- [ ] **Step 5: Change `createBodyVisual` to take kind + radius**

In `packages/client/src/renderer/body-sprite.ts`, the imports already include `bodyKind, massToRadius`; change that import line to drop them and keep what's used:

```ts
import { selectTier, lightDirection } from './body-shading';
```

Replace the `createBodyVisual` signature + the two derived values. The current function starts:

```ts
export function createBodyVisual(id: number, mass: number, name?: string): BodyVisual {
  const container = new Container();
  const kind = bodyKind(mass);
  const color = kindColor(kind);
```

Change to:

```ts
export function createBodyVisual(id: number, kind: BodyKind, radius: number, name?: string): BodyVisual {
  const container = new Container();
  const color = kindColor(kind);
```

And at the bottom of `createBodyVisual`, the returned object currently has `mass, kind, worldRadius: massToRadius(mass)`. Change those three fields to:

```ts
    worldX: 0, worldY: 0, seed: id, mass: 0, kind, worldRadius: radius,
```

(`mass` is no longer meaningful to the visual; keep the field set to 0 to avoid touching the `BodyVisual` interface, or remove `mass` from the interface if it has no other readers — check `BodyVisual` usages first; if unused elsewhere, delete the `mass` field from the interface and this initializer.)

- [ ] **Step 6: Wire `main.ts` to pass kind + radius and find the star by kind**

In `packages/client/src/main.ts`, update the import from `./renderer` to include `bodyKindFromId` (add it to the existing import list), and import `BODY_KIND`:

```ts
import { ... , bodyKindFromId } from './renderer';
```

(Ensure `bodyKindFromId` is re-exported from `packages/client/src/renderer/index.ts` — add `bodyKindFromId` to the existing `body-shading` export line there.)

In `rebuildVisuals`, replace the body-creation loop body:

```ts
for (let i = 0; i < sim.bodies.count; i++) {
  const id = sim.bodies.id[i]!;
  const kind = bodyKindFromId(sim.bodies.kind[i]!);
  const radius = sim.bodies.radius[i]!;
  const vis = createBodyVisual(id, kind, radius, BODY_NAMES[i] ?? `Body ${id}`);
  worldContainer.addChild(vis.container);
  bodyVisuals.push(vis);
}
```

Replace `findStarIndex` to use kind instead of max-mass:

```ts
function findStarIndex(sim: SimState): number {
  for (let i = 0; i < sim.bodies.count; i++) {
    if (sim.bodies.kind[i] === 0) return i; // 0 = star
  }
  return 0;
}
```

- [ ] **Step 7: Update the renderer barrel export**

In `packages/client/src/renderer/index.ts`, add `bodyKindFromId` to the `body-shading` export. If there is no existing `body-shading` export line, add:

```ts
export { bodyKindFromId } from './body-shading';
```

- [ ] **Step 8: Typecheck + test client**

Run: `cd packages/client && npx tsc --noEmit && npx vitest run`
Expected: clean typecheck, all tests pass.

- [ ] **Step 9: Commit**

```bash
cd "D:/development/the-game"
git add -A
git commit -m "feat(client): render bodies from explicit kind + radius"
```

---

### Task 4: Visual smoke verification

**No code.** Confirm the rescale looks right end-to-end.

- [ ] **Step 1: Launch server + client**

```bash
cd "D:/development/the-game" && bun packages/server/src/main.ts   # background
npm --prefix packages/client run dev                              # background
```

- [ ] **Step 2: Open and observe**

Open `http://localhost:3000` (or drive with Playwright). At the default zoom, confirm:

- **Sol clearly dwarfs Varek-7** (~5× the radius) and renders as a star, not the planet.
- The **planet is a small disc** far from the star; **zoom out** to see the whole wide orbit (mostly void).
- The **moon sits clearly off the planet** (zoom in to the planet to see the gap), not buried in it.
- The **system stays centered** near the origin (no drift).

- [ ] **Step 3: Confirm orbit + moon stability over time**

Leave it running ~5 minutes (or watch the `T:` HUD clock). Confirm:

- The **planet visibly travels along its orbit** and completes a lap in ~4–5 minutes.
- The **moon stays bound** to the planet (does not wander off) over several minutes.

> Expected caveat: the player **units** (green dots) will fall toward the now-heavy planet — their delta-v/fuel is not yet retuned for the stronger local gravity. That's the documented out-of-scope follow-up; it does not affect the bodies, which are the subject of this plan.

---

## Self-review

**Spec coverage:**

- Part 1 values (orbit 900, star mass 3.9M, planet mass 66.6k, moon at 70, radii 90/18/6.25, kinds) → Task 2. ✓
- Part 2 decouple radius+kind from mass (Body, SimState, serialize/deserialize, client render) → Tasks 1 + 3. ✓
- `G` comment update → Task 2 Step 5. ✓
- Testing (momentum unchanged, period 4–5 min, moon < 0.45·Hill, determinism via fixed `createMatch`, visual smoke incl. moon-stays-bound) → Task 2 tests + Task 4. ✓
- Part 3 generation rules → documentation only in the spec; no code this plan (correctly out of scope). ✓
- Out-of-scope (unit delta-v retune, generator) → not implemented; flagged in Task 2 Step 3 + Task 4. ✓

**Placeholder scan:** none — every step has concrete code/commands. The one conditional ("if `mass` field is unused, delete it") instructs a real check with both branches specified.

**Type consistency:** `BODY_KIND` (`{Star:0,Planet:1,Moon:2}`) defined in Task 1, used in Task 2; `bodyKindFromId(number): BodyKind` defined in Task 3 and used in `main.ts` the same task; `createBodyVisual(id, kind: BodyKind, radius, name?)` new signature defined and called consistently in Task 3; `SimState.bodies.radius/kind` and `SerializedSimState.bodies.radius/kind` names match across producer (serializeState), wire type, and consumer (deserialize, cloneSimState, rebuildVisuals).
