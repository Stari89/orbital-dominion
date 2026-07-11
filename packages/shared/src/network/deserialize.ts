import type { GameState } from '../ecs/types';
import type { SimState } from '../physics/types';
import type { SerializedSimState } from './protocol';

/**
 * Convert a network-serialized state back into a GameState with typed arrays.
 */
export function deserializeState(data: SerializedSimState): GameState {
  const sim: SimState = {
    bodies: {
      count: data.bodies.count,
      id: Float64Array.from(data.bodies.id),
      mass: Float64Array.from(data.bodies.mass),
      x: Float64Array.from(data.bodies.x),
      y: Float64Array.from(data.bodies.y),
      vx: Float64Array.from(data.bodies.vx),
      vy: Float64Array.from(data.bodies.vy),
      radius: Float64Array.from(data.bodies.radius),
      kind: Uint8Array.from(data.bodies.kind),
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

  return {
    sim,
    owner: Uint8Array.from(data.owner),
    unitType: Uint8Array.from(data.unitType),
    hp: Float64Array.from(data.hp),
    maxHp: Float64Array.from(data.maxHp),
    energy: Float64Array.from(data.energy),
    maxEnergy: Float64Array.from(data.maxEnergy),
    target: Int32Array.from(data.target),
    cooldown: Float64Array.from(data.cooldown),
    weaponType: Uint8Array.from(data.weaponType),
    projectileSource: Int32Array.from(data.projectileSource),
    projectileDamage: Float64Array.from(data.projectileDamage),
    projectileLifetime: Float64Array.from(data.projectileLifetime),
    projectileTarget: Int32Array.from(data.projectileTarget),
    anchorBody: Int32Array.from(data.anchorBody),
    anchorDx: Float64Array.from(data.anchorDx),
    anchorDy: Float64Array.from(data.anchorDy),
    tick: data.tick,
    players: data.players.map((player) => ({
      id: player.id,
      faction: player.faction as GameState['players'][number]['faction'],
      minerals: player.minerals,
      drift: player.drift,
      alive: player.alive,
    })),
  };
}
