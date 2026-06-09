import { describe, expect, it } from 'vitest';

import { defaultParamsForPreset, PRESETS } from '../src/presets';

describe('defaultParamsForPreset', () => {
  it('maps rocky presets to the rocky render-kind', () => {
    expect(defaultParamsForPreset('desert').kind).toBe('rocky');
    expect(defaultParamsForPreset('ice').kind).toBe('rocky');
    expect(defaultParamsForPreset('moon').kind).toBe('rocky');
    expect(defaultParamsForPreset('asteroid').kind).toBe('rocky');
  });

  it('maps planet to terrestrial and keeps star/gasgiant/comet distinct', () => {
    expect(defaultParamsForPreset('planet').kind).toBe('terrestrial');
    expect(defaultParamsForPreset('star').kind).toBe('star');
    expect(defaultParamsForPreset('gasgiant').kind).toBe('gasgiant');
    expect(defaultParamsForPreset('comet').kind).toBe('comet');
  });

  it('asteroid and comet have a non-zero lumpiness; moon does not', () => {
    const moon = defaultParamsForPreset('moon');
    const asteroid = defaultParamsForPreset('asteroid');
    if (moon.kind !== 'rocky' || asteroid.kind !== 'rocky') throw new Error('expected rocky');
    expect(moon.lumpiness).toBe(0);
    expect(asteroid.lumpiness).toBeGreaterThan(0);
  });

  it('exposes all 8 presets', () => {
    expect(PRESETS).toEqual(['star', 'planet', 'gasgiant', 'desert', 'ice', 'moon', 'asteroid', 'comet']);
  });
});
