import { computeBodyAccelerations, computeParticleAccelerations } from './gravity';
import { SimState } from './types';

// Module-level temporary arrays for body accelerations
let bodyAx: Float64Array<ArrayBuffer> = new Float64Array(256);
let bodyAy: Float64Array<ArrayBuffer> = new Float64Array(256);
let tempAx: Float64Array<ArrayBuffer> = new Float64Array(256);
let tempAy: Float64Array<ArrayBuffer> = new Float64Array(256);

// Module-level temporary arrays for particle accelerations
let particleAx: Float64Array<ArrayBuffer> = new Float64Array(256);
let particleAy: Float64Array<ArrayBuffer> = new Float64Array(256);
let tempParticleAx: Float64Array<ArrayBuffer> = new Float64Array(256);
let tempParticleAy: Float64Array<ArrayBuffer> = new Float64Array(256);

function ensureCapacity(arr: Float64Array<ArrayBuffer>, required: number): Float64Array<ArrayBuffer> {
  if (arr.length < required) {
    return new Float64Array(Math.max(required, arr.length * 2));
  }
  return arr;
}

/**
 * Advance all massive bodies by one timestep using Velocity Verlet.
 * Mutates the SimState in place.
 */
export function stepBodies(state: SimState, dt: number): void {
  const count = state.bodies.count;
  const { mass, x, y, vx, vy } = state.bodies;

  // Ensure temp arrays have capacity
  bodyAx = ensureCapacity(bodyAx, count);
  bodyAy = ensureCapacity(bodyAy, count);
  tempAx = ensureCapacity(tempAx, count);
  tempAy = ensureCapacity(tempAy, count);

  // Step 1: Compute initial accelerations a(t)
  computeBodyAccelerations(count, mass, x, y, bodyAx, bodyAy);

  // Step 2: Update positions and half-update velocities
  // x(t+dt) = x(t) + v(t)*dt + 0.5*a(t)*dt²
  // v_half = v(t) + 0.5*a(t)*dt
  const dtSq = dt * dt;
  const halfDt = 0.5 * dt;

  for (let i = 0; i < count; i++) {
    const ax = bodyAx[i]!;
    const ay = bodyAy[i]!;

    // Update position
    x[i]! += vx[i]! * dt + 0.5 * ax * dtSq;
    y[i]! += vy[i]! * dt + 0.5 * ay * dtSq;

    // Half-step velocity for later use
    vx[i]! += halfDt * ax;
    vy[i]! += halfDt * ay;
  }

  // Step 3: Compute accelerations at new positions a(t+dt)
  computeBodyAccelerations(count, mass, x, y, tempAx, tempAy);

  // Step 4: Final velocity update
  // v(t+dt) = v(t+0.5*dt) + 0.5*a(t+dt)*dt
  for (let i = 0; i < count; i++) {
    vx[i]! += halfDt * tempAx[i]!;
    vy[i]! += halfDt * tempAy[i]!;
  }
}

/**
 * Advance all particles by one timestep using Velocity Verlet.
 * Mutates the SimState in place. Uses body positions (already updated by stepBodies).
 */
export function stepParticles(state: SimState, dt: number): void {
  const { bodies, particles } = state;
  const particleCount = particles.count;
  const { x: px, y: py, vx: pvx, vy: pvy, active } = particles;

  // Ensure temp arrays have capacity
  particleAx = ensureCapacity(particleAx, particleCount);
  particleAy = ensureCapacity(particleAy, particleCount);
  tempParticleAx = ensureCapacity(tempParticleAx, particleCount);
  tempParticleAy = ensureCapacity(tempParticleAy, particleCount);

  // Step 1: Compute initial accelerations a(t)
  computeParticleAccelerations(
    bodies.count,
    bodies.mass,
    bodies.x,
    bodies.y,
    particleCount,
    px,
    py,
    active,
    particleAx,
    particleAy,
  );

  // Step 2: Update positions and half-update velocities
  // x(t+dt) = x(t) + v(t)*dt + 0.5*a(t)*dt²
  // v_half = v(t) + 0.5*a(t)*dt
  const dtSq = dt * dt;
  const halfDt = 0.5 * dt;

  for (let i = 0; i < particleCount; i++) {
    if (!active[i]) continue;

    const ax = particleAx[i]!;
    const ay = particleAy[i]!;

    // Update position
    px[i]! += pvx[i]! * dt + 0.5 * ax * dtSq;
    py[i]! += pvy[i]! * dt + 0.5 * ay * dtSq;

    // Half-step velocity for later use
    pvx[i]! += halfDt * ax;
    pvy[i]! += halfDt * ay;
  }

  // Step 3: Compute accelerations at new positions a(t+dt)
  computeParticleAccelerations(
    bodies.count,
    bodies.mass,
    bodies.x,
    bodies.y,
    particleCount,
    px,
    py,
    active,
    tempParticleAx,
    tempParticleAy,
  );

  // Step 4: Final velocity update
  // v(t+dt) = v(t+0.5*dt) + 0.5*a(t+dt)*dt
  for (let i = 0; i < particleCount; i++) {
    if (!active[i]) continue;

    pvx[i]! += halfDt * tempParticleAx[i]!;
    pvy[i]! += halfDt * tempParticleAy[i]!;
  }
}

/**
 * Advance the full simulation by one tick.
 * Deterministic: same state + same dt = same result, always.
 */
export function stepSimulation(state: SimState, dt: number): void {
  // Step bodies first (they move independently of particles)
  stepBodies(state, dt);

  // Step particles using updated body positions
  stepParticles(state, dt);

  // Increment simulation time
  state.time += dt;
}
