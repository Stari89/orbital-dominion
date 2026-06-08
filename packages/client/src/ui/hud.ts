export interface HudState {
  time: number;
  paused: boolean;
  selectedId: number | null;
  selectedFuel: number | null;
  selectedMaxFuel: number | null;
  fps: number;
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
  const timeEl = root.querySelector('#hud-time') as HTMLElement;
  const fpsEl = root.querySelector('#hud-fps') as HTMLElement;
  const pauseEl = root.querySelector('#hud-pause') as HTMLElement;
  const selectedEl = root.querySelector('#hud-selected') as HTMLElement;

  timeEl.textContent = `T: ${state.time.toFixed(1)}s`;
  fpsEl.textContent = `${state.fps} FPS`;

  pauseEl.style.display = state.paused ? 'block' : 'none';

  if (state.selectedId !== null) {
    selectedEl.style.display = 'block';
    const fuelStr =
      state.selectedFuel !== null && state.selectedMaxFuel !== null
        ? ` | Fuel: ${state.selectedFuel.toFixed(1)}/${state.selectedMaxFuel.toFixed(0)}`
        : '';
    selectedEl.textContent = `Unit #${state.selectedId}${fuelStr}`;
  } else {
    selectedEl.style.display = 'none';
  }
}
