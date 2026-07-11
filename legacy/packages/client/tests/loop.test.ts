import { deserializeState, getBurnBudget, OWNER_NEUTRAL, UnitType } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { buildHudModel, classifyOwner, createFpsCounter, findStarIndex, tickFps } from '../src/loop';
import { makeSerializedState } from './fixtures';

describe('tickFps', () => {
  it('reports the frame count of the last full second', () => {
    const counter = createFpsCounter();
    expect(tickFps(counter, 0.5)).toBe(0); // first half-second: nothing reported yet
    expect(tickFps(counter, 0.5)).toBe(2); // second crosses 1s with 2 frames counted
  });

  it('rolls the surplus time into the next window', () => {
    const counter = createFpsCounter();
    tickFps(counter, 0.6);
    tickFps(counter, 0.6); // crosses 1s, surplus 0.2 carried over
    expect(counter.timer).toBeCloseTo(0.2);
    expect(counter.frames).toBe(0);
  });
});

describe('findStarIndex', () => {
  it('finds the body with kind 0 wherever it sits', () => {
    expect(findStarIndex(deserializeState(makeSerializedState(0)).sim)).toBe(0);
    expect(findStarIndex(deserializeState(makeSerializedState(0, [1, 0, 3])).sim)).toBe(1);
  });

  it('falls back to index 0 when no star exists', () => {
    const state = deserializeState(makeSerializedState(0, [1, 3]));
    expect(findStarIndex(state.sim)).toBe(0);
  });
});

describe('classifyOwner', () => {
  it('classifies neutral, own, and enemy units', () => {
    expect(classifyOwner(OWNER_NEUTRAL, 1)).toBe('neutral');
    expect(classifyOwner(1, 1)).toBe('yours');
    expect(classifyOwner(2, 1)).toBe('enemy');
  });

  it('treats everything non-neutral as enemy for spectators', () => {
    expect(classifyOwner(1, 0)).toBe('enemy');
    expect(classifyOwner(OWNER_NEUTRAL, 0)).toBe('neutral');
  });
});

describe('buildHudModel with a base', () => {
  it('reports a selected base owner and HP', () => {
    const serialized = makeSerializedState(1);
    serialized.unitType[0] = UnitType.Base;
    serialized.hp[0] = 1000;
    serialized.maxHp[0] = 1000;
    const state = deserializeState(serialized);

    const hud = buildHudModel(state, 1, 0, 60, null);

    expect(hud.selectedOwner).toBe('yours');
    expect(hud.selectedHp).toBe(1000);
    expect(hud.selectedMaxHp).toBe(1000);
  });
});

describe('buildHudModel', () => {
  it('renders an empty model before the first snapshot', () => {
    const hud = buildHudModel(null, 0, null, 30, null);
    expect(hud).toEqual({
      time: 0,
      fps: 30,
      playerSlot: 0,
      selectedId: null,
      selectedOwner: null,
      selectedHp: null,
      selectedMaxHp: null,
      selectedBudget: null,
      planning: null,
    });
  });

  it('fills selection details from the game state', () => {
    const state = deserializeState(makeSerializedState(3));
    const hud = buildHudModel(state, 1, 1, 60, { dv: 2, budgetAfter: 3 });
    expect(hud.time).toBe(12.5);
    expect(hud.selectedId).toBe(101);
    expect(hud.selectedOwner).toBe('yours');
    expect(hud.selectedHp).toBe(50);
    expect(hud.selectedMaxHp).toBe(100);
    expect(hud.selectedBudget).toBe(getBurnBudget(state, 1));
    expect(hud.planning).toEqual({ dv: 2, budgetAfter: 3 });
  });
});
