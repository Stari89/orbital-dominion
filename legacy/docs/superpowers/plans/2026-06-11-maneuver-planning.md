# Maneuver Planning & Burn Execution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Player can select an owned ship, drag to plan a delta-v burn with a live predicted trajectory, and release to execute it — with the server assigning real player slots and validating ownership.

**Architecture:** A shared prediction engine steps a scratch copy of the sim with the same Velocity Verlet integrator the server uses, so the client's predicted path is exact. A new GameState-level `applyBurn` spends energy for energy-based units (Hegemony has `fuel: 0`) and fuel otherwise. The protocol moves from index-based `thrust` to id-based `burn`; the server tracks player slots per socket and validates ownership at tick time.

**Tech Stack:** TypeScript (strict, `noUncheckedIndexedAccess`), Vitest, Pixi.js v8, Bun WS server. Spec: `docs/superpowers/specs/2026-06-11-maneuver-planning-design.md`.

**Conventions reminders:** typed arrays + factory functions, no classes; `!` non-null assertions on typed-array reads; kebab-case files; every directory has an `index.ts` barrel; tests live in `packages/<pkg>/tests/` mirroring `src/`. A lint-staged pre-commit hook runs prettier automatically.

---

### Task 1: Shared — `getBurnBudget` / `applyBurn` (`ecs/burn.ts`)

**Files:**

- Create: `packages/shared/src/ecs/burn.ts`
- Modify: `packages/shared/src/ecs/index.ts`
- Test: `packages/shared/tests/ecs/burn.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/shared/tests/ecs/burn.test.ts
import { describe, expect, it } from 'vitest';

import {
  applyBurn,
  createGameState,
  getBurnBudget,
  OWNER_PLAYER1,
  OWNER_PLAYER2,
  spawnEntity,
  UnitType,
} from '../../src/index';

function makeState() {
  const state = createGameState({ maxBodies: 2, maxParticles: 8 });
  // Monolith: energy-based (maxEnergy 100, fuel 0)
  const energyIdx = spawnEntity(state, {
    owner: OWNER_PLAYER1,
    unitType: UnitType.Monolith,
    x: 0,
    y: 0,
    vx: 1,
    vy: 0,
  });
  // FrameA: fuel-based (fuel 60, maxEnergy 0)
  const fuelIdx = spawnEntity(state, {
    owner: OWNER_PLAYER2,
    unitType: UnitType.FrameA,
    x: 10,
    y: 0,
    vx: 0,
    vy: 1,
  });
  return { state, energyIdx, fuelIdx };
}

describe('getBurnBudget', () => {
  it('returns energy for energy-based units and fuel for fuel-based units', () => {
    const { state, energyIdx, fuelIdx } = makeState();
    expect(getBurnBudget(state, energyIdx)).toBe(100); // Monolith maxEnergy
    expect(getBurnBudget(state, fuelIdx)).toBe(60); // FrameA fuel
  });
});

describe('applyBurn', () => {
  it('applies delta-v and deducts energy for an energy-based unit', () => {
    const { state, energyIdx } = makeState();
    const ok = applyBurn(state, energyIdx, 3, 4); // |dv| = 5
    expect(ok).toBe(true);
    expect(state.sim.particles.vx[energyIdx]).toBeCloseTo(4); // 1 + 3
    expect(state.sim.particles.vy[energyIdx]).toBeCloseTo(4); // 0 + 4
    expect(state.energy[energyIdx]).toBeCloseTo(95);
    expect(state.sim.particles.fuel[energyIdx]).toBe(0); // untouched
  });

  it('applies delta-v and deducts fuel for a fuel-based unit', () => {
    const { state, fuelIdx } = makeState();
    const ok = applyBurn(state, fuelIdx, 0, -2);
    expect(ok).toBe(true);
    expect(state.sim.particles.vy[fuelIdx]).toBeCloseTo(-1); // 1 - 2
    expect(state.sim.particles.fuel[fuelIdx]).toBeCloseTo(58);
  });

  it('clamps the burn to the remaining budget', () => {
    const { state, fuelIdx } = makeState();
    state.sim.particles.fuel[fuelIdx] = 5;
    applyBurn(state, fuelIdx, 30, 40); // |dv| = 50, budget 5 → scale 0.1
    expect(state.sim.particles.vx[fuelIdx]).toBeCloseTo(3);
    expect(state.sim.particles.vy[fuelIdx]).toBeCloseTo(1 + 4);
    expect(state.sim.particles.fuel[fuelIdx]).toBeCloseTo(0);
  });

  it('rejects inactive and zero-budget entities', () => {
    const { state, energyIdx, fuelIdx } = makeState();
    state.sim.particles.active[energyIdx] = 0;
    expect(applyBurn(state, energyIdx, 1, 0)).toBe(false);

    state.energy[fuelIdx] = 0; // fuel unit: zero out fuel instead
    state.sim.particles.fuel[fuelIdx] = 0;
    expect(applyBurn(state, fuelIdx, 1, 0)).toBe(false);
    expect(state.sim.particles.vx[fuelIdx]).toBe(0); // unchanged
  });

  it('treats a zero-magnitude burn as a successful no-op', () => {
    const { state, fuelIdx } = makeState();
    expect(applyBurn(state, fuelIdx, 0, 0)).toBe(true);
    expect(state.sim.particles.fuel[fuelIdx]).toBe(60);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/ecs/burn.test.ts`
Expected: FAIL — `applyBurn`/`getBurnBudget` are not exported.

- [ ] **Step 3: Write the implementation**

```ts
// packages/shared/src/ecs/burn.ts
import type { GameState } from './types';

/**
 * Remaining delta-v budget for an entity. Energy-based units (maxEnergy > 0,
 * e.g. all Hegemony ships) convert energy to delta-v 1:1 — movement shares the
 * weapon-energy pool by design. Everything else spends fuel.
 */
export function getBurnBudget(state: GameState, index: number): number {
  if (state.maxEnergy[index]! > 0) return state.energy[index]!;
  return state.sim.particles.fuel[index]!;
}

/**
 * Apply a burn to an entity: clamp |Δv| to the remaining budget, add it to the
 * velocity, and deduct from the pool the unit draws from (energy or fuel).
 * Returns false if the entity is inactive or has no budget.
 */
export function applyBurn(state: GameState, index: number, dvx: number, dvy: number): boolean {
  const { particles } = state.sim;
  if (particles.active[index] !== 1) return false;

  const budget = getBurnBudget(state, index);
  if (budget <= 0) return false;

  const requested = Math.sqrt(dvx * dvx + dvy * dvy);
  if (requested === 0) return true;

  const actual = Math.min(requested, budget);
  const scale = actual / requested;
  particles.vx[index]! += dvx * scale;
  particles.vy[index]! += dvy * scale;

  if (state.maxEnergy[index]! > 0) {
    state.energy[index] = budget - actual;
  } else {
    particles.fuel[index] = budget - actual;
  }
  return true;
}
```

Add to `packages/shared/src/ecs/index.ts` (keep alphabetical placement with the other lines):

```ts
export { applyBurn, getBurnBudget } from './burn';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run tests/ecs/burn.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/ecs/burn.ts packages/shared/src/ecs/index.ts packages/shared/tests/ecs/burn.test.ts
git commit -m "feat: applyBurn/getBurnBudget — energy- and fuel-based delta-v spending"
```

---

### Task 2: Shared — `findParticleIndexById`

**Files:**

- Modify: `packages/shared/src/physics/simulation.ts` (append function)
- Modify: `packages/shared/src/physics/index.ts`
- Test: `packages/shared/tests/physics/simulation.test.ts` (append describe block)

- [ ] **Step 1: Write the failing test** — append to `packages/shared/tests/physics/simulation.test.ts` (match the file's existing imports style; add `findParticleIndexById` to its import from the simulation module):

```ts
describe('findParticleIndexById', () => {
  it('finds the index of an active particle by id', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 4 });
    addParticle(state, { id: 100, x: 0, y: 0, vx: 0, vy: 0, fuel: 1, maxFuel: 1 });
    addParticle(state, { id: 205, x: 1, y: 1, vx: 0, vy: 0, fuel: 1, maxFuel: 1 });
    expect(findParticleIndexById(state, 205)).toBe(1);
    expect(findParticleIndexById(state, 100)).toBe(0);
  });

  it('returns -1 for unknown ids and inactive particles', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 4 });
    addParticle(state, { id: 100, x: 0, y: 0, vx: 0, vy: 0, fuel: 1, maxFuel: 1 });
    expect(findParticleIndexById(state, 999)).toBe(-1);
    state.particles.active[0] = 0;
    expect(findParticleIndexById(state, 100)).toBe(-1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/physics/simulation.test.ts`
Expected: FAIL — `findParticleIndexById` not exported.

- [ ] **Step 3: Implement** — append to `packages/shared/src/physics/simulation.ts`:

```ts
/**
 * Find the index of an active particle by entity id. Returns -1 if not found.
 * Linear scan — particle counts are small (≤ maxParticles, typically 200).
 */
export function findParticleIndexById(state: SimState, id: number): number {
  const { particles } = state;
  for (let i = 0; i < particles.count; i++) {
    if (particles.active[i] === 1 && particles.id[i] === id) return i;
  }
  return -1;
}
```

Update the simulation export line in `packages/shared/src/physics/index.ts`:

```ts
export { addBody, addParticle, createSimState, findParticleIndexById } from './simulation';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run tests/physics/simulation.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/physics/simulation.ts packages/shared/src/physics/index.ts packages/shared/tests/physics/simulation.test.ts
git commit -m "feat: findParticleIndexById lookup for id-based commands"
```

---

### Task 3: Shared — trajectory prediction (`physics/prediction.ts`)

**Files:**

- Create: `packages/shared/src/physics/prediction.ts`
- Modify: `packages/shared/src/physics/index.ts`
- Test: `packages/shared/tests/physics/prediction.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/shared/tests/physics/prediction.test.ts
import { describe, expect, it } from 'vitest';

import {
  addBody,
  addParticle,
  createPredictionContext,
  createSimState,
  DT,
  predictTrajectory,
  stepSimulation,
} from '../../src/index';
import type { SimState } from '../../src/index';

/** Star + planet + two particles; deterministic fixture built fresh each call. */
function buildSim(): SimState {
  const sim = createSimState({ maxBodies: 4, maxParticles: 4 });
  addBody(sim, { id: 0, mass: 100_000, x: 0, y: 0, vx: 0, vy: 0 });
  addBody(sim, { id: 1, mass: 1_000, x: 300, y: 0, vx: 0, vy: 5.77 });
  addParticle(sim, { id: 10, x: 100, y: 0, vx: 0, vy: 10, fuel: 20, maxFuel: 20 });
  addParticle(sim, { id: 11, x: -150, y: 0, vx: 0, vy: -8, fuel: 20, maxFuel: 20 });
  return sim;
}

describe('predictTrajectory', () => {
  it('ballistic prediction matches stepping the real sim exactly (determinism contract)', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(4);
    const { points, count } = predictTrajectory(ctx, sim, 1, 0, 0, 90, 3);

    expect(count).toBe(30);

    // Step an identical sim for 90 ticks, recording particle 1 every 3rd step.
    const ref = buildSim();
    let k = 0;
    for (let s = 1; s <= 90; s++) {
      stepSimulation(ref, DT);
      if (s % 3 === 0) {
        // Exact equality: prediction must run the same FP operations.
        expect(points[k * 2]).toBe(ref.particles.x[1]);
        expect(points[k * 2 + 1]).toBe(ref.particles.y[1]);
        k++;
      }
    }
    expect(k).toBe(count);
  });

  it('does not mutate the source sim', () => {
    const sim = buildSim();
    const before = { x: sim.particles.x[0]!, vx: sim.particles.vx[0]!, bodyX: sim.bodies.x[1]! };
    predictTrajectory(createPredictionContext(4), sim, 0, 5, 0, 30, 3);
    expect(sim.particles.x[0]).toBe(before.x);
    expect(sim.particles.vx[0]).toBe(before.vx);
    expect(sim.bodies.x[1]).toBe(before.bodyX);
    expect(sim.time).toBe(0);
  });

  it('a burn changes the predicted path', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(4);
    const ballistic = predictTrajectory(ctx, sim, 0, 0, 0, 30, 3);
    const last = [ballistic.points[ballistic.count * 2 - 2]!, ballistic.points[ballistic.count * 2 - 1]!];
    const burned = predictTrajectory(ctx, sim, 0, 3, 0, 30, 3);
    expect(burned.points[burned.count * 2 - 2]).not.toBe(last[0]);
  });

  it('reusing the context produces identical results', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(4);
    const first = predictTrajectory(ctx, sim, 0, 1, 2, 60, 3);
    const copy = Array.from(first.points.subarray(0, first.count * 2));
    const second = predictTrajectory(ctx, sim, 0, 1, 2, 60, 3);
    expect(Array.from(second.points.subarray(0, second.count * 2))).toEqual(copy);
  });

  it('throws if the sim has more bodies than the context capacity', () => {
    const sim = buildSim();
    const ctx = createPredictionContext(1);
    expect(() => predictTrajectory(ctx, sim, 0, 0, 0, 3, 1)).toThrow(/PredictionContext/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/physics/prediction.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```ts
// packages/shared/src/physics/prediction.ts
import { DT } from './constants';
import { stepBodies, stepParticles } from './integrator';
import { createSimState } from './simulation';
import type { SimState } from './types';

/** Default prediction horizon: 900 steps of DT (90 s at 10 Hz). */
export const PREDICTION_STEPS = 900;
/** Record every 3rd position → 300 points at the default horizon. */
export const PREDICTION_STRIDE = 3;

/**
 * Reusable scratch space for trajectory prediction: a private SimState holding
 * copies of the bodies plus the one particle being predicted, and the output
 * point buffer. Create once, reuse every frame — no per-call allocation.
 */
export interface PredictionContext {
  scratch: SimState;
  points: Float64Array;
}

export function createPredictionContext(maxBodies: number): PredictionContext {
  return {
    scratch: createSimState({ maxBodies, maxParticles: 1 }),
    points: new Float64Array(2 * Math.floor(PREDICTION_STEPS / PREDICTION_STRIDE)),
  };
}

/**
 * Predict the trajectory of one particle, optionally after an instantaneous
 * burn at t=0. Steps a scratch copy of the bodies plus the single particle
 * with the same Velocity Verlet integrator the live sim uses, so predicted
 * physics matches server physics exactly. Ballistic-only: ignores other
 * ships' future burns, combat, and despawns. The burn delta-v is applied as
 * given — budget clamping is the caller's responsibility.
 *
 * Returns every `stride`-th position as interleaved x,y pairs. The returned
 * array is owned by the context and overwritten by the next call.
 */
export function predictTrajectory(
  ctx: PredictionContext,
  sim: SimState,
  particleIndex: number,
  dvx: number,
  dvy: number,
  steps: number = PREDICTION_STEPS,
  stride: number = PREDICTION_STRIDE,
): { points: Float64Array; count: number } {
  const { scratch } = ctx;
  const bodyCount = sim.bodies.count;
  if (bodyCount > scratch.bodies.id.length) {
    throw new Error(`PredictionContext capacity ${scratch.bodies.id.length} < ${bodyCount} bodies`);
  }

  scratch.bodies.count = bodyCount;
  scratch.bodies.mass.set(sim.bodies.mass.subarray(0, bodyCount));
  scratch.bodies.x.set(sim.bodies.x.subarray(0, bodyCount));
  scratch.bodies.y.set(sim.bodies.y.subarray(0, bodyCount));
  scratch.bodies.vx.set(sim.bodies.vx.subarray(0, bodyCount));
  scratch.bodies.vy.set(sim.bodies.vy.subarray(0, bodyCount));

  scratch.particles.count = 1;
  scratch.particles.x[0] = sim.particles.x[particleIndex]!;
  scratch.particles.y[0] = sim.particles.y[particleIndex]!;
  scratch.particles.vx[0] = sim.particles.vx[particleIndex]! + dvx;
  scratch.particles.vy[0] = sim.particles.vy[particleIndex]! + dvy;
  scratch.particles.active[0] = 1;

  const maxPoints = Math.floor(steps / stride);
  if (ctx.points.length < maxPoints * 2) {
    ctx.points = new Float64Array(maxPoints * 2);
  }
  const points = ctx.points;

  let count = 0;
  for (let s = 1; s <= steps; s++) {
    stepBodies(scratch, DT);
    stepParticles(scratch, DT);
    if (s % stride === 0) {
      points[count * 2] = scratch.particles.x[0]!;
      points[count * 2 + 1] = scratch.particles.y[0]!;
      count++;
    }
  }

  return { points, count };
}
```

Add to `packages/shared/src/physics/index.ts`:

```ts
export type { PredictionContext } from './prediction';
export { createPredictionContext, PREDICTION_STEPS, PREDICTION_STRIDE, predictTrajectory } from './prediction';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run tests/physics/prediction.test.ts`
Expected: PASS (5 tests). The exact-equality test is the important one — if it fails with tiny FP differences, the prediction loop is doing different operations than `stepSimulation` (e.g. wrong step order); fix the loop, do not weaken the assertion to `toBeCloseTo`.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/physics/prediction.ts packages/shared/src/physics/index.ts packages/shared/tests/physics/prediction.test.ts
git commit -m "feat: deterministic trajectory prediction engine"
```

---

### Task 4: Protocol change + server burn pipeline

**Files:**

- Modify: `packages/shared/src/network/protocol.ts:54-66`
- Modify: `packages/server/src/match.ts` (imports, `Match` interface, command application in `tickMatch`)
- Modify: `packages/server/src/network/ws-server.ts` (only enough to keep it compiling — full slot logic is Task 5)
- Test: `packages/server/tests/commands.test.ts`

- [ ] **Step 1: Update the protocol** — in `packages/shared/src/network/protocol.ts` replace the message unions:

```ts
// Client → Server messages
export type ClientMessage =
  | { type: 'burn'; entityId: number; dvx: number; dvy: number }
  | { type: 'pause' }
  | { type: 'resume' };

// Server → Client messages
export type ServerMessage =
  | { type: 'snapshot'; state: SerializedSimState }
  | { type: 'joined'; playerId: string; playerSlot: number; state: SerializedSimState }
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'error'; message: string };
```

(`join` is dropped — nothing ever sent it; joining happens on socket open. `thrust` is replaced by id-based `burn`: particle indices can be reused by projectile spawns, entity ids are stable.)

- [ ] **Step 2: Write the failing server test**

```ts
// packages/server/tests/commands.test.ts
import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { applyPendingBurns, createMatch } from '../src/match';

/** First particle index owned by `owner` (createMatch spawns P1 units first). */
function ownedIndex(match: ReturnType<typeof createMatch>, owner: number): number {
  for (let i = 0; i < match.state.sim.particles.count; i++) {
    if (match.state.owner[i] === owner) return i;
  }
  throw new Error('no unit for owner');
}

describe('applyPendingBurns', () => {
  it('applies a burn issued by the owning player and clears the queue', () => {
    const match = createMatch();
    const idx = ownedIndex(match, OWNER_PLAYER1);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;
    const energy = match.state.energy[idx]!; // P1 = Hegemony, energy-based

    match.pendingCommands.push({ entityId: id, dvx: 3, dvy: 0, slot: 1 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[idx]).toBeCloseTo(vx + 3);
    expect(match.state.energy[idx]).toBeCloseTo(energy - 3);
    expect(match.pendingCommands).toHaveLength(0);
  });

  it("drops a burn targeting another player's unit", () => {
    const match = createMatch();
    const idx = ownedIndex(match, OWNER_PLAYER1);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;

    match.pendingCommands.push({ entityId: id, dvx: 3, dvy: 0, slot: 2 });
    applyPendingBurns(match);

    expect(match.state.sim.particles.vx[idx]).toBe(vx);
  });

  it('drops burns for unknown ids and projectiles without throwing', () => {
    const match = createMatch();
    match.pendingCommands.push({ entityId: 999_999, dvx: 1, dvy: 0, slot: 1 });

    const idx = ownedIndex(match, OWNER_PLAYER2);
    const id = match.state.sim.particles.id[idx]!;
    const vx = match.state.sim.particles.vx[idx]!;
    match.state.unitType[idx] = UnitType.Projectile; // simulate a projectile in that slot
    match.pendingCommands.push({ entityId: id, dvx: 5, dvy: 0, slot: 2 });

    expect(() => applyPendingBurns(match)).not.toThrow();
    expect(match.state.sim.particles.vx[idx]).toBe(vx);
    expect(match.pendingCommands).toHaveLength(0);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/commands.test.ts`
Expected: FAIL — `applyPendingBurns` is not exported (and `PendingBurn` doesn't exist).

- [ ] **Step 4: Implement in `match.ts`**

Replace the import block's `applyThrust` with `applyBurn` + `findParticleIndexById`, and drop the `ThrustCommand` type import:

```ts
import type { SerializedSimState } from '@orbital-dominion/shared';
import {
  addBody,
  applyBurn,
  BODY_KIND,
  createGameState,
  DT,
  Faction,
  findParticleIndexById,
  G,
  OWNER_PLAYER1,
  OWNER_PLAYER2,
  processAttacks,
  spawnEntity,
  spawnProjectiles,
  stepSimulation,
  TICK_RATE,
  tickProjectiles,
  UnitType,
  updateTargeting,
} from '@orbital-dominion/shared';
```

Replace the `Match` interface and add `PendingBurn` + `applyPendingBurns`:

```ts
/** A queued burn command awaiting validation + application at tick time. */
export interface PendingBurn {
  entityId: number;
  dvx: number;
  dvy: number;
  /** Player slot that issued the command (1 or 2; spectators are filtered at the socket). */
  slot: number;
}

export interface Match {
  state: MatchState;
  paused: boolean;
  pendingCommands: PendingBurn[];
  onSnapshot: ((state: SerializedSimState) => void) | null;
}

/**
 * Validate and apply all queued burns, then clear the queue. Resolution
 * happens at tick time (not enqueue time) so a despawn between enqueue and
 * tick cannot redirect a command to a reused particle slot.
 */
export function applyPendingBurns(match: Match): void {
  for (const cmd of match.pendingCommands) {
    const idx = findParticleIndexById(match.state.sim, cmd.entityId);
    if (idx === -1) continue;
    // Owner constants line up with player slots (OWNER_PLAYER1 === 1, OWNER_PLAYER2 === 2).
    if (match.state.owner[idx] !== cmd.slot) continue;
    if (match.state.unitType[idx]! >= UnitType.Projectile) continue;
    applyBurn(match.state, idx, cmd.dvx, cmd.dvy);
  }
  match.pendingCommands.length = 0;
}
```

In `tickMatch`, replace the thrust loop:

```ts
export function tickMatch(match: Match): void {
  if (match.paused) return;

  applyPendingBurns(match);

  stepSimulation(match.state.sim, DT);
  // ... rest unchanged
```

- [ ] **Step 5: Patch `ws-server.ts` minimally to compile** — in `handleMessage`, delete the `case 'join'` block and replace the `case 'thrust'` block with a temporary stub (Task 5 replaces it properly):

```ts
    case 'burn':
      server.match.pendingCommands.push({
        entityId: msg.entityId,
        dvx: msg.dvx,
        dvy: msg.dvy,
        slot: 1, // TEMPORARY — replaced by real slot lookup in the next commit
      });
      break;
```

And in the `open` handler, add `playerSlot: 1` to the `joinMsg` literal so it satisfies the new `joined` shape.

- [ ] **Step 6: Run tests and typecheck**

Run: `cd packages/server && npx vitest run` then from repo root `npm run typecheck`
Expected: server tests PASS (commands + existing match/stability), typecheck clean.

- [ ] **Step 7: Commit**

```bash
git add packages/shared/src/network/protocol.ts packages/server/src/match.ts packages/server/src/network/ws-server.ts packages/server/tests/commands.test.ts
git commit -m "feat: id-based burn protocol with tick-time ownership validation"
```

---

### Task 5: Server — player slots

**Files:**

- Modify: `packages/server/src/network/ws-server.ts`
- Test: `packages/server/tests/ws-server.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/server/tests/ws-server.test.ts
import type { ServerWebSocket } from 'bun';
import { describe, expect, it } from 'vitest';

import { createMatch } from '../src/match';
import type { GameServer } from '../src/network/ws-server';
import { handleClose, handleMessage, handleOpen } from '../src/network/ws-server';

type FakeWs = ServerWebSocket & { sent: string[] };

function fakeWs(): FakeWs {
  const ws = {
    sent: [] as string[],
    send(data: string) {
      ws.sent.push(data);
    },
  };
  return ws as unknown as FakeWs;
}

function makeServer(): GameServer {
  return { port: 0, clients: new Set(), match: createMatch(), slots: new Map() };
}

describe('player slots', () => {
  it('assigns slots 1, 2, then spectator, and reports them in the joined message', () => {
    const server = makeServer();
    const [a, b, c] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, c);

    const joinedOf = (ws: FakeWs) => JSON.parse(ws.sent[0]!) as { playerId: string; playerSlot: number };
    expect(joinedOf(a)).toMatchObject({ playerId: 'player1', playerSlot: 1 });
    expect(joinedOf(b)).toMatchObject({ playerId: 'player2', playerSlot: 2 });
    expect(joinedOf(c)).toMatchObject({ playerId: 'spectator', playerSlot: 0 });
  });

  it('frees a slot on disconnect so the next client can claim it', () => {
    const server = makeServer();
    const [a, b, c] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleClose(server, a);
    handleOpen(server, c);
    expect((JSON.parse(c.sent[0]!) as { playerSlot: number }).playerSlot).toBe(1);
  });
});

describe('burn message handling', () => {
  it("queues a player's burn with their slot", () => {
    const server = makeServer();
    const ws = fakeWs();
    handleOpen(server, ws);
    handleMessage(server, ws, { type: 'burn', entityId: 7, dvx: 1, dvy: 2 });
    expect(server.match.pendingCommands).toEqual([{ entityId: 7, dvx: 1, dvy: 2, slot: 1 }]);
  });

  it('rejects spectator burns with an error and queues nothing', () => {
    const server = makeServer();
    const [a, b, spec] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, spec);
    handleMessage(server, spec, { type: 'burn', entityId: 7, dvx: 1, dvy: 2 });
    expect(server.match.pendingCommands).toHaveLength(0);
    const last = JSON.parse(spec.sent.at(-1)!) as { type: string };
    expect(last.type).toBe('error');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: FAIL — `handleOpen`/`handleClose` not exported, `slots` missing from `GameServer`.

- [ ] **Step 3: Implement** — rework `packages/server/src/network/ws-server.ts`:

```ts
import type { ServerWebSocket } from 'bun';

import type { Match } from '../match';
import { serializeState } from '../match';
import type { ClientMessage, ServerMessage } from './protocol';

export interface GameServer {
  port: number;
  clients: Set<ServerWebSocket>;
  match: Match;
  /** Player slot per connected socket: 1, 2, or 0 (spectator). */
  slots: Map<ServerWebSocket, number>;
}

export function broadcast(server: GameServer, msg: ServerMessage): void {
  const data = JSON.stringify(msg);
  for (const ws of server.clients) {
    ws.send(data);
  }
}

/** First free player slot: 1, then 2, else 0 (spectator). */
function assignSlot(slots: Map<ServerWebSocket, number>): number {
  const taken = new Set(slots.values());
  if (!taken.has(1)) return 1;
  if (!taken.has(2)) return 2;
  return 0;
}

export function handleOpen(server: GameServer, ws: ServerWebSocket): void {
  server.clients.add(ws);
  const slot = assignSlot(server.slots);
  server.slots.set(ws, slot);
  const joinMsg: ServerMessage = {
    type: 'joined',
    playerId: slot === 0 ? 'spectator' : `player${slot}`,
    playerSlot: slot,
    state: serializeState(server.match),
  };
  ws.send(JSON.stringify(joinMsg));
}

export function handleClose(server: GameServer, ws: ServerWebSocket): void {
  server.clients.delete(ws);
  server.slots.delete(ws);
}

export function handleMessage(server: GameServer, ws: ServerWebSocket, msg: ClientMessage): void {
  switch (msg.type) {
    case 'burn': {
      const slot = server.slots.get(ws) ?? 0;
      if (slot === 0) {
        const err: ServerMessage = { type: 'error', message: 'Spectators cannot issue commands' };
        ws.send(JSON.stringify(err));
        return;
      }
      server.match.pendingCommands.push({ entityId: msg.entityId, dvx: msg.dvx, dvy: msg.dvy, slot });
      break;
    }
    case 'pause':
      server.match.paused = true;
      broadcast(server, { type: 'paused' });
      break;
    case 'resume':
      server.match.paused = false;
      broadcast(server, { type: 'resumed' });
      break;
  }
}

export function createGameServer(match: Match, port: number): GameServer {
  const server: GameServer = {
    port,
    clients: new Set(),
    match,
    slots: new Map(),
  };

  // Wire snapshot broadcast
  match.onSnapshot = (state) => {
    broadcast(server, { type: 'snapshot', state });
  };

  Bun.serve({
    port,
    fetch(req, bunServer) {
      if (bunServer.upgrade(req)) {
        return;
      }
      return new Response('WebSocket server', { status: 200 });
    },
    websocket: {
      open(ws) {
        handleOpen(server, ws);
        console.log(`[server] client connected as slot ${server.slots.get(ws)} (${server.clients.size} total)`);
      },
      message(ws, raw) {
        try {
          const msg = JSON.parse(String(raw)) as ClientMessage;
          handleMessage(server, ws, msg);
        } catch {
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid message' }));
        }
      },
      close(ws) {
        handleClose(server, ws);
        console.log(`[server] client disconnected (${server.clients.size} total)`);
      },
    },
  });

  return server;
}
```

Note: `packages/server/src/network/protocol.ts` — check whether this file re-exports the shared protocol or defines its own; the import above keeps whatever exists today (`./protocol`). If it re-exports `@orbital-dominion/shared`, nothing else to do.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run`
Expected: PASS (ws-server, commands, match, stability).

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/network/ws-server.ts packages/server/tests/ws-server.test.ts
git commit -m "feat: per-socket player slots with spectator fallback"
```

---

### Task 6: Render — trajectory overlay + burn arrow

**Files:**

- Create: `packages/render/src/trajectory.ts`
- Modify: `packages/render/src/index.ts`
- Test: `packages/render/tests/trajectory.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/render/tests/trajectory.test.ts
import { describe, expect, it } from 'vitest';

import { createCamera } from '../src/camera';
import {
  clearTrajectoryVisual,
  createTrajectoryVisual,
  updateBurnArrow,
  updateTrajectoryVisual,
} from '../src/trajectory';

describe('trajectory visual', () => {
  it('draws a polyline for predicted points without throwing', () => {
    const vis = createTrajectoryVisual();
    const camera = createCamera();
    const points = new Float64Array([0, 0, 10, 5, 20, 8, 30, 9]);

    updateTrajectoryVisual(vis, points, 4, camera, 800, 600, 'planned');
    expect(vis.gfx.getBounds().width).toBeGreaterThan(0);

    updateTrajectoryVisual(vis, points, 4, camera, 800, 600, 'ballistic');
    expect(vis.gfx.getBounds().width).toBeGreaterThan(0);
  });

  it('clears when fewer than 2 points and on clearTrajectoryVisual', () => {
    const vis = createTrajectoryVisual();
    const camera = createCamera();
    updateTrajectoryVisual(vis, new Float64Array([1, 1]), 1, camera, 800, 600, 'planned');
    expect(vis.gfx.getBounds().width).toBe(0);

    updateTrajectoryVisual(vis, new Float64Array([0, 0, 10, 10]), 2, camera, 800, 600, 'planned');
    clearTrajectoryVisual(vis);
    expect(vis.gfx.getBounds().width).toBe(0);
  });

  it('draws the burn arrow between two world points', () => {
    const vis = createTrajectoryVisual();
    const camera = createCamera();
    updateBurnArrow(vis, 0, 0, 10, 0, camera, 800, 600);
    expect(vis.gfx.getBounds().width).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/render && npx vitest run tests/trajectory.test.ts`
Expected: FAIL — module does not exist. (If Pixi `Graphics` cannot be constructed in the test environment, check how existing render tests handle Pixi imports and mirror that setup — do not delete the test.)

- [ ] **Step 3: Write the implementation**

```ts
// packages/render/src/trajectory.ts
import { Graphics } from 'pixi.js';

import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS } from './style/theme';

export type TrajectoryStyle = 'planned' | 'ballistic';

export interface TrajectoryVisual {
  gfx: Graphics;
}

export function createTrajectoryVisual(): TrajectoryVisual {
  return { gfx: new Graphics() };
}

/**
 * Draw a predicted path (interleaved world x,y pairs, `count` points) as a
 * screen-space polyline. Redrawn every frame, like the grid.
 */
export function updateTrajectoryVisual(
  vis: TrajectoryVisual,
  points: Float64Array,
  count: number,
  camera: Camera,
  screenW: number,
  screenH: number,
  style: TrajectoryStyle,
): void {
  const g = vis.gfx;
  g.clear();
  if (count < 2) return;

  const color = style === 'planned' ? COLORS.selection : COLORS.textDim;
  const alpha = style === 'planned' ? 0.9 : 0.35;

  const first = worldToScreen(camera, points[0]!, points[1]!, screenW, screenH);
  g.moveTo(first.sx, first.sy);
  for (let i = 1; i < count; i++) {
    const p = worldToScreen(camera, points[i * 2]!, points[i * 2 + 1]!, screenW, screenH);
    g.lineTo(p.sx, p.sy);
  }
  g.stroke({ color, alpha, width: 1 });
}

/** Draw the burn-drag arrow from the ship to the current drag point. */
export function updateBurnArrow(
  vis: TrajectoryVisual,
  fromWx: number,
  fromWy: number,
  toWx: number,
  toWy: number,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  const g = vis.gfx;
  g.clear();
  const a = worldToScreen(camera, fromWx, fromWy, screenW, screenH);
  const b = worldToScreen(camera, toWx, toWy, screenW, screenH);
  const dx = b.sx - a.sx;
  const dy = b.sy - a.sy;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 2) return;

  g.moveTo(a.sx, a.sy);
  g.lineTo(b.sx, b.sy);

  // Arrowhead: two strokes angled 30° back from the tip.
  const ux = dx / len;
  const uy = dy / len;
  const size = 8;
  g.moveTo(b.sx, b.sy);
  g.lineTo(b.sx - size * (ux * 0.866 - uy * 0.5), b.sy - size * (uy * 0.866 + ux * 0.5));
  g.moveTo(b.sx, b.sy);
  g.lineTo(b.sx - size * (ux * 0.866 + uy * 0.5), b.sy - size * (uy * 0.866 - ux * 0.5));
  g.stroke({ color: COLORS.selection, alpha: 0.9, width: 1.5 });
}

export function clearTrajectoryVisual(vis: TrajectoryVisual): void {
  vis.gfx.clear();
}
```

Add to `packages/render/src/index.ts` (alphabetical with the other exports):

```ts
export type { TrajectoryStyle, TrajectoryVisual } from './trajectory';
export { clearTrajectoryVisual, createTrajectoryVisual, updateBurnArrow, updateTrajectoryVisual } from './trajectory';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/render && npx vitest run tests/trajectory.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/render/src/trajectory.ts packages/render/src/index.ts packages/render/tests/trajectory.test.ts
git commit -m "feat: trajectory polyline + burn arrow visuals"
```

---

### Task 7: Client — maneuver state machine

**Files:**

- Create: `packages/client/src/input/maneuver.ts`
- Modify: `packages/client/src/input/index.ts` (add exports; check the existing barrel contents first)
- Test: `packages/client/tests/input/maneuver.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/client/tests/input/maneuver.test.ts
import { describe, expect, it } from 'vitest';

import {
  beginPlanning,
  cancelPlanning,
  computeBurn,
  createManeuverState,
  DV_PER_PIXEL,
  updatePlanning,
} from '../../src/input/maneuver';

describe('maneuver state machine', () => {
  it('starts idle and transitions through planning back to idle', () => {
    const ms = createManeuverState();
    expect(ms.phase).toBe('idle');

    beginPlanning(ms, 3, 10, 20);
    expect(ms.phase).toBe('planning');
    expect(ms.particleIndex).toBe(3);
    expect(ms.currentWorldX).toBe(10); // drag starts with zero delta

    updatePlanning(ms, 15, 24);
    expect(ms.currentWorldX).toBe(15);
    expect(ms.currentWorldY).toBe(24);

    cancelPlanning(ms);
    expect(ms.phase).toBe('idle');
    expect(ms.particleIndex).toBe(-1);
  });

  it('ignores updatePlanning while idle', () => {
    const ms = createManeuverState();
    updatePlanning(ms, 5, 5);
    expect(ms.phase).toBe('idle');
    expect(ms.currentWorldX).toBe(0);
  });
});

describe('computeBurn', () => {
  it('scales magnitude by screen pixels (zoom-independent gesture)', () => {
    const ms = createManeuverState();
    beginPlanning(ms, 0, 0, 0);
    updatePlanning(ms, 100, 0); // 100 world units

    // zoom 1 → 100 px → 100 * DV_PER_PIXEL
    expect(computeBurn(ms, 1, 1000).mag).toBeCloseTo(100 * DV_PER_PIXEL);
    // zoom 2 → 200 px → twice the Δv for the same world drag
    expect(computeBurn(ms, 2, 1000).mag).toBeCloseTo(200 * DV_PER_PIXEL);
  });

  it('preserves drag direction and clamps to the budget', () => {
    const ms = createManeuverState();
    beginPlanning(ms, 0, 0, 0);
    updatePlanning(ms, 300, 400); // direction (0.6, 0.8), 500 world units

    const plan = computeBurn(ms, 1, 1); // 500 px * 0.02 = 10 → clamped to 1
    expect(plan.mag).toBeCloseTo(1);
    expect(plan.dvx).toBeCloseTo(0.6);
    expect(plan.dvy).toBeCloseTo(0.8);
  });

  it('returns a zero plan for zero drag or zero budget', () => {
    const ms = createManeuverState();
    beginPlanning(ms, 0, 5, 5);
    expect(computeBurn(ms, 1, 100).mag).toBe(0);
    updatePlanning(ms, 50, 5);
    expect(computeBurn(ms, 1, 0).mag).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/input/maneuver.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```ts
// packages/client/src/input/maneuver.ts

/** Drag length → delta-v conversion: 100 px ≈ 2 Δv. Tune after playtesting. */
export const DV_PER_PIXEL = 0.02;

export interface ManeuverState {
  phase: 'idle' | 'planning';
  /** Particle index being commanded; -1 when idle. */
  particleIndex: number;
  startWorldX: number;
  startWorldY: number;
  currentWorldX: number;
  currentWorldY: number;
}

export function createManeuverState(): ManeuverState {
  return {
    phase: 'idle',
    particleIndex: -1,
    startWorldX: 0,
    startWorldY: 0,
    currentWorldX: 0,
    currentWorldY: 0,
  };
}

export function beginPlanning(ms: ManeuverState, particleIndex: number, wx: number, wy: number): void {
  ms.phase = 'planning';
  ms.particleIndex = particleIndex;
  ms.startWorldX = wx;
  ms.startWorldY = wy;
  ms.currentWorldX = wx;
  ms.currentWorldY = wy;
}

export function updatePlanning(ms: ManeuverState, wx: number, wy: number): void {
  if (ms.phase !== 'planning') return;
  ms.currentWorldX = wx;
  ms.currentWorldY = wy;
}

export function cancelPlanning(ms: ManeuverState): void {
  ms.phase = 'idle';
  ms.particleIndex = -1;
}

export interface BurnPlan {
  dvx: number;
  dvy: number;
  mag: number;
}

/**
 * Δv from the current drag: direction in world space, magnitude from the
 * screen-pixel drag length (zoom-independent feel), clamped to the budget.
 */
export function computeBurn(ms: ManeuverState, zoom: number, budget: number): BurnPlan {
  const dxw = ms.currentWorldX - ms.startWorldX;
  const dyw = ms.currentWorldY - ms.startWorldY;
  const worldLen = Math.sqrt(dxw * dxw + dyw * dyw);
  if (worldLen === 0 || budget <= 0) return { dvx: 0, dvy: 0, mag: 0 };

  const mag = Math.min(worldLen * zoom * DV_PER_PIXEL, budget);
  return { dvx: (dxw / worldLen) * mag, dvy: (dyw / worldLen) * mag, mag };
}
```

Add to `packages/client/src/input/index.ts`:

```ts
export type { BurnPlan, ManeuverState } from './maneuver';
export {
  beginPlanning,
  cancelPlanning,
  computeBurn,
  createManeuverState,
  DV_PER_PIXEL,
  updatePlanning,
} from './maneuver';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/input/maneuver.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/input/maneuver.ts packages/client/src/input/index.ts packages/client/tests/input/maneuver.test.ts
git commit -m "feat: burn-drag maneuver state machine"
```

---

### Task 8: Client — connection carries the player slot

**Files:**

- Modify: `packages/client/src/network/connection.ts:6,43`
- Modify: `packages/client/tests/network/connection.test.ts:99,104`
- Modify: `packages/client/src/main.ts:171-173` (only the `onJoined` arity, to keep it compiling — full wiring is Task 9)

- [ ] **Step 1: Update the test** — in `connection.test.ts`, change the joined message and assertion:

```ts
ws.message({ type: 'joined', playerId: 'player1', playerSlot: 1, state: sampleState });
```

```ts
expect(joined).toHaveBeenCalledWith(1, sampleState);
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/network/connection.test.ts`
Expected: FAIL — `joined` called with `(sampleState)`, not `(1, sampleState)`.

- [ ] **Step 3: Implement** — in `connection.ts` change the callback type and dispatch:

```ts
  onJoined: ((playerSlot: number, state: SerializedSimState) => void) | null;
```

```ts
      case 'joined':
        conn.onJoined?.(msg.playerSlot, msg.state);
        break;
```

In `main.ts`, update the handler arity (slot is stored properly in Task 9):

```ts
conn.onJoined = (_playerSlot, serializedState) => {
  applyState(deserializeState(serializedState), true);
};
```

- [ ] **Step 4: Run tests + typecheck**

Run: `cd packages/client && npx vitest run` then from repo root `npm run typecheck`
Expected: PASS / clean.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/network/connection.ts packages/client/tests/network/connection.test.ts packages/client/src/main.ts
git commit -m "feat: surface player slot through the client connection"
```

---

### Task 9: Client — wire it all together (main.ts + HUD)

**Files:**

- Modify: `packages/client/src/main.ts`
- Modify: `packages/client/src/ui/hud.ts`

No new unit tests in this task (Pixi + DOM wiring); verification is typecheck + lint + the manual smoke test in Task 10. Keep each change small and re-run `npm run typecheck` as you go.

- [ ] **Step 1: Rework `hud.ts`** — replace `HudState`, add the player line and richer selected panel:

```ts
// packages/client/src/ui/hud.ts
export interface HudState {
  time: number;
  paused: boolean;
  fps: number;
  /** 1 or 2 for players, 0 for spectator/not joined. */
  playerSlot: number;
  selectedId: number | null;
  selectedOwner: 'yours' | 'enemy' | 'neutral' | null;
  selectedHp: number | null;
  selectedMaxHp: number | null;
  /** Remaining delta-v budget (fuel or energy). */
  selectedBudget: number | null;
  /** Present while a burn drag is in progress. */
  planning: { dv: number; budgetAfter: number } | null;
}
```

In `createHud`, add a player line under the time box (inside the template string):

```ts
    <div id="hud-player" style="${BOX_STYLE} position: absolute; top: 34px; left: 8px;"></div>
```

Replace the body of `updateHud`:

```ts
export function updateHud(root: HTMLElement, state: HudState): void {
  const timeEl = root.querySelector<HTMLElement>('#hud-time')!;
  const fpsEl = root.querySelector<HTMLElement>('#hud-fps')!;
  const pauseEl = root.querySelector<HTMLElement>('#hud-pause')!;
  const playerEl = root.querySelector<HTMLElement>('#hud-player')!;
  const selectedEl = root.querySelector<HTMLElement>('#hud-selected')!;

  timeEl.textContent = `T: ${state.time.toFixed(1)}s`;
  fpsEl.textContent = `${state.fps} FPS`;
  playerEl.textContent = state.playerSlot > 0 ? `YOU ARE: PLAYER ${state.playerSlot}` : 'SPECTATOR';

  pauseEl.style.display = state.paused ? 'block' : 'none';

  if (state.selectedId !== null) {
    selectedEl.style.display = 'block';
    const owner = state.selectedOwner !== null ? ` [${state.selectedOwner.toUpperCase()}]` : '';
    const hp =
      state.selectedHp !== null && state.selectedMaxHp !== null
        ? ` | HP ${state.selectedHp.toFixed(0)}/${state.selectedMaxHp.toFixed(0)}`
        : '';
    const budget = state.selectedBudget !== null ? ` | Δv ${state.selectedBudget.toFixed(1)}` : '';
    const plan = state.planning
      ? ` | ΔV ${state.planning.dv.toFixed(1)} → ${state.planning.budgetAfter.toFixed(1)} after`
      : '';
    selectedEl.textContent = `Unit #${state.selectedId}${owner}${hp}${budget}${plan}`;
  } else {
    selectedEl.style.display = 'none';
  }
}
```

- [ ] **Step 2: Wire `main.ts`.** All edits below are in `packages/client/src/main.ts`.

Imports — extend the existing import lists:

```ts
import type { PredictionContext, SimState } from '@orbital-dominion/shared';
import {
  createPredictionContext,
  deserializeState,
  getBurnBudget,
  OWNER_NEUTRAL,
  predictTrajectory,
  TICK_RATE,
} from '@orbital-dominion/shared';
```

From `@orbital-dominion/render`, also import `clearTrajectoryVisual`, `createTrajectoryVisual`, `updateBurnArrow`, `updateTrajectoryVisual`.

From `./input`, also import `beginPlanning`, `cancelPlanning`, `computeBurn`, `createManeuverState`, `updatePlanning`.

State — after `const inputState = createInputState();` add:

```ts
const maneuver = createManeuverState();
let predCtx: PredictionContext | null = null;
let playerSlot = 0;
let suppressClick = false;
```

Trajectory visuals — right after `worldContainer.addChild(grid);`:

```ts
const ballisticVis = createTrajectoryVisual();
const plannedVis = createTrajectoryVisual();
const arrowVis = createTrajectoryVisual();
worldContainer.addChild(ballisticVis.gfx, plannedVis.gfx, arrowVis.gfx);
```

`applyState` — after the `reconcileParticleVisuals(...)` call, add prediction-context init and mid-drag death cancellation:

```ts
if (predCtx === null) {
  predCtx = createPredictionContext(state.sim.bodies.count);
}

if (
  maneuver.phase === 'planning' &&
  (maneuver.particleIndex >= state.sim.particles.count || state.sim.particles.active[maneuver.particleIndex] !== 1)
) {
  cancelPlanning(maneuver);
}
```

`onJoined` — store the slot:

```ts
conn.onJoined = (slot, serializedState) => {
  playerSlot = slot;
  applyState(deserializeState(serializedState), true);
};
```

Keydown — extend the existing capture-phase listener (the one handling Space) so Escape cancels a drag _without_ deselecting (the controls.ts Escape handler still deselects when no drag is active):

```ts
window.addEventListener(
  'keydown',
  (event) => {
    if (event.code === 'Escape' && maneuver.phase === 'planning') {
      cancelPlanning(maneuver);
      event.preventDefault();
      event.stopImmediatePropagation(); // keep the unit selected
      return;
    }
    if (event.code !== 'Space') {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    send(conn, { type: inputState.paused ? 'resume' : 'pause' });
  },
  { capture: true },
);
```

Burn-drag mouse handlers — add before the existing `click` listener:

```ts
app.canvas.addEventListener('mousedown', (event: MouseEvent) => {
  if (event.button !== 0 || currentState === null) return;
  const sel = inputState.selectedParticle;
  if (sel === null || playerSlot === 0 || currentState.owner[sel] !== playerSlot) return;

  const { w, h } = getScreenSize();
  const world = screenToWorld(camera, event.clientX, event.clientY, w, h);
  const dx = currentState.sim.particles.x[sel]! - world.wx;
  const dy = currentState.sim.particles.y[sel]! - world.wy;
  if (Math.sqrt(dx * dx + dy * dy) > 5 / camera.zoom) return;

  beginPlanning(maneuver, sel, world.wx, world.wy);
});

app.canvas.addEventListener('mousemove', (event: MouseEvent) => {
  if (maneuver.phase !== 'planning') return;
  const { w, h } = getScreenSize();
  const world = screenToWorld(camera, event.clientX, event.clientY, w, h);
  updatePlanning(maneuver, world.wx, world.wy);
});

app.canvas.addEventListener('mouseup', (event: MouseEvent) => {
  if (event.button !== 0 || maneuver.phase !== 'planning' || currentState === null) return;
  const idx = maneuver.particleIndex;
  const plan = computeBurn(maneuver, camera.zoom, getBurnBudget(currentState, idx));
  if (plan.mag > 0) {
    send(conn, {
      type: 'burn',
      entityId: currentState.sim.particles.id[idx]!,
      dvx: plan.dvx,
      dvy: plan.dvy,
    });
  }
  cancelPlanning(maneuver);
  suppressClick = true; // the click event that follows this mouseup must not re-select
});
```

Click listener — first lines become:

```ts
  app.canvas.addEventListener('click', (event: MouseEvent) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (event.button !== 0 || currentState === null) {
      return;
    }
    // ... existing selection logic unchanged
```

Ticker — after the `const selected = ...` computation and before `updateHud`, add trajectory drawing and the planning HUD payload. Note the draw-after-each-predict ordering: the prediction context reuses its points buffer, so each result must be drawn before the next `predictTrajectory` call.

```ts
if (selected !== null && currentState !== null && predCtx !== null) {
  const ballistic = predictTrajectory(predCtx, currentState.sim, selected, 0, 0);
  updateTrajectoryVisual(ballisticVis, ballistic.points, ballistic.count, camera, screenW, screenH, 'ballistic');

  if (maneuver.phase === 'planning') {
    const plan = computeBurn(maneuver, camera.zoom, getBurnBudget(currentState, selected));
    const planned = predictTrajectory(predCtx, currentState.sim, selected, plan.dvx, plan.dvy);
    updateTrajectoryVisual(plannedVis, planned.points, planned.count, camera, screenW, screenH, 'planned');
    updateBurnArrow(
      arrowVis,
      currentState.sim.particles.x[selected]!,
      currentState.sim.particles.y[selected]!,
      maneuver.currentWorldX,
      maneuver.currentWorldY,
      camera,
      screenW,
      screenH,
    );
  } else {
    clearTrajectoryVisual(plannedVis);
    clearTrajectoryVisual(arrowVis);
  }
} else {
  clearTrajectoryVisual(ballisticVis);
  clearTrajectoryVisual(plannedVis);
  clearTrajectoryVisual(arrowVis);
}

let planning: { dv: number; budgetAfter: number } | null = null;
if (selected !== null && currentState !== null && maneuver.phase === 'planning') {
  const budget = getBurnBudget(currentState, selected);
  const plan = computeBurn(maneuver, camera.zoom, budget);
  planning = { dv: plan.mag, budgetAfter: budget - plan.mag };
}
```

Replace the `updateHud` call:

```ts
const ownerOf = (idx: number): 'yours' | 'enemy' | 'neutral' => {
  const owner = currentState!.owner[idx]!;
  if (owner === OWNER_NEUTRAL) return 'neutral';
  return playerSlot > 0 && owner === playerSlot ? 'yours' : 'enemy';
};

updateHud(hudRoot, {
  time: currentState?.sim.time ?? 0,
  paused: inputState.paused,
  fps: currentFps,
  playerSlot,
  selectedId: selected !== null ? currentState!.sim.particles.id[selected]! : null,
  selectedOwner: selected !== null ? ownerOf(selected) : null,
  selectedHp: selected !== null ? currentState!.hp[selected]! : null,
  selectedMaxHp: selected !== null ? currentState!.maxHp[selected]! : null,
  selectedBudget: selected !== null ? getBurnBudget(currentState!, selected) : null,
  planning,
});
```

(`deserializeState` returns the full `GameState` — `owner`, `hp`, `maxHp`, `energy` are all available on `currentState`. Verify the actual property names in `packages/shared/src/network/` deserializer if typecheck complains.)

- [ ] **Step 3: Typecheck + lint + full client tests**

Run from repo root: `npm run typecheck && npm run lint && cd packages/client && npx vitest run`
Expected: all clean/PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/client/src/main.ts packages/client/src/ui/hud.ts
git commit -m "feat: drag-to-burn UI with live trajectory preview and slot-aware HUD"
```

---

### Task 10: Docs, full verification, manual smoke test

**Files:**

- Modify: `CLAUDE.md` (Networking + entities sections)

- [ ] **Step 1: Update CLAUDE.md.** In the **Networking** section, replace the last sentence ("Auth/ownership is stubbed — `join` is a no-op and every client is told it's `player1`.") with:

```markdown
The server assigns player slots per socket (first connection → player 1, second → player 2, later → spectators) and reports the slot in the `joined` message. Clients issue id-based `burn` commands; the server validates ownership and unit type at tick time (`applyPendingBurns` in `match.ts`) before applying delta-v via `applyBurn` (energy-based units spend energy, others fuel). The client previews burns with `predictTrajectory` (`packages/shared/src/physics/prediction.ts`), which steps a scratch copy of the sim with the same integrator — predicted paths match server physics exactly. No further auth exists; slots are first-come-first-served.
```

- [ ] **Step 2: Full verification**

Run from repo root: `npm run test && npm run typecheck && npm run lint`
Expected: all pass. Fix anything that fails before proceeding.

- [ ] **Step 3: Manual smoke test** (requires Bun installed):

1. `cd packages/server && bun --watch src/main.ts`
2. `cd packages/client && npx vite`
3. Open the Vite URL. Verify: HUD shows `YOU ARE: PLAYER 1`; clicking a green Hegemony unit shows the dim ballistic path and `[YOURS]` in the HUD; dragging from the selected unit shows the arrow + bright planned path and a ΔV readout; releasing makes the ship's actual path bend onto the predicted one within a tick; energy drops by |Δv|; selecting an enemy Dominion unit shows `[ENEMY]` and dragging from it does nothing; Escape during a drag cancels but keeps selection.
4. Open a second browser tab — it should join as PLAYER 2 and be able to command only Dominion units. A third tab is a spectator.

- [ ] **Step 4: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: player slots, burn pipeline, and trajectory prediction in CLAUDE.md"
```
