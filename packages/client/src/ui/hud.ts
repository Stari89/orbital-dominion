export interface HudState {
  time: number;
  paused: boolean;
  fps: number;
  /** 1 or 2 for players, 0 for spectator/not joined. */
  playerSlot: number;
  selectedId: number | null;
  selectedOwner: 'yours' | 'enemy' | 'neutral' | null;
  selectedHp: number | null;
  selectedMaxHp: number | null;
  /** Remaining delta-v budget (fuel or energy). */
  selectedBudget: number | null;
  /** Present while a burn drag is in progress. */
  planning: { dv: number; budgetAfter: number } | null;
}

const STYLE = `
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  font-family: "Courier New", "Lucida Console", monospace;
  font-size: 12px;
  color: #33ff33;
`;

const BOX_STYLE = `
  background: rgba(10, 10, 10, 0.7);
  padding: 4px 8px;
  border: 1px solid #1a3a1a;
`;

/**
 * Create the HUD root element and append to document body.
 */
export function createHud(): HTMLElement {
  const root = document.createElement('div');
  root.style.cssText = STYLE;
  root.innerHTML = `
    <div id="hud-time" style="${BOX_STYLE} position: absolute; top: 8px; left: 8px;"></div>
    <div id="hud-player" style="${BOX_STYLE} position: absolute; top: 34px; left: 8px;"></div>
    <div id="hud-fps" style="${BOX_STYLE} position: absolute; top: 8px; right: 8px;"></div>
    <div id="hud-pause" style="${BOX_STYLE} position: absolute; top: 8px; left: 50%; transform: translateX(-50%); display: none;">⏸ PAUSED</div>
    <div id="hud-selected" style="${BOX_STYLE} position: absolute; bottom: 8px; left: 8px; display: none;"></div>
  `;
  document.body.appendChild(root);
  return root;
}

/**
 * Update HUD display from current state.
 */
export function updateHud(root: HTMLElement, state: HudState): void {
  const timeEl = root.querySelector<HTMLElement>('#hud-time')!;
  const fpsEl = root.querySelector<HTMLElement>('#hud-fps')!;
  const pauseEl = root.querySelector<HTMLElement>('#hud-pause')!;
  const playerEl = root.querySelector<HTMLElement>('#hud-player')!;
  const selectedEl = root.querySelector<HTMLElement>('#hud-selected')!;

  timeEl.textContent = `T: ${state.time.toFixed(1)}s`;
  fpsEl.textContent = `${state.fps} FPS`;
  playerEl.textContent = state.playerSlot > 0 ? `YOU ARE: PLAYER ${state.playerSlot}` : 'SPECTATOR';

  pauseEl.style.display = state.paused ? 'block' : 'none';

  if (state.selectedId !== null) {
    selectedEl.style.display = 'block';
    const owner = state.selectedOwner !== null ? ` [${state.selectedOwner.toUpperCase()}]` : '';
    const hp =
      state.selectedHp !== null && state.selectedMaxHp !== null
        ? ` | HP ${state.selectedHp.toFixed(0)}/${state.selectedMaxHp.toFixed(0)}`
        : '';
    const budget = state.selectedBudget !== null ? ` | Δv ${state.selectedBudget.toFixed(1)}` : '';
    const plan = state.planning
      ? ` | ΔV ${state.planning.dv.toFixed(1)} → ${state.planning.budgetAfter.toFixed(1)} after`
      : '';
    selectedEl.textContent = `Unit #${state.selectedId}${owner}${hp}${budget}${plan}`;
  } else {
    selectedEl.style.display = 'none';
  }
}
