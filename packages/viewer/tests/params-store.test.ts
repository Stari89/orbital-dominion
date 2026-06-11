import { describe, expect, it } from 'vitest';

import { createStore } from '../src/params-store';

describe('params store', () => {
  it('starts at the given kind+preset', () => {
    const s = createStore('terrestrial', 'earthlike');
    expect(s.kind()).toBe('terrestrial');
    expect(s.presetId()).toBe('earthlike');
    expect(s.params().kind).toBe('terrestrial');
  });

  it('selectKind switches kind, resets to that kind first preset, bumps version', () => {
    const s = createStore('terrestrial', 'earthlike');
    const v0 = s.version();
    s.selectKind('rocky');
    expect(s.kind()).toBe('rocky');
    expect(s.presetId()).toBe('moon');
    expect(s.params().kind).toBe('rocky');
    expect(s.version()).toBeGreaterThan(v0);
  });

  it('selectPreset stays within the kind and swaps params', () => {
    const s = createStore('rocky', 'moon');
    s.selectPreset('desert');
    const p = s.params();
    if (p.kind !== 'rocky') throw new Error('expected rocky');
    expect(s.presetId()).toBe('desert');
    expect(p.highlands).toBe(true);
  });

  it('set edits params immutably and bumps version; notifies subscribers', () => {
    const s = createStore('terrestrial', 'earthlike');
    let calls = 0;
    s.subscribe(() => {
      calls++;
    });
    const before = s.params();
    const v0 = s.version();
    s.set((p) => ({ ...p, radius: 99 }));
    expect(s.params().radius).toBe(99);
    expect(s.params()).not.toBe(before);
    expect(s.version()).toBe(v0 + 1);
    expect(calls).toBe(1);
  });
});
