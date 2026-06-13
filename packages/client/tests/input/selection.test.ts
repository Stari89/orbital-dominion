import { describe, expect, it } from 'vitest';

import { createInputState } from '../../src/input/controls';
import { applySelection, pickParticle } from '../../src/input/selection';

function makeParticles(coords: Array<[number, number]>, active?: number[]) {
  return {
    count: coords.length,
    x: Float64Array.from(coords.map(([x]) => x)),
    y: Float64Array.from(coords.map(([, y]) => y)),
    active: Uint8Array.from(active ?? coords.map(() => 1)),
  };
}

describe('pickParticle', () => {
  it('picks the nearest active particle within the threshold', () => {
    const particles = makeParticles([
      [0, 0],
      [3, 0],
      [10, 0],
    ]);
    expect(pickParticle(particles, 2, 0, 5)).toBe(1);
  });

  it('returns null when nothing is within the threshold', () => {
    const particles = makeParticles([[100, 100]]);
    expect(pickParticle(particles, 0, 0, 5)).toBeNull();
  });

  it('treats the threshold as exclusive (dist < maxDist)', () => {
    const particles = makeParticles([[5, 0]]);
    expect(pickParticle(particles, 0, 0, 5)).toBeNull();
    expect(pickParticle(particles, 0, 0, 5.001)).toBe(0);
  });

  it('skips inactive particles', () => {
    const particles = makeParticles(
      [
        [1, 0],
        [2, 0],
      ],
      [0, 1],
    );
    expect(pickParticle(particles, 0, 0, 5)).toBe(1);
  });

  it('returns null for an empty particle set', () => {
    const particles = makeParticles([]);
    expect(pickParticle(particles, 0, 0, 5)).toBeNull();
  });
});

describe('applySelection', () => {
  it('unhighlights the previous selection and highlights the new one', () => {
    const inputState = createInputState();
    inputState.selectedParticle = 2;
    const calls: Array<[number, boolean]> = [];
    applySelection(inputState, 4, (index, on) => calls.push([index, on]));
    expect(inputState.selectedParticle).toBe(4);
    expect(calls).toEqual([
      [2, false],
      [4, true],
    ]);
  });

  it('clears the selection when next is null', () => {
    const inputState = createInputState();
    inputState.selectedParticle = 1;
    const calls: Array<[number, boolean]> = [];
    applySelection(inputState, null, (index, on) => calls.push([index, on]));
    expect(inputState.selectedParticle).toBeNull();
    expect(calls).toEqual([[1, false]]);
  });

  it('selects from a cleared state without spurious unhighlights', () => {
    const inputState = createInputState();
    const calls: Array<[number, boolean]> = [];
    applySelection(inputState, 0, (index, on) => calls.push([index, on]));
    expect(inputState.selectedParticle).toBe(0);
    expect(calls).toEqual([[0, true]]);
  });
});
