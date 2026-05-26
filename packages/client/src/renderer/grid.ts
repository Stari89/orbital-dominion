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
 * Redraw polar grid (concentric circles + radial lines) based on camera state.
 * Adapts ring spacing to zoom level for readability.
 */
export function updateGrid(
  grid: Graphics,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  grid.clear();

  // Determine ring spacing based on zoom level
  // At high zoom, show fine rings; at low zoom, show coarse rings
  const pixelsPerUnit = camera.zoom;
  let spacing: number;
  if (pixelsPerUnit > 50) spacing = 5;
  else if (pixelsPerUnit > 20) spacing = 10;
  else if (pixelsPerUnit > 5) spacing = 25;
  else if (pixelsPerUnit > 1) spacing = 50;
  else spacing = 100;

  // Determine how many rings we need to cover the screen
  const maxScreenDist = Math.sqrt(screenW * screenW + screenH * screenH) / 2;
  const maxWorldDist = maxScreenDist / camera.zoom;
  const ringCount = Math.ceil(maxWorldDist / spacing) + 2;

  // Get center in screen coords
  const center = worldToScreen(camera, 0, 0, screenW, screenH);

  // Draw concentric circles
  for (let i = 1; i <= ringCount; i++) {
    const worldRadius = i * spacing;
    const screenRadius = worldRadius * camera.zoom;

    // Skip if entirely off-screen
    if (center.sx + screenRadius < 0 || center.sx - screenRadius > screenW) continue;
    if (center.sy + screenRadius < 0 || center.sy - screenRadius > screenH) continue;

    const isBright = i % 5 === 0;
    const color = isBright ? COLORS.gridBright : COLORS.grid;
    const alpha = isBright ? 0.6 : 0.3;

    grid.circle(center.sx, center.sy, screenRadius);
    grid.stroke({ color, alpha, width: 1 });
  }

  // Draw radial lines (every 45 degrees)
  const radialCount = 8;
  const outerRadius = (ringCount + 1) * spacing * camera.zoom;

  for (let i = 0; i < radialCount; i++) {
    const angle = (i * Math.PI * 2) / radialCount;
    const endX = center.sx + Math.cos(angle) * outerRadius;
    const endY = center.sy + Math.sin(angle) * outerRadius;

    grid.moveTo(center.sx, center.sy);
    grid.lineTo(endX, endY);
    grid.stroke({ color: COLORS.grid, alpha: 0.2, width: 1 });
  }
}
