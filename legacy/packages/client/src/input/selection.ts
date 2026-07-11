import type { InputState } from './controls';

/** The particle fields picking needs; `SimState['particles']` satisfies this. */
export interface PickableParticles {
  count: number;
  x: Float64Array;
  y: Float64Array;
  active: Uint8Array;
}

/** Nearest active particle strictly within `maxDist` of (wx, wy), or null. */
export function pickParticle(particles: PickableParticles, wx: number, wy: number, maxDist: number): number | null {
  let bestDist = maxDist;
  let bestIdx: number | null = null;

  for (let i = 0; i < particles.count; i++) {
    if (particles.active[i] !== 1) continue;
    const dx = particles.x[i]! - wx;
    const dy = particles.y[i]! - wy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  return bestIdx;
}

/** Replace the current selection, toggling highlights through the callback. */
export function applySelection(
  inputState: InputState,
  next: number | null,
  setHighlight: (index: number, on: boolean) => void,
): void {
  if (inputState.selectedParticle !== null) {
    setHighlight(inputState.selectedParticle, false);
  }
  inputState.selectedParticle = next;
  if (next !== null) {
    setHighlight(next, true);
  }
}
