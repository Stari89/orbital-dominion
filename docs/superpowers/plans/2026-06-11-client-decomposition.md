# Client main.ts Decomposition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `packages/client/src/main.ts` (483 lines) into focused modules (scene, session, input/selection, input/keyboard, game-input, loop) with a thin composition root, zero behavior change, per the approved spec `docs/superpowers/specs/2026-06-11-client-decomposition-design.md`.

**Architecture:** Each module follows the codebase convention: plain state object + `createXState()` factory + pure functions mutating state (no classes). Pure decision logic (particle picking, Escape layering, pause-toggle resolution, HUD model assembly, FPS counting, snapshot lifecycle) is separated from Pixi/DOM binding layers so it is unit-testable in node. `main.ts` becomes a composition root that wires narrow dependencies between modules.

**Tech Stack:** TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Pixi.js v8, Vitest, existing `@orbital-dominion/shared` + `@orbital-dominion/render` APIs. No new dependencies.

**Branch:** `feature/client-decomposition` (already created off `master`).

**Conventions that apply to every task:**

- Run all commands from `D:\development\the-game` unless the command says otherwise.
- A prettier pre-commit hook reformats staged files — that's expected, don't fight it.
- Commit messages: conventional commits, no AI attribution of any kind.
- `!` non-null assertions on typed-array reads are the house style (required by `noUncheckedIndexedAccess`).

**Reference — the file being decomposed:** `packages/client/src/main.ts` (483 lines). Key existing APIs used below (do not modify them):

- `packages/client/src/input/controls.ts` — `InputState { isDragging, lastMouseX, lastMouseY, selectedParticle: number | null, paused: boolean }`, `createInputState()`, `bindInputHandlers(canvas, camera, inputState, getScreenSize)` (camera pan/zoom only).
- `packages/client/src/input/maneuver.ts` — `ManeuverState { phase: 'idle' | 'planning', particleIndex, startWorldX/Y, currentWorldX/Y }`, `createManeuverState()`, `beginPlanning(ms, idx, wx, wy)`, `updatePlanning(ms, wx, wy)`, `cancelPlanning(ms)`, `computeBurn(ms, zoom, budget): { dvx, dvy, mag }`.
- `packages/client/src/network/connection.ts` — `connect(url): Connection` (callback fields `onJoined`, `onSnapshot`, `onPaused`, `onPauseReleased`, `onResumed`, `onError`), `send(conn, msg)`.
- `packages/client/src/ui/` — `createHud(): HTMLElement`, `updateHud(root, state: HudState)`, `HudState`, `createPauseMenu(handlers): HTMLElement`, `updatePauseMenu(root, state)`, `canResume(localSlot, pausedBy): boolean`.
- `@orbital-dominion/shared` — `GameState`, `SimState`, `SerializedSimState`, `PredictionContext`, `deserializeState`, `createPredictionContext`, `predictTrajectory`, `getBurnBudget`, `OWNER_NEUTRAL`, `TICK_RATE`.
- `@orbital-dominion/render` — `Camera`, `createCamera`, `screenToWorld`, `createGrid`, `updateGrid`, `InterpolationState`, `createInterpolationState`, `pushSnapshot`, `setAlpha`, `getBodyPosition`, `getParticlePosition`, `BodyVisual`, `createBodyVisual`, `updateBodyVisual`, `ParticleVisual`, `createParticleVisual`, `updateParticleVisual`, `setParticleSelected`, `TrajectoryVisual`, `createTrajectoryVisual`, `updateTrajectoryVisual`, `clearTrajectoryVisual`, `updateBurnArrow`, `bodyKindFromId`, `paramsFor`, `RenderKind`, `COLORS`.

---

### Task 1: `input/selection.ts` — pure particle picking + selection mutation

**Files:**

- Create: `packages/client/src/input/selection.ts`
- Modify: `packages/client/src/input/index.ts`
- Test: `packages/client/tests/input/selection.test.ts`

This extracts the nearest-particle search from main.ts's `click` handler (main.ts:341-350) and the select/deselect-with-highlight pattern (main.ts:186-192, 352-358).

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/input/selection.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import { createInputState } from '../../src/input/controls';
import { applySelection, pickParticle } from '../../src/input/selection';

function makeParticles(coords: Array<[number, number]>, active?: number[]) {
  return {
    count: coords.length,
    x: Float64Array.from(coords.map(([x]) => x)),
    y: Float64Array.from(coords.map(([, y]) => y)),
    active: Uint8Array.from(active ?? coords.map(() => 1)),
  };
}

describe('pickParticle', () => {
  it('picks the nearest active particle within the threshold', () => {
    const particles = makeParticles([
      [0, 0],
      [3, 0],
      [10, 0],
    ]);
    expect(pickParticle(particles, 2, 0, 5)).toBe(1);
  });

  it('returns null when nothing is within the threshold', () => {
    const particles = makeParticles([[100, 100]]);
    expect(pickParticle(particles, 0, 0, 5)).toBeNull();
  });

  it('treats the threshold as exclusive (dist < maxDist)', () => {
    const particles = makeParticles([[5, 0]]);
    expect(pickParticle(particles, 0, 0, 5)).toBeNull();
    expect(pickParticle(particles, 0, 0, 5.001)).toBe(0);
  });

  it('skips inactive particles', () => {
    const particles = makeParticles(
      [
        [1, 0],
        [2, 0],
      ],
      [0, 1],
    );
    expect(pickParticle(particles, 0, 0, 5)).toBe(1);
  });

  it('returns null for an empty particle set', () => {
    const particles = makeParticles([]);
    expect(pickParticle(particles, 0, 0, 5)).toBeNull();
  });
});

describe('applySelection', () => {
  it('unhighlights the previous selection and highlights the new one', () => {
    const inputState = createInputState();
    inputState.selectedParticle = 2;
    const calls: Array<[number, boolean]> = [];
    applySelection(inputState, 4, (index, on) => calls.push([index, on]));
    expect(inputState.selectedParticle).toBe(4);
    expect(calls).toEqual([
      [2, false],
      [4, true],
    ]);
  });

  it('clears the selection when next is null', () => {
    const inputState = createInputState();
    inputState.selectedParticle = 1;
    const calls: Array<[number, boolean]> = [];
    applySelection(inputState, null, (index, on) => calls.push([index, on]));
    expect(inputState.selectedParticle).toBeNull();
    expect(calls).toEqual([[1, false]]);
  });

  it('selects from a cleared state without spurious unhighlights', () => {
    const inputState = createInputState();
    const calls: Array<[number, boolean]> = [];
    applySelection(inputState, 0, (index, on) => calls.push([index, on]));
    expect(inputState.selectedParticle).toBe(0);
    expect(calls).toEqual([[0, true]]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/input/selection.test.ts`
Expected: FAIL — cannot resolve `../../src/input/selection`.

- [ ] **Step 3: Write the implementation**

Create `packages/client/src/input/selection.ts`:

```typescript
import type { InputState } from './controls';

/** The particle fields picking needs; `SimState['particles']` satisfies this. */
export interface PickableParticles {
  count: number;
  x: Float64Array;
  y: Float64Array;
  active: Uint8Array;
}

/** Nearest active particle strictly within `maxDist` of (wx, wy), or null. */
export function pickParticle(particles: PickableParticles, wx: number, wy: number, maxDist: number): number | null {
  let bestDist = maxDist;
  let bestIdx: number | null = null;

  for (let i = 0; i < particles.count; i++) {
    if (particles.active[i] !== 1) continue;
    const dx = particles.x[i]! - wx;
    const dy = particles.y[i]! - wy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  return bestIdx;
}

/** Replace the current selection, toggling highlights through the callback. */
export function applySelection(
  inputState: InputState,
  next: number | null,
  setHighlight: (index: number, on: boolean) => void,
): void {
  if (inputState.selectedParticle !== null) {
    setHighlight(inputState.selectedParticle, false);
  }
  inputState.selectedParticle = next;
  if (next !== null) {
    setHighlight(next, true);
  }
}
```

Update `packages/client/src/input/index.ts` to (full new content):

```typescript
export type { InputState } from './controls';
export { bindInputHandlers, createInputState } from './controls';
export type { BurnPlan, ManeuverState } from './maneuver';
export {
  beginPlanning,
  cancelPlanning,
  computeBurn,
  createManeuverState,
  DV_PER_PIXEL,
  updatePlanning,
} from './maneuver';
export type { PickableParticles } from './selection';
export { applySelection, pickParticle } from './selection';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/input/selection.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/input/selection.ts packages/client/src/input/index.ts packages/client/tests/input/selection.test.ts
git commit -m "feat: extract pure particle picking and selection helpers"
```

---

### Task 2: `input/keyboard.ts` — layered Escape, pause-toggle resolution, key bindings

**Files:**

- Create: `packages/client/src/input/keyboard.ts`
- Modify: `packages/client/src/input/index.ts`
- Test: `packages/client/tests/input/keyboard.test.ts`

This extracts the layered Escape/Space keydown handler (main.ts:262-288) and the pause-toggle decision (main.ts:254-260) as pure functions plus a thin binding wrapper.

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/input/keyboard.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import { resolveEscape, resolvePauseToggle } from '../../src/input/keyboard';

describe('resolveEscape', () => {
  it('cancels burn planning first', () => {
    expect(resolveEscape('planning', 3)).toBe('cancel-burn');
    expect(resolveEscape('planning', null)).toBe('cancel-burn');
  });

  it('deselects when idle with a selection', () => {
    expect(resolveEscape('idle', 0)).toBe('deselect');
  });

  it('falls through to pause toggling', () => {
    expect(resolveEscape('idle', null)).toBe('toggle-pause');
  });
});

describe('resolvePauseToggle', () => {
  it('requests pause for players when unpaused', () => {
    expect(resolvePauseToggle(false, 1, 0)).toBe('pause');
    expect(resolvePauseToggle(false, 2, 0)).toBe('pause');
  });

  it('never lets spectators pause', () => {
    expect(resolvePauseToggle(false, 0, 0)).toBeNull();
  });

  it('requests resume only when permitted', () => {
    expect(resolvePauseToggle(true, 1, 1)).toBe('resume'); // own pause
    expect(resolvePauseToggle(true, 2, 0)).toBe('resume'); // ownership released
    expect(resolvePauseToggle(true, 2, 1)).toBeNull(); // other player's pause
    expect(resolvePauseToggle(true, 0, 1)).toBeNull(); // spectator
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/input/keyboard.test.ts`
Expected: FAIL — cannot resolve `../../src/input/keyboard`.

- [ ] **Step 3: Write the implementation**

Create `packages/client/src/input/keyboard.ts`:

```typescript
import { canResume } from '../ui';

export type EscapeAction = 'cancel-burn' | 'deselect' | 'toggle-pause';

/** Escape is layered: cancel burn-planning -> deselect -> toggle pause menu. */
export function resolveEscape(maneuverPhase: 'idle' | 'planning', selectedParticle: number | null): EscapeAction {
  if (maneuverPhase === 'planning') return 'cancel-burn';
  if (selectedParticle !== null) return 'deselect';
  return 'toggle-pause';
}

/**
 * Which request a pause toggle should send, if any. The local pause flag
 * changes only on server messages — the toggle just asks.
 */
export function resolvePauseToggle(paused: boolean, playerSlot: number, pausedBy: number): 'pause' | 'resume' | null {
  if (!paused) return playerSlot > 0 ? 'pause' : null;
  return canResume(playerSlot, pausedBy) ? 'resume' : null;
}

export interface GameKeyDeps {
  getManeuverPhase(): 'idle' | 'planning';
  getSelectedParticle(): number | null;
  cancelBurn(): void;
  deselect(): void;
  togglePause(): void;
}

/**
 * Bind Escape/Space on window (capture phase, swallowing the events).
 * Space stays as a quick pause toggle. Returns a cleanup function.
 */
export function bindGameKeys(deps: GameKeyDeps): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      switch (resolveEscape(deps.getManeuverPhase(), deps.getSelectedParticle())) {
        case 'cancel-burn':
          deps.cancelBurn();
          break;
        case 'deselect':
          deps.deselect();
          break;
        case 'toggle-pause':
          deps.togglePause();
          break;
      }
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      event.stopImmediatePropagation();
      deps.togglePause();
    }
  };

  window.addEventListener('keydown', onKeyDown, { capture: true });
  return (): void => {
    window.removeEventListener('keydown', onKeyDown, { capture: true });
  };
}
```

Append to `packages/client/src/input/index.ts`:

```typescript
export type { EscapeAction, GameKeyDeps } from './keyboard';
export { bindGameKeys, resolveEscape, resolvePauseToggle } from './keyboard';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/input/keyboard.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/input/keyboard.ts packages/client/src/input/index.ts packages/client/tests/input/keyboard.test.ts
git commit -m "feat: extract layered Escape and pause-toggle decisions"
```

---

### Task 3: `session.ts` — snapshot/session lifecycle

**Files:**

- Create: `packages/client/src/session.ts`
- Create: `packages/client/tests/fixtures.ts`
- Test: `packages/client/tests/session.test.ts`

This extracts the session variables (main.ts:163-165, 170, 183-184) and `applyState` (main.ts:194-221). Visual side-effects become narrow injected callbacks (`SnapshotDeps`) so the lifecycle rules are testable with stubs.

- [ ] **Step 1: Write the test fixture helper**

Create `packages/client/tests/fixtures.ts`:

```typescript
import type { SerializedSimState } from '@orbital-dominion/shared';

/**
 * Minimal serialized state: one star plus `particleCount` active particles
 * owned by player 1, spaced 10 units apart on the x axis.
 */
export function makeSerializedState(particleCount: number): SerializedSimState {
  const indices = Array.from({ length: particleCount }, (_, i) => i);
  return {
    bodies: {
      count: 1,
      id: [1],
      mass: [1000],
      x: [0],
      y: [0],
      vx: [0],
      vy: [0],
      radius: [10],
      kind: [0],
    },
    particles: {
      count: particleCount,
      maxCount: 64,
      id: indices.map((i) => i + 100),
      x: indices.map((i) => i * 10),
      y: indices.map(() => 0),
      vx: indices.map(() => 0),
      vy: indices.map(() => 0),
      fuel: indices.map(() => 5),
      maxFuel: indices.map(() => 10),
      active: indices.map(() => 1),
    },
    owner: indices.map(() => 1),
    unitType: indices.map(() => 0),
    hp: indices.map(() => 50),
    maxHp: indices.map(() => 100),
    energy: indices.map(() => 0),
    maxEnergy: indices.map(() => 0),
    target: indices.map(() => -1),
    cooldown: indices.map(() => 0),
    weaponType: indices.map(() => 0),
    projectileSource: indices.map(() => -1),
    projectileDamage: indices.map(() => 0),
    projectileLifetime: indices.map(() => 0),
    projectileTarget: indices.map(() => -1),
    time: 12.5,
    tick: 42,
    players: [
      { id: 1, faction: 0, minerals: 0, drift: 0, alive: true },
      { id: 2, faction: 1, minerals: 0, drift: 0, alive: true },
    ],
  };
}
```

- [ ] **Step 2: Write the failing test**

Create `packages/client/tests/session.test.ts`:

```typescript
import { deserializeState } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { createInputState } from '../src/input/controls';
import { beginPlanning, createManeuverState } from '../src/input/maneuver';
import type { SnapshotDeps } from '../src/session';
import { applySnapshot, createSession } from '../src/session';
import { makeSerializedState } from './fixtures';

interface DepsLog {
  deps: SnapshotDeps;
  rebuilds: number;
  reconciles: number[];
  selectionClears: number;
}

function makeDeps(): DepsLog {
  const log: DepsLog = {
    rebuilds: 0,
    reconciles: [],
    selectionClears: 0,
    deps: {
      rebuildVisuals: () => {
        log.rebuilds++;
      },
      reconcileParticles: (count) => {
        log.reconciles.push(count);
      },
      clearSelection: () => {
        log.selectionClears++;
      },
    },
  };
  return log;
}

describe('applySnapshot', () => {
  it('rebuilds visuals and creates interpolation on the initial snapshot', () => {
    const session = createSession();
    const log = makeDeps();
    applySnapshot(
      session,
      createManeuverState(),
      createInputState(),
      deserializeState(makeSerializedState(2)),
      true,
      log.deps,
    );

    expect(log.rebuilds).toBe(1);
    expect(session.interp).not.toBeNull();
    expect(session.interp!.prev).toBeNull();
    expect(session.predCtx).not.toBeNull();
    expect(log.reconciles).toEqual([2]);
    expect(session.currentState).not.toBeNull();
  });

  it('pushes subsequent snapshots into the interpolation buffer without rebuilding', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(2)), true, log.deps);
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), false, log.deps);

    expect(log.rebuilds).toBe(1);
    expect(session.interp!.prev).not.toBeNull();
    expect(log.reconciles).toEqual([2, 3]);
  });

  it('rebuilds even on a non-initial snapshot if interpolation is missing', () => {
    const session = createSession();
    const log = makeDeps();
    applySnapshot(
      session,
      createManeuverState(),
      createInputState(),
      deserializeState(makeSerializedState(1)),
      false,
      log.deps,
    );
    expect(log.rebuilds).toBe(1);
  });

  it('cancels burn planning when the planned unit dies', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), true, log.deps);

    beginPlanning(maneuver, 2, 0, 0);
    const next = makeSerializedState(3);
    next.particles.active[2] = 0;
    applySnapshot(session, maneuver, inputState, deserializeState(next), false, log.deps);

    expect(maneuver.phase).toBe('idle');
  });

  it('cancels burn planning when the planned index falls out of range', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), true, log.deps);

    beginPlanning(maneuver, 2, 0, 0);
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(1)), false, log.deps);

    expect(maneuver.phase).toBe('idle');
  });

  it('keeps an in-range, alive planning drag running', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), true, log.deps);

    beginPlanning(maneuver, 1, 0, 0);
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), false, log.deps);

    expect(maneuver.phase).toBe('planning');
  });

  it('clears a selection that fell out of range', () => {
    const session = createSession();
    const log = makeDeps();
    const inputState = createInputState();
    inputState.selectedParticle = 5;
    applySnapshot(session, createManeuverState(), inputState, deserializeState(makeSerializedState(2)), true, log.deps);

    expect(log.selectionClears).toBe(1);
  });

  it('keeps an in-range selection', () => {
    const session = createSession();
    const log = makeDeps();
    const inputState = createInputState();
    inputState.selectedParticle = 1;
    applySnapshot(session, createManeuverState(), inputState, deserializeState(makeSerializedState(2)), true, log.deps);

    expect(log.selectionClears).toBe(0);
  });

  it('stamps lastSnapshotTime', () => {
    const session = createSession();
    session.lastSnapshotTime = -1;
    const log = makeDeps();
    applySnapshot(
      session,
      createManeuverState(),
      createInputState(),
      deserializeState(makeSerializedState(1)),
      true,
      log.deps,
    );
    expect(session.lastSnapshotTime).toBeGreaterThanOrEqual(0);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/session.test.ts`
Expected: FAIL — cannot resolve `../src/session`.

- [ ] **Step 4: Write the implementation**

Create `packages/client/src/session.ts`:

```typescript
import type { GameState, PredictionContext, SimState } from '@orbital-dominion/shared';
import { createPredictionContext } from '@orbital-dominion/shared';
import type { InterpolationState } from '@orbital-dominion/render';
import { createInterpolationState, pushSnapshot } from '@orbital-dominion/render';

import type { InputState, ManeuverState } from './input';
import { cancelPlanning } from './input';

/** Per-connection client state driven by server messages. */
export interface Session {
  currentState: GameState | null;
  /** 1 or 2 for players, 0 for spectator/not joined. */
  playerSlot: number;
  pausedBy: number;
  interp: InterpolationState | null;
  predCtx: PredictionContext | null;
  lastSnapshotTime: number;
}

export function createSession(): Session {
  return {
    currentState: null,
    playerSlot: 0,
    pausedBy: 0,
    interp: null,
    predCtx: null,
    lastSnapshotTime: performance.now(),
  };
}

/** Visual/input side-effects the snapshot lifecycle triggers, kept narrow for testability. */
export interface SnapshotDeps {
  rebuildVisuals(sim: SimState): void;
  reconcileParticles(count: number): void;
  clearSelection(): void;
}

export function applySnapshot(
  session: Session,
  maneuver: ManeuverState,
  inputState: InputState,
  state: GameState,
  initial: boolean,
  deps: SnapshotDeps,
): void {
  session.currentState = state;
  if (initial || session.interp === null) {
    deps.rebuildVisuals(state.sim);
    session.interp = createInterpolationState(state.sim);
  } else {
    pushSnapshot(session.interp, state.sim);
  }

  // Particle count changes as projectiles spawn/despawn — keep the pool in sync.
  deps.reconcileParticles(state.sim.particles.count);

  session.predCtx ??= createPredictionContext(state.sim.bodies.count);

  // A unit that dies mid-drag cancels the drag.
  if (
    maneuver.phase === 'planning' &&
    (maneuver.particleIndex >= state.sim.particles.count || state.sim.particles.active[maneuver.particleIndex] !== 1)
  ) {
    cancelPlanning(maneuver);
  }

  if (inputState.selectedParticle !== null && inputState.selectedParticle >= state.sim.particles.count) {
    deps.clearSelection();
  }

  session.lastSnapshotTime = performance.now();
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/session.test.ts`
Expected: PASS (9 tests).

- [ ] **Step 6: Commit**

```bash
git add packages/client/src/session.ts packages/client/tests/session.test.ts packages/client/tests/fixtures.ts
git commit -m "feat: extract snapshot/session lifecycle with injectable visual deps"
```

---

### Task 4: `scene.ts` — Pixi scene setup and visual pools

**Files:**

- Create: `packages/client/src/scene.ts`

This moves the Pixi layer out of main.ts verbatim: `PRESET_BY_KIND`/`BODY_NAMES` (main.ts:50-73), scene construction (main.ts:94-109), `rebuildVisuals` (main.ts:111-137), `reconcileParticleVisuals` (main.ts:139-156), and the highlight-with-existence-check pattern (main.ts:186-192). No unit test — this _is_ the Pixi layer; it is exercised by typecheck and the manual run in Task 8.

- [ ] **Step 1: Write the implementation**

Create `packages/client/src/scene.ts`:

```typescript
import type { SimState } from '@orbital-dominion/shared';
import type { BodyVisual, Camera, ParticleVisual, RenderKind, TrajectoryVisual } from '@orbital-dominion/render';
import {
  bodyKindFromId,
  createBodyVisual,
  createCamera,
  createGrid,
  createParticleVisual,
  createTrajectoryVisual,
  paramsFor,
  setParticleSelected,
} from '@orbital-dominion/render';
import type { Application } from 'pixi.js';
import { Container } from 'pixi.js';

const PRESET_BY_KIND: Record<number, { kind: RenderKind; presetId: string }> = {
  0: { kind: 'star', presetId: 'main-sequence' },
  1: { kind: 'terrestrial', presetId: 'earthlike' },
  2: { kind: 'rocky', presetId: 'moon' },
  3: { kind: 'gasgiant', presetId: 'banded' },
  4: { kind: 'rocky', presetId: 'desert' },
  5: { kind: 'rocky', presetId: 'ice' },
};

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

/** The Pixi side of the client: containers, camera, and visual pools. */
export interface Scene {
  camera: Camera;
  worldContainer: Container;
  grid: ReturnType<typeof createGrid>;
  ballisticVis: TrajectoryVisual;
  plannedVis: TrajectoryVisual;
  arrowVis: TrajectoryVisual;
  bodyVisuals: BodyVisual[];
  particleVisuals: ParticleVisual[];
}

export function createScene(app: Application): Scene {
  const camera = createCamera();
  camera.zoom = 3;

  const worldContainer = new Container();
  app.stage.addChild(worldContainer);

  const grid = createGrid();
  worldContainer.addChild(grid);

  const ballisticVis = createTrajectoryVisual();
  const plannedVis = createTrajectoryVisual();
  const arrowVis = createTrajectoryVisual();
  worldContainer.addChild(ballisticVis.gfx, plannedVis.gfx, arrowVis.gfx);

  return {
    camera,
    worldContainer,
    grid,
    ballisticVis,
    plannedVis,
    arrowVis,
    bodyVisuals: [],
    particleVisuals: [],
  };
}

export function rebuildVisuals(scene: Scene, sim: SimState): void {
  for (const visual of scene.bodyVisuals) {
    scene.worldContainer.removeChild(visual.container);
  }
  for (const visual of scene.particleVisuals) {
    scene.worldContainer.removeChild(visual.container);
  }
  scene.bodyVisuals.length = 0;
  scene.particleVisuals.length = 0;

  for (let i = 0; i < sim.bodies.count; i++) {
    const id = sim.bodies.id[i]!;
    const kind = bodyKindFromId(sim.bodies.kind[i]!);
    const radius = sim.bodies.radius[i]!;
    const sel = PRESET_BY_KIND[sim.bodies.kind[i]!] ?? { kind: 'terrestrial' as const, presetId: 'earthlike' };
    const params = { ...paramsFor(sel.kind, sel.presetId), seed: id, radius };
    const vis = createBodyVisual(id, kind, radius, params, BODY_NAMES[i] ?? `Body ${id}`);
    scene.worldContainer.addChild(vis.container);
    scene.bodyVisuals.push(vis);
  }

  for (let i = 0; i < sim.particles.count; i++) {
    const vis = createParticleVisual(sim.particles.id[i]!);
    scene.worldContainer.addChild(vis.container);
    scene.particleVisuals.push(vis);
  }
}

/**
 * Keep the particle-visual pool sized to the live particle count. The count
 * grows when projectiles spawn and shrinks when they despawn; the render loop
 * iterates [0, count), so the pool must always have at least `count` entries
 * (otherwise it indexes past the end -> crash). Grow on demand and hide any
 * surplus (resetting their trails) so reused slots start clean.
 */
export function reconcileParticleVisuals(scene: Scene, count: number): void {
  while (scene.particleVisuals.length < count) {
    const vis = createParticleVisual(scene.particleVisuals.length);
    scene.worldContainer.addChild(vis.container);
    scene.particleVisuals.push(vis);
  }
  for (let i = count; i < scene.particleVisuals.length; i++) {
    const vis = scene.particleVisuals[i]!;
    vis.container.visible = false;
    vis.positions.length = 0;
    vis.trailHead = 0;
  }
}

/** Toggle the selection highlight on a particle visual, if it exists. */
export function setSelectionHighlight(scene: Scene, index: number, on: boolean): void {
  const vis = scene.particleVisuals[index];
  if (vis) setParticleSelected(vis, on);
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: clean exit (main.ts is untouched so far; scene.ts compiles standalone).

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/scene.ts
git commit -m "feat: extract Pixi scene setup and visual pools"
```

---

### Task 5: `loop.ts` — render loop with pure HUD/FPS/star helpers

**Files:**

- Create: `packages/client/src/loop.ts`
- Test: `packages/client/tests/loop.test.ts`

This extracts the ticker callback (main.ts:372-480), `findStarIndex` (main.ts:76-81), and the HUD model assembly (main.ts:448-471) — the latter three as pure, tested functions.

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/loop.test.ts`:

```typescript
import { deserializeState, getBurnBudget, OWNER_NEUTRAL } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { buildHudModel, classifyOwner, createFpsCounter, findStarIndex, tickFps } from '../src/loop';
import { makeSerializedState } from './fixtures';

describe('tickFps', () => {
  it('reports the frame count of the last full second', () => {
    const counter = createFpsCounter();
    expect(tickFps(counter, 0.5)).toBe(0); // first half-second: nothing reported yet
    expect(tickFps(counter, 0.5)).toBe(2); // second crosses 1s with 2 frames counted
  });

  it('rolls the surplus time into the next window', () => {
    const counter = createFpsCounter();
    tickFps(counter, 0.6);
    tickFps(counter, 0.6); // crosses 1s, surplus 0.2 carried over
    expect(counter.timer).toBeCloseTo(0.2);
    expect(counter.frames).toBe(0);
  });
});

describe('findStarIndex', () => {
  it('finds the body with kind 0', () => {
    const state = deserializeState(makeSerializedState(0));
    expect(findStarIndex(state.sim)).toBe(0);
  });

  it('falls back to index 0 when no star exists', () => {
    const state = deserializeState(makeSerializedState(0));
    state.sim.bodies.kind[0] = 1;
    expect(findStarIndex(state.sim)).toBe(0);
  });
});

describe('classifyOwner', () => {
  it('classifies neutral, own, and enemy units', () => {
    expect(classifyOwner(OWNER_NEUTRAL, 1)).toBe('neutral');
    expect(classifyOwner(1, 1)).toBe('yours');
    expect(classifyOwner(2, 1)).toBe('enemy');
  });

  it('treats everything non-neutral as enemy for spectators', () => {
    expect(classifyOwner(1, 0)).toBe('enemy');
    expect(classifyOwner(OWNER_NEUTRAL, 0)).toBe('neutral');
  });
});

describe('buildHudModel', () => {
  it('renders an empty model before the first snapshot', () => {
    const hud = buildHudModel(null, 0, null, 30, null);
    expect(hud).toEqual({
      time: 0,
      fps: 30,
      playerSlot: 0,
      selectedId: null,
      selectedOwner: null,
      selectedHp: null,
      selectedMaxHp: null,
      selectedBudget: null,
      planning: null,
    });
  });

  it('fills selection details from the game state', () => {
    const state = deserializeState(makeSerializedState(3));
    const hud = buildHudModel(state, 1, 1, 60, { dv: 2, budgetAfter: 3 });
    expect(hud.time).toBe(12.5);
    expect(hud.selectedId).toBe(101);
    expect(hud.selectedOwner).toBe('yours');
    expect(hud.selectedHp).toBe(50);
    expect(hud.selectedMaxHp).toBe(100);
    expect(hud.selectedBudget).toBe(getBurnBudget(state, 1));
    expect(hud.planning).toEqual({ dv: 2, budgetAfter: 3 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/loop.test.ts`
Expected: FAIL — cannot resolve `../src/loop`.

- [ ] **Step 3: Write the implementation**

Create `packages/client/src/loop.ts`:

```typescript
import type { GameState, SimState } from '@orbital-dominion/shared';
import { getBurnBudget, OWNER_NEUTRAL, predictTrajectory, TICK_RATE } from '@orbital-dominion/shared';
import {
  clearTrajectoryVisual,
  getBodyPosition,
  getParticlePosition,
  setAlpha,
  updateBodyVisual,
  updateBurnArrow,
  updateGrid,
  updateParticleVisual,
  updateTrajectoryVisual,
} from '@orbital-dominion/render';

import type { InputState, ManeuverState } from './input';
import { computeBurn } from './input';
import type { Scene } from './scene';
import type { Session } from './session';
import type { HudState } from './ui';
import { updateHud, updatePauseMenu } from './ui';

const TICK_INTERVAL_MS = 1000 / TICK_RATE;

export interface FpsCounter {
  frames: number;
  timer: number;
  fps: number;
}

export function createFpsCounter(): FpsCounter {
  return { frames: 0, timer: 0, fps: 0 };
}

/** Count a frame; returns the FPS measured over the last full second. */
export function tickFps(counter: FpsCounter, frameDt: number): number {
  counter.frames++;
  counter.timer += frameDt;
  if (counter.timer >= 1) {
    counter.fps = counter.frames;
    counter.frames = 0;
    counter.timer -= 1;
  }
  return counter.fps;
}

export function findStarIndex(sim: SimState): number {
  for (let i = 0; i < sim.bodies.count; i++) {
    if (sim.bodies.kind[i] === 0) return i; // 0 = star
  }
  return 0;
}

export function classifyOwner(owner: number, playerSlot: number): 'yours' | 'enemy' | 'neutral' {
  if (owner === OWNER_NEUTRAL) return 'neutral';
  return playerSlot > 0 && owner === playerSlot ? 'yours' : 'enemy';
}

export function buildHudModel(
  state: GameState | null,
  playerSlot: number,
  selected: number | null,
  fps: number,
  planning: { dv: number; budgetAfter: number } | null,
): HudState {
  const hasSelection = state !== null && selected !== null;
  return {
    time: state?.sim.time ?? 0,
    fps,
    playerSlot,
    selectedId: hasSelection ? state.sim.particles.id[selected]! : null,
    selectedOwner: hasSelection ? classifyOwner(state.owner[selected]!, playerSlot) : null,
    selectedHp: hasSelection ? state.hp[selected]! : null,
    selectedMaxHp: hasSelection ? state.maxHp[selected]! : null,
    selectedBudget: hasSelection ? getBurnBudget(state, selected) : null,
    planning,
  };
}

export interface RenderLoopDeps {
  scene: Scene;
  session: Session;
  inputState: InputState;
  maneuver: ManeuverState;
  hudRoot: HTMLElement;
  pauseMenu: HTMLElement;
  getScreenSize(): { w: number; h: number };
}

/** Build the per-frame ticker callback. */
export function createRenderLoop(deps: RenderLoopDeps): () => void {
  const { scene, session, inputState, maneuver } = deps;
  const fpsCounter = createFpsCounter();
  let lastTime = performance.now();

  return (): void => {
    const now = performance.now();
    const frameDt = (now - lastTime) / 1000;
    lastTime = now;
    const fps = tickFps(fpsCounter, frameDt);

    const { w: screenW, h: screenH } = deps.getScreenSize();
    updateGrid(scene.grid, scene.camera, screenW, screenH);

    const state = session.currentState;

    if (session.interp !== null && state !== null) {
      setAlpha(session.interp, (now - session.lastSnapshotTime) / TICK_INTERVAL_MS);

      const starIndex = findStarIndex(state.sim);
      const starPos = getBodyPosition(session.interp, starIndex);
      for (let i = 0; i < state.sim.bodies.count; i++) {
        const pos = getBodyPosition(session.interp, i);
        updateBodyVisual(scene.bodyVisuals[i]!, pos.x, pos.y, starPos.x, starPos.y, scene.camera, screenW, screenH);
      }

      for (let i = 0; i < state.sim.particles.count; i++) {
        const pos = getParticlePosition(session.interp, i);
        const active = state.sim.particles.active[i]! === 1;
        updateParticleVisual(scene.particleVisuals[i]!, pos.x, pos.y, active, scene.camera, screenW, screenH);
      }
    }

    const selected =
      state !== null && inputState.selectedParticle !== null && inputState.selectedParticle < state.sim.particles.count
        ? inputState.selectedParticle
        : null;

    if (selected !== null && state !== null && session.predCtx !== null) {
      // Draw after each predict: the context reuses its points buffer across calls.
      const ballistic = predictTrajectory(session.predCtx, state.sim, selected, 0, 0);
      updateTrajectoryVisual(
        scene.ballisticVis,
        ballistic.points,
        ballistic.count,
        scene.camera,
        screenW,
        screenH,
        'ballistic',
      );

      if (maneuver.phase === 'planning') {
        const plan = computeBurn(maneuver, scene.camera.zoom, getBurnBudget(state, selected));
        const planned = predictTrajectory(session.predCtx, state.sim, selected, plan.dvx, plan.dvy);
        updateTrajectoryVisual(
          scene.plannedVis,
          planned.points,
          planned.count,
          scene.camera,
          screenW,
          screenH,
          'planned',
        );
        updateBurnArrow(
          scene.arrowVis,
          state.sim.particles.x[selected]!,
          state.sim.particles.y[selected]!,
          maneuver.currentWorldX,
          maneuver.currentWorldY,
          scene.camera,
          screenW,
          screenH,
        );
      } else {
        clearTrajectoryVisual(scene.plannedVis);
        clearTrajectoryVisual(scene.arrowVis);
      }
    } else {
      clearTrajectoryVisual(scene.ballisticVis);
      clearTrajectoryVisual(scene.plannedVis);
      clearTrajectoryVisual(scene.arrowVis);
    }

    let planning: { dv: number; budgetAfter: number } | null = null;
    if (selected !== null && state !== null && maneuver.phase === 'planning') {
      const budget = getBurnBudget(state, selected);
      const plan = computeBurn(maneuver, scene.camera.zoom, budget);
      planning = { dv: plan.mag, budgetAfter: budget - plan.mag };
    }

    updateHud(deps.hudRoot, buildHudModel(state, session.playerSlot, selected, fps, planning));

    updatePauseMenu(deps.pauseMenu, {
      paused: inputState.paused,
      pausedBy: session.pausedBy,
      localSlot: session.playerSlot,
      tick: state?.tick ?? 0,
      time: state?.sim.time ?? 0,
    });
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/loop.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/loop.ts packages/client/tests/loop.test.ts
git commit -m "feat: extract render loop with pure HUD and FPS helpers"
```

---

### Task 6: `game-input.ts` — burn-drag and selection mouse bindings

**Files:**

- Create: `packages/client/src/game-input.ts`

This extracts the left-mouse handlers (main.ts:290-359): burn-drag begin/update/commit and click-to-select including the `suppressClick` rule. The decision logic already lives in tested pure modules (`pickParticle`, `applySelection`, `computeBurn`); this file is the thin binding layer, exercised by typecheck and Task 8's manual run.

- [ ] **Step 1: Write the implementation**

Create `packages/client/src/game-input.ts`:

```typescript
import type { GameState } from '@orbital-dominion/shared';
import { getBurnBudget } from '@orbital-dominion/shared';
import type { Camera } from '@orbital-dominion/render';
import { screenToWorld } from '@orbital-dominion/render';

import type { InputState, ManeuverState } from './input';
import { applySelection, beginPlanning, cancelPlanning, computeBurn, pickParticle, updatePlanning } from './input';

export interface GameMouseDeps {
  camera: Camera;
  maneuver: ManeuverState;
  inputState: InputState;
  getScreenSize(): { w: number; h: number };
  getState(): GameState | null;
  getPlayerSlot(): number;
  sendBurn(entityId: number, dvx: number, dvy: number): void;
  setHighlight(index: number, on: boolean): void;
}

/**
 * Bind left-mouse burn-drag and selection-click handlers to the canvas.
 * Returns a cleanup function that removes all listeners.
 */
export function bindGameMouse(canvas: HTMLCanvasElement, deps: GameMouseDeps): () => void {
  const { camera, maneuver, inputState } = deps;
  let suppressClick = false;

  const toWorld = (event: MouseEvent): { wx: number; wy: number } => {
    const { w, h } = deps.getScreenSize();
    return screenToWorld(camera, event.clientX, event.clientY, w, h);
  };

  const onMouseDown = (event: MouseEvent): void => {
    const state = deps.getState();
    if (event.button !== 0 || state === null) return;
    const sel = inputState.selectedParticle;
    const playerSlot = deps.getPlayerSlot();
    if (sel === null || playerSlot === 0 || state.owner[sel] !== playerSlot) return;

    const world = toWorld(event);
    const dx = state.sim.particles.x[sel]! - world.wx;
    const dy = state.sim.particles.y[sel]! - world.wy;
    if (Math.sqrt(dx * dx + dy * dy) > 5 / camera.zoom) return;

    beginPlanning(maneuver, sel, world.wx, world.wy);
  };

  const onMouseMove = (event: MouseEvent): void => {
    if (maneuver.phase !== 'planning') return;
    const world = toWorld(event);
    updatePlanning(maneuver, world.wx, world.wy);
  };

  const onMouseUp = (event: MouseEvent): void => {
    const state = deps.getState();
    if (event.button !== 0 || maneuver.phase !== 'planning' || state === null) return;
    const idx = maneuver.particleIndex;
    const plan = computeBurn(maneuver, camera.zoom, getBurnBudget(state, idx));
    if (plan.mag > 0) {
      deps.sendBurn(state.sim.particles.id[idx]!, plan.dvx, plan.dvy);
    }
    cancelPlanning(maneuver);
    suppressClick = true; // the click event that follows this mouseup must not re-select
  };

  const onClick = (event: MouseEvent): void => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const state = deps.getState();
    if (event.button !== 0 || state === null) return;

    const world = toWorld(event);
    const picked = pickParticle(state.sim.particles, world.wx, world.wy, 5 / camera.zoom);
    applySelection(inputState, picked, deps.setHighlight);
  };

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('click', onClick);

  return (): void => {
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('click', onClick);
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: clean exit.

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/game-input.ts
git commit -m "feat: extract burn-drag and selection mouse bindings"
```

---

### Task 7: Rewrite `main.ts` as the composition root

**Files:**

- Modify: `packages/client/src/main.ts` (full rewrite)

Wires the modules together. Behavior notes preserved from the original: the local pause flag changes only on server messages; the dev-only `window.__game` hook keeps the same shape; `bindInputHandlers` (camera pan/zoom) coexists with `bindGameMouse` exactly as the two sets of listeners coexisted before.

- [ ] **Step 1: Replace the entire content of `packages/client/src/main.ts` with:**

```typescript
import type { SimState } from '@orbital-dominion/shared';
import { deserializeState } from '@orbital-dominion/shared';
import { COLORS } from '@orbital-dominion/render';
import { Application } from 'pixi.js';

import { bindGameMouse } from './game-input';
import {
  applySelection,
  bindGameKeys,
  bindInputHandlers,
  cancelPlanning,
  createInputState,
  createManeuverState,
  resolvePauseToggle,
} from './input';
import { createRenderLoop } from './loop';
import { connect, send } from './network';
import { createScene, rebuildVisuals, reconcileParticleVisuals, setSelectionHighlight } from './scene';
import type { SnapshotDeps } from './session';
import { applySnapshot, createSession } from './session';
import { createHud, createPauseMenu } from './ui';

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

  const scene = createScene(app);
  const session = createSession();
  const inputState = createInputState();
  const maneuver = createManeuverState();
  const getScreenSize = (): { w: number; h: number } => ({ w: app.screen.width, h: app.screen.height });

  bindInputHandlers(app.canvas, scene.camera, inputState, getScreenSize);

  const conn = connect('ws://localhost:4000');

  const setHighlight = (index: number, on: boolean): void => {
    setSelectionHighlight(scene, index, on);
  };
  const clearSelection = (): void => {
    applySelection(inputState, null, setHighlight);
  };

  const snapshotDeps: SnapshotDeps = {
    rebuildVisuals: (sim: SimState) => {
      rebuildVisuals(scene, sim);
    },
    reconcileParticles: (count: number) => {
      reconcileParticleVisuals(scene, count);
    },
    clearSelection,
  };

  conn.onJoined = (slot, serializedState, paused, pausedBySlot) => {
    session.playerSlot = slot;
    inputState.paused = paused;
    session.pausedBy = pausedBySlot;
    applySnapshot(session, maneuver, inputState, deserializeState(serializedState), true, snapshotDeps);
  };

  conn.onSnapshot = (serializedState) => {
    applySnapshot(session, maneuver, inputState, deserializeState(serializedState), false, snapshotDeps);
  };

  conn.onPaused = (by) => {
    inputState.paused = true;
    session.pausedBy = by;
  };

  conn.onResumed = () => {
    inputState.paused = false;
    session.pausedBy = 0;
  };

  conn.onPauseReleased = () => {
    session.pausedBy = 0;
  };

  conn.onError = (message) => {
    console.error(`[network] ${message}`);
  };

  // The local pause flag changes only on server messages — the toggle just
  // sends a request the server is expected to accept.
  const togglePause = (): void => {
    const request = resolvePauseToggle(inputState.paused, session.playerSlot, session.pausedBy);
    if (request !== null) send(conn, { type: request });
  };

  bindGameKeys({
    getManeuverPhase: () => maneuver.phase,
    getSelectedParticle: () => inputState.selectedParticle,
    cancelBurn: () => {
      cancelPlanning(maneuver);
    },
    deselect: clearSelection,
    togglePause,
  });

  bindGameMouse(app.canvas, {
    camera: scene.camera,
    maneuver,
    inputState,
    getScreenSize,
    getState: () => session.currentState,
    getPlayerSlot: () => session.playerSlot,
    sendBurn: (entityId, dvx, dvy) => {
      send(conn, { type: 'burn', entityId, dvx, dvy });
    },
    setHighlight,
  });

  const hudRoot = createHud();
  const pauseMenu = createPauseMenu({
    onResume: () => {
      send(conn, { type: 'resume' });
    },
    onQuit: () => {
      conn.ws.close();
      location.reload();
    },
  });

  // Dev-only hook for tooling/automation (e.g. driving the canvas in tests).
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__game = {
      camera: scene.camera,
      inputState,
      maneuver,
      getState: () => session.currentState,
      getPlayerSlot: () => session.playerSlot,
      getPausedBy: () => session.pausedBy,
    };
  }

  app.ticker.add(createRenderLoop({ scene, session, inputState, maneuver, hudRoot, pauseMenu, getScreenSize }));
}

void boot();
```

- [ ] **Step 2: Run the full verification suite**

Run: `npm run test`
Expected: all workspaces pass (shared, server, client, render, viewer), including the new selection/keyboard/session/loop tests.

Run: `npm run typecheck`
Expected: clean exit.

Run: `npm run lint`
Expected: clean exit.

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/main.ts
git commit -m "refactor: rewrite client main.ts as a thin composition root"
```

---

### Task 8: Manual verification — identical behavior

**Files:** none (verification only).

- [ ] **Step 1: Start the server and client**

Terminal 1: `cd packages/server && bun --watch src/main.ts` (WS on ws://localhost:4000)
Terminal 2: `cd packages/client && npx vite` (open the printed URL in a browser)

- [ ] **Step 2: Walk the behavior checklist**

In the browser:

1. Bodies and units render; FPS and `T:` advance in the HUD; `YOU ARE: PLAYER 1` shows.
2. Middle/right-drag pans, wheel zooms (camera controls).
3. Left-click a unit → selection ring + ballistic trajectory + HUD selected box.
4. Drag from your selected unit → burn arrow + planned trajectory + `ΔV … → … after` in the HUD; release → unit's trajectory changes (server accepted the burn).
5. The click after releasing a drag does not re-select something else (suppressClick).
6. Escape layering: during a drag, Escape cancels the drag only; with a selection, Escape deselects only; with nothing, Escape opens the pause menu.
7. Space pauses/resumes; pause menu RESUME and QUIT buttons work; pause overlay shows tick/time.
8. Open a second tab → it joins as player 2/spectator and sees the same world.

- [ ] **Step 3: Confirm line-count goal**

Run: `(Get-Content packages\client\src\main.ts | Measure-Object -Line).Lines`
Expected: ≈ 150 or fewer.

- [ ] **Step 4: Done — hand off for review**

Use the superpowers:requesting-code-review skill, then superpowers:finishing-a-development-branch (PR to `master`; the user merges).
