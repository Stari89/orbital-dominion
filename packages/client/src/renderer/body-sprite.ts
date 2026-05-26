import { Container, Graphics, Text } from 'pixi.js';
import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS, FONTS } from '../style/theme';

export interface BodyVisual {
  container: Container;
  graphic: Graphics;
  label: Text;
  worldX: number;
  worldY: number;
  radius: number;
}

/**
 * Determine visual radius from mass (log scale, clamped).
 */
function massToRadius(mass: number): number {
  return Math.max(3, Math.min(30, Math.log10(mass + 1) * 6));
}

/**
 * Determine color from mass range.
 */
function massToColor(mass: number): number {
  if (mass >= 10000) return COLORS.star;
  if (mass >= 100) return COLORS.planet;
  return COLORS.moon;
}

/**
 * Create a visual representation for a celestial body.
 */
export function createBodyVisual(id: number, mass: number, name?: string): BodyVisual {
  const container = new Container();
  const graphic = new Graphics();
  const radius = massToRadius(mass);
  const color = massToColor(mass);

  graphic.circle(0, 0, radius);
  graphic.fill({ color, alpha: 0.9 });
  graphic.circle(0, 0, radius);
  graphic.stroke({ color, alpha: 0.4, width: 2 });

  const label = new Text({
    text: name ?? `B${id}`,
    style: {
      fontFamily: FONTS.mono,
      fontSize: FONTS.size,
      fill: COLORS.textDim,
    },
  });
  label.anchor.set(0.5, 0);
  label.y = radius + 4;

  container.addChild(graphic);
  container.addChild(label);

  return { container, graphic, label, worldX: 0, worldY: 0, radius };
}

/**
 * Update body visual position from world coordinates.
 */
export function updateBodyVisual(
  vis: BodyVisual,
  worldX: number,
  worldY: number,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  vis.worldX = worldX;
  vis.worldY = worldY;
  const pos = worldToScreen(camera, worldX, worldY, screenW, screenH);
  vis.container.x = pos.sx;
  vis.container.y = pos.sy;

  // Hide if off-screen (with margin)
  const margin = 50;
  vis.container.visible =
    pos.sx > -margin && pos.sx < screenW + margin &&
    pos.sy > -margin && pos.sy < screenH + margin;
}
