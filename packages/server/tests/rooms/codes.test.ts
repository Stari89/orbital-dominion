import { describe, expect, it } from 'vitest';

import { generateCode } from '../../src/rooms/codes';

/** Deterministic RNG returning each value in sequence, then 0. */
function seqRng(values: number[]): () => number {
  let i = 0;
  return () => values[i++] ?? 0;
}

describe('generateCode', () => {
  it('returns a 4-letter uppercase code', () => {
    const code = generateCode(
      () => false,
      () => 0,
    );
    expect(code).toMatch(/^[A-Z]{4}$/);
  });

  it('maps rng 0 to AAAA and near-1 to ZZZZ', () => {
    expect(
      generateCode(
        () => false,
        () => 0,
      ),
    ).toBe('AAAA');
    expect(
      generateCode(
        () => false,
        () => 0.999999,
      ),
    ).toBe('ZZZZ');
  });

  it('regenerates when the first code is already taken', () => {
    // First draw (0,0,0,0) -> AAAA is taken; second draw -> BBBB.
    const rng = seqRng([0, 0, 0, 0, 1 / 26, 1 / 26, 1 / 26, 1 / 26]);
    const code = generateCode((c) => c === 'AAAA', rng);
    expect(code).toBe('BBBB');
  });
});
