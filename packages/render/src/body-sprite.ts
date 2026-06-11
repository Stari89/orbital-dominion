import { Container, Graphics, Sprite, Text } from 'pixi.js';

import type { BodyParams } from './body-params';
import type { BodyKind } from './body-shading';
import { lightDirection, selectTier } from './body-shading';
import { BodyTextureCache, getGlowTexture } from './body-texture';
import type { Camera } from './camera';
import { worldToScreen } from './camera';
import { COLORS, FONTS } from './style/theme';

export interface BodyVisual {
  container: Container;
  glow: Sprite;
  sprite: Sprite;
  blip: Graphics;
  label: Text;
  worldX: number;
  worldY: number;
  seed: number; // == body id; seeds the surface
  kind: BodyKind;
  worldRadius: number;
  params: BodyParams;
  paramsVersion: number;
}

const cache = new BodyTextureCache();

function kindColor(kind: BodyKind): number {
  switch (kind) {
    case 'star':
      return COLORS.star;
    case 'planet':
      return COLORS.planet;
    case 'gasgiant':
      return 0xd9b87a;
    case 'desert':
      return 0xb5663a;
    case 'ice':
      return 0xb9c2c8;
    default:
      return COLORS.moon; // moon
  }
}

/** Create a visual for a celestial body. The texture is assigned on first update. */
export function createBodyVisual(
  id: number,
  kind: BodyKind,
  radius: number,
  params: BodyParams,
  name?: string,
): BodyVisual {
  const container = new Container();
  const color = kindColor(kind);

  const glow = new Sprite(getGlowTexture(color));
  glow.anchor.set(0.5);
  glow.alpha = 0.5;
  glow.visible = false;

  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  sprite.visible = false;

  const blip = new Graphics();
  blip.circle(0, 0, 3).fill({ color });
  blip.visible = false;

  const label = new Text({
    text: name ?? `B${id}`,
    style: { fontFamily: FONTS.mono, fontSize: FONTS.size, fill: COLORS.textDim },
  });
  label.anchor.set(0.5, 0);

  container.addChild(glow, sprite, blip, label);

  return {
    container,
    glow,
    sprite,
    blip,
    label,
    worldX: 0,
    worldY: 0,
    seed: id,
    kind,
    worldRadius: radius,
    params,
    paramsVersion: 0,
  };
}

/**
 * Update a body's position and level-of-detail.
 * @param starX/@param starY world position of the dominant star (light source).
 */
export function updateBodyVisual(
  vis: BodyVisual,
  worldX: number,
  worldY: number,
  starX: number,
  starY: number,
  camera: Camera,
  screenW: number,
  screenH: number,
): void {
  vis.worldX = worldX;
  vis.worldY = worldY;
  const pos = worldToScreen(camera, worldX, worldY, screenW, screenH);
  vis.container.x = pos.sx;
  vis.container.y = pos.sy;

  const margin = 50;
  vis.container.visible =
    pos.sx > -margin && pos.sx < screenW + margin && pos.sy > -margin && pos.sy < screenH + margin;

  const diameter = 2 * vis.worldRadius * camera.zoom;
  const tier = selectTier(diameter, vis.kind);

  if (tier === 0) {
    vis.blip.visible = true;
    vis.sprite.visible = false;
    vis.glow.visible = false;
    vis.label.y = 6;
    return;
  }

  const params =
    vis.params.kind === 'star' ? vis.params : { ...vis.params, light: lightDirection(starX, starY, worldX, worldY) };
  vis.sprite.texture = cache.get(vis.seed, params, tier, 0, vis.paramsVersion);
  vis.sprite.width = diameter;
  vis.sprite.height = diameter;
  vis.sprite.visible = true;

  vis.glow.width = diameter * 1.9;
  vis.glow.height = diameter * 1.9;
  vis.glow.visible = true;

  vis.blip.visible = false;
  vis.label.y = diameter / 2 + 4;
}
