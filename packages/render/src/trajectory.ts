import { Graphics } from 'pixi.js';

import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS } from './style/theme';

export type TrajectoryStyle = 'planned' | 'ballistic';

export interface TrajectoryVisual {
  gfx: Graphics;
}

export function createTrajectoryVisual(): TrajectoryVisual {
  return { gfx: new Graphics() };
}

/**
 * Draw a predicted path (interleaved world x,y pairs, `count` points) as a
 * screen-space polyline. Redrawn every frame, like the grid.
 */
export function updateTrajectoryVisual(
  vis: TrajectoryVisual,
  points: Float64Array,
  count: number,
  camera: Camera,
  screenW: number,
  screenH: number,
  style: TrajectoryStyle,
): void {
  const g = vis.gfx;
  g.clear();
  if (count < 2) return;

  const color = style === 'planned' ? COLORS.selection : COLORS.textDim;
  const alpha = style === 'planned' ? 0.9 : 0.35;

  const first = worldToScreen(camera, points[0]!, points[1]!, screenW, screenH);
  g.moveTo(first.sx, first.sy);
  for (let i = 1; i < count; i++) {
    const p = worldToScreen(camera, points[i * 2]!, points[i * 2 + 1]!, screenW, screenH);
    g.lineTo(p.sx, p.sy);
  }
  g.stroke({ color, alpha, width: 1 });
}

/** Draw the burn-drag arrow from the ship to the current drag point. */
export function updateBurnArrow(
  vis: TrajectoryVisual,
  fromWx: number,
  fromWy: number,
  toWx: number,
  toWy: number,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  const g = vis.gfx;
  g.clear();
  const a = worldToScreen(camera, fromWx, fromWy, screenW, screenH);
  const b = worldToScreen(camera, toWx, toWy, screenW, screenH);
  const dx = b.sx - a.sx;
  const dy = b.sy - a.sy;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 2) return;

  g.moveTo(a.sx, a.sy);
  g.lineTo(b.sx, b.sy);

  // Arrowhead: two strokes angled 30° back from the tip.
  const ux = dx / len;
  const uy = dy / len;
  const size = 8;
  g.moveTo(b.sx, b.sy);
  g.lineTo(b.sx - size * (ux * 0.866 - uy * 0.5), b.sy - size * (uy * 0.866 + ux * 0.5));
  g.moveTo(b.sx, b.sy);
  g.lineTo(b.sx - size * (ux * 0.866 + uy * 0.5), b.sy - size * (uy * 0.866 - ux * 0.5));
  g.stroke({ color: COLORS.selection, alpha: 0.9, width: 1.5 });
}

export function clearTrajectoryVisual(vis: TrajectoryVisual): void {
  vis.gfx.clear();
}
