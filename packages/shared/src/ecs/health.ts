import type { GameState } from './types';

/**
 * Apply damage to an entity. Returns remaining HP.
 * If HP reaches 0, marks particle as inactive (destroyed).
 */
export function applyDamage(state: GameState, particleIndex: number, damage: number): number {
  if (damage <= 0) return state.hp[particleIndex]!;

  state.hp[particleIndex]! -= damage;

  if (state.hp[particleIndex]! <= 0) {
    state.hp[particleIndex] = 0;
    state.sim.particles.active[particleIndex] = 0;
  }

  return state.hp[particleIndex]!;
}

/**
 * Heal an entity. Clamped to maxHp. Does nothing if entity is dead.
 */
export function heal(state: GameState, particleIndex: number, amount: number): void {
  if (state.sim.particles.active[particleIndex] !== 1) return;
  if (amount <= 0) return;

  state.hp[particleIndex] = Math.min(
    state.hp[particleIndex]! + amount,
    state.maxHp[particleIndex]!,
  );
}

/**
 * Check if entity is alive (active and has HP > 0).
 */
export function isAlive(state: GameState, particleIndex: number): boolean {
  return state.sim.particles.active[particleIndex] === 1 && state.hp[particleIndex]! > 0;
}
