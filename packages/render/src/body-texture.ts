import { CanvasSource, Texture } from 'pixi.js';

import type { BodyParams } from './body-params';
import { bodyTextureKey, cloudBucket, featuresForTier, lightBucket, renderBodyPixels } from './body-shading';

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
 *
 * Bounded by an LRU of {@link BodyTextureCache.MAX_ENTRIES}: each `get` marks its
 * entry most-recently-used, and creating a new entry beyond the cap evicts (and
 * GPU-destroys) the least-recently-used one. The real game uses far fewer entries
 * (~one per body per active tier), so the cap never evicts a live game body; it
 * only bounds tools like the viewer that drive many distinct bodyId/tier combos.
 */
export class BodyTextureCache {
  private static readonly MAX_ENTRIES = 64;

  private entries = new Map<string, Entry>();

  /** Number of cached entries — exposed for tests/diagnostics. */
  size(): number {
    return this.entries.size;
  }

  get(bodyId: number, params: BodyParams, tier: number, cloudPhase: number, paramsVersion: number): Texture {
    const ek = `${bodyId}:${tier}`;
    let e = this.entries.get(ek);
    if (e) {
      // Mark most-recently-used: re-insert moves the key to the end of iteration order.
      this.entries.delete(ek);
      this.entries.set(ek, e);
    } else {
      // Evict the least-recently-used entry (first key) before inserting, so size stays ≤ cap.
      if (this.entries.size >= BodyTextureCache.MAX_ENTRIES) {
        const lruKey = this.entries.keys().next().value;
        if (lruKey !== undefined) {
          const evicted = this.entries.get(lruKey)!;
          this.entries.delete(lruKey);
          evicted.texture.destroy(true);
          evicted.source.destroy();
        }
      }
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

    // Stars carry no `light` in the params model (it never affects their rendering),
    // so bucket them at a fixed 0; every sunlit kind keys off its light direction.
    const lb = params.kind === 'star' ? 0 : lightBucket(params.light);
    const key = `${bodyTextureKey(bodyId, tier, lb, cloudBucket(cloudPhase))}:${paramsVersion}`;
    if (e.lastKey !== key) {
      const pixels = renderBodyPixels({ res: tier, params, features: featuresForTier(tier), cloudPhase });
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
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable for glow texture');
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
