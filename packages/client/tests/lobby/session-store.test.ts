// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { clearSession, loadSession, saveSession } from '../../src/lobby/session-store';

beforeEach(() => sessionStorage.clear());

describe('session-store', () => {
  it('returns null when nothing is stored', () => {
    expect(loadSession()).toBeNull();
  });

  it('round-trips a saved session', () => {
    saveSession({ code: 'WXYZ', sessionId: 'tok' });
    expect(loadSession()).toEqual({ code: 'WXYZ', sessionId: 'tok' });
  });

  it('clears a stored session', () => {
    saveSession({ code: 'WXYZ', sessionId: 'tok' });
    clearSession();
    expect(loadSession()).toBeNull();
  });

  it('returns null on corrupt storage', () => {
    sessionStorage.setItem('orbital-dominion:session', '{not json');
    expect(loadSession()).toBeNull();
  });
});
