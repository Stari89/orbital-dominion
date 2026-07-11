import { Container, Graphics } from 'pixi.js';

import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS } from './style/theme';

const TRAIL_LENGTH = 30;

export interface ParticleVisual {
  container: Container;
  dot: Graphics;
  trail: Graphics;
  positions: { x: number; y: number }[];
  trailHead: number;
  selected: boolean;
}

/**
 * Create visual for a particle (ship/satellite).
 */
export function createParticleVisual(_id: number): ParticleVisual {
  const container = new Container();
  const trail = new Graphics();
  const dot = new Graphics();

  dot.circle(0, 0, 3);
  dot.fill({ color: COLORS.particle, alpha: 1 });

  container.addChild(trail);
  container.addChild(dot);

  return {
    container,
    dot,
    trail,
    positions: [],
    trailHead: 0,
    selected: false,
  };
}

/**
 * Update particle visual: move dot, record position, draw trail.
 * Pass `isBase = true` to render a square outline with no motion trail.
 */
export function updateParticleVisual(
  vis: ParticleVisual,
  worldX: number,
  worldY: number,
  active: boolean,
  camera: Camera,
  screenW: number,
  screenH: number,
  isBase = false,
): void {
  if (!active) {
    vis.container.visible = false;
    return;
  }
  vis.container.visible = true;

  const pos = worldToScreen(camera, worldX, worldY, screenW, screenH);
  vis.dot.x = pos.sx;
  vis.dot.y = pos.sy;

  vis.dot.clear();
  if (isBase) {
    const s = 5;
    vis.dot.rect(-s, -s, s * 2, s * 2);
    vis.dot.fill({ color: COLORS.particle, alpha: 0.2 });
    vis.dot.rect(-s, -s, s * 2, s * 2);
    vis.dot.stroke({ color: COLORS.particle, alpha: 1, width: 1.5 });
  } else {
    vis.dot.circle(0, 0, 3);
    vis.dot.fill({ color: COLORS.particle, alpha: 1 });
  }
  if (vis.selected) {
    vis.dot.circle(0, 0, isBase ? 9 : 6);
    vis.dot.stroke({ color: COLORS.selection, alpha: 0.8, width: 1.5 });
  }

  // Bases don't draw a motion trail (they ride their body's orbit).
  if (isBase) {
    vis.trail.clear();
    return;
  }

  // Record world position in ring buffer
  if (vis.positions.length < TRAIL_LENGTH) {
    vis.positions.push({ x: worldX, y: worldY });
  } else {
    vis.positions[vis.trailHead] = { x: worldX, y: worldY };
  }
  vis.trailHead = (vis.trailHead + 1) % TRAIL_LENGTH;

  // Draw trail
  vis.trail.clear();
  const count = Math.min(vis.positions.length, TRAIL_LENGTH);
  if (count < 2) return;

  for (let i = 1; i < count; i++) {
    const idx = (vis.trailHead - count + i + TRAIL_LENGTH) % TRAIL_LENGTH;
    const prevIdx = (idx - 1 + TRAIL_LENGTH) % TRAIL_LENGTH;
    const curr = vis.positions[idx]!;
    const prev = vis.positions[prevIdx]!;
    const alpha = (i / count) * 0.6;
    const p1 = worldToScreen(camera, prev.x, prev.y, screenW, screenH);
    const p2 = worldToScreen(camera, curr.x, curr.y, screenW, screenH);
    vis.trail.moveTo(p1.sx, p1.sy);
    vis.trail.lineTo(p2.sx, p2.sy);
    vis.trail.stroke({ color: COLORS.particleTrail, alpha, width: 1 });
  }
}

/**
 * Set selection state on a particle visual.
 */
export function setParticleSelected(vis: ParticleVisual, selected: boolean): void {
  vis.selected = selected;
}
