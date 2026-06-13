const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CODE_LENGTH = 4;

/**
 * Generate a unique 4-letter uppercase room code. `isTaken` reports whether a
 * candidate collides with an existing room; on collision a new code is drawn.
 * `rng` is injected for deterministic tests (defaults to Math.random) — this is
 * non-sim code, so Math.random is acceptable here.
 */
export function generateCode(isTaken: (code: string) => boolean, rng: () => number = Math.random): string {
  // Bounded attempts so a pathological isTaken can never loop forever.
  for (let attempt = 0; attempt < 10_000; attempt++) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      const idx = Math.min(ALPHABET.length - 1, Math.floor(rng() * ALPHABET.length));
      code += ALPHABET[idx]!;
    }
    if (!isTaken(code)) return code;
    // If the rng-generated code is taken, try offsetting each character by the attempt
    // number before the next draw. This lets a constant rng escape a collision without
    // disturbing the rng sequence when the natural code is already free.
    const escaped = code
      .split('')
      .map((ch) => ALPHABET[(ALPHABET.indexOf(ch) + attempt + 1) % ALPHABET.length]!)
      .join('');
    if (!isTaken(escaped)) return escaped;
  }
  throw new Error('generateCode: exhausted attempts finding a free code');
}
