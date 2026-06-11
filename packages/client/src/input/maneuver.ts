/** Drag length → delta-v conversion: 100 px ≈ 2 Δv. Tune after playtesting. */
export const DV_PER_PIXEL = 0.02;

export interface ManeuverState {
  phase: 'idle' | 'planning';
  /** Particle index being commanded; -1 when idle. */
  particleIndex: number;
  startWorldX: number;
  startWorldY: number;
  currentWorldX: number;
  currentWorldY: number;
}

export function createManeuverState(): ManeuverState {
  return {
    phase: 'idle',
    particleIndex: -1,
    startWorldX: 0,
    startWorldY: 0,
    currentWorldX: 0,
    currentWorldY: 0,
  };
}

export function beginPlanning(ms: ManeuverState, particleIndex: number, wx: number, wy: number): void {
  ms.phase = 'planning';
  ms.particleIndex = particleIndex;
  ms.startWorldX = wx;
  ms.startWorldY = wy;
  ms.currentWorldX = wx;
  ms.currentWorldY = wy;
}

export function updatePlanning(ms: ManeuverState, wx: number, wy: number): void {
  if (ms.phase !== 'planning') return;
  ms.currentWorldX = wx;
  ms.currentWorldY = wy;
}

export function cancelPlanning(ms: ManeuverState): void {
  ms.phase = 'idle';
  ms.particleIndex = -1;
}

export interface BurnPlan {
  dvx: number;
  dvy: number;
  mag: number;
}

/**
 * Δv from the current drag: direction in world space, magnitude from the
 * screen-pixel drag length (zoom-independent feel), clamped to the budget.
 */
export function computeBurn(ms: ManeuverState, zoom: number, budget: number): BurnPlan {
  const dxw = ms.currentWorldX - ms.startWorldX;
  const dyw = ms.currentWorldY - ms.startWorldY;
  const worldLen = Math.sqrt(dxw * dxw + dyw * dyw);
  if (worldLen === 0 || budget <= 0) return { dvx: 0, dvy: 0, mag: 0 };

  const mag = Math.min(worldLen * zoom * DV_PER_PIXEL, budget);
  return { dvx: (dxw / worldLen) * mag, dvy: (dyw / worldLen) * mag, mag };
}
