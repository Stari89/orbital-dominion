import type { InterpolationState } from '@the-game/render';
import { createInterpolationState, pushSnapshot } from '@the-game/render';
import type { GameState, PredictionContext, SimState } from '@the-game/shared';
import { createPredictionContext } from '@the-game/shared';

import type { InputState, ManeuverState } from './input';
import { cancelPlanning } from './input';

/** Per-connection client state driven by server messages. */
export interface Session {
  currentState: GameState | null;
  /** 1 or 2 for players, 0 for spectator/not joined. */
  playerSlot: number;
  pausedBy: number;
  interp: InterpolationState | null;
  predCtx: PredictionContext | null;
  lastSnapshotTime: number;
}

export function createSession(): Session {
  return {
    currentState: null,
    playerSlot: 0,
    pausedBy: 0,
    interp: null,
    predCtx: null,
    lastSnapshotTime: performance.now(),
  };
}

/** Visual/input side-effects the snapshot lifecycle triggers, kept narrow for testability. */
export interface SnapshotDeps {
  rebuildVisuals(sim: SimState): void;
  reconcileParticles(count: number): void;
  clearSelection(): void;
}

export function applySnapshot(
  session: Session,
  maneuver: ManeuverState,
  inputState: InputState,
  state: GameState,
  initial: boolean,
  deps: SnapshotDeps,
): void {
  session.currentState = state;
  if (initial || session.interp === null) {
    deps.rebuildVisuals(state.sim);
    session.interp = createInterpolationState(state.sim);
  } else {
    pushSnapshot(session.interp, state.sim);
  }

  // Particle count changes as projectiles spawn/despawn — keep the pool in sync.
  deps.reconcileParticles(state.sim.particles.count);

  session.predCtx ??= createPredictionContext(state.sim.bodies.count);

  // A unit that dies mid-drag cancels the drag.
  if (
    maneuver.phase === 'planning' &&
    (maneuver.particleIndex >= state.sim.particles.count || state.sim.particles.active[maneuver.particleIndex] !== 1)
  ) {
    cancelPlanning(maneuver);
  }

  if (inputState.selectedParticle !== null && inputState.selectedParticle >= state.sim.particles.count) {
    deps.clearSelection();
  }

  session.lastSnapshotTime = performance.now();
}
