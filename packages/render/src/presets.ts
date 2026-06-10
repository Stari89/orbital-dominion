import type { BodyParams, RenderKind, Rgb } from './body-params';
import type { Vec3 } from './body-shading';

const hexToRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const ramp = (hexes: string[]): Rgb[] => hexes.map(hexToRgb);

const OCEAN = ramp(['#08203c', '#0e3a66', '#1a5e9c', '#2f88c6', '#6fb6e6']);
const LAND = ramp(['#143f20', '#236a30', '#3f9a3c', '#73c452', '#aee27e']);
const MOON = ramp(['#2a2d31', '#4c5054', '#74787c', '#9aa0a4', '#cdd2d6']);
const STAR = ramp(['#7a2a00', '#c25400', '#ff8c10', '#ffc23a', '#fff0b0']);
const GAS = ramp(['#5a3a1a', '#8a5a2a', '#c79a5a', '#e8c98a', '#f5e7c0']);
const RUST = ramp(['#3a1505', '#6a2e10', '#a0552a', '#c8824a', '#e0a877']);
const ICE = ramp(['#2b3340', '#4a5666', '#74879c', '#a6c0d4', '#e0eef6']);

const LIGHT_DEFAULT: Vec3 = { x: 0.6, y: -0.3, z: 0.74 };
const SHADING = { terminatorWidth: 0.12, shadeBands: 4, ambient: 0 };

export type ParamsForKind<K extends RenderKind> = Extract<BodyParams, { kind: K }>;

/** Full default params for a kind — reproduces v1's per-kind look. */
function defaultsForKind(kind: RenderKind): BodyParams {
  switch (kind) {
    case 'star':
      return { kind: 'star', seed: 1, radius: 30, corona: STAR, luminosity: 1 };
    case 'terrestrial':
      return {
        kind: 'terrestrial',
        seed: 1,
        radius: 18,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        noiseScale: 0.19,
        oceanRamp: OCEAN,
        landRamp: LAND,
        landThreshold: 0.52,
        clouds: true,
        cityLights: true,
      };
    case 'rocky':
      return {
        kind: 'rocky',
        seed: 1,
        radius: 8,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        noiseScale: 0.19,
        ramp: MOON,
        craters: true,
        highlands: false,
        lumpiness: 0,
      };
    case 'gasgiant':
      return {
        kind: 'gasgiant',
        seed: 1,
        radius: 24,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        ramp: GAS,
        bandScale: 7,
      };
    case 'comet':
      return {
        kind: 'comet',
        seed: 1,
        radius: 6,
        light: { ...LIGHT_DEFAULT },
        shading: { ...SHADING },
        iceRamp: ICE,
        lumpiness: 0.3,
      };
  }
}

export interface PresetDef<K extends RenderKind = RenderKind> {
  id: string;
  label: string;
  overrides: Partial<ParamsForKind<K>>;
}

/** Kind-grouped preset registry. First entry per kind is that kind's default. */
export const PRESETS_BY_KIND: { [K in RenderKind]: PresetDef<K>[] } = {
  star: [{ id: 'main-sequence', label: 'Main sequence', overrides: {} }],
  terrestrial: [{ id: 'earthlike', label: 'Earth-like', overrides: {} }],
  rocky: [
    { id: 'moon', label: 'Moon', overrides: {} },
    { id: 'desert', label: 'Desert', overrides: { ramp: RUST, highlands: true, radius: 14 } },
    { id: 'ice', label: 'Ice', overrides: { ramp: ICE, highlands: true, radius: 14 } },
    { id: 'asteroid', label: 'Asteroid', overrides: { lumpiness: 0.35, radius: 6 } },
  ],
  gasgiant: [{ id: 'banded', label: 'Banded', overrides: {} }],
  comet: [{ id: 'comet', label: 'Comet', overrides: {} }],
};

export const RENDER_KINDS: readonly RenderKind[] = ['star', 'terrestrial', 'rocky', 'gasgiant', 'comet'];
export const RENDER_KIND_LABELS: Record<RenderKind, string> = {
  star: 'Star',
  terrestrial: 'Terrestrial',
  rocky: 'Rocky',
  gasgiant: 'Gas Giant',
  comet: 'Comet',
};

export function presetsForKind(kind: RenderKind): PresetDef[] {
  return PRESETS_BY_KIND[kind];
}

/** Resolve (kind, presetId) to a fresh, deep-cloned BodyParams. Throws on unknown id. */
export function paramsFor(kind: RenderKind, presetId: string): BodyParams {
  const def = PRESETS_BY_KIND[kind].find((p) => p.id === presetId);
  if (!def) throw new Error(`unknown preset ${kind}/${presetId}`);
  // structuredClone both sides so callers never mutate the shared module constants (ramps).
  return { ...structuredClone(defaultsForKind(kind)), ...structuredClone(def.overrides) } as BodyParams;
}
