import { describe, expect, it } from 'vitest';

import { getUnitStats, UnitType } from '../../src/index';

describe('Base unit stats', () => {
  it('registers a Base unit type with a large HP pool and no movement budget', () => {
    const stats = getUnitStats(UnitType.Base);
    expect(stats).toBeDefined();
    expect(stats!.hp).toBe(1000);
    expect(stats!.maxEnergy).toBe(0);
    expect(stats!.fuel).toBe(0);
    expect(stats!.mass).toBe(0);
  });
});
