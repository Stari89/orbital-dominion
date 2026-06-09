import { CanvasSource, Texture } from 'pixi.js';

import type { BodyKind, Vec3 } from './body-shading';
import { bodyTextureKey, cloudBucket, featuresForTier, lightBucket, renderBodyPixels } from './body-shading';
import { defaultParamsForPreset, type Preset } from './presets';

// Every BodyKind has a like-named preset that reproduces today's look.
const PRESET_FOR_KIND: Record<BodyKind, Preset> = {
  star: 'star',
  planet: 'planet',
  moon: 'moon',
  gasgiant: 'gasgiant',
  desert: 'desert',
  ice: 'ice',
};

interface Entry {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  source: CanvasSource;
  texture: Texture;
  lastKey: string;
}

/**
 * Caches one texture per (bodyId, tier). Re-rasterizes in place only when the
 * light/cloud bucket changes. Each entry owns its own canvas so cached textures
 * never alias each other.
 */
export class BodyTextureCache {
  private entries = new Map<string, Entry>();

  get(bodyId: number, kind: BodyKind, seed: number, tier: number, light: Vec3, cloudPhase: number): Texture {
    const ek = `${bodyId}:${tier}`;
    let e = this.entries.get(ek);
    if (!e) {
      const canvas = document.createElement('canvas');
      canvas.width = tier;
      canvas.height = tier;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('2D canvas context unavailable for body texture');
      const source = new CanvasSource({ resource: canvas });
      source.scaleMode = 'nearest';
      e = { canvas, ctx, source, texture: new Texture({ source }), lastKey: '' };
      this.entries.set(ek, e);
    }

    const key = bodyTextureKey(bodyId, tier, lightBucket(light), cloudBucket(cloudPhase));
    if (e.lastKey !== key) {
      const params = { ...defaultParamsForPreset(PRESET_FOR_KIND[kind]), seed, light };
      const pixels = renderBodyPixels({
        res: tier,
        params,
        features: featuresForTier(tier),
        cloudPhase,
      });
      // renderBodyPixels always allocates a plain ArrayBuffer-backed array; the cast
      // only bridges lib.dom's stricter generic on the ImageData constructor.
      e.ctx.putImageData(new ImageData(pixels as unknown as Uint8ClampedArray<ArrayBuffer>, tier, tier), 0, 0);
      e.source.update();
      e.lastKey = key;
    }
    return e.texture;
  }
}

const glowTextures = new Map<number, Texture>();

/** A soft radial-gradient glow texture for the given RGB color (smooth, cached). */
export function getGlowTexture(color: number): Texture {
  const hit = glowTextures.get(color);
  if (hit) return hit;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const r = size / 2;
  const cr = (color >> 16) & 255,
    cg = (color >> 8) & 255,
    cb = color & 255;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${cr},${cg},${cb},0.55)`);
  g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new Texture({ source: new CanvasSource({ resource: canvas }) });
  glowTextures.set(color, texture);
  return texture;
}
