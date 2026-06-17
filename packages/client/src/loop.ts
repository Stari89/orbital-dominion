import {
  clearTrajectoryVisual,
  getBodyPosition,
  getParticlePosition,
  setAlpha,
  updateBodyVisual,
  updateBurnArrow,
  updateGrid,
  updateParticleVisual,
  updateTrajectoryVisual,
} from '@orbital-dominion/render';
import type { GameState, SimState } from '@orbital-dominion/shared';
import { getBurnBudget, OWNER_NEUTRAL, predictTrajectory, TICK_RATE, UnitType } from '@orbital-dominion/shared';

import type { InputState, ManeuverState } from './input';
import { computeBurn } from './input';
import type { Scene } from './scene';
import type { Session } from './session';
import type { HudState } from './ui';
import { updateHud, updatePauseMenu } from './ui';

const TICK_INTERVAL_MS = 1000 / TICK_RATE;

export interface FpsCounter {
  frames: number;
  timer: number;
  fps: number;
}

export function createFpsCounter(): FpsCounter {
  return { frames: 0, timer: 0, fps: 0 };
}

/** Count a frame; returns the FPS measured over the last full second. */
export function tickFps(counter: FpsCounter, frameDt: number): number {
  counter.frames++;
  counter.timer += frameDt;
  if (counter.timer >= 1) {
    counter.fps = counter.frames;
    counter.frames = 0;
    counter.timer -= 1;
  }
  return counter.fps;
}

export function findStarIndex(sim: SimState): number {
  for (let i = 0; i < sim.bodies.count; i++) {
    if (sim.bodies.kind[i] === 0) return i; // 0 = star
  }
  return 0;
}

export function classifyOwner(owner: number, playerSlot: number): 'yours' | 'enemy' | 'neutral' {
  if (owner === OWNER_NEUTRAL) return 'neutral';
  return playerSlot > 0 && owner === playerSlot ? 'yours' : 'enemy';
}

export function buildHudModel(
  state: GameState | null,
  playerSlot: number,
  selected: number | null,
  fps: number,
  planning: { dv: number; budgetAfter: number } | null,
): HudState {
  const hasSelection = state !== null && selected !== null;
  return {
    time: state?.sim.time ?? 0,
    fps,
    playerSlot,
    selectedId: hasSelection ? state.sim.particles.id[selected]! : null,
    selectedOwner: hasSelection ? classifyOwner(state.owner[selected]!, playerSlot) : null,
    selectedHp: hasSelection ? state.hp[selected]! : null,
    selectedMaxHp: hasSelection ? state.maxHp[selected]! : null,
    selectedBudget: hasSelection ? getBurnBudget(state, selected) : null,
    planning,
  };
}

export interface RenderLoopDeps {
  scene: Scene;
  session: Session;
  inputState: InputState;
  maneuver: ManeuverState;
  hudRoot: HTMLElement;
  pauseMenu: HTMLElement;
  getScreenSize(): { w: number; h: number };
}

/** Build the per-frame ticker callback. */
export function createRenderLoop(deps: RenderLoopDeps): () => void {
  const { scene, session, inputState, maneuver } = deps;
  const fpsCounter = createFpsCounter();
  let lastTime = performance.now();

  return (): void => {
    const now = performance.now();
    const frameDt = (now - lastTime) / 1000;
    lastTime = now;
    const fps = tickFps(fpsCounter, frameDt);

    const { w: screenW, h: screenH } = deps.getScreenSize();
    updateGrid(scene.grid, scene.camera, screenW, screenH);

    const state = session.currentState;

    if (session.interp !== null && state !== null) {
      setAlpha(session.interp, (now - session.lastSnapshotTime) / TICK_INTERVAL_MS);

      const starIndex = findStarIndex(state.sim);
      const starPos = getBodyPosition(session.interp, starIndex);
      for (let i = 0; i < state.sim.bodies.count; i++) {
        const pos = getBodyPosition(session.interp, i);
        updateBodyVisual(scene.bodyVisuals[i]!, pos.x, pos.y, starPos.x, starPos.y, scene.camera, screenW, screenH);
      }

      for (let i = 0; i < state.sim.particles.count; i++) {
        const pos = getParticlePosition(session.interp, i);
        const activeFlag = state.sim.particles.active[i]!;
        const active = activeFlag === 1;
        const isBase = state.unitType[i] === UnitType.Base;
        updateParticleVisual(scene.particleVisuals[i]!, pos.x, pos.y, active, scene.camera, screenW, screenH, isBase);
      }
    }

    const selected =
      state !== null && inputState.selectedParticle !== null && inputState.selectedParticle < state.sim.particles.count
        ? inputState.selectedParticle
        : null;

    const selectedAnchored = selected !== null && state !== null && state.anchorBody[selected]! >= 0;

    if (selected !== null && state !== null && session.predCtx !== null && !selectedAnchored) {
      // Draw after each predict: the context reuses its points buffer across calls.
      const ballistic = predictTrajectory(session.predCtx, state.sim, selected, 0, 0);
      updateTrajectoryVisual(
        scene.ballisticVis,
        ballistic.points,
        ballistic.count,
        scene.camera,
        screenW,
        screenH,
        'ballistic',
      );

      if (maneuver.phase === 'planning') {
        const plan = computeBurn(maneuver, scene.camera.zoom, getBurnBudget(state, selected));
        const planned = predictTrajectory(session.predCtx, state.sim, selected, plan.dvx, plan.dvy);
        updateTrajectoryVisual(
          scene.plannedVis,
          planned.points,
          planned.count,
          scene.camera,
          screenW,
          screenH,
          'planned',
        );
        updateBurnArrow(
          scene.arrowVis,
          state.sim.particles.x[selected]!,
          state.sim.particles.y[selected]!,
          maneuver.currentWorldX,
          maneuver.currentWorldY,
          scene.camera,
          screenW,
          screenH,
        );
      } else {
        clearTrajectoryVisual(scene.plannedVis);
        clearTrajectoryVisual(scene.arrowVis);
      }
    } else {
      clearTrajectoryVisual(scene.ballisticVis);
      clearTrajectoryVisual(scene.plannedVis);
      clearTrajectoryVisual(scene.arrowVis);
    }

    let planning: { dv: number; budgetAfter: number } | null = null;
    if (selected !== null && state !== null && maneuver.phase === 'planning') {
      const budget = getBurnBudget(state, selected);
      const plan = computeBurn(maneuver, scene.camera.zoom, budget);
      planning = { dv: plan.mag, budgetAfter: budget - plan.mag };
    }

    updateHud(deps.hudRoot, buildHudModel(state, session.playerSlot, selected, fps, planning));

    updatePauseMenu(deps.pauseMenu, {
      paused: inputState.paused,
      pausedBy: session.pausedBy,
      localSlot: session.playerSlot,
      tick: state?.tick ?? 0,
      time: state?.sim.time ?? 0,
    });
  };
}
