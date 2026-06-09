import type { BodyParams } from '@the-game/render';
import { defaultParamsForPreset, type Preset } from '@the-game/render';

export interface Store {
  params: () => BodyParams;
  version: () => number;
  preset: () => Preset;
  selectPreset: (preset: Preset) => void;
  set: (fn: (p: BodyParams) => BodyParams) => void;
  subscribe: (fn: () => void) => void;
}

export function createStore(initial: Preset): Store {
  let preset = initial;
  let params: BodyParams = defaultParamsForPreset(initial);
  let version = 1;
  const subs: (() => void)[] = [];
  const notify = (): void => {
    for (const f of subs) f();
  };

  return {
    params: () => params,
    version: () => version,
    preset: () => preset,
    selectPreset: (p) => {
      preset = p;
      params = defaultParamsForPreset(p);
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
