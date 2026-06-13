const KEY = 'orbital-dominion:session';

export interface StoredSession {
  code: string;
  sessionId: string;
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY);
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
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
}
