import { canResume } from '../ui';
import type { ManeuverState } from './maneuver';

export type EscapeAction = 'cancel-burn' | 'deselect' | 'toggle-pause';

/** Escape is layered: cancel burn-planning -> deselect -> toggle pause menu. */
export function resolveEscape(maneuverPhase: ManeuverState['phase'], selectedParticle: number | null): EscapeAction {
  if (maneuverPhase === 'planning') return 'cancel-burn';
  if (selectedParticle !== null) return 'deselect';
  return 'toggle-pause';
}

/**
 * Which request a pause toggle should send, if any. The local pause flag
 * changes only on server messages — the toggle just asks.
 */
export function resolvePauseToggle(paused: boolean, playerSlot: number, pausedBy: number): 'pause' | 'resume' | null {
  if (!paused) return playerSlot > 0 ? 'pause' : null;
  return canResume(playerSlot, pausedBy) ? 'resume' : null;
}

export interface GameKeyDeps {
  getManeuverPhase(): ManeuverState['phase'];
  getSelectedParticle(): number | null;
  cancelBurn(): void;
  deselect(): void;
  togglePause(): void;
}

/**
 * Bind Escape/Space on window (capture phase, swallowing the events).
 * Space stays as a quick pause toggle. Returns a cleanup function.
 */
export function bindGameKeys(deps: GameKeyDeps): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      switch (resolveEscape(deps.getManeuverPhase(), deps.getSelectedParticle())) {
        case 'cancel-burn':
          deps.cancelBurn();
          break;
        case 'deselect':
          deps.deselect();
          break;
        case 'toggle-pause':
          deps.togglePause();
          break;
      }
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      event.stopImmediatePropagation();
      deps.togglePause();
    }
  };

  window.addEventListener('keydown', onKeyDown, { capture: true });
  return (): void => {
    window.removeEventListener('keydown', onKeyDown, { capture: true });
  };
}
