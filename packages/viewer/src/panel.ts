import type { BodyParams, RenderKind, SunlitParams } from '@orbital-dominion/render';
import { presetsForKind, RENDER_KIND_LABELS, RENDER_KINDS } from '@orbital-dominion/render';

import { checkboxRow, group, rampRow, rangeRow } from './controls';
import type { Store } from './params-store';

export function buildPanel(host: HTMLElement, store: Store): void {
  host.replaceChildren();

  // --- Kind dropdown (static) ---
  const kindSel = document.createElement('select');
  for (const k of RENDER_KINDS) {
    const o = document.createElement('option');
    o.value = k;
    o.textContent = RENDER_KIND_LABELS[k];
    if (k === store.kind()) o.selected = true;
    kindSel.append(o);
  }
  kindSel.addEventListener('change', () => {
    if ((RENDER_KINDS as readonly string[]).includes(kindSel.value)) {
      store.selectKind(kindSel.value as RenderKind);
    }
  });
  host.append(kindSel);

  // --- Preset dropdown (repopulated when kind changes) ---
  const presetSel = document.createElement('select');
  const fillPresets = (): void => {
    presetSel.replaceChildren();
    for (const def of presetsForKind(store.kind())) {
      const o = document.createElement('option');
      o.value = def.id;
      o.textContent = def.label;
      if (def.id === store.presetId()) o.selected = true;
      presetSel.append(o);
    }
  };
  presetSel.addEventListener('change', () => {
    store.selectPreset(presetSel.value);
  });
  host.append(presetSel);
  fillPresets();

  // --- Control groups (rebuilt on kind/preset change, never on field edits) ---
  const groupsHost = document.createElement('div');
  host.append(groupsHost);

  const rebuildGroups = (): void => {
    groupsHost.replaceChildren();
    const p = store.params();
    geometryGroup(groupsHost, p, store);
    if (p.kind !== 'star') lightingGroup(groupsHost, p, store);
    kindGroup(groupsHost, p, store);
  };

  let lastKind = store.kind();
  let lastPreset = store.presetId();
  store.subscribe(() => {
    if (store.kind() !== lastKind || store.presetId() !== lastPreset) {
      if (store.kind() !== lastKind) {
        kindSel.value = store.kind();
        fillPresets();
      }
      presetSel.value = store.presetId();
      lastKind = store.kind();
      lastPreset = store.presetId();
      rebuildGroups();
    }
  });

  rebuildGroups();
}

// BodyBase — every kind.
function geometryGroup(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Geometry');
  g.append(
    rangeRow('radius', p.radius, 2, 40, 1, (v) => {
      store.set((q) => ({ ...q, radius: v }));
    }),
  );
  g.append(
    rangeRow('seed', p.seed, 0, 64, 1, (v) => {
      store.set((q) => ({ ...q, seed: v }));
    }),
  );
  host.append(g);
}

// Sunlit — terrestrial, rocky, gasgiant, comet (never star).
function lightingGroup(host: HTMLElement, p: SunlitParams, store: Store): void {
  const g = group('Lighting');
  const ang = Math.atan2(p.light.y, p.light.x);
  g.append(
    rangeRow('light angle', ang, -Math.PI, Math.PI, 0.01, (a) => {
      store.set((q) => {
        if (q.kind === 'star') return q;
        const z = q.light.z;
        const xy = Math.sqrt(Math.max(0, 1 - z * z));
        return { ...q, light: { x: Math.cos(a) * xy, y: Math.sin(a) * xy, z } };
      });
    }),
  );
  g.append(
    rangeRow('terminator', p.shading.terminatorWidth, 0.02, 0.6, 0.01, (v) => {
      store.set((q) => (q.kind === 'star' ? q : { ...q, shading: { ...q.shading, terminatorWidth: v } }));
    }),
  );
  g.append(
    rangeRow('bands', p.shading.shadeBands, 2, 8, 1, (v) => {
      store.set((q) => (q.kind === 'star' ? q : { ...q, shading: { ...q.shading, shadeBands: v } }));
    }),
  );
  g.append(
    rangeRow('ambient', p.shading.ambient, 0, 1, 0.05, (v) => {
      store.set((q) => (q.kind === 'star' ? q : { ...q, shading: { ...q.shading, ambient: v } }));
    }),
  );
  host.append(g);
}

// Kind-unique fields + the smaller mixins (Noisy / Irregular / Ramped), grouped per kind.
function kindGroup(host: HTMLElement, p: BodyParams, store: Store): void {
  const g = group('Surface');
  if (p.kind === 'star') {
    g.append(
      rangeRow('luminosity', p.luminosity, 0.3, 2, 0.05, (v) => {
        store.set((q) => (q.kind === 'star' ? { ...q, luminosity: v } : q));
      }),
    );
    g.append(
      rampRow('corona', p.corona, (r) => {
        store.set((q) => (q.kind === 'star' ? { ...q, corona: r } : q));
      }),
    );
  } else if (p.kind === 'terrestrial') {
    g.append(
      rangeRow('noise scale', p.noiseScale, 0.05, 0.4, 0.01, (v) => {
        store.set((q) => (q.kind === 'terrestrial' ? { ...q, noiseScale: v } : q));
      }),
    );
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
      rangeRow('noise scale', p.noiseScale, 0.05, 0.4, 0.01, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, noiseScale: v } : q));
      }),
    );
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, lumpiness: v } : q));
      }),
    );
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
      rampRow('ramp', p.ramp, (r) => {
        store.set((q) => (q.kind === 'rocky' ? { ...q, ramp: r } : q));
      }),
    );
  } else if (p.kind === 'gasgiant') {
    g.append(
      rangeRow('band scale', p.bandScale, 2, 14, 1, (v) => {
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, bandScale: v } : q));
      }),
    );
    g.append(
      rampRow('ramp', p.ramp, (r) => {
        store.set((q) => (q.kind === 'gasgiant' ? { ...q, ramp: r } : q));
      }),
    );
  } else {
    // comet
    g.append(
      rangeRow('lumpiness', p.lumpiness, 0, 0.6, 0.01, (v) => {
        store.set((q) => (q.kind === 'comet' ? { ...q, lumpiness: v } : q));
      }),
    );
    g.append(
      rampRow('ice', p.iceRamp, (r) => {
        store.set((q) => (q.kind === 'comet' ? { ...q, iceRamp: r } : q));
      }),
    );
  }
  host.append(g);
}
