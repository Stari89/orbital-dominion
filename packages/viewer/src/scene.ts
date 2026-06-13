import type { BodyParams } from '@orbital-dominion/render';
import { BodyTextureCache, selectTier } from '@orbital-dominion/render';
import { Application, Container, Sprite, Ticker } from 'pixi.js';

export interface Scene {
  app: Application;
  setParams: (p: BodyParams, version: number) => void;
  setZoom: (z: number) => void;
  setAutoRotate: (on: boolean) => void;
}

export async function createScene(host: HTMLElement): Promise<Scene> {
  const app = new Application();
  await app.init({ resizeTo: host, backgroundColor: 0x0a0a0a, antialias: false });
  host.appendChild(app.canvas);

  const container = new Container();
  app.stage.addChild(container);
  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  container.addChild(sprite);

  const cache = new BodyTextureCache();
  let params: BodyParams | null = null;
  let version = 0;
  let zoom = 6;
  let cloudPhase = 0;
  let autoRotate = true;

  const center = (): void => {
    container.x = app.renderer.width / 2;
    container.y = app.renderer.height / 2;
  };

  app.ticker.add((ticker: Ticker) => {
    if (!params) return;
    center();
    if (autoRotate) cloudPhase += ticker.deltaMS / 1000;
    const diameter = 2 * params.radius * zoom;
    const tier = selectTier(diameter, 'planet'); // viewer uses the larger cap for all bodies
    if (tier === 0) {
      sprite.visible = false;
      return;
    }
    sprite.visible = true;
    // Only terrestrial bodies with clouds enabled actually animate with cloudPhase;
    // feeding cloudPhase to the cache for other kinds would force a wasted re-raster
    // every frame. Use 0 for those so the cache key stays stable.
    const animatesClouds = params.kind === 'terrestrial' && params.clouds;
    const effectivePhase = animatesClouds ? cloudPhase : 0;
    sprite.texture = cache.get(params.seed, params, tier, effectivePhase, version);
    sprite.width = diameter;
    sprite.height = diameter;
  });

  return {
    app,
    setParams: (p, v) => {
      params = p;
      version = v;
    },
    setZoom: (z) => {
      zoom = z;
    },
    setAutoRotate: (on) => {
      autoRotate = on;
    },
  };
}
