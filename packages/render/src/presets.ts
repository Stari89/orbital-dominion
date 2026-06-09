import type { BodyParams, BodyParamsBase, Rgb } from './body-params';
import type { Vec3 } from './body-shading';

export type Preset = 'star' | 'planet' | 'gasgiant' | 'desert' | 'ice' | 'moon' | 'asteroid' | 'comet';

export const PRESETS: Preset[] = ['star', 'planet', 'gasgiant', 'desert', 'ice', 'moon', 'asteroid', 'comet'];

// Ramps copied verbatim from the original RAMPS in body-shading.ts (dark -> light).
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

// Shading defaults equal to the old module constants (TERMINATOR_WIDTH=0.12, SHADE_BANDS=4).
const baseDefaults = (radius: number, glow: Rgb): BodyParamsBase => ({
  seed: 1,
  radius,
  light: { ...LIGHT_DEFAULT },
  shading: { terminatorWidth: 0.12, shadeBands: 4, ambient: 0 },
  glow: { color: glow, intensity: 0.5 },
});

export function defaultParamsForPreset(preset: Preset): BodyParams {
  switch (preset) {
    case 'star':
      return { ...baseDefaults(30, [255, 200, 60]), kind: 'star', corona: STAR, luminosity: 1 };
    case 'planet':
      return {
        ...baseDefaults(18, [80, 140, 220]),
        kind: 'terrestrial',
        oceanRamp: OCEAN,
        landRamp: LAND,
        landThreshold: 0.52,
        noiseScale: 0.19,
        clouds: true,
        cloudDrift: 0,
        cityLights: true,
      };
    case 'gasgiant':
      return { ...baseDefaults(24, [217, 184, 122]), kind: 'gasgiant', ramp: GAS, bandScale: 7 };
    case 'desert':
      return {
        ...baseDefaults(14, [181, 102, 58]),
        kind: 'rocky',
        ramp: RUST,
        noiseScale: 0.19,
        craters: true,
        highlands: true,
        lumpiness: 0,
      };
    case 'ice':
      return {
        ...baseDefaults(14, [185, 194, 200]),
        kind: 'rocky',
        ramp: ICE,
        noiseScale: 0.19,
        craters: true,
        highlands: true,
        lumpiness: 0,
      };
    case 'moon':
      return {
        ...baseDefaults(8, [120, 124, 128]),
        kind: 'rocky',
        ramp: MOON,
        noiseScale: 0.19,
        craters: true,
        highlands: false,
        lumpiness: 0,
      };
    case 'asteroid':
      return {
        ...baseDefaults(6, [120, 124, 128]),
        kind: 'rocky',
        ramp: MOON,
        noiseScale: 0.19,
        craters: true,
        highlands: false,
        lumpiness: 0.35,
      };
    case 'comet':
      return {
        ...baseDefaults(6, [200, 220, 255]),
        kind: 'comet',
        iceRamp: ICE,
        lumpiness: 0.3,
      };
  }
}
