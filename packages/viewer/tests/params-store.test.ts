import { describe, expect, it } from 'vitest';

import { createStore } from '../src/params-store';

describe('params store', () => {
  it('selecting a preset replaces params and bumps version', () => {
    const s = createStore('planet');
    const v0 = s.version();
    s.selectPreset('moon');
    expect(s.params().kind).toBe('rocky');
    expect(s.version()).toBeGreaterThan(v0);
  });

  it('editing a field mutates params immutably and bumps version', () => {
    const s = createStore('planet');
    const before = s.params();
    const v0 = s.version();
    s.set((p) => ({ ...p, radius: 99 }));
    expect(s.params().radius).toBe(99);
    expect(s.params()).not.toBe(before);
    expect(s.version()).toBe(v0 + 1);
  });

  it('notifies subscribers on change', () => {
    const s = createStore('planet');
    let calls = 0;
    s.subscribe(() => {
      calls++;
    });
    s.set((p) => ({ ...p, radius: 10 }));
    expect(calls).toBe(1);
  });
});
