import type { BodyParams, RenderKind } from '@orbital-dominion/render';
import { paramsFor, presetsForKind } from '@orbital-dominion/render';

export interface Store {
  params: () => BodyParams;
  version: () => number;
  kind: () => RenderKind;
  presetId: () => string;
  selectKind: (kind: RenderKind) => void;
  selectPreset: (presetId: string) => void;
  set: (fn: (p: BodyParams) => BodyParams) => void;
  subscribe: (fn: () => void) => void;
}

export function createStore(initialKind: RenderKind, initialPresetId: string): Store {
  let kind = initialKind;
  let presetId = initialPresetId;
  let params: BodyParams = paramsFor(kind, presetId);
  let version = 1;
  const subs: (() => void)[] = [];
  const notify = (): void => {
    for (const f of subs) f();
  };

  return {
    params: () => params,
    version: () => version,
    kind: () => kind,
    presetId: () => presetId,
    selectKind: (k) => {
      kind = k;
      presetId = presetsForKind(k)[0]!.id;
      params = paramsFor(kind, presetId);
      version++;
      notify();
    },
    selectPreset: (id) => {
      presetId = id;
      params = paramsFor(kind, id);
      version++;
      notify();
    },
    set: (fn) => {
      params = fn(params);
      version++;
      notify();
    },
    subscribe: (fn) => {
      subs.push(fn);
    },
  };
}
