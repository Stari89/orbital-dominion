/**
 * Pause-menu permission and text helpers. Pure functions, kept separate from
 * the DOM below so they can be unit-tested in a node environment.
 *
 * `pausedBy`: 1/2 = the pausing player's slot; 0 = ownership released (the
 * pauser disconnected while paused — any player may resume).
 */
export function canResume(localSlot: number, pausedBy: number): boolean {
  return localSlot > 0 && (pausedBy === 0 || pausedBy === localSlot);
}

export function pauseInfoText(pausedBy: number): string {
  return pausedBy === 0 ? 'Pause released — any player may resume' : `Paused by Player ${pausedBy}`;
}

export function resumeHint(localSlot: number, pausedBy: number): string | null {
  if (canResume(localSlot, pausedBy)) return null;
  if (localSlot === 0) return 'Spectators cannot resume';
  return `Only Player ${pausedBy} can resume`;
}

export interface PauseMenuState {
  paused: boolean;
  pausedBy: number;
  /** 1 or 2 for players, 0 for spectator. */
  localSlot: number;
  tick: number;
  time: number;
}

export interface PauseMenuHandlers {
  onResume: () => void;
  onQuit: () => void;
}

const OVERLAY_STYLE = `
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: none;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  font-family: "Courier New", "Lucida Console", monospace;
  font-size: 12px;
  color: #33ff33;
  z-index: 10;
`;

const PANEL_STYLE = `
  background: rgba(10, 10, 10, 0.9);
  border: 1px solid #1a3a1a;
  padding: 24px 48px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const BUTTON_STYLE = `
  background: rgba(10, 30, 10, 0.9);
  border: 1px solid #33ff33;
  color: #33ff33;
  font-family: inherit;
  font-size: 12px;
  padding: 6px 16px;
  cursor: pointer;
`;

/**
 * Create the pause-menu overlay and append it to document.body.
 * Hidden until updatePauseMenu is called with paused: true. The overlay
 * intercepts pointer events while visible, blocking canvas input.
 */
export function createPauseMenu(handlers: PauseMenuHandlers): HTMLElement {
  const root = document.createElement('div');
  root.style.cssText = OVERLAY_STYLE;
  root.innerHTML = `
    <div style="${PANEL_STYLE}">
      <div style="font-size: 18px; letter-spacing: 4px; margin-bottom: 8px;">⏸ PAUSED</div>
      <div id="pause-info"></div>
      <div id="pause-stats" style="color: #1f9f1f; margin-bottom: 12px;"></div>
      <button id="pause-resume" style="${BUTTON_STYLE}">RESUME</button>
      <div id="pause-hint" style="font-size: 10px; color: #1f9f1f;"></div>
      <button id="pause-settings" style="${BUTTON_STYLE} opacity: 0.4; cursor: default;" disabled>SETTINGS</button>
      <button id="pause-quit" style="${BUTTON_STYLE}">QUIT</button>
    </div>
  `;
  root.querySelector<HTMLButtonElement>('#pause-resume')!.addEventListener('click', handlers.onResume);
  root.querySelector<HTMLButtonElement>('#pause-quit')!.addEventListener('click', handlers.onQuit);
  document.body.appendChild(root);
  return root;
}

export function updatePauseMenu(root: HTMLElement, state: PauseMenuState): void {
  root.style.display = state.paused ? 'flex' : 'none';
  if (!state.paused) return;

  root.querySelector<HTMLElement>('#pause-info')!.textContent = pauseInfoText(state.pausedBy);
  const you = state.localSlot > 0 ? `PLAYER ${state.localSlot}` : 'SPECTATOR';
  root.querySelector<HTMLElement>('#pause-stats')!.textContent =
    `TICK ${state.tick} | T: ${state.time.toFixed(1)}s | YOU: ${you}`;

  const allowed = canResume(state.localSlot, state.pausedBy);
  const resumeBtn = root.querySelector<HTMLButtonElement>('#pause-resume')!;
  resumeBtn.disabled = !allowed;
  resumeBtn.style.opacity = allowed ? '1' : '0.4';
  resumeBtn.style.cursor = allowed ? 'pointer' : 'default';
  root.querySelector<HTMLElement>('#pause-hint')!.textContent = resumeHint(state.localSlot, state.pausedBy) ?? '';
}
