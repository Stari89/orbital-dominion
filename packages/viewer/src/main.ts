import { buildPanel } from './panel';
import { createStore } from './params-store';
import { createScene } from './scene';

async function boot(): Promise<void> {
  const host = document.getElementById('viewport')!;
  const panelHost = document.getElementById('panel')!;
  const scene = await createScene(host);
  const store = createStore('planet');

  const sync = (): void => { scene.setParams(store.params(), store.version()); };
  store.subscribe(sync);
  buildPanel(panelHost, store);
  sync();
}

void boot();
