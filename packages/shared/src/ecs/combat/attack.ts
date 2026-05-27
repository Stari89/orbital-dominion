import type { GameState } from '../types';
import { WeaponType, getWeaponStats } from './weapons';
import { applyDamage } from '../health';

export interface ProjectileSpawn {
  sourceIdx: number;      // who fired
  targetIdx: number;      // who to aim at
  damage: number;         // damage on hit
  speed: number;          // projectile speed
  weaponType: number;     // WeaponType.Kinetic or WeaponType.Missile
}

/**
 * Process attacks for all entities with targets.
 * - Ticks down cooldowns by dt
 * - Energy weapons: apply damage instantly
 * - Kinetic/Missile: return ProjectileSpawn requests
 * Returns array of projectiles to spawn.
 */
export function processAttacks(state: GameState, dt: number): ProjectileSpawn[] {
  const { target, cooldown, weaponType, unitType, hp, energy, owner } = state;
  const { active } = state.sim.particles;
  const count = state.sim.particles.count;
  const spawns: ProjectileSpawn[] = [];

  for (let i = 0; i < count; i++) {
    // Skip inactive/dead/unarmed/no-target
    if (!active[i] || hp[i]! <= 0 || weaponType[i] === WeaponType.None) continue;

    // Tick cooldown
    if (cooldown[i]! > 0) {
      cooldown[i] = cooldown[i]! - dt;
      continue; // can't fire yet
    }

    const tgt = target[i]!;
    if (tgt < 0) continue; // no target

    // Validate target still alive
    if (!active[tgt] || hp[tgt]! <= 0) {
      target[i] = -1;
      continue;
    }

    const wStats = getWeaponStats(unitType[i]!);
    if (!wStats) continue;

    // Check energy cost (Hegemony units need energy)
    if (wStats.energyCost > 0) {
      if (energy[i]! < wStats.energyCost) continue; // not enough energy
      energy[i] = energy[i]! - wStats.energyCost;
    }

    // Fire!
    if (wStats.type === WeaponType.Energy) {
      // Hitscan — instant damage
      applyDamage(state, tgt, wStats.damage);
    } else {
      // Kinetic or Missile — spawn projectile
      spawns.push({
        sourceIdx: i,
        targetIdx: tgt,
        damage: wStats.damage,
        speed: wStats.projectileSpeed,
        weaponType: wStats.type,
      });
    }

    // Reset cooldown
    cooldown[i] = wStats.cooldown;
  }

  return spawns;
}
