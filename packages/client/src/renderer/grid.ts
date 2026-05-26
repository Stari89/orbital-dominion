import { Graphics } from 'pixi.js';
import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS } from '../style/theme';

/**
 * Create the grid graphics object.
 */
export function createGrid(): Graphics {
  return new Graphics();
}

/**
 * Redraw rectangular grid based on camera state.
 * Adapts line spacing to zoom level for readability.
 */
export function updateGrid(
  grid: Graphics,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  grid.clear();

  // Determine spacing based on zoom level
  const pixelsPerUnit = camera.zoom;
  let spacing: number;
  if (pixelsPerUnit > 50) spacing = 5;
  else if (pixelsPerUnit > 20) spacing = 10;
  else if (pixelsPerUnit > 5) spacing = 25;
  else if (pixelsPerUnit > 1) spacing = 50;
  else spacing = 100;

  // Calculate visible world bounds
  const halfW = screenW / (2 * camera.zoom);
  const halfH = screenH / (2 * camera.zoom);
  const left = camera.x - halfW;
  const right = camera.x + halfW;
  const top = camera.y + halfH;
  const bottom = camera.y - halfH;

  // Snap to grid lines
  const startX = Math.floor(left / spacing) * spacing;
  const endX = Math.ceil(right / spacing) * spacing;
  const startY = Math.floor(bottom / spacing) * spacing;
  const endY = Math.ceil(top / spacing) * spacing;

  // Draw vertical lines
  for (let wx = startX; wx <= endX; wx += spacing) {
    const isBright = Math.abs(wx) % (spacing * 5) === 0;
    const color = isBright ? COLORS.gridBright : COLORS.grid;
    const alpha = isBright ? 0.5 : 0.25;

    const p1 = worldToScreen(camera, wx, bottom, screenW, screenH);
    const p2 = worldToScreen(camera, wx, top, screenW, screenH);
    grid.moveTo(p1.sx, p1.sy);
    grid.lineTo(p2.sx, p2.sy);
    grid.stroke({ color, alpha, width: 1 });
  }

  // Draw horizontal lines
  for (let wy = startY; wy <= endY; wy += spacing) {
    const isBright = Math.abs(wy) % (spacing * 5) === 0;
    const color = isBright ? COLORS.gridBright : COLORS.grid;
    const alpha = isBright ? 0.5 : 0.25;

    const p1 = worldToScreen(camera, left, wy, screenW, screenH);
    const p2 = worldToScreen(camera, right, wy, screenW, screenH);
    grid.moveTo(p1.sx, p1.sy);
    grid.lineTo(p2.sx, p2.sy);
    grid.stroke({ color, alpha, width: 1 });
  }
}
