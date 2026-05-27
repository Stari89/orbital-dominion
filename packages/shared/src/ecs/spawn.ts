import { addParticle } from '../physics/simulation';
import type { GameState, UnitType } from './types';
import { getUnitStats } from './units';
import { getWeaponStats } from './combat/weapons';

export interface SpawnParams {
  owner: number;
  unitType: UnitType;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Spawn a new entity into the game state.
 * Returns the particle index, or -1 if at capacity or invalid unit type.
 */
export function spawnEntity(state: GameState, params: SpawnParams): number {
  const stats = getUnitStats(params.unitType);
  if (!stats) return -1;

  // For Hegemony units (energy-based), fuel = energy
  const fuel = stats.fuel > 0 ? stats.fuel : stats.maxEnergy;

  let idx: number;
  try {
    idx = addParticle(state.sim, {
      id: state.tick * 1000 + state.sim.particles.count, // unique ID
      x: params.x,
      y: params.y,
      vx: params.vx,
      vy: params.vy,
      fuel,
      maxFuel: fuel,
    });
  } catch {
    return -1; // capacity exceeded
  }

  state.owner[idx] = params.owner;
  state.unitType[idx] = params.unitType;
  state.hp[idx] = stats.hp;
  state.maxHp[idx] = stats.hp;
  state.energy[idx] = stats.maxEnergy;
  state.maxEnergy[idx] = stats.maxEnergy;

  const weapon = getWeaponStats(params.unitType);
  if (weapon) {
    state.weaponType[idx] = weapon.type;
  }
  state.target[idx] = -1;
  state.cooldown[idx] = 0;

  return idx;
}
