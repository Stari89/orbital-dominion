import type { BodyParams } from '@the-game/render';
import { type Preset, PRESETS } from '@the-game/render';

import { checkboxRow, group, rampRow, rangeRow } from './controls';
import type { Store } from './params-store';

export function buildPanel(host: HTMLElement, store: Store): void {
  host.replaceChildren();

  // Preset picker — built once, persists across rebuilds.
  const presetSel = document.createElement('select');
  for (const p of PRESETS) {
    const o = document.createElement('option');
    o.value = p;
    o.textContent = p;
    if (p === store.preset()) o.selected = true;
    presetSel.append(o);
  }
  presetSel.addEventListener('change', () => {
    const v = presetSel.value;
    if ((PRESETS as string[]).includes(v)) store.selectPreset(v as Preset);
  });
  host.append(presetSel);

  // Groups container — rebuilt only when the preset changes.
  const groupsHost = document.createElement('div');
  host.append(groupsHost);

  const rebuildGroups = (): void => {
    groupsHost.replaceChildren();
    const p = store.params();

    const geo = group('Geometry');
    geo.append(
      rangeRow('radius', p.radius, 2, 40, 1, (v) => {
        store.set((q) => ({ ...q, radius: v }));
      }),
    );
    geo.append(
      rangeRow('seed', p.seed, 0, 64, 1, (v) => {
        store.set((q) => ({ ...q, seed: v }));
      }),
    );
    groupsHost.append(geo);

    const lit = group('Lighting');
    const ang = Math.atan2(p.light.y, p.light.x);
    lit.append(
      rangeRow('light angle', ang, -Math.PI, Math.PI, 0.01, (a) => {
        store.set((q) => {
          const z = q.light.z;
          const xy = Math.sqrt(Math.max(0, 1 - z * z));
          return { ...q, light: { x: Math.cos(a) * xy, y: Math.sin(a) * xy, z } };
        });
      }),
    );
    lit.append(
      rangeRow('terminator', p.shading.terminatorWidth, 0.02, 0.6, 0.01, (v) => {
        store.set((q) => ({ ...q, shading: { ...q.shading, terminatorWidth: v } }));
      }),
    );
    lit.append(
      rangeRow('bands', p.shading.shadeBands, 2, 8, 1, (v) => {
        store.set((q) => ({ ...q, shading: { ...q.shading, shadeBands: v } }));
      }),
    );
    lit.append(
      rangeRow('ambient', p.shading.ambient, 0, 1, 0.05, (v) => {
        store.set((q) => ({ ...q, shading: { ...q.shading, ambient: v } }));
      }),
    );
    groupsHost.append(lit);

    appendSurface(groupsHost, p, store);
    appendColors(groupsHost, p, store);
  };

  let lastPreset = store.preset();
  store.subscribe(() => {
    if (store.preset() !== lastPreset) {
      lastPreset = store.preset();
      // keep the dropdown in sync if the preset changed programmatically
      presetSel.value = store.preset();
      rebuildGroups();
    }
  });

  rebuildGroups();
}

function appendColors(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Colors');
  if (p.kind === 'terrestrial') {
    g.append(
      rampRow('land', p.landRamp, (r) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, landRamp: r } : q));
      }),
    );
    g.append(
      rampRow('ocean', p.oceanRamp, (r) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, oceanRamp: r } : q));
      }),
    );
  } else if (p.kind === 'rocky') {
    g.append(
      rampRow('ramp', p.ramp, (r) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, ramp: r } : q));
      }),
    );
  } else if (p.kind === 'gasgiant') {
    g.append(
      rampRow('ramp', p.ramp, (r) => {
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, ramp: r } : q));
      }),
    );
  } else if (p.kind === 'comet') {
    g.append(
      rampRow('ice', p.iceRamp, (r) => {
        store.set((q) => (q.kind === 'comet' ? { ...q, iceRamp: r } : q));
      }),
    );
  } else {
    g.append(
      rampRow('corona', p.corona, (r) => {
        store.set((q) => (q.kind === 'star' ? { ...q, corona: r } : q));
      }),
    );
  }
  host.append(g);
}

function appendSurface(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Surface');
  if (p.kind === 'terrestrial') {
    g.append(
      rangeRow('land threshold', p.landThreshold, 0.2, 0.8, 0.01, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, landThreshold: v } : q));
      }),
    );
    g.append(
      checkboxRow('clouds', p.clouds, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, clouds: v } : q));
      }),
    );
    g.append(
      checkboxRow('city lights', p.cityLights, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, cityLights: v } : q));
      }),
    );
  } else if (p.kind === 'rocky') {
    g.append(
      checkboxRow('craters', p.craters, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, craters: v } : q));
      }),
    );
    g.append(
      checkboxRow('highlands', p.highlands, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, highlands: v } : q));
      }),
    );
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, lumpiness: v } : q));
      }),
    );
  } else if (p.kind === 'comet') {
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) => {
        store.set((q) => (q.kind === 'comet' ? { ...q, lumpiness: v } : q));
      }),
    );
  } else if (p.kind === 'gasgiant') {
    g.append(
      rangeRow('band scale', p.bandScale, 2, 14, 1, (v) => {
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, bandScale: v } : q));
      }),
    );
  } else {
    g.append(
      rangeRow('luminosity', p.luminosity, 0.3, 2, 0.05, (v) => {
        store.set((q) => (q.kind === 'star' ? { ...q, luminosity: v } : q));
      }),
    );
  }
  host.append(g);
}
