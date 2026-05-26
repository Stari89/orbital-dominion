# Orbital Mechanics Engine — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the restricted n-body physics engine that simulates gravity, orbits, and delta-v for all game objects.

**Architecture:** A standalone physics module in `packages/shared/` that advances positions of massive bodies (mutual gravitation) and massless objects (affected by all massive bodies). Uses typed arrays for performance. Exposes a simple `step(dt)` API. Fully testable without rendering.

**Tech Stack:** TypeScript, typed arrays (Float64Array), Vitest for testing.

---

## File Structure

```
packages/shared/
├── src/
│   ├── physics/
│   │   ├── constants.ts        # Gravitational constant, simulation params
│   │   ├── types.ts            # Body, Particle, SimState interfaces
│   │   ├── gravity.ts          # Gravitational force calculations
│   │   ├── integrator.ts       # Velocity Verlet integration
│   │   ├── simulation.ts       # Top-level SimState management, step()
│   │   ├── delta-v.ts          # Thrust/burn application, fuel consumption
│   │   ├── lagrange.ts         # Lagrange point computation (utility)
│   │   └── index.ts            # Barrel export
│   └── index.ts                # Package barrel export
├── tests/
│   ├── physics/
│   │   ├── gravity.test.ts
│   │   ├── integrator.test.ts
│   │   ├── simulation.test.ts
│   │   ├── delta-v.test.ts
│   │   └── lagrange.test.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## Task 1: Monorepo Scaffold

**Files:**
- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `packages/shared/vitest.config.ts`
- Create: `packages/shared/src/index.ts`
- Modify: `package.json` (root — add workspaces)

- [ ] **Step 1: Update root package.json for workspaces**

Replace the contents of `package.json` at the repo root:

```json
{
  "name": "the-game",
  "version": "0.1.0",
  "private": true,
  "workspaces": ["packages/*"],
  "scripts": {
    "dev": "echo 'TODO: orchestrate dev'",
    "build": "npm run -w packages/shared build",
    "lint": "eslint packages/*/src/",
    "typecheck": "tsc -b packages/shared",
    "test": "vitest run --workspace"
  },
  "devDependencies": {
    "@typescript-eslint/eslint-plugin": "^8.0.0",
    "@typescript-eslint/parser": "^8.0.0",
    "eslint": "^9.0.0",
    "typescript": "^5.5.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: Create packages/shared/package.json**

```json
{
  "name": "@the-game/shared",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  }
}
```

- [ ] **Step 3: Create packages/shared/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "declaration": true,
    "outDir": "dist",
    "rootDir": "src",
    "lib": ["ES2022"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 4: Create packages/shared/vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@the-game/shared': resolve(__dirname, 'src'),
    },
  },
  test: {
    globals: false,
  },
});
```

- [ ] **Step 5: Create packages/shared/src/index.ts**

```typescript
export * from './physics/index';
```

- [ ] **Step 6: Install dependencies and verify**

Run: `cd C:\private\the-game && rm -rf node_modules package-lock.json && npm install`

Expected: Clean install with workspace symlinks.

Run: `npm run typecheck -w @the-game/shared`

Expected: No errors (empty barrel export is valid).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold monorepo with shared package

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 2: Physics Types & Constants

**Files:**
- Create: `packages/shared/src/physics/constants.ts`
- Create: `packages/shared/src/physics/types.ts`
- Create: `packages/shared/src/physics/index.ts`

- [ ] **Step 1: Create constants.ts**

```typescript
/**
 * Gravitational constant scaled for game units.
 * Real G = 6.674e-11 m³/(kg·s²)
 * We use game units where 1 unit = ~1000 km, mass in arbitrary units.
 * Tuned so that a planet-moon system produces reasonable orbital periods.
 */
export const G = 1.0;

/**
 * Minimum distance squared to prevent division by zero in gravity calculations.
 * Objects closer than this are treated as being at this distance.
 */
export const MIN_DIST_SQ = 0.01;

/**
 * Simulation tick rate (ticks per second).
 */
export const TICK_RATE = 60;

/**
 * Fixed timestep in seconds.
 */
export const DT = 1 / TICK_RATE;
```

- [ ] **Step 2: Create types.ts**

```typescript
/**
 * A massive body that exerts gravitational force (star, planet, moon).
 * Stored in typed arrays for performance, but this interface defines the logical shape.
 */
export interface Body {
  id: number;
  mass: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * A massless particle affected by gravity but exerting none (satellite, missile, ship).
 */
export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuel: number;      // remaining delta-v budget (m/s equivalent in game units)
  maxFuel: number;   // maximum fuel capacity
  active: boolean;   // false = destroyed/despawned, skip in simulation
}

/**
 * Complete simulation state. Bodies and particles stored in parallel arrays.
 */
export interface SimState {
  bodies: {
    count: number;
    id: Float64Array;
    mass: Float64Array;
    x: Float64Array;
    y: Float64Array;
    vx: Float64Array;
    vy: Float64Array;
  };
  particles: {
    count: number;
    maxCount: number;
    id: Float64Array;
    x: Float64Array;
    y: Float64Array;
    vx: Float64Array;
    vy: Float64Array;
    fuel: Float64Array;
    maxFuel: Float64Array;
    active: Uint8Array;
  };
  time: number;
}

/**
 * A thrust command applied to a particle.
 */
export interface ThrustCommand {
  particleIndex: number;
  dvx: number;  // delta-v x component
  dvy: number;  // delta-v y component
}
```

- [ ] **Step 3: Create physics/index.ts**

```typescript
export { G, MIN_DIST_SQ, TICK_RATE, DT } from './constants';
export type { Body, Particle, SimState, ThrustCommand } from './types';
```

- [ ] **Step 4: Verify typecheck**

Run: `npm run typecheck -w @the-game/shared`

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add physics types and constants

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 3: Gravity Calculations

**Files:**
- Create: `packages/shared/src/physics/gravity.ts`
- Create: `packages/shared/tests/physics/gravity.test.ts`

- [ ] **Step 1: Write failing tests for gravity**

Create `packages/shared/tests/physics/gravity.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { computeBodyAccelerations, computeParticleAccelerations } from '../src/physics/gravity';
import { G } from '../src/physics/constants';

describe('computeBodyAccelerations', () => {
  it('computes mutual gravitational acceleration between two bodies', () => {
    // Two bodies of equal mass at distance 1.0 apart on X axis
    const mass = new Float64Array([1.0, 1.0]);
    const x = new Float64Array([0.0, 1.0]);
    const y = new Float64Array([0.0, 0.0]);
    const ax = new Float64Array(2);
    const ay = new Float64Array(2);

    computeBodyAccelerations(2, mass, x, y, ax, ay);

    // Force = G * m1 * m2 / r^2, acceleration = F / m = G * m_other / r^2
    // Body 0 accelerated toward body 1: ax[0] = G * 1.0 / 1.0^2 = G
    expect(ax[0]).toBeCloseTo(G, 10);
    expect(ay[0]).toBeCloseTo(0, 10);
    // Body 1 accelerated toward body 0: ax[1] = -G
    expect(ax[1]).toBeCloseTo(-G, 10);
    expect(ay[1]).toBeCloseTo(0, 10);
  });

  it('handles three bodies (triangle configuration)', () => {
    // Equilateral triangle with side length 1
    const mass = new Float64Array([1.0, 1.0, 1.0]);
    const x = new Float64Array([0.0, 1.0, 0.5]);
    const y = new Float64Array([0.0, 0.0, Math.sqrt(3) / 2]);
    const ax = new Float64Array(3);
    const ay = new Float64Array(3);

    computeBodyAccelerations(3, mass, x, y, ax, ay);

    // By symmetry, all accelerations should point toward the centroid
    // Just verify they're non-zero and have reasonable magnitude
    const mag0 = Math.sqrt(ax[0]! * ax[0]! + ay[0]! * ay[0]!);
    const mag1 = Math.sqrt(ax[1]! * ax[1]! + ay[1]! * ay[1]!);
    const mag2 = Math.sqrt(ax[2]! * ax[2]! + ay[2]! * ay[2]!);

    // All magnitudes should be equal by symmetry
    expect(mag0).toBeCloseTo(mag1, 10);
    expect(mag1).toBeCloseTo(mag2, 10);
    expect(mag0).toBeGreaterThan(0);
  });
});

describe('computeParticleAccelerations', () => {
  it('computes acceleration on a particle from a single body', () => {
    // One body at origin, one particle at (1, 0)
    const bodyCount = 1;
    const bodyMass = new Float64Array([1.0]);
    const bodyX = new Float64Array([0.0]);
    const bodyY = new Float64Array([0.0]);

    const particleCount = 1;
    const px = new Float64Array([1.0]);
    const py = new Float64Array([0.0]);
    const active = new Uint8Array([1]);
    const ax = new Float64Array(1);
    const ay = new Float64Array(1);

    computeParticleAccelerations(
      bodyCount, bodyMass, bodyX, bodyY,
      particleCount, px, py, active, ax, ay,
    );

    // Acceleration toward the body: -G * M / r^2 in x direction
    expect(ax[0]).toBeCloseTo(-G, 10);
    expect(ay[0]).toBeCloseTo(0, 10);
  });

  it('skips inactive particles', () => {
    const bodyMass = new Float64Array([1.0]);
    const bodyX = new Float64Array([0.0]);
    const bodyY = new Float64Array([0.0]);

    const px = new Float64Array([1.0]);
    const py = new Float64Array([0.0]);
    const active = new Uint8Array([0]); // inactive
    const ax = new Float64Array(1);
    const ay = new Float64Array(1);

    computeParticleAccelerations(1, bodyMass, bodyX, bodyY, 1, px, py, active, ax, ay);

    expect(ax[0]).toBe(0);
    expect(ay[0]).toBe(0);
  });

  it('sums forces from multiple bodies', () => {
    // Two bodies equidistant from particle on opposite sides of Y axis
    const bodyMass = new Float64Array([1.0, 1.0]);
    const bodyX = new Float64Array([-1.0, 1.0]);
    const bodyY = new Float64Array([0.0, 0.0]);

    const px = new Float64Array([0.0]);
    const py = new Float64Array([0.0]);
    const active = new Uint8Array([1]);
    const ax = new Float64Array(1);
    const ay = new Float64Array(1);

    computeParticleAccelerations(2, bodyMass, bodyX, bodyY, 1, px, py, active, ax, ay);

    // Forces cancel in X (equal magnitude, opposite direction)
    expect(ax[0]).toBeCloseTo(0, 10);
    expect(ay[0]).toBeCloseTo(0, 10);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run packages/shared/tests/physics/gravity.test.ts`

Expected: FAIL — module `'../src/physics/gravity'` not found.

- [ ] **Step 3: Implement gravity.ts**

Create `packages/shared/src/physics/gravity.ts`:

```typescript
import { G, MIN_DIST_SQ } from './constants';

/**
 * Compute gravitational accelerations between massive bodies (mutual N-body).
 * Results written into ax, ay arrays (must be pre-zeroed by caller).
 */
export function computeBodyAccelerations(
  count: number,
  mass: Float64Array,
  x: Float64Array,
  y: Float64Array,
  ax: Float64Array,
  ay: Float64Array,
): void {
  // Zero output arrays
  ax.fill(0);
  ay.fill(0);

  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const dx = x[j]! - x[i]!;
      const dy = y[j]! - y[i]!;
      const distSq = Math.max(dx * dx + dy * dy, MIN_DIST_SQ);
      const dist = Math.sqrt(distSq);
      const forceMag = G / distSq;

      // Unit vector from i to j
      const ux = dx / dist;
      const uy = dy / dist;

      // a_i += G * m_j / r^2 * unit_ij
      ax[i] += forceMag * mass[j]! * ux;
      ay[i] += forceMag * mass[j]! * uy;

      // a_j += G * m_i / r^2 * unit_ji (Newton's 3rd law)
      ax[j] -= forceMag * mass[i]! * ux;
      ay[j] -= forceMag * mass[i]! * uy;
    }
  }
}

/**
 * Compute gravitational accelerations on massless particles from all bodies.
 * Particles do not affect each other or the bodies.
 * Results written into ax, ay arrays (must be pre-zeroed by caller).
 */
export function computeParticleAccelerations(
  bodyCount: number,
  bodyMass: Float64Array,
  bodyX: Float64Array,
  bodyY: Float64Array,
  particleCount: number,
  px: Float64Array,
  py: Float64Array,
  active: Uint8Array,
  ax: Float64Array,
  ay: Float64Array,
): void {
  ax.fill(0);
  ay.fill(0);

  for (let i = 0; i < particleCount; i++) {
    if (!active[i]) continue;

    for (let b = 0; b < bodyCount; b++) {
      const dx = bodyX[b]! - px[i]!;
      const dy = bodyY[b]! - py[i]!;
      const distSq = Math.max(dx * dx + dy * dy, MIN_DIST_SQ);
      const dist = Math.sqrt(distSq);
      const accelMag = G * bodyMass[b]! / distSq;

      ax[i] += accelMag * (dx / dist);
      ay[i] += accelMag * (dy / dist);
    }
  }
}
```

- [ ] **Step 4: Export from index**

Update `packages/shared/src/physics/index.ts`:

```typescript
export { G, MIN_DIST_SQ, TICK_RATE, DT } from './constants';
export type { Body, Particle, SimState, ThrustCommand } from './types';
export { computeBodyAccelerations, computeParticleAccelerations } from './gravity';
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run packages/shared/tests/physics/gravity.test.ts`

Expected: All tests PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: implement gravitational force calculations

Mutual N-body for massive bodies, one-way for massless particles.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 4: Velocity Verlet Integrator

**Files:**
- Create: `packages/shared/src/physics/integrator.ts`
- Create: `packages/shared/tests/physics/integrator.test.ts`

- [ ] **Step 1: Write failing tests for integrator**

Create `packages/shared/tests/physics/integrator.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { integrateBodies, integrateParticles } from '../src/physics/integrator';
import { computeBodyAccelerations, computeParticleAccelerations } from '../src/physics/gravity';
import { G } from '../src/physics/constants';

describe('integrateBodies', () => {
  it('advances a body in a straight line with no forces', () => {
    const count = 1;
    const mass = new Float64Array([1.0]);
    const x = new Float64Array([0.0]);
    const y = new Float64Array([0.0]);
    const vx = new Float64Array([1.0]);
    const vy = new Float64Array([0.0]);

    // With only one body, no gravitational forces exist
    integrateBodies(count, mass, x, y, vx, vy, 1.0);

    expect(x[0]).toBeCloseTo(1.0, 10);
    expect(y[0]).toBeCloseTo(0.0, 10);
    expect(vx[0]).toBeCloseTo(1.0, 10);
  });

  it('two bodies orbit each other (energy conservation check)', () => {
    // Circular orbit: v = sqrt(G * M / r) for the reduced mass problem
    // Two equal masses at distance 2 (each at distance 1 from center)
    const count = 2;
    const mass = new Float64Array([1.0, 1.0]);
    const x = new Float64Array([-1.0, 1.0]);
    const y = new Float64Array([0.0, 0.0]);
    // Orbital speed for circular orbit: v = sqrt(G * m_other / (4 * r))
    // For two equal masses at distance 2r apart: v = sqrt(G * M / (4 * d))
    const v = Math.sqrt(G * 1.0 / 4.0);
    const vx = new Float64Array([0.0, 0.0]);
    const vy = new Float64Array([v, -v]);

    // Compute initial total energy
    const kineticEnergy = () => 0.5 * mass[0]! * (vx[0]! ** 2 + vy[0]! ** 2) +
                                0.5 * mass[1]! * (vx[1]! ** 2 + vy[1]! ** 2);
    const potentialEnergy = () => {
      const dx = x[1]! - x[0]!;
      const dy = y[1]! - y[0]!;
      const r = Math.sqrt(dx * dx + dy * dy);
      return -G * mass[0]! * mass[1]! / r;
    };

    const E0 = kineticEnergy() + potentialEnergy();

    // Integrate for 1000 small steps
    const dt = 0.01;
    for (let i = 0; i < 1000; i++) {
      integrateBodies(count, mass, x, y, vx, vy, dt);
    }

    const E1 = kineticEnergy() + potentialEnergy();

    // Energy should be conserved within ~1% over 1000 steps at dt=0.01
    expect(Math.abs((E1 - E0) / E0)).toBeLessThan(0.01);
  });
});

describe('integrateParticles', () => {
  it('advances a particle in a straight line with no gravity', () => {
    const particleCount = 1;
    const px = new Float64Array([0.0]);
    const py = new Float64Array([0.0]);
    const pvx = new Float64Array([2.0]);
    const pvy = new Float64Array([1.0]);
    const active = new Uint8Array([1]);

    // No bodies = no gravity
    integrateParticles(
      0, new Float64Array(0), new Float64Array(0), new Float64Array(0),
      particleCount, px, py, pvx, pvy, active, 1.0,
    );

    expect(px[0]).toBeCloseTo(2.0, 10);
    expect(py[0]).toBeCloseTo(1.0, 10);
  });

  it('particle in circular orbit around single body maintains distance', () => {
    // Body at origin, mass 100. Particle at (10, 0) with circular velocity.
    const bodyMass = new Float64Array([100.0]);
    const bodyX = new Float64Array([0.0]);
    const bodyY = new Float64Array([0.0]);

    const r = 10.0;
    const v = Math.sqrt(G * 100.0 / r); // circular orbit speed

    const px = new Float64Array([r]);
    const py = new Float64Array([0.0]);
    const pvx = new Float64Array([0.0]);
    const pvy = new Float64Array([v]);
    const active = new Uint8Array([1]);

    // Integrate for a full orbit approximately
    const dt = 0.005;
    const steps = 5000;
    for (let i = 0; i < steps; i++) {
      integrateParticles(1, bodyMass, bodyX, bodyY, 1, px, py, pvx, pvy, active, dt);
    }

    // Distance from origin should remain close to r
    const finalR = Math.sqrt(px[0]! ** 2 + py[0]! ** 2);
    expect(finalR).toBeCloseTo(r, 1); // within 0.1 of original radius
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run packages/shared/tests/physics/integrator.test.ts`

Expected: FAIL — module not found.

- [ ] **Step 3: Implement integrator.ts**

Create `packages/shared/src/physics/integrator.ts`:

```typescript
import { computeBodyAccelerations, computeParticleAccelerations } from './gravity';

/**
 * Advance massive bodies by dt using Velocity Verlet integration.
 * Mutates x, y, vx, vy in place.
 */
export function integrateBodies(
  count: number,
  mass: Float64Array,
  x: Float64Array,
  y: Float64Array,
  vx: Float64Array,
  vy: Float64Array,
  dt: number,
): void {
  const ax = new Float64Array(count);
  const ay = new Float64Array(count);
  const axNew = new Float64Array(count);
  const ayNew = new Float64Array(count);

  // Compute current accelerations
  computeBodyAccelerations(count, mass, x, y, ax, ay);

  // Update positions: x += v*dt + 0.5*a*dt^2
  for (let i = 0; i < count; i++) {
    x[i] += vx[i]! * dt + 0.5 * ax[i]! * dt * dt;
    y[i] += vy[i]! * dt + 0.5 * ay[i]! * dt * dt;
  }

  // Compute new accelerations at updated positions
  computeBodyAccelerations(count, mass, x, y, axNew, ayNew);

  // Update velocities: v += 0.5*(a_old + a_new)*dt
  for (let i = 0; i < count; i++) {
    vx[i] += 0.5 * (ax[i]! + axNew[i]!) * dt;
    vy[i] += 0.5 * (ay[i]! + ayNew[i]!) * dt;
  }
}

/**
 * Advance massless particles by dt using Velocity Verlet integration.
 * Body positions are assumed fixed during this step (split integration).
 * Mutates px, py, pvx, pvy in place.
 */
export function integrateParticles(
  bodyCount: number,
  bodyMass: Float64Array,
  bodyX: Float64Array,
  bodyY: Float64Array,
  particleCount: number,
  px: Float64Array,
  py: Float64Array,
  pvx: Float64Array,
  pvy: Float64Array,
  active: Uint8Array,
  dt: number,
): void {
  const ax = new Float64Array(particleCount);
  const ay = new Float64Array(particleCount);
  const axNew = new Float64Array(particleCount);
  const ayNew = new Float64Array(particleCount);

  // Compute current accelerations
  computeParticleAccelerations(bodyCount, bodyMass, bodyX, bodyY, particleCount, px, py, active, ax, ay);

  // Update positions
  for (let i = 0; i < particleCount; i++) {
    if (!active[i]) continue;
    px[i] += pvx[i]! * dt + 0.5 * ax[i]! * dt * dt;
    py[i] += pvy[i]! * dt + 0.5 * ay[i]! * dt * dt;
  }

  // Compute new accelerations
  computeParticleAccelerations(bodyCount, bodyMass, bodyX, bodyY, particleCount, px, py, active, axNew, ayNew);

  // Update velocities
  for (let i = 0; i < particleCount; i++) {
    if (!active[i]) continue;
    pvx[i] += 0.5 * (ax[i]! + axNew[i]!) * dt;
    pvy[i] += 0.5 * (ay[i]! + ayNew[i]!) * dt;
  }
}
```

- [ ] **Step 4: Export from index**

Update `packages/shared/src/physics/index.ts`:

```typescript
export { G, MIN_DIST_SQ, TICK_RATE, DT } from './constants';
export type { Body, Particle, SimState, ThrustCommand } from './types';
export { computeBodyAccelerations, computeParticleAccelerations } from './gravity';
export { integrateBodies, integrateParticles } from './integrator';
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run packages/shared/tests/physics/integrator.test.ts`

Expected: All tests PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: implement Velocity Verlet integrator

Energy-conserving integration for bodies and particles.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 5: Simulation State Management

**Files:**
- Create: `packages/shared/src/physics/simulation.ts`
- Create: `packages/shared/tests/physics/simulation.test.ts`

- [ ] **Step 1: Write failing tests**

Create `packages/shared/tests/physics/simulation.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { createSimState, addBody, addParticle, stepSimulation } from '../src/physics/simulation';
import { G } from '../src/physics/constants';

describe('createSimState', () => {
  it('creates an empty simulation state with given capacity', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 100 });

    expect(state.bodies.count).toBe(0);
    expect(state.particles.count).toBe(0);
    expect(state.particles.maxCount).toBe(100);
    expect(state.time).toBe(0);
    expect(state.bodies.x.length).toBe(5);
    expect(state.particles.x.length).toBe(100);
  });
});

describe('addBody', () => {
  it('adds a body and increments count', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    const idx = addBody(state, { id: 1, mass: 100, x: 5, y: 3, vx: 0, vy: 0 });

    expect(idx).toBe(0);
    expect(state.bodies.count).toBe(1);
    expect(state.bodies.mass[0]).toBe(100);
    expect(state.bodies.x[0]).toBe(5);
    expect(state.bodies.y[0]).toBe(3);
  });
});

describe('addParticle', () => {
  it('adds a particle and increments count', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    const idx = addParticle(state, { id: 42, x: 10, y: 0, vx: 0, vy: 1, fuel: 50, maxFuel: 50 });

    expect(idx).toBe(0);
    expect(state.particles.count).toBe(1);
    expect(state.particles.id[0]).toBe(42);
    expect(state.particles.fuel[0]).toBe(50);
    expect(state.particles.active[0]).toBe(1);
  });
});

describe('stepSimulation', () => {
  it('advances time by dt', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    stepSimulation(state, 0.1);
    expect(state.time).toBeCloseTo(0.1);
    stepSimulation(state, 0.1);
    expect(state.time).toBeCloseTo(0.2);
  });

  it('moves a particle in free space (no bodies)', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 10, vy: 0, fuel: 100, maxFuel: 100 });

    stepSimulation(state, 1.0);

    expect(state.particles.x[0]).toBeCloseTo(10.0, 5);
    expect(state.particles.y[0]).toBeCloseTo(0.0, 5);
  });

  it('particle falls toward a body', () => {
    const state = createSimState({ maxBodies: 5, maxParticles: 10 });
    addBody(state, { id: 1, mass: 100, x: 0, y: 0, vx: 0, vy: 0 });
    addParticle(state, { id: 2, x: 10, y: 0, vx: 0, vy: 0, fuel: 0, maxFuel: 0 });

    stepSimulation(state, 0.1);

    // Particle should have moved toward the body (x decreased)
    expect(state.particles.x[0]).toBeLessThan(10.0);
    expect(state.particles.vx[0]).toBeLessThan(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run packages/shared/tests/physics/simulation.test.ts`

Expected: FAIL — module not found.

- [ ] **Step 3: Implement simulation.ts**

Create `packages/shared/src/physics/simulation.ts`:

```typescript
import type { SimState, Body, Particle } from './types';
import { integrateBodies, integrateParticles } from './integrator';

export interface SimConfig {
  maxBodies: number;
  maxParticles: number;
}

/**
 * Create a new empty simulation state with pre-allocated typed arrays.
 */
export function createSimState(config: SimConfig): SimState {
  return {
    bodies: {
      count: 0,
      id: new Float64Array(config.maxBodies),
      mass: new Float64Array(config.maxBodies),
      x: new Float64Array(config.maxBodies),
      y: new Float64Array(config.maxBodies),
      vx: new Float64Array(config.maxBodies),
      vy: new Float64Array(config.maxBodies),
    },
    particles: {
      count: 0,
      maxCount: config.maxParticles,
      id: new Float64Array(config.maxParticles),
      x: new Float64Array(config.maxParticles),
      y: new Float64Array(config.maxParticles),
      vx: new Float64Array(config.maxParticles),
      vy: new Float64Array(config.maxParticles),
      fuel: new Float64Array(config.maxParticles),
      maxFuel: new Float64Array(config.maxParticles),
      active: new Uint8Array(config.maxParticles),
    },
    time: 0,
  };
}

/**
 * Add a massive body to the simulation. Returns its index.
 */
export function addBody(state: SimState, body: Body): number {
  const idx = state.bodies.count;
  state.bodies.id[idx] = body.id;
  state.bodies.mass[idx] = body.mass;
  state.bodies.x[idx] = body.x;
  state.bodies.y[idx] = body.y;
  state.bodies.vx[idx] = body.vx;
  state.bodies.vy[idx] = body.vy;
  state.bodies.count++;
  return idx;
}

/**
 * Add a massless particle to the simulation. Returns its index.
 */
export function addParticle(
  state: SimState,
  particle: Omit<Particle, 'active'>,
): number {
  const idx = state.particles.count;
  state.particles.id[idx] = particle.id;
  state.particles.x[idx] = particle.x;
  state.particles.y[idx] = particle.y;
  state.particles.vx[idx] = particle.vx;
  state.particles.vy[idx] = particle.vy;
  state.particles.fuel[idx] = particle.fuel;
  state.particles.maxFuel[idx] = particle.maxFuel;
  state.particles.active[idx] = 1;
  state.particles.count++;
  return idx;
}

/**
 * Advance the simulation by dt seconds.
 * Integration order: bodies first (mutual N-body), then particles (one-way from bodies).
 */
export function stepSimulation(state: SimState, dt: number): void {
  const { bodies, particles } = state;

  // Step 1: Integrate massive bodies
  if (bodies.count > 1) {
    integrateBodies(
      bodies.count, bodies.mass,
      bodies.x, bodies.y, bodies.vx, bodies.vy,
      dt,
    );
  } else if (bodies.count === 1) {
    // Single body just drifts (no forces)
    bodies.x[0] += bodies.vx[0]! * dt;
    bodies.y[0] += bodies.vy[0]! * dt;
  }

  // Step 2: Integrate massless particles under body gravity
  if (particles.count > 0) {
    integrateParticles(
      bodies.count, bodies.mass, bodies.x, bodies.y,
      particles.count, particles.x, particles.y,
      particles.vx, particles.vy, particles.active,
      dt,
    );
  }

  state.time += dt;
}
```

- [ ] **Step 4: Export from index**

Update `packages/shared/src/physics/index.ts`:

```typescript
export { G, MIN_DIST_SQ, TICK_RATE, DT } from './constants';
export type { Body, Particle, SimState, ThrustCommand } from './types';
export { computeBodyAccelerations, computeParticleAccelerations } from './gravity';
export { integrateBodies, integrateParticles } from './integrator';
export { createSimState, addBody, addParticle, stepSimulation } from './simulation';
export type { SimConfig } from './simulation';
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run packages/shared/tests/physics/simulation.test.ts`

Expected: All tests PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: implement simulation state management

createSimState, addBody, addParticle, stepSimulation with typed arrays.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 6: Delta-V / Thrust System

**Files:**
- Create: `packages/shared/src/physics/delta-v.ts`
- Create: `packages/shared/tests/physics/delta-v.test.ts`

- [ ] **Step 1: Write failing tests**

Create `packages/shared/tests/physics/delta-v.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { applyThrust } from '../src/physics/delta-v';
import { createSimState, addParticle } from '../src/physics/simulation';

describe('applyThrust', () => {
  it('applies delta-v and reduces fuel', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 100, maxFuel: 100 });

    const applied = applyThrust(state, { particleIndex: 0, dvx: 3, dvy: 4 });

    expect(applied).toBe(true);
    expect(state.particles.vx[0]).toBeCloseTo(3, 10);
    expect(state.particles.vy[0]).toBeCloseTo(4, 10);
    // Fuel reduced by magnitude of dv applied: sqrt(3^2 + 4^2) = 5
    expect(state.particles.fuel[0]).toBeCloseTo(95, 10);
  });

  it('clamps thrust when fuel is insufficient', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 3, maxFuel: 100 });

    // Requesting dv of magnitude 5, but only 3 fuel available
    const applied = applyThrust(state, { particleIndex: 0, dvx: 3, dvy: 4 });

    expect(applied).toBe(true);
    // Should apply scaled thrust: (3/5)*3 = 1.8, (4/5)*3 = 2.4 (scaled to fuel available)
    const appliedMag = Math.sqrt(state.particles.vx[0]! ** 2 + state.particles.vy[0]! ** 2);
    expect(appliedMag).toBeCloseTo(3, 5); // magnitude = remaining fuel
    expect(state.particles.fuel[0]).toBeCloseTo(0, 10);
  });

  it('returns false for inactive particles', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 100, maxFuel: 100 });
    state.particles.active[0] = 0;

    const applied = applyThrust(state, { particleIndex: 0, dvx: 1, dvy: 0 });

    expect(applied).toBe(false);
    expect(state.particles.vx[0]).toBe(0);
  });

  it('returns false when fuel is zero', () => {
    const state = createSimState({ maxBodies: 1, maxParticles: 10 });
    addParticle(state, { id: 1, x: 0, y: 0, vx: 0, vy: 0, fuel: 0, maxFuel: 100 });

    const applied = applyThrust(state, { particleIndex: 0, dvx: 1, dvy: 0 });

    expect(applied).toBe(false);
    expect(state.particles.vx[0]).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run packages/shared/tests/physics/delta-v.test.ts`

Expected: FAIL — module not found.

- [ ] **Step 3: Implement delta-v.ts**

Create `packages/shared/src/physics/delta-v.ts`:

```typescript
import type { SimState, ThrustCommand } from './types';

/**
 * Apply a thrust command to a particle, consuming fuel proportional to delta-v magnitude.
 * If fuel is insufficient, thrust is clamped to available fuel.
 * Returns false if the particle is inactive or has zero fuel.
 */
export function applyThrust(state: SimState, cmd: ThrustCommand): boolean {
  const { particles } = state;
  const i = cmd.particleIndex;

  if (!particles.active[i]) return false;

  const fuel = particles.fuel[i]!;
  if (fuel <= 0) return false;

  const requestedMag = Math.sqrt(cmd.dvx * cmd.dvx + cmd.dvy * cmd.dvy);
  if (requestedMag === 0) return true;

  // Clamp to available fuel
  const actualMag = Math.min(requestedMag, fuel);
  const scale = actualMag / requestedMag;

  const dvx = cmd.dvx * scale;
  const dvy = cmd.dvy * scale;

  particles.vx[i] += dvx;
  particles.vy[i] += dvy;
  particles.fuel[i] = fuel - actualMag;

  return true;
}
```

- [ ] **Step 4: Export from index**

Update `packages/shared/src/physics/index.ts`:

```typescript
export { G, MIN_DIST_SQ, TICK_RATE, DT } from './constants';
export type { Body, Particle, SimState, ThrustCommand } from './types';
export { computeBodyAccelerations, computeParticleAccelerations } from './gravity';
export { integrateBodies, integrateParticles } from './integrator';
export { createSimState, addBody, addParticle, stepSimulation } from './simulation';
export type { SimConfig } from './simulation';
export { applyThrust } from './delta-v';
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run packages/shared/tests/physics/delta-v.test.ts`

Expected: All tests PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: implement delta-v thrust system

Fuel-limited thrust application with clamping.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 7: Lagrange Point Computation

**Files:**
- Create: `packages/shared/src/physics/lagrange.ts`
- Create: `packages/shared/tests/physics/lagrange.test.ts`

- [ ] **Step 1: Write failing tests**

Create `packages/shared/tests/physics/lagrange.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { computeL1, computeL2, computeL3, computeL4, computeL5 } from '../src/physics/lagrange';

describe('Lagrange points for two-body system', () => {
  // Sun-Earth-like system: M1 = 1000 at origin, M2 = 1 at (100, 0)
  const m1 = 1000;
  const m2 = 1;
  const x1 = 0;
  const y1 = 0;
  const x2 = 100;
  const y2 = 0;

  it('L1 is between the two bodies, closer to the smaller one', () => {
    const l1 = computeL1(m1, x1, y1, m2, x2, y2);
    // L1 should be between the two bodies on the line connecting them
    expect(l1.x).toBeGreaterThan(x1);
    expect(l1.x).toBeLessThan(x2);
    // Closer to the smaller body
    expect(l1.x).toBeGreaterThan(50);
    expect(l1.y).toBeCloseTo(0, 5);
  });

  it('L2 is beyond the smaller body, away from the larger', () => {
    const l2 = computeL2(m1, x1, y1, m2, x2, y2);
    expect(l2.x).toBeGreaterThan(x2);
    expect(l2.y).toBeCloseTo(0, 5);
  });

  it('L3 is beyond the larger body, opposite side from smaller', () => {
    const l3 = computeL3(m1, x1, y1, m2, x2, y2);
    expect(l3.x).toBeLessThan(x1);
    expect(l3.y).toBeCloseTo(0, 5);
  });

  it('L4 is at 60 degrees ahead of smaller body', () => {
    const l4 = computeL4(m1, x1, y1, m2, x2, y2);
    // L4 forms equilateral triangle, so distance from both bodies = distance between bodies
    const d12 = 100;
    const d1L4 = Math.sqrt((l4.x - x1) ** 2 + (l4.y - y1) ** 2);
    const d2L4 = Math.sqrt((l4.x - x2) ** 2 + (l4.y - y2) ** 2);
    expect(d1L4).toBeCloseTo(d12, 1);
    expect(d2L4).toBeCloseTo(d12, 1);
    expect(l4.y).toBeGreaterThan(0); // above the line
  });

  it('L5 is at 60 degrees behind smaller body', () => {
    const l5 = computeL5(m1, x1, y1, m2, x2, y2);
    const d12 = 100;
    const d1L5 = Math.sqrt((l5.x - x1) ** 2 + (l5.y - y1) ** 2);
    const d2L5 = Math.sqrt((l5.x - x2) ** 2 + (l5.y - y2) ** 2);
    expect(d1L5).toBeCloseTo(d12, 1);
    expect(d2L5).toBeCloseTo(d12, 1);
    expect(l5.y).toBeLessThan(0); // below the line
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run packages/shared/tests/physics/lagrange.test.ts`

Expected: FAIL — module not found.

- [ ] **Step 3: Implement lagrange.ts**

Create `packages/shared/src/physics/lagrange.ts`:

```typescript
export interface Point2D {
  x: number;
  y: number;
}

/**
 * Compute L1 point (between the two bodies, closer to the smaller one).
 * Uses iterative Newton's method to solve the quintic equation.
 */
export function computeL1(
  m1: number, x1: number, y1: number,
  m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);
  const mu = m2 / (m1 + m2);

  // L1 is at distance r from m2 (toward m1), where r satisfies:
  // mu / r^2 - (1-mu) / (R-r)^2 + ... ≈ 0
  // Approximate: r ≈ R * (mu / 3)^(1/3)
  let r = R * Math.cbrt(mu / 3);

  // Newton's method refinement (5 iterations is plenty)
  for (let i = 0; i < 10; i++) {
    const rr = R - r;
    const f = (1 - mu) / (rr * rr) - mu / (r * r) - (1 - mu + r / R);
    const fp = 2 * (1 - mu) / (rr * rr * rr) + 2 * mu / (r * r * r) - 1 / R;
    const delta = f / fp;
    r -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }

  // L1 position along the line from m1 to m2, at distance (R - r) from m1
  const ux = dx / R;
  const uy = dy / R;
  return {
    x: x1 + ux * (R - r),
    y: y1 + uy * (R - r),
  };
}

/**
 * Compute L2 point (beyond m2, away from m1).
 */
export function computeL2(
  m1: number, x1: number, y1: number,
  m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);
  const mu = m2 / (m1 + m2);

  // L2 is at distance r beyond m2
  // Approximate: r ≈ R * (mu / 3)^(1/3)
  let r = R * Math.cbrt(mu / 3);

  for (let i = 0; i < 10; i++) {
    const rr = R + r;
    const f = (1 - mu) / (rr * rr) + mu / (r * r) - (1 - mu + (R + r) / R);
    const fp = -2 * (1 - mu) / (rr * rr * rr) - 2 * mu / (r * r * r) - 1 / R;
    const delta = f / fp;
    r -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }

  const ux = dx / R;
  const uy = dy / R;
  return {
    x: x2 + ux * r,
    y: y2 + uy * r,
  };
}

/**
 * Compute L3 point (beyond m1, opposite side from m2).
 */
export function computeL3(
  m1: number, x1: number, y1: number,
  m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);
  const mu = m2 / (m1 + m2);

  // L3 is at distance r beyond m1 (opposite side from m2)
  // Approximate: r ≈ R * (1 - 7*mu/12)
  let r = R * (1 - 7 * mu / 12);

  for (let i = 0; i < 10; i++) {
    const f = (1 - mu) / (r * r) - mu / ((R + r) * (R + r)) - (1 - mu - r / R);
    const fp = -2 * (1 - mu) / (r * r * r) + 2 * mu / ((R + r) * (R + r) * (R + r)) + 1 / R;
    const delta = f / fp;
    r -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }

  const ux = dx / R;
  const uy = dy / R;
  return {
    x: x1 - ux * r,
    y: y1 - uy * r,
  };
}

/**
 * Compute L4 point (equilateral triangle, leading).
 * Exactly at distance R from both bodies, 60° ahead of m2.
 */
export function computeL4(
  _m1: number, x1: number, y1: number,
  _m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);

  // Rotate the vector from m1 to m2 by +60 degrees
  const cos60 = 0.5;
  const sin60 = Math.sqrt(3) / 2;
  const ux = dx / R;
  const uy = dy / R;

  return {
    x: x1 + R * (ux * cos60 - uy * sin60),
    y: y1 + R * (ux * sin60 + uy * cos60),
  };
}

/**
 * Compute L5 point (equilateral triangle, trailing).
 * Exactly at distance R from both bodies, 60° behind m2.
 */
export function computeL5(
  _m1: number, x1: number, y1: number,
  _m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);

  // Rotate the vector from m1 to m2 by -60 degrees
  const cos60 = 0.5;
  const sin60 = Math.sqrt(3) / 2;
  const ux = dx / R;
  const uy = dy / R;

  return {
    x: x1 + R * (ux * cos60 + uy * sin60),
    y: y1 + R * (-ux * sin60 + uy * cos60),
  };
}
```

- [ ] **Step 4: Export from index**

Update `packages/shared/src/physics/index.ts`:

```typescript
export { G, MIN_DIST_SQ, TICK_RATE, DT } from './constants';
export type { Body, Particle, SimState, ThrustCommand } from './types';
export { computeBodyAccelerations, computeParticleAccelerations } from './gravity';
export { integrateBodies, integrateParticles } from './integrator';
export { createSimState, addBody, addParticle, stepSimulation } from './simulation';
export type { SimConfig } from './simulation';
export { applyThrust } from './delta-v';
export { computeL1, computeL2, computeL3, computeL4, computeL5 } from './lagrange';
export type { Point2D } from './lagrange';
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run packages/shared/tests/physics/lagrange.test.ts`

Expected: All tests PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: implement Lagrange point computation

L1-L5 for any two-body system. Newton's method for collinear points.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 8: Integration Test — Full Orbital Scenario

**Files:**
- Create: `packages/shared/tests/physics/integration.test.ts`

- [ ] **Step 1: Write integration test for a planet-moon-satellite system**

Create `packages/shared/tests/physics/integration.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { createSimState, addBody, addParticle, stepSimulation } from '../src/physics/simulation';
import { applyThrust } from '../src/physics/delta-v';
import { G } from '../src/physics/constants';

describe('full orbital scenario: planet-moon with satellite', () => {
  it('satellite maintains stable orbit around planet while moon orbits', () => {
    const state = createSimState({ maxBodies: 10, maxParticles: 200 });

    // Planet at origin, large mass
    addBody(state, { id: 1, mass: 10000, x: 0, y: 0, vx: 0, vy: 0 });

    // Moon orbiting planet at distance 50
    const moonR = 50;
    const moonV = Math.sqrt(G * 10000 / moonR);
    addBody(state, { id: 2, mass: 10, x: moonR, y: 0, vx: 0, vy: moonV });

    // Satellite in low orbit around planet at distance 10
    const satR = 10;
    const satV = Math.sqrt(G * 10000 / satR);
    addParticle(state, { id: 100, x: satR, y: 0, vx: 0, vy: satV, fuel: 50, maxFuel: 50 });

    // Run for 10000 steps at dt=0.001 (10 time units)
    const dt = 0.001;
    for (let i = 0; i < 10000; i++) {
      stepSimulation(state, dt);
    }

    // Satellite should still be roughly at distance 10 from planet
    const satDist = Math.sqrt(state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2);
    expect(satDist).toBeGreaterThan(8);
    expect(satDist).toBeLessThan(12);

    // Moon should still be roughly at distance 50 from planet
    const moonDist = Math.sqrt(state.bodies.x[1]! ** 2 + state.bodies.y[1]! ** 2);
    expect(moonDist).toBeGreaterThan(45);
    expect(moonDist).toBeLessThan(55);
  });

  it('satellite can perform a burn to change orbit', () => {
    const state = createSimState({ maxBodies: 10, maxParticles: 200 });

    addBody(state, { id: 1, mass: 10000, x: 0, y: 0, vx: 0, vy: 0 });

    // Satellite in circular orbit at r=10
    const r = 10;
    const v = Math.sqrt(G * 10000 / r);
    addParticle(state, { id: 100, x: r, y: 0, vx: 0, vy: v, fuel: 50, maxFuel: 50 });

    // Run for a bit to confirm stable orbit
    const dt = 0.001;
    for (let i = 0; i < 1000; i++) {
      stepSimulation(state, dt);
    }
    const dist1 = Math.sqrt(state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2);
    expect(dist1).toBeCloseTo(r, 0);

    // Apply prograde burn (increase velocity in current direction of travel)
    const speed = Math.sqrt(state.particles.vx[0]! ** 2 + state.particles.vy[0]! ** 2);
    const ux = state.particles.vx[0]! / speed;
    const uy = state.particles.vy[0]! / speed;
    applyThrust(state, { particleIndex: 0, dvx: ux * 5, dvy: uy * 5 });

    // Run for more steps — orbit should now be elliptical with higher apoapsis
    for (let i = 0; i < 5000; i++) {
      stepSimulation(state, dt);
    }

    // Find max distance during the extended run
    let maxDist = 0;
    for (let i = 0; i < 5000; i++) {
      stepSimulation(state, dt);
      const d = Math.sqrt(state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2);
      if (d > maxDist) maxDist = d;
    }

    // Max distance should be significantly higher than original orbit
    expect(maxDist).toBeGreaterThan(r * 1.5);
    // Fuel should have been consumed
    expect(state.particles.fuel[0]).toBeCloseTo(45, 0);
  });
});
```

- [ ] **Step 2: Run all physics tests**

Run: `npx vitest run packages/shared/tests/physics/`

Expected: All tests PASS.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "test: add integration test for planet-moon-satellite scenario

Verifies orbital stability and delta-v maneuvers in multi-body system.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Task 9: Clean Up Old Scaffold

**Files:**
- Delete: `src/` directory (old single-app scaffold)
- Delete: `vite.config.ts` (root level — will be per-package later)
- Delete: `vitest.config.ts` (root level — now per-package)
- Modify: `index.html` (keep but update)

- [ ] **Step 1: Remove old src/ directory and root configs**

```bash
rm -rf src/
rm vite.config.ts vitest.config.ts
```

- [ ] **Step 2: Update index.html to placeholder**

Replace `index.html` content:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>The Game</title>
</head>
<body>
  <p>Client package coming soon. See packages/client/</p>
</body>
</html>
```

- [ ] **Step 3: Run shared package tests to confirm nothing broke**

Run: `npx vitest run packages/shared/tests/`

Expected: All tests PASS.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove old scaffold, project is now monorepo

Old src/ was the prototype. Real code lives in packages/.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Summary

After completing all 9 tasks, you will have:

- A monorepo with `packages/shared/` containing the full orbital mechanics engine
- N-body gravity (mutual for massive bodies, one-way for particles)
- Velocity Verlet integration (energy-conserving)
- Delta-v thrust system with fuel management
- Lagrange point computation (L1-L5)
- Comprehensive tests proving orbital stability, energy conservation, and maneuver capability
- Clean typed-array-based data layout ready for SharedArrayBuffer migration (Task for Plan #2)
