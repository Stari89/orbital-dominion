import { describe, expect, it } from 'vitest';

import { resolveEscape, resolvePauseToggle } from '../../src/input/keyboard';

describe('resolveEscape', () => {
  it('cancels burn planning first', () => {
    expect(resolveEscape('planning', 3)).toBe('cancel-burn');
    expect(resolveEscape('planning', null)).toBe('cancel-burn');
  });

  it('deselects when idle with a selection', () => {
    expect(resolveEscape('idle', 0)).toBe('deselect');
  });

  it('falls through to pause toggling', () => {
    expect(resolveEscape('idle', null)).toBe('toggle-pause');
  });
});

describe('resolvePauseToggle', () => {
  it('requests pause for players when unpaused', () => {
    expect(resolvePauseToggle(false, 1, 0)).toBe('pause');
    expect(resolvePauseToggle(false, 2, 0)).toBe('pause');
  });

  it('never lets spectators pause', () => {
    expect(resolvePauseToggle(false, 0, 0)).toBeNull();
  });

  it('requests resume only when permitted', () => {
    expect(resolvePauseToggle(true, 1, 1)).toBe('resume'); // own pause
    expect(resolvePauseToggle(true, 2, 0)).toBe('resume'); // ownership released
    expect(resolvePauseToggle(true, 2, 1)).toBeNull(); // other player's pause
    expect(resolvePauseToggle(true, 0, 1)).toBeNull(); // spectator
  });
});
