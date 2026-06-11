import type { Body, Particle, SimState } from './types';
import { BODY_KIND } from './types';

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
      radius: new Float64Array(config.maxBodies),
      kind: new Uint8Array(config.maxBodies),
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
 * Throws if at capacity.
 */
export function addBody(state: SimState, body: Body): number {
  const idx = state.bodies.count;
  if (idx >= state.bodies.id.length) {
    throw new Error(`Body capacity exceeded (max ${state.bodies.id.length})`);
  }
  state.bodies.id[idx] = body.id;
  state.bodies.mass[idx] = body.mass;
  state.bodies.x[idx] = body.x;
  state.bodies.y[idx] = body.y;
  state.bodies.vx[idx] = body.vx;
  state.bodies.vy[idx] = body.vy;
  state.bodies.radius[idx] = body.radius ?? 1;
  state.bodies.kind[idx] = body.kind ?? BODY_KIND.Planet;
  state.bodies.count++;
  return idx;
}

/**
 * Add a massless particle to the simulation. Returns its index.
 * Throws if at capacity.
 */
export function addParticle(state: SimState, particle: Omit<Particle, 'active'>): number {
  const idx = state.particles.count;
  if (idx >= state.particles.maxCount) {
    throw new Error(`Particle capacity exceeded (max ${state.particles.maxCount})`);
  }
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
