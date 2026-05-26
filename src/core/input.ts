export interface InputState {
  mouse: { x: number; y: number; down: boolean };
  mousePressed: boolean;
  mouseReleased: boolean;
  keys: Set<string>;
  keysPressed: Set<string>;
  keysReleased: Set<string>;
}

export function createInputState(): InputState {
  return {
    mouse: { x: 0, y: 0, down: false },
    mousePressed: false,
    mouseReleased: false,
    keys: new Set(),
    keysPressed: new Set(),
    keysReleased: new Set(),
  };
}

export function bindInput(canvas: HTMLCanvasElement, state: InputState): () => void {
  const onMouseMove = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - rect.left;
    state.mouse.y = e.clientY - rect.top;
  };

  const onMouseDown = () => {
    state.mouse.down = true;
    state.mousePressed = true;
  };

  const onMouseUp = () => {
    state.mouse.down = false;
    state.mouseReleased = true;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!state.keys.has(e.code)) {
      state.keysPressed.add(e.code);
    }
    state.keys.add(e.code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    state.keys.delete(e.code);
    state.keysReleased.add(e.code);
  };

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return () => {
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}

export function flushInput(state: InputState): void {
  state.mousePressed = false;
  state.mouseReleased = false;
  state.keysPressed.clear();
  state.keysReleased.clear();
}
