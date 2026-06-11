import { checkboxRow, group, rangeRow } from './controls';
import { buildPanel } from './panel';
import { createStore } from './params-store';
import { createScene } from './scene';

async function boot(): Promise<void> {
  const host = document.getElementById('viewport')!;
  const panelHost = document.getElementById('panel')!;
  const scene = await createScene(host);
  const store = createStore('terrestrial', 'earthlike');

  const sync = (): void => {
    scene.setParams(store.params(), store.version());
  };
  store.subscribe(sync);
  buildPanel(panelHost, store);

  // Persistent view controls (not part of the per-preset rebuild).
  const view = group('View');
  view.append(
    rangeRow('zoom', 6, 1, 20, 0.5, (v) => {
      scene.setZoom(v);
    }),
  );
  view.append(
    checkboxRow('animate clouds', true, (on) => {
      scene.setAutoRotate(on);
    }),
  );
  panelHost.append(view);

  sync();
}

void boot();
