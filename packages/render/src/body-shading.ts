export type BodyKind = 'star' | 'planet' | 'moon' | 'gasgiant' | 'desert' | 'ice';

/** Classify a body by mass (matches the existing massToColor thresholds). */
export function bodyKind(mass: number): BodyKind {
  if (mass >= 10000) return 'star';
  if (mass >= 100) return 'planet';
  return 'moon';
}

/** Map a numeric BODY_KIND id to the kind string. */
export function bodyKindFromId(kind: number): BodyKind {
  switch (kind) {
    case 0:
      return 'star';
    case 2:
      return 'moon';
    case 3:
      return 'gasgiant';
    case 4:
      return 'desert';
    case 5:
      return 'ice';
    default:
      return 'planet'; // 1
  }
}

/** Visual world-space radius from mass (log scale, clamped). */
export function massToRadius(mass: number): number {
  return Math.max(3, Math.min(30, Math.log10(mass + 1) * 6));
}

/** Smallest power of two >= n (n >= 1). */
export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Below this on-screen diameter (px) a body is drawn as a simple blip. */
export const BLIP_MAX_DIAMETER = 10;

/**
 * Target on-screen pixels per source texel. The texture is rendered ~this many
 * times SMALLER than the body's on-screen size, so nearest-neighbor upscaling
 * gives consistent chunky pixel-art at every zoom (instead of a texture matched
 * to the display size, which downsamples to a smooth sphere).
 */
export const PIXEL_SCALE = 4;
/** Smallest texture resolution (a very small but still shaded sphere). */
export const MIN_TIER = 8;

/** Highest sprite resolution for a body kind. */
export function maxTier(kind: BodyKind): number {
  return kind === 'moon' ? 128 : 256;
}

/**
 * Choose a sprite texture resolution from the body's on-screen pixel diameter.
 * The texture is ~PIXEL_SCALE times smaller than the display size so pixels stay
 * chunky. Returns 0 to mean "blip" (too small for a shaded sphere).
 */
export function selectTier(diameter: number, kind: BodyKind): number {
  if (diameter < BLIP_MAX_DIAMETER) return 0;
  const t = nextPow2(Math.ceil(diameter / PIXEL_SCALE));
  return Math.max(MIN_TIER, Math.min(maxTier(kind), t));
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Direction from a body toward the star, in the rasterizer's image space
 * (screen +y is DOWN, opposite world +y). A small +z keeps the lit limb
 * from being a razor edge. Returns a unit vector.
 */
export function lightDirection(starX: number, starY: number, bodyX: number, bodyY: number): Vec3 {
  let lx = starX - bodyX;
  let ly = bodyY - starY; // flip world-y (up) to image-y (down)
  const len = Math.hypot(lx, ly) || 1;
  lx /= len;
  ly /= len;
  const z = 0.25;
  const m = Math.hypot(lx, ly, z);
  return { x: lx / m, y: ly / m, z: z / m };
}

/** Number of quantized light-angle buckets used for texture caching. */
export const LIGHT_BUCKETS = 64;

/** Quantize a light direction's in-plane angle to a cache bucket. */
export function lightBucket(light: Vec3): number {
  const norm = (Math.atan2(light.y, light.x) + Math.PI) / (2 * Math.PI); // 0..1
  return Math.floor(norm * LIGHT_BUCKETS) % LIGHT_BUCKETS;
}

/** Quantize a cloud phase (any real) into [0, steps). */
export function cloudBucket(cloudPhase: number, steps = 64): number {
  const f = cloudPhase - Math.floor(cloudPhase);
  return Math.floor(f * steps) % steps;
}

/** Composite cache key for a body texture. */
export function bodyTextureKey(bodyId: number, tier: number, lb: number, cb: number): string {
  return `${bodyId}:${tier}:${lb}:${cb}`;
}

/** Deterministic hash in [0,1) from two coords + a seed. */
export function hash2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 53.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smoothed value noise in [0,1] from grid-interpolated hashes. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x),
    yi = Math.floor(y);
  const xf = x - xi,
    yf = y - yi;
  const tl = hash2(xi, yi, seed),
    tr = hash2(xi + 1, yi, seed);
  const bl = hash2(xi, yi + 1, seed),
    br = hash2(xi + 1, yi + 1, seed);
  const u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  return lerp(lerp(tl, tr, u), lerp(bl, br, u), v);
}

type Rgb = [number, number, number];

/** Color ramps, dark -> light (5 stops each). */
export const RAMPS = {
  ocean: ['#08203c', '#0e3a66', '#1a5e9c', '#2f88c6', '#6fb6e6'],
  land: ['#143f20', '#236a30', '#3f9a3c', '#73c452', '#aee27e'],
  moon: ['#2a2d31', '#4c5054', '#74787c', '#9aa0a4', '#cdd2d6'],
  star: ['#7a2a00', '#c25400', '#ff8c10', '#ffc23a', '#fff0b0'],
  gas: ['#5a3a1a', '#8a5a2a', '#c79a5a', '#e8c98a', '#f5e7c0'],
  rust: ['#3a1505', '#6a2e10', '#a0552a', '#c8824a', '#e0a877'],
  ice: ['#2b3340', '#4a5666', '#74879c', '#a6c0d4', '#e0eef6'],
} as const;

/** Cloud and night-side city-light colors. */
export const CLOUD: Rgb = [235, 240, 245];
export const CITY_LIGHT: Rgb = [255, 216, 107];

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const RAMP_RGB: Record<keyof typeof RAMPS, Rgb[]> = {
  ocean: RAMPS.ocean.map(hexToRgb),
  land: RAMPS.land.map(hexToRgb),
  moon: RAMPS.moon.map(hexToRgb),
  star: RAMPS.star.map(hexToRgb),
  gas: RAMPS.gas.map(hexToRgb),
  rust: RAMPS.rust.map(hexToRgb),
  ice: RAMPS.ice.map(hexToRgb),
};
function rampColor(name: keyof typeof RAMPS, idx: number): Rgb {
  const ramp = RAMP_RGB[name];
  const i = idx < 0 ? 0 : idx > ramp.length - 1 ? ramp.length - 1 : idx;
  return ramp[i]!;
}
function quantize(b: number, n: number): number {
  const k = Math.floor(b * n);
  return k < 0 ? 0 : k > n - 1 ? n - 1 : k;
}
function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export interface SurfaceFeatures {
  clouds: boolean;
  cityLights: boolean;
}

/** Which surface features are visible at a given sprite tier. */
export function featuresForTier(tier: number): SurfaceFeatures {
  return {
    clouds: tier >= 64,
    cityLights: tier >= 128,
  };
}

const NO_FEATURES: SurfaceFeatures = { clouds: false, cityLights: false };

/**
 * Day/night shading. Brightness ramps from 0 to full over TERMINATOR_WIDTH of
 * the normal·light dot product (smaller = sharper terminator), then quantizes
 * into SHADE_BANDS steps mapped across the 5-stop ramp.
 */
const SHADE_BANDS = 4;
const TERMINATOR_WIDTH = 0.12;

export interface RenderOptions {
  res: number;
  kind: BodyKind;
  seed: number;
  light: Vec3; // image-space unit vector (ignored for stars)
  features?: SurfaceFeatures;
  cloudPhase?: number; // drift offset for the cloud layer (default 0 = static)
}

/**
 * Rasterize a body to an RGBA buffer (length res*res*4). Transparent outside
 * the disc. Pure: identical inputs always yield identical output.
 */
export function renderBodyPixels(opts: RenderOptions): Uint8ClampedArray {
  const { res, kind, seed, light } = opts;
  const features = opts.features ?? NO_FEATURES;
  const cloudPhase = opts.cloudPhase ?? 0;
  const out = new Uint8ClampedArray(res * res * 4);
  const c = (res - 1) / 2;
  const r = res / 2 - 0.5;
  const f1 = res * 0.19,
    f2 = res * 0.092;

  for (let py = 0; py < res; py++) {
    for (let px = 0; px < res; px++) {
      const dx = (px - c) / r,
        dy = (py - c) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const dz = Math.sqrt(1 - d2);
      let rgb: Rgb;

      if (kind === 'star') {
        const br = 1 - Math.sqrt(d2);
        const nn = valueNoise(px / (res * 0.115) + seed, py / (res * 0.115) + seed, seed);
        rgb = rampColor('star', quantize(br * 0.9 + nn * 0.15, 5));
      } else {
        const rawLam = dx * light.x + dy * light.y + dz * light.z;
        // Sharp terminator: ramp to full brightness over a narrow window, then band it.
        const t = rawLam <= 0 ? 0 : Math.min(1, rawLam / TERMINATOR_WIDTH);
        const level = Math.round(t * (SHADE_BANDS - 1));
        const shade = Math.round((level / (SHADE_BANDS - 1)) * 4);
        const nz =
          valueNoise(px / f1 + seed * 3.7, py / f1 + seed * 1.3, seed) * 0.65 +
          valueNoise(px / f2 + seed, py / f2, seed) * 0.35;

        if (kind === 'planet') {
          const land = nz > 0.52;
          rgb = rampColor(land ? 'land' : 'ocean', shade);

          // cloud layer (only on the lit side, scaled by brightness)
          if (features.clouds && rawLam > 0) {
            const cloud = valueNoise(px / (res * 0.14) + cloudPhase, py / (res * 0.14), seed + 99);
            if (cloud > 0.62) rgb = mix(rgb, CLOUD, Math.min(0.7, (cloud - 0.62) * 3) * t);
          }
          // night-side city lights on land
          if (features.cityLights && rawLam < -0.05 && land && hash2(px, py, seed + 7) > 0.93) {
            rgb = CITY_LIGHT;
          }
        } else if (kind === 'gasgiant') {
          // horizontal latitude bands (no continents)
          const band = Math.floor(((Math.sin(dy * 7 + nz * 3) + 1) / 2) * 3) - 1; // -1..+1
          rgb = rampColor('gas', Math.max(0, Math.min(4, shade + band)));
        } else {
          // rocky: moon / desert / ice. Craters darken; highlands brighten (not moon).
          let idx = shade;
          if (nz > 0.78) idx = Math.max(0, idx - 2);
          else if (nz < 0.4 && kind !== 'moon') idx = Math.min(4, idx + 1);
          const ramp = kind === 'desert' ? 'rust' : kind === 'ice' ? 'ice' : 'moon';
          rgb = rampColor(ramp, idx);
        }
      }

      const o = (py * res + px) * 4;
      out[o] = rgb[0];
      out[o + 1] = rgb[1];
      out[o + 2] = rgb[2];
      out[o + 3] = 255;
    }
  }
  return out;
}
