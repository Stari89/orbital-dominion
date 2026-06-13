# Populate the Star System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow the system from one planet+moon into a full one — an inner desert world, the ocean home world, a heavy banded gas giant with 4 moons, a cold icy world, and 3 comets on eccentric orbits — with distinct render looks per body type.

**Architecture:** Add three new body kinds (`gasgiant`, `desert`, `ice`) to the existing kind/radius-driven renderer, then author the new bodies in the server's `createMatch`. Comets are tiny-mass bodies placed at aphelion with vis-viva velocities; gas-giant moons reuse the grey `moon` look.

**Tech Stack:** TypeScript (strict), Bun (server), Pixi.js v8 (client), Vitest 3.

---

## Conventions

- Commit straight to `master`. Typecheck: `cd packages/<pkg> && npx tsc --noEmit`. Test: `... && npx vitest run`.
- **Do NOT take browser screenshots / read image files** during verification — use `browser_evaluate` to read DOM/pixel data as text, or rely on unit tests.
- If server `tsc` errors about missing `@orbital-dominion/shared` declarations, run `cd packages/shared && npx tsc --declaration --emitDeclarationOnly --noEmitOnError false` first (dist/ is gitignored).
- Spec: `docs/superpowers/specs/2026-06-07-populate-system-design.md`.

## File structure

| File                                                  | Change                                                                                                                        |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared/src/physics/types.ts`                | extend `BODY_KIND` (GasGiant:3, Desert:4, Ice:5)                                                                              |
| `packages/client/src/renderer/body-shading.ts`        | extend `BodyKind` union + `bodyKindFromId`; add `gas`/`rust`/`ice` ramps; add gasgiant + rocky branches to `renderBodyPixels` |
| `packages/client/src/renderer/body-sprite.ts`         | `kindColor` for new kinds                                                                                                     |
| `packages/server/src/match.ts`                        | author new bodies; `maxBodies` 10→18                                                                                          |
| `packages/client/src/main.ts`                         | extend `BODY_NAMES`                                                                                                           |
| `packages/client/tests/renderer/body-shading.test.ts` | `bodyKindFromId` 3/4/5                                                                                                        |
| `packages/client/tests/renderer/raster.test.ts`       | render the new kinds                                                                                                          |
| `packages/server/tests/match.test.ts`                 | body count, gas-giant Hill, comet eccentricity                                                                                |

---

### Task 1: New render kinds (gas giant, desert, ice)

Adds the kinds and their rendering. Nothing emits these kinds yet (Task 2 does), so this task only _adds_ capability — existing rendering is unchanged.

**Files:** `shared/src/physics/types.ts`, `client/src/renderer/body-shading.ts`, `client/src/renderer/body-sprite.ts`, tests.

- [ ] **Step 1: Extend `BODY_KIND`**

In `packages/shared/src/physics/types.ts`, replace the `BODY_KIND` line:

```ts
export const BODY_KIND = { Star: 0, Planet: 1, Moon: 2, GasGiant: 3, Desert: 4, Ice: 5 } as const;
```

- [ ] **Step 2: Write failing tests for the new kinds**

In `packages/client/tests/renderer/body-shading.test.ts`, extend the existing `bodyKindFromId` describe block's `it` with three more assertions (add these lines inside that test):

```ts
expect(bodyKindFromId(3)).toBe('gasgiant');
expect(bodyKindFromId(4)).toBe('desert');
expect(bodyKindFromId(5)).toBe('ice');
```

In `packages/client/tests/renderer/raster.test.ts`, add a new describe block (the file already imports `renderBodyPixels`, `lightDirection`; ensure `lightDirection` is imported):

```ts
describe('new body kinds', () => {
  const light = lightDirection(0, 0, -100, 0); // lit on +x
  function centerRGB(buf: Uint8ClampedArray, res: number) {
    const o = (res * Math.floor(res / 2) + Math.floor(res / 2)) * 4;
    return [buf[o]!, buf[o + 1]!, buf[o + 2]!];
  }
  it('renders gas giant / desert / ice with the right size and opacity', () => {
    for (const kind of ['gasgiant', 'desert', 'ice'] as const) {
      const buf = renderBodyPixels({ res: 32, kind, seed: 2, light });
      expect(buf.length).toBe(32 * 32 * 4);
      const o = (32 * 16 + 16) * 4;
      expect(buf[o + 3]).toBe(255); // center opaque
    }
  });
  it('desert reads warm (r > b), ice reads cool (b >= r)', () => {
    const d = centerRGB(renderBodyPixels({ res: 32, kind: 'desert', seed: 2, light }), 32);
    expect(d[0]).toBeGreaterThan(d[2]);
    const i = centerRGB(renderBodyPixels({ res: 32, kind: 'ice', seed: 2, light }), 32);
    expect(i[2]).toBeGreaterThanOrEqual(i[0]);
  });
  it('gas giant is banded (rows differ)', () => {
    const res = 48;
    const buf = renderBodyPixels({ res, kind: 'gasgiant', seed: 2, light });
    const rowAvg = (ry: number) => {
      let sum = 0,
        n = 0;
      for (let px = 0; px < res; px++) {
        const o = (ry * res + px) * 4;
        if (buf[o + 3]! > 0) {
          sum += buf[o]!;
          n++;
        }
      }
      return n ? sum / n : 0;
    };
    expect(Math.abs(rowAvg(18) - rowAvg(30))).toBeGreaterThan(4);
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `cd packages/client && npx vitest run tests/renderer/body-shading.test.ts tests/renderer/raster.test.ts`
Expected: FAIL — `bodyKindFromId` returns 'planet' for 3/4/5, and `renderBodyPixels` has no gasgiant/desert/ice branch (renders them via the moon `else`, so desert won't be warm / banding absent).

- [ ] **Step 4: Extend `BodyKind`, `bodyKindFromId`, ramps**

In `packages/client/src/renderer/body-shading.ts`:

Change the union (line 1):

```ts
export type BodyKind = 'star' | 'planet' | 'moon' | 'gasgiant' | 'desert' | 'ice';
```

Replace `bodyKindFromId` (lines 10-15):

```ts
/** Map a numeric BODY_KIND id to the kind string. */
export function bodyKindFromId(kind: number): BodyKind {
  switch (kind) {
    case 0:
      return 'star';
    case 2:
      return 'moon';
    case 3:
      return 'gasgiant';
    case 4:
      return 'desert';
    case 5:
      return 'ice';
    default:
      return 'planet'; // 1
  }
}
```

In the `RAMPS` object, add three entries (after `star:`):

```ts
  gas:  ['#5a3a1a', '#8a5a2a', '#c79a5a', '#e8c98a', '#f5e7c0'],
  rust: ['#3a1505', '#6a2e10', '#a0552a', '#c8824a', '#e0a877'],
  ice:  ['#2b3340', '#4a5666', '#74879c', '#a6c0d4', '#e0eef6'],
```

In `RAMP_RGB`, add the matching entries (after `star: ...`):

```ts
  gas: RAMPS.gas.map(hexToRgb),
  rust: RAMPS.rust.map(hexToRgb),
  ice: RAMPS.ice.map(hexToRgb),
```

- [ ] **Step 5: Add render branches**

In `renderBodyPixels`, replace the `if (kind === 'planet') { ... } else { /* moon */ ... }` block (currently lines 215-233) with:

```ts
if (kind === 'planet') {
  const land = nz > 0.52;
  rgb = rampColor(land ? 'land' : 'ocean', shade);

  // cloud layer (only on the lit side, scaled by brightness)
  if (features.clouds && rawLam > 0) {
    const cloud = valueNoise(px / (res * 0.14) + cloudPhase, py / (res * 0.14), seed + 99);
    if (cloud > 0.62) rgb = mix(rgb, CLOUD, Math.min(0.7, (cloud - 0.62) * 3) * t);
  }
  // night-side city lights on land
  if (features.cityLights && rawLam < -0.05 && land && hash2(px, py, seed + 7) > 0.93) {
    rgb = CITY_LIGHT;
  }
} else if (kind === 'gasgiant') {
  // horizontal latitude bands (no continents)
  const band = Math.floor(((Math.sin(dy * 7 + nz * 3) + 1) / 2) * 3) - 1; // -1..+1
  rgb = rampColor('gas', Math.max(0, Math.min(4, shade + band)));
} else {
  // rocky: moon / desert / ice. Craters darken; highlands brighten (not moon).
  let idx = shade;
  if (nz > 0.78) idx = Math.max(0, idx - 2);
  else if (nz < 0.4 && kind !== 'moon') idx = Math.min(4, idx + 1);
  const ramp = kind === 'desert' ? 'rust' : kind === 'ice' ? 'ice' : 'moon';
  rgb = rampColor(ramp, idx);
}
```

- [ ] **Step 6: Add `kindColor` cases (blip colors)**

In `packages/client/src/renderer/body-sprite.ts`, replace `kindColor` (lines 25-29):

```ts
function kindColor(kind: BodyKind): number {
  switch (kind) {
    case 'star':
      return COLORS.star;
    case 'planet':
      return COLORS.planet;
    case 'gasgiant':
      return 0xd9b87a;
    case 'desert':
      return 0xb5663a;
    case 'ice':
      return 0xb9c2c8;
    default:
      return COLORS.moon; // moon
  }
}
```

- [ ] **Step 7: Run tests + typecheck client**

Run: `cd packages/client && npx tsc --noEmit && npx vitest run`
Expected: clean typecheck; all tests pass (the new render + bodyKindFromId tests green; existing 28 still green).

- [ ] **Step 8: Typecheck shared**

Run: `cd packages/shared && npx tsc --noEmit`
Expected: clean.

- [ ] **Step 9: Commit**

```bash
cd "D:/development/the-game"
git add -A
git commit -m "feat(client): gas-giant + rocky (desert/ice) render kinds"
```

---

### Task 2: Author the new bodies in `createMatch`

**Files:** `packages/server/src/match.ts`, `packages/client/src/main.ts`, test `packages/server/tests/match.test.ts`.

- [ ] **Step 1: Add failing tests**

In `packages/server/tests/match.test.ts`, add `import { G } from '@orbital-dominion/shared';` at the top if not present, and add these `it` blocks inside `describe('createMatch', ...)` (the `bodyIndexById` helper already exists there):

```ts
it('has 13 bodies', () => {
  expect(createMatch().state.sim.bodies.count).toBe(13);
});

it("keeps the gas giant's 4 moons inside its Hill sphere", () => {
  const b = createMatch().state.sim.bodies;
  const s = bodyIndexById(b, 0); // star
  const g = bodyIndexById(b, 4); // gas giant
  const aG = Math.hypot(b.x[g]! - b.x[s]!, b.y[g]! - b.y[s]!);
  const hill = aG * Math.cbrt(b.mass[g]! / (3 * b.mass[s]!));
  for (let id = 5; id <= 8; id++) {
    const m = bodyIndexById(b, id);
    const d = Math.hypot(b.x[m]! - b.x[g]!, b.y[m]! - b.y[g]!);
    expect(d / hill).toBeLessThan(0.5);
  }
});

it('puts the 3 comets on eccentric orbits (0.7 < e < 0.97)', () => {
  const b = createMatch().state.sim.bodies;
  const s = bodyIndexById(b, 0);
  const GM = G * b.mass[s]!;
  for (const id of [10, 11, 12]) {
    const c = bodyIndexById(b, id);
    const rx = b.x[c]! - b.x[s]!,
      ry = b.y[c]! - b.y[s]!;
    const vx = b.vx[c]! - b.vx[s]!,
      vy = b.vy[c]! - b.vy[s]!;
    const r = Math.hypot(rx, ry);
    const eps = (vx * vx + vy * vy) / 2 - GM / r; // specific orbital energy
    const h = rx * vy - ry * vx; // specific angular momentum
    const e = Math.sqrt(1 + (2 * eps * h * h) / (GM * GM));
    expect(e).toBeGreaterThan(0.7);
    expect(e).toBeLessThan(0.97);
  }
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd packages/server && npx vitest run tests/match.test.ts`
Expected: FAIL — only 3 bodies exist; ids 4-12 not found.

- [ ] **Step 3: Bump `maxBodies`**

In `packages/server/src/match.ts`, change line 19:

```ts
const state = createGameState({ maxBodies: 18, maxParticles: 200 });
```

- [ ] **Step 4: Author the new bodies**

In `packages/server/src/match.ts`, immediately after the Kael `addBody` (the `id: 2` moon line, currently line 31) and before the `// Hegemony fleet` comment, insert:

```ts
// --- Inner rocky world (desert), fast ---
const desertR = 450;
addBody(state.sim, {
  id: 3,
  mass: 500,
  x: desertR,
  y: 0,
  vx: 0,
  vy: Math.sqrt((G * STAR_MASS) / desertR),
  radius: 11,
  kind: BODY_KIND.Desert,
});

// --- Gas giant (heaviest planet), far out, with 4 moons ---
const GAS_GIANT_MASS = 150_000;
const ggR = 2400;
const ggV = Math.sqrt((G * STAR_MASS) / ggR);
addBody(state.sim, { id: 4, mass: GAS_GIANT_MASS, x: ggR, y: 0, vx: 0, vy: ggV, radius: 42, kind: BODY_KIND.GasGiant });
const ggMoonDist = [65, 125, 185, 245];
ggMoonDist.forEach((md, i) => {
  const ang = (i * Math.PI) / 2; // stagger at 0/90/180/270 deg around the giant
  const mv = Math.sqrt((G * GAS_GIANT_MASS) / md);
  addBody(state.sim, {
    id: 5 + i,
    mass: 40,
    x: ggR + md * Math.cos(ang),
    y: md * Math.sin(ang),
    vx: -Math.sin(ang) * mv,
    vy: ggV + Math.cos(ang) * mv,
    radius: 5,
    kind: BODY_KIND.Moon,
  });
});

// --- Cold outer world (icy), slow ---
const icyR = 3800;
addBody(state.sim, {
  id: 9,
  mass: 500,
  x: icyR,
  y: 0,
  vx: 0,
  vy: Math.sqrt((G * STAR_MASS) / icyR),
  radius: 10,
  kind: BODY_KIND.Ice,
});

// --- 3 comets on eccentric orbits (placed at aphelion, vis-viva tangential velocity, CCW) ---
const comets = [
  { id: 10, peri: 250, aph: 2600, deg: 30 },
  { id: 11, peri: 500, aph: 4000, deg: 160 },
  { id: 12, peri: 150, aph: 5200, deg: 255 },
];
for (const cm of comets) {
  const aSemi = (cm.peri + cm.aph) / 2;
  const vAph = Math.sqrt(G * STAR_MASS * (2 / cm.aph - 1 / aSemi));
  const th = (cm.deg * Math.PI) / 180;
  addBody(state.sim, {
    id: cm.id,
    mass: 1,
    x: cm.aph * Math.cos(th),
    y: cm.aph * Math.sin(th),
    vx: -Math.sin(th) * vAph,
    vy: Math.cos(th) * vAph,
    radius: 2.5,
    kind: BODY_KIND.Ice,
  });
}
```

(`BODY_KIND` is already imported in `match.ts`. The momentum-pin block later in `createMatch` runs over all bodies, so it cancels the net momentum of the expanded set automatically.)

- [ ] **Step 5: Run to verify the tests pass**

Run: `cd packages/server && npx vitest run tests/match.test.ts`
Expected: PASS — 13 bodies; gas-giant moons all < 0.5·Hill; comet eccentricities ~0.78–0.94; plus the existing momentum/period/Kael-Hill tests still green.

- [ ] **Step 6: Extend `BODY_NAMES`**

In `packages/client/src/main.ts`, replace the `BODY_NAMES` line:

```ts
const BODY_NAMES = [
  'Sol',
  'Varek-7',
  'Kael',
  'Iri',
  'Tovak',
  'Tovak I',
  'Tovak II',
  'Tovak III',
  'Tovak IV',
  'Sevrin',
  'Comet-1',
  'Comet-2',
  'Comet-3',
];
```

(Order matches body ids 0–12. `rebuildVisuals` indexes `BODY_NAMES[i]` with a `Body N` fallback, so it's safe regardless.)

- [ ] **Step 7: Typecheck server + client**

Run: `cd packages/server && npx tsc --noEmit` then `cd packages/client && npx tsc --noEmit`
Expected: clean.

- [ ] **Step 8: Commit**

```bash
cd "D:/development/the-game"
git add -A
git commit -m "feat: populate system (desert, gas giant + 4 moons, icy world, 3 comets)"
```

---

### Task 3: Visual smoke verification (no screenshots)

**No code.** Confirm the populated system renders and is stable — using DOM/pixel data read as text, NOT screenshots.

- [ ] **Step 1: Restart server + ensure client running**

```bash
cd "D:/development/the-game" && bun packages/server/src/main.ts   # background (restart to pick up new createMatch)
npm --prefix packages/client run dev                              # background (if not already up)
```

- [ ] **Step 2: Confirm body count + kinds over the wire**

Navigate (Playwright) to `http://localhost:3000`, then `browser_evaluate`:

```js
() => {
  const dbg = window.__dbg; // only if a debug hook exists; otherwise read the rendered sprites
  const cv = document.querySelector('canvas');
  return { hasCanvas: !!cv };
};
```

Since there's no debug hook, verify instead by reading the **server snapshot is reaching the client**: confirm the HUD clock advances (loop alive) via `browser_evaluate` reading the `T:` element text twice with a delay, and confirm there are no console errors (`browser_console_messages` level error, current navigation only). Expected: clock advances, 0 errors.

- [ ] **Step 3: Confirm the bodies render distinctly (pixel sampling, not screenshots)**

The client builds one Pixi sprite per body. Rather than screenshot, sample the offscreen body-texture canvases or use the pure renderer in the page console via `browser_evaluate` importing nothing (the textures are already drawn). Practical check: `browser_evaluate` that walks `document` is not enough (Pixi draws to WebGL). Instead, do the authoritative visual check by **eye in the user's browser** — ask the user to confirm, OR sample the WebGL framebuffer once with `gl.readPixels` via `browser_evaluate` at a few body screen-locations to confirm non-background colors (amber near the gas giant, etc.). Do not save screenshots.

- [ ] **Step 4: Confirm stability over a few minutes**

Let it run ~3–5 minutes (watch the `T:` clock via `browser_evaluate`). Confirm via the server (it's authoritative): the simulation keeps ticking and no body's coordinates go to NaN/Infinity. A quick way: add a temporary one-off check — in a Node/Bun REPL or a throwaway test, step `tickMatch` ~3000 times and assert all `bodies.x/y` are finite and the gas-giant moons stay within, say, 400 units of the gas giant. Prefer this deterministic check over watching:

```ts
// throwaway: packages/server/tests/stability.test.ts (delete after, or keep)
import { describe, it, expect } from 'vitest';
import { createMatch, tickMatch } from '../src/match';
describe('system stability', () => {
  it('stays bound for 3000 ticks', () => {
    const m = createMatch();
    for (let i = 0; i < 3000; i++) tickMatch(m);
    const b = m.state.sim.bodies;
    const gi = [...Array(b.count)].findIndex((_, k) => b.id[k] === 4);
    for (let k = 0; k < b.count; k++) {
      expect(Number.isFinite(b.x[k]!)).toBe(true);
      expect(Number.isFinite(b.y[k]!)).toBe(true);
    }
    for (let id = 5; id <= 8; id++) {
      const k = [...Array(b.count)].findIndex((_, j) => b.id[j] === id);
      expect(Math.hypot(b.x[k]! - b.x[gi]!, b.y[k]! - b.y[gi]!)).toBeLessThan(400);
    }
  });
});
```

Run: `cd packages/server && npx vitest run tests/stability.test.ts`. Expected: PASS. If a moon escapes (>400) or values are non-finite, reduce the gas-giant mass or tighten the outer moon, re-run, and note the change. Keep this test (it's a useful regression guard) and commit it.

- [ ] **Step 5: Commit (if the stability test was added/kept)**

```bash
cd "D:/development/the-game"
git add -A
git commit -m "test(server): system stays bound for 3000 ticks"
```

---

## Self-review

**Spec coverage:**

- 13-body roster (desert, gas giant + 4 moons, icy, 3 comets) → Task 2 (+ count test). ✓
- Comet eccentric vis-viva orbits → Task 2 author + eccentricity test. ✓
- Gas giant heaviest (150k) + 4 moons inside Hill → Task 2 + Hill test + stability test. ✓
- New render kinds gasgiant/desert/ice + ramps + branches → Task 1. ✓ (moons reuse `moon`; comets reuse `ice` tiny — handled by kind assignment in Task 2.)
- `BODY_KIND` extended → Task 1 Step 1. `bodyKindFromId` → Task 1 Step 4. `kindColor` → Task 1 Step 6. ✓
- `maxBodies` 10→18 → Task 2 Step 3. ✓
- `BODY_NAMES` → Task 2 Step 6. ✓
- Momentum still pinned; existing period/Kael-Hill tests survive (Sol/Varek/Kael unchanged, ids 0/1/2) → verified in reasoning; existing tests run in Task 2 Step 5. ✓
- Stability verified by simulation → Task 3 Step 4 (deterministic 3000-tick test). ✓
- Out of scope (comet tails, unit retune, generator) → not implemented. ✓

**Placeholder scan:** none — all steps have concrete code/commands. Task 3's pixel-eye check names a concrete `gl.readPixels` approach and an alternative deterministic stability test; no "TBD".

**Type consistency:** `BODY_KIND` ids (3/4/5) ↔ `bodyKindFromId` cases ↔ `kindColor` cases ↔ `renderBodyPixels` `kind` branches (`'gasgiant'|'desert'|'ice'`) all agree; ramp keys `gas`/`rust`/`ice` added to both `RAMPS` and `RAMP_RGB`; body ids 0–12 in `createMatch` match `BODY_NAMES` order and the `match.test.ts` `bodyIndexById` lookups (gas giant id 4, moons 5–8, comets 10–12).
