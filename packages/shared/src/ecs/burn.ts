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
