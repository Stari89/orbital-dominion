import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Track the resources handed out so we can assert on destroy() calls. The real
// Pixi classes need a WebGL context we don't have under the node test env, so we
// mock pixi.js with lightweight stand-ins that record destroy() invocations.
const destroyedTextures: boolean[] = [];
const destroyedSources: number[] = [];

vi.mock('pixi.js', () => {
  class CanvasSource {
    scaleMode = 'linear';
    update = vi.fn();
    destroy = vi.fn(() => {
      destroyedSources.push(1);
    });
    constructor(_opts: unknown) {}
  }
  class Texture {
    source: CanvasSource;
    destroy = vi.fn((_destroyBase?: boolean) => {
      destroyedTextures.push(_destroyBase === true);
    });
    constructor(opts: { source: CanvasSource }) {
      this.source = opts.source;
    }
  }
  return { CanvasSource, Texture };
});

import { defaultParamsForPreset } from '../src/presets';

// Minimal canvas/document/ImageData stubs so BodyTextureCache can run headless.
function installDomStubs(): () => void {
  const g = globalThis as unknown as {
    document?: unknown;
    ImageData?: unknown;
  };
  const hadDocument = 'document' in g;
  const hadImageData = 'ImageData' in g;
  const prevDocument = g.document;
  const prevImageData = g.ImageData;

  g.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ putImageData: () => {} }),
    }),
  };
  g.ImageData = class {
    constructor(
      public data: unknown,
      public width: number,
      public height: number,
    ) {}
  };

  return () => {
    if (hadDocument) g.document = prevDocument;
    else delete g.document;
    if (hadImageData) g.ImageData = prevImageData;
    else delete g.ImageData;
  };
}

describe('BodyTextureCache LRU eviction', () => {
  let restore: () => void;

  beforeEach(() => {
    destroyedTextures.length = 0;
    destroyedSources.length = 0;
    restore = installDomStubs();
  });

  afterEach(() => {
    restore();
    vi.resetModules();
  });

  it('evicts and destroys GPU resources beyond MAX_ENTRIES', async () => {
    // Import after mocks + DOM stubs are in place.
    const { BodyTextureCache } = await import('../src/body-texture');
    const cache = new BodyTextureCache();
    const params = defaultParamsForPreset('planet');

    const N = 70;
    for (let id = 0; id < N; id++) {
      cache.get(id, { ...params, seed: id }, 64, 0, 1);
    }

    // Map is bounded to MAX_ENTRIES (64).
    expect(cache.size()).toBeLessThanOrEqual(64);
    expect(cache.size()).toBe(64);

    // 70 distinct bodies, cap 64 => 6 evictions, each destroying texture + source.
    expect(destroyedTextures.length).toBe(N - 64);
    expect(destroyedSources.length).toBe(N - 64);
    // Texture.destroy(true) is used so the underlying source/base is freed too.
    expect(destroyedTextures.every((destroyBase) => destroyBase === true)).toBe(true);
  });

  it('does not evict when re-requesting existing keys (LRU recency)', async () => {
    const { BodyTextureCache } = await import('../src/body-texture');
    const cache = new BodyTextureCache();
    const params = defaultParamsForPreset('planet');

    // Fill exactly to the cap.
    for (let id = 0; id < 64; id++) {
      cache.get(id, { ...params, seed: id }, 64, 0, 1);
    }
    expect(cache.size()).toBe(64);
    expect(destroyedTextures.length).toBe(0);

    // Touch id 0 so it becomes most-recently-used, then insert a new id.
    cache.get(0, { ...params, seed: 0 }, 64, 0, 1);
    cache.get(100, { ...params, seed: 100 }, 64, 0, 1);

    // Exactly one eviction, and id 0 (recently touched) must still be present.
    expect(destroyedTextures.length).toBe(1);
    expect(cache.size()).toBe(64);
    // id 0 still cached => requesting it again must not trigger another eviction.
    cache.get(0, { ...params, seed: 0 }, 64, 0, 1);
    expect(destroyedTextures.length).toBe(1);
  });
});
