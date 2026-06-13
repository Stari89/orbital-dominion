const KEY = 'orbital-dominion:session';

export interface StoredSession {
  code: string;
  sessionId: string;
}

// Per-tab storage: sessionStorage is scoped to a single tab and survives reloads,
// but is NOT shared across tabs. localStorage would be shared, which lets a second
// tab on the same machine auto-reconnect with the first tab's token and hijack its
// player slot — breaking local two-player testing.
export function loadSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.code === 'string' && typeof parsed.sessionId === 'string') {
      return { code: parsed.code, sessionId: parsed.sessionId };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  sessionStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(KEY);
}
