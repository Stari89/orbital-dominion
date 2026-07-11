import type { Camera } from '@orbital-dominion/render';
import { screenToWorld } from '@orbital-dominion/render';
import type { GameState } from '@orbital-dominion/shared';
import { getBurnBudget } from '@orbital-dominion/shared';

import type { InputState, ManeuverState } from './input';
import { applySelection, beginPlanning, cancelPlanning, computeBurn, pickParticle, updatePlanning } from './input';

export interface GameMouseDeps {
  camera: Camera;
  maneuver: ManeuverState;
  inputState: InputState;
  getScreenSize(): { w: number; h: number };
  getState(): GameState | null;
  getPlayerSlot(): number;
  sendBurn(entityId: number, dvx: number, dvy: number): void;
  setHighlight: (index: number, on: boolean) => void;
}

/**
 * Bind left-mouse burn-drag and selection-click handlers to the canvas.
 * Returns a cleanup function that removes all listeners.
 */
export function bindGameMouse(canvas: HTMLCanvasElement, deps: GameMouseDeps): () => void {
  const { camera, maneuver, inputState } = deps;
  let suppressClick = false;

  const toWorld = (event: MouseEvent): { wx: number; wy: number } => {
    const { w, h } = deps.getScreenSize();
    return screenToWorld(camera, event.clientX, event.clientY, w, h);
  };

  const onMouseDown = (event: MouseEvent): void => {
    const state = deps.getState();
    if (event.button !== 0 || state === null) return;
    const sel = inputState.selectedParticle;
    const playerSlot = deps.getPlayerSlot();
    if (sel === null || playerSlot === 0 || state.owner[sel] !== playerSlot) return;

    const world = toWorld(event);
    const dx = state.sim.particles.x[sel]! - world.wx;
    const dy = state.sim.particles.y[sel]! - world.wy;
    if (Math.sqrt(dx * dx + dy * dy) > 5 / camera.zoom) return;

    beginPlanning(maneuver, sel, world.wx, world.wy);
  };

  const onMouseMove = (event: MouseEvent): void => {
    if (maneuver.phase !== 'planning') return;
    const world = toWorld(event);
    updatePlanning(maneuver, world.wx, world.wy);
  };

  const onMouseUp = (event: MouseEvent): void => {
    const state = deps.getState();
    if (event.button !== 0 || maneuver.phase !== 'planning' || state === null) return;
    const idx = maneuver.particleIndex;
    const plan = computeBurn(maneuver, camera.zoom, getBurnBudget(state, idx));
    if (plan.mag > 0) {
      deps.sendBurn(state.sim.particles.id[idx]!, plan.dvx, plan.dvy);
    }
    cancelPlanning(maneuver);
    suppressClick = true; // the click event that follows this mouseup must not re-select
  };

  const onClick = (event: MouseEvent): void => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const state = deps.getState();
    if (event.button !== 0 || state === null) return;

    const world = toWorld(event);
    const picked = pickParticle(state.sim.particles, world.wx, world.wy, 5 / camera.zoom);
    applySelection(inputState, picked, deps.setHighlight);
  };

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('click', onClick);

  return (): void => {
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('click', onClick);
  };
}
