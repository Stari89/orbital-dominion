import type { GameState } from '../types';
import { getWeaponStats, WeaponType } from './weapons';

/**
 * Update targeting for all armed entities.
 * Each armed, alive unit targets the nearest enemy within weapon range.
 */
export function updateTargeting(state: GameState): void {
  const { sim, owner, hp, weaponType, target, unitType } = state;
  const { x, y, active } = sim.particles;
  const count = sim.particles.count;

  for (let i = 0; i < count; i++) {
    // Skip inactive, dead, or unarmed units
    if (!active[i] || hp[i]! <= 0 || weaponType[i] === WeaponType.None) {
      target[i] = -1;
      continue;
    }

    const wStats = getWeaponStats(unitType[i]!);
    if (!wStats) {
      target[i] = -1;
      continue;
    }

    const rangeSq = wStats.range * wStats.range;
    const px = x[i]!;
    const py = y[i]!;
    const myOwner = owner[i]!;

    let bestIdx = -1;
    let bestDistSq = Infinity;

    for (let j = 0; j < count; j++) {
      if (j === i) continue;
      if (!active[j] || hp[j]! <= 0) continue;
      if (owner[j] === myOwner) continue; // skip friendlies

      const dx = x[j]! - px;
      const dy = y[j]! - py;
      const distSq = dx * dx + dy * dy;

      if (distSq <= rangeSq && distSq < bestDistSq) {
        bestDistSq = distSq;
        bestIdx = j;
      }
    }

    target[i] = bestIdx;
  }
}
