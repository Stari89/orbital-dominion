import type { Vec3 } from './body-shading';

export type Rgb = [number, number, number];

/** The five real render paths. */
export type RenderKind = 'star' | 'terrestrial' | 'rocky' | 'gasgiant' | 'comet';

/** Fields shared by every body, regardless of render-kind. */
export interface BodyParamsBase {
  seed: number;
  radius: number;
  light: Vec3;
  shading: { terminatorWidth: number; shadeBands: number; ambient: number };
  glow: { color: Rgb; intensity: number };
}

export interface StarParams extends BodyParamsBase {
  kind: 'star';
  corona: Rgb[];
  luminosity: number;
}
export interface TerrestrialParams extends BodyParamsBase {
  kind: 'terrestrial';
  oceanRamp: Rgb[];
  landRamp: Rgb[];
  landThreshold: number;
  noiseScale: number;
  clouds: boolean;
  cloudDrift: number;
  cityLights: boolean;
}
export interface RockyParams extends BodyParamsBase {
  kind: 'rocky';
  ramp: Rgb[];
  noiseScale: number;
  craters: boolean;
  highlands: boolean;
  lumpiness: number;
}
export interface GasGiantParams extends BodyParamsBase {
  kind: 'gasgiant';
  ramp: Rgb[];
  bandScale: number;
}
export interface CometParams extends BodyParamsBase {
  kind: 'comet';
  iceRamp: Rgb[];
  lumpiness: number;
}

export type BodyParams = StarParams | TerrestrialParams | RockyParams | GasGiantParams | CometParams;
