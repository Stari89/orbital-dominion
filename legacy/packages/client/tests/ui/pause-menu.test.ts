import { describe, expect, it } from 'vitest';

import { canResume, pauseInfoText, resumeHint } from '../../src/ui/pause-menu';

describe('canResume', () => {
  it('allows the pauser', () => {
    expect(canResume(1, 1)).toBe(true);
    expect(canResume(2, 2)).toBe(true);
  });

  it('denies the other player while ownership is held', () => {
    expect(canResume(2, 1)).toBe(false);
    expect(canResume(1, 2)).toBe(false);
  });

  it('allows any player after ownership release', () => {
    expect(canResume(1, 0)).toBe(true);
    expect(canResume(2, 0)).toBe(true);
  });

  it('never allows spectators', () => {
    expect(canResume(0, 1)).toBe(false);
    expect(canResume(0, 0)).toBe(false);
  });
});

describe('pauseInfoText', () => {
  it('names the pauser', () => {
    expect(pauseInfoText(2)).toBe('Paused by Player 2');
  });

  it('reports a released pause', () => {
    expect(pauseInfoText(0)).toBe('Pause released — any player may resume');
  });
});

describe('resumeHint', () => {
  it('is null when the local client may resume', () => {
    expect(resumeHint(1, 1)).toBeNull();
    expect(resumeHint(2, 0)).toBeNull();
  });

  it('names the owner for the other player', () => {
    expect(resumeHint(2, 1)).toBe('Only Player 1 can resume');
  });

  it('tells spectators they cannot resume', () => {
    expect(resumeHint(0, 1)).toBe('Spectators cannot resume');
    expect(resumeHint(0, 0)).toBe('Spectators cannot resume');
  });
});
