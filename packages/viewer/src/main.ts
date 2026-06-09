import { defaultParamsForPreset } from '@the-game/render';

import { createScene } from './scene';

async function boot(): Promise<void> {
  const host = document.getElementById('viewport')!;
  const scene = await createScene(host);
  scene.setParams(defaultParamsForPreset('planet'), 1);
}

void boot();
