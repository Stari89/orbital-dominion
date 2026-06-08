export interface Camera {
  x: number; // center of view in world coords
  y: number;
  zoom: number; // pixels per world unit
  minZoom: number;
  maxZoom: number;
}

export function createCamera(): Camera {
  return {
    x: 0,
    y: 0,
    zoom: 5,
    minZoom: 0.1,
    maxZoom: 200,
  };
}

/**
 * Convert world coordinates to screen coordinates.
 * Screen origin is top-left, Y increases downward.
 * World Y increases upward (standard math convention).
 */
export function worldToScreen(
  cam: Camera,
  wx: number,
  wy: number,
  screenW: number,
  screenH: number,
): { sx: number; sy: number } {
  return {
    sx: (wx - cam.x) * cam.zoom + screenW / 2,
    sy: -(wy - cam.y) * cam.zoom + screenH / 2,
  };
}

/**
 * Convert screen coordinates to world coordinates.
 */
export function screenToWorld(
  cam: Camera,
  sx: number,
  sy: number,
  screenW: number,
  screenH: number,
): { wx: number; wy: number } {
  return {
    wx: (sx - screenW / 2) / cam.zoom + cam.x,
    wy: -(sy - screenH / 2) / cam.zoom + cam.y,
  };
}

/**
 * Pan camera by screen-space delta (e.g., from mouse drag).
 */
export function panCamera(cam: Camera, dxScreen: number, dyScreen: number): void {
  cam.x -= dxScreen / cam.zoom;
  cam.y += dyScreen / cam.zoom;
}

/**
 * Zoom camera by factor, pivoting around a screen-space point.
 * factor > 1 = zoom in, factor < 1 = zoom out.
 */
export function zoomCamera(
  cam: Camera,
  factor: number,
  pivotSx: number,
  pivotSy: number,
  screenW: number,
  screenH: number,
): void {
  // Get world position under pivot before zoom
  const before = screenToWorld(cam, pivotSx, pivotSy, screenW, screenH);

  // Apply zoom
  cam.zoom = Math.max(cam.minZoom, Math.min(cam.maxZoom, cam.zoom * factor));

  // Get world position under pivot after zoom
  const after = screenToWorld(cam, pivotSx, pivotSy, screenW, screenH);

  // Adjust camera to keep pivot point stable
  cam.x -= after.wx - before.wx;
  cam.y -= after.wy - before.wy;
}
