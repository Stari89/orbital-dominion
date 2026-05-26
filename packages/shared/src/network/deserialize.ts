import type { SimState } from '../physics/types';
import type { SerializedSimState } from './protocol';

/**
 * Convert a network-serialized state back into a SimState with typed arrays.
 */
export function deserializeState(data: SerializedSimState): SimState {
  return {
    bodies: {
      count: data.bodies.count,
      id: Float64Array.from(data.bodies.id),
      mass: Float64Array.from(data.bodies.mass),
      x: Float64Array.from(data.bodies.x),
      y: Float64Array.from(data.bodies.y),
      vx: Float64Array.from(data.bodies.vx),
      vy: Float64Array.from(data.bodies.vy),
    },
    particles: {
      count: data.particles.count,
      maxCount: data.particles.maxCount,
      id: Float64Array.from(data.particles.id),
      x: Float64Array.from(data.particles.x),
      y: Float64Array.from(data.particles.y),
      vx: Float64Array.from(data.particles.vx),
      vy: Float64Array.from(data.particles.vy),
      fuel: Float64Array.from(data.particles.fuel),
      maxFuel: Float64Array.from(data.particles.maxFuel),
      active: Uint8Array.from(data.particles.active),
    },
    time: data.time,
  };
}
