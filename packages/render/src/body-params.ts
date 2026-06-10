import type { Vec3 } from './body-shading';

export type Rgb = [number, number, number];

/** The five real render paths. */
export type RenderKind = 'star' | 'terrestrial' | 'rocky' | 'gasgiant' | 'comet';

// --- Mixins: any field shared by >=2 kinds lives here ---
export interface BodyBase {
  seed: number;
  radius: number;
}
export interface Sunlit {
  light: Vec3;
  shading: { terminatorWidth: number; shadeBands: number; ambient: number };
}
export interface Noisy {
  noiseScale: number;
}
export interface Irregular {
  lumpiness: number;
}
export interface Ramped {
  ramp: Rgb[];
}

// --- Per-kind variants ---
export interface StarParams extends BodyBase {
  kind: 'star';
  corona: Rgb[];
  luminosity: number;
}
export interface TerrestrialParams extends BodyBase, Sunlit, Noisy {
  kind: 'terrestrial';
  oceanRamp: Rgb[];
  landRamp: Rgb[];
  landThreshold: number;
  clouds: boolean;
  cityLights: boolean;
}
export interface RockyParams extends BodyBase, Sunlit, Noisy, Irregular, Ramped {
  kind: 'rocky';
  craters: boolean;
  highlands: boolean;
}
export interface GasGiantParams extends BodyBase, Sunlit, Ramped {
  kind: 'gasgiant';
  bandScale: number;
}
export interface CometParams extends BodyBase, Sunlit, Irregular {
  kind: 'comet';
  iceRamp: Rgb[];
}

export type BodyParams = StarParams | TerrestrialParams | RockyParams | GasGiantParams | CometParams;

/** All params except stars — i.e. the kinds that carry the `Sunlit` mixin. */
export type SunlitParams = Exclude<BodyParams, { kind: 'star' }>;
