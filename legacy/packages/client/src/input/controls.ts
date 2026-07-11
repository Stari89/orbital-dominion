import type { Camera } from '@orbital-dominion/render';
import { panCamera, zoomCamera } from '@orbital-dominion/render';

export interface InputState {
  isDragging: boolean;
  lastMouseX: number;
  lastMouseY: number;
  selectedParticle: number | null;
  paused: boolean;
}

export function createInputState(): InputState {
  return {
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    selectedParticle: null,
    paused: false,
  };
}

/**
 * Bind mouse/keyboard event handlers to the canvas.
 * Returns a cleanup function that removes all listeners.
 */
export function bindInputHandlers(
  canvas: HTMLCanvasElement,
  camera: Camera,
  inputState: InputState,
  getScreenSize: () => { w: number; h: number },
): () => void {
  const onMouseDown = (e: MouseEvent): void => {
    // Middle mouse or right-click starts drag
    if (e.button === 1 || e.button === 2) {
      inputState.isDragging = true;
      inputState.lastMouseX = e.clientX;
      inputState.lastMouseY = e.clientY;
      e.preventDefault();
    }
  };

  const onMouseMove = (e: MouseEvent): void => {
    if (inputState.isDragging) {
      const dx = e.clientX - inputState.lastMouseX;
      const dy = e.clientY - inputState.lastMouseY;
      panCamera(camera, dx, dy);
      inputState.lastMouseX = e.clientX;
      inputState.lastMouseY = e.clientY;
    }
  };

  const onMouseUp = (e: MouseEvent): void => {
    if (e.button === 1 || e.button === 2) {
      inputState.isDragging = false;
    }
  };

  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const { w, h } = getScreenSize();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    zoomCamera(camera, factor, e.clientX, e.clientY, w, h);
  };

  const onContextMenu = (e: MouseEvent): void => {
    e.preventDefault(); // prevent right-click menu
  };

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);

  // Cleanup function
  return (): void => {
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContextMenu);
  };
}
