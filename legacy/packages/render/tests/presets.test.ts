import { describe, expect, it } from 'vitest';

import { paramsFor, PRESETS_BY_KIND, presetsForKind, RENDER_KINDS } from '../src/presets';

describe('preset registry', () => {
  it('every preset resolves to a valid variant of its kind', () => {
    for (const kind of RENDER_KINDS) {
      for (const def of PRESETS_BY_KIND[kind]) {
        expect(paramsFor(kind, def.id).kind).toBe(kind);
      }
    }
  });

  it('rocky presets differ as specified', () => {
    const moon = paramsFor('rocky', 'moon');
    const desert = paramsFor('rocky', 'desert');
    const asteroid = paramsFor('rocky', 'asteroid');
    if (moon.kind !== 'rocky' || desert.kind !== 'rocky' || asteroid.kind !== 'rocky')
      throw new Error('expected rocky');
    expect(moon.highlands).toBe(false);
    expect(moon.lumpiness).toBe(0);
    expect(desert.highlands).toBe(true);
    expect(asteroid.lumpiness).toBeGreaterThan(0);
  });

  it('star has no shading/light fields', () => {
    const star = paramsFor('star', 'main-sequence');
    expect('shading' in star).toBe(false);
    expect('light' in star).toBe(false);
  });

  it('paramsFor returns a fresh deep clone (mutation does not leak)', () => {
    const a = paramsFor('rocky', 'desert');
    if (a.kind !== 'rocky') throw new Error('expected rocky');
    a.ramp[0] = [1, 2, 3];
    a.shading.shadeBands = 99;
    const b = paramsFor('rocky', 'desert');
    if (b.kind !== 'rocky') throw new Error('expected rocky');
    expect(b.ramp[0]).not.toEqual([1, 2, 3]);
    expect(b.shading.shadeBands).toBe(4);
  });

  it('presetsForKind lists the kind presets; throws on unknown id', () => {
    expect(presetsForKind('rocky').map((p) => p.id)).toEqual(['moon', 'desert', 'ice', 'asteroid']);
    expect(() => paramsFor('rocky', 'nope')).toThrow();
  });
});
