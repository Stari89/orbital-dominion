# Private Rooms — Client Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Jackbox-style lobby to the client — create/join a room by code, a waiting room with role + faction selection, host-controlled start, reconnect via a stored session token, and in-game overlays for disconnect/auto-pause and spectator takeover — gating the existing Pixi game behind room state.

**Architecture:** A pure `LobbyState` reducer turns server messages into a view model (`menu` / `waiting` / `in-game`). The network layer gains callbacks for the new server messages and a testable `dispatchServerMessage`. `main.ts` is restructured so the lobby DOM shows first and the Pixi game initializes only on `game-started`/`reconnected`. A small `sessionStore` persists `{ code, sessionId }` in `localStorage` for reconnection.

**Tech Stack:** TypeScript (strict, ESM), Vite, Pixi.js, vanilla DOM, Vitest.

**Depends on:** the server plan (`2026-06-13-private-rooms-server.md`) — its protocol changes must be merged first. Spec: `docs/superpowers/specs/2026-06-13-private-rooms-design.md`.

---

## File Structure

**Client (`packages/client/src/`)**

- `lobby/lobby-state.ts` — _create_: `LobbyState` view model + `lobbyReducer(state, msg)` (pure).
- `lobby/session-store.ts` — _create_: `loadSession`/`saveSession`/`clearSession` over `localStorage`.
- `lobby/lobby-view.ts` — _create_: DOM rendering of menu + waiting room + overlays, with action callbacks.
- `network/connection.ts` — _modify_: new callbacks + `dispatchServerMessage`.
- `main.ts` — _modify_: lobby-first boot; initialize the game on `game-started`/`reconnected`.

**Tests (`packages/client/tests/`)** — mirrors `src/` per repo convention.

- `lobby/lobby-state.test.ts` — _create_.
- `lobby/session-store.test.ts` — _create_.
- `network/connection.test.ts` — _create_.

Run tests from the package dir, e.g. `cd packages/client && npx vitest run tests/lobby/lobby-state.test.ts`.

---

## Task 1: Lobby state reducer

**Files:**

- Create: `packages/client/src/lobby/lobby-state.ts`
- Test: `packages/client/tests/lobby/lobby-state.test.ts`

`RoomMemberView` and `ServerMessage` come from `@orbital-dominion/shared`.

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/lobby/lobby-state.test.ts`:

```typescript
import type { ServerMessage } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { initialLobbyState, lobbyReducer } from '../../src/lobby/lobby-state';

const members = [{ name: 'Ada', role: 'player' as const, ownerId: 1, faction: 1, team: 1, connected: true }];

describe('lobbyReducer', () => {
  it('starts on the menu screen', () => {
    expect(initialLobbyState().screen).toBe('menu');
  });

  it('moves to waiting and records identity on room-created', () => {
    const s = lobbyReducer(initialLobbyState(), {
      type: 'room-created',
      code: 'WXYZ',
      sessionId: 'tok',
      ownerId: 1,
    } as ServerMessage);
    expect(s.screen).toBe('waiting');
    expect(s.code).toBe('WXYZ');
    expect(s.sessionId).toBe('tok');
    expect(s.ownerId).toBe(1);
    expect(s.isHost).toBe(true);
  });

  it('records identity but not host on room-joined', () => {
    const s = lobbyReducer(initialLobbyState(), {
      type: 'room-joined',
      code: 'WXYZ',
      sessionId: 'tok2',
      role: 'player',
      ownerId: 2,
    } as ServerMessage);
    expect(s.screen).toBe('waiting');
    expect(s.isHost).toBe(false);
    expect(s.ownerId).toBe(2);
  });

  it('updates the member list on lobby-update', () => {
    let s = lobbyReducer(initialLobbyState(), {
      type: 'room-created',
      code: 'WXYZ',
      sessionId: 'tok',
      ownerId: 1,
    } as ServerMessage);
    s = lobbyReducer(s, { type: 'lobby-update', state: 'waiting', capacity: 2, members } as ServerMessage);
    expect(s.members).toEqual(members);
    expect(s.capacity).toBe(2);
  });

  it('moves to in-game on game-started and records the player slot', () => {
    let s = lobbyReducer(initialLobbyState(), {
      type: 'room-created',
      code: 'WXYZ',
      sessionId: 'tok',
      ownerId: 1,
    } as ServerMessage);
    s = lobbyReducer(s, {
      type: 'game-started',
      state: {} as never,
      ownerId: 1,
      paused: false,
      pausedBy: 0,
    } as ServerMessage);
    expect(s.screen).toBe('in-game');
  });

  it('records an error message', () => {
    const s = lobbyReducer(initialLobbyState(), { type: 'error', message: 'No such room' } as ServerMessage);
    expect(s.error).toBe('No such room');
  });

  it('flags a takeover invite', () => {
    let s = lobbyReducer(initialLobbyState(), {
      type: 'room-joined',
      code: 'WXYZ',
      sessionId: 't',
      role: 'spectator',
      ownerId: null,
    } as ServerMessage);
    s = lobbyReducer(s, { type: 'invited', fromName: 'Ada' } as ServerMessage);
    expect(s.invitedBy).toBe('Ada');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/lobby/lobby-state.test.ts`
Expected: FAIL — cannot find module `../../src/lobby/lobby-state`.

- [ ] **Step 3: Implement lobby-state.ts**

Create `packages/client/src/lobby/lobby-state.ts`:

```typescript
import type { FactionChoice, RoomMemberView, ServerMessage } from '@orbital-dominion/shared';

export type LobbyScreen = 'menu' | 'waiting' | 'in-game';

export interface LobbyState {
  screen: LobbyScreen;
  code: string | null;
  sessionId: string | null;
  ownerId: number | null;
  isHost: boolean;
  capacity: number;
  members: RoomMemberView[];
  error: string | null;
  /** Name of the player who invited us to take over a slot, or null. */
  invitedBy: string | null;
}

export function initialLobbyState(): LobbyState {
  return {
    screen: 'menu',
    code: null,
    sessionId: null,
    ownerId: null,
    isHost: false,
    capacity: 2,
    members: [],
    error: null,
    invitedBy: null,
  };
}

/** Pure reduction of a server message into the next lobby view model. */
export function lobbyReducer(state: LobbyState, msg: ServerMessage): LobbyState {
  switch (msg.type) {
    case 'room-created':
      return {
        ...state,
        screen: 'waiting',
        code: msg.code,
        sessionId: msg.sessionId,
        ownerId: msg.ownerId,
        isHost: true,
        error: null,
      };
    case 'room-joined':
      return {
        ...state,
        screen: 'waiting',
        code: msg.code,
        sessionId: msg.sessionId,
        ownerId: msg.ownerId,
        isHost: false,
        error: null,
      };
    case 'lobby-update':
      // Membership/capacity refresh only — never changes which screen we're on.
      return { ...state, capacity: msg.capacity, members: msg.members };
    case 'game-started':
      return { ...state, screen: 'in-game', ownerId: msg.ownerId, invitedBy: null, error: null };
    case 'reconnected':
      return { ...state, screen: 'in-game', ownerId: msg.ownerId, error: null };
    case 'invited':
      return { ...state, invitedBy: msg.fromName };
    case 'error':
      return { ...state, error: msg.message };
    default:
      return state;
  }
}

/** Selectable faction options for the picker (the Collective uses modular ships — not yet selectable). */
export const FACTION_OPTIONS: { label: string; value: FactionChoice }[] = [
  { label: 'Hegemony', value: 1 },
  { label: 'Dominion', value: 2 },
  { label: 'Random', value: 'random' },
];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/lobby/lobby-state.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/lobby/lobby-state.ts packages/client/tests/lobby/lobby-state.test.ts
git commit -m "feat(client): add pure lobby-state reducer"
```

---

## Task 2: Session persistence

**Files:**

- Create: `packages/client/src/lobby/session-store.ts`
- Test: `packages/client/tests/lobby/session-store.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/lobby/session-store.test.ts`:

```typescript
import { beforeEach, describe, expect, it } from 'vitest';

import { clearSession, loadSession, saveSession } from '../../src/lobby/session-store';

// jsdom provides localStorage; ensure the client vitest env is jsdom (see Step 3 note).
beforeEach(() => localStorage.clear());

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
    localStorage.setItem('orbital-dominion:session', '{not json');
    expect(loadSession()).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/lobby/session-store.test.ts`
Expected: FAIL — cannot find module. (If it fails because `localStorage` is undefined, the client vitest env is not jsdom — see Step 3 note.)

- [ ] **Step 3: Implement session-store.ts**

Create `packages/client/src/lobby/session-store.ts`:

```typescript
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
```

Note: this test needs the jsdom environment. Check `packages/client/vitest.config.ts` (or the `test.environment` field in `vite.config.ts`). If it is not already `'jsdom'`, add `/** @vitest-environment jsdom */` as the first line of the test file. Do not change the global config if other client tests rely on `node`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/lobby/session-store.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/lobby/session-store.ts packages/client/tests/lobby/session-store.test.ts
git commit -m "feat(client): persist room session in localStorage"
```

---

## Task 3: Network callbacks + dispatch

**Files:**

- Modify: `packages/client/src/network/connection.ts`
- Test: `packages/client/tests/network/connection.test.ts`

The `onmessage` handler is refactored to call a pure `dispatchServerMessage(conn, msg)` so dispatch is testable without a live socket.

- [ ] **Step 1: Write the failing test**

Create `packages/client/tests/network/connection.test.ts`:

```typescript
import type { ServerMessage } from '@orbital-dominion/shared';
import { describe, expect, it, vi } from 'vitest';

import { dispatchServerMessage } from '../../src/network/connection';
import type { Connection } from '../../src/network/connection';

/** A connection-like object with no real WebSocket, for dispatch tests. */
function stub(): Connection {
  return {
    ws: {} as WebSocket,
    connected: true,
    onSnapshot: null,
    onRoomCreated: null,
    onRoomJoined: null,
    onLobbyUpdate: null,
    onGameStarted: null,
    onReconnected: null,
    onInvited: null,
    onPaused: null,
    onPauseReleased: null,
    onResumed: null,
    onError: null,
  };
}

describe('dispatchServerMessage', () => {
  it('routes room-created to onRoomCreated', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onRoomCreated = cb;
    dispatchServerMessage(conn, { type: 'room-created', code: 'WXYZ', sessionId: 'tok', ownerId: 1 });
    expect(cb).toHaveBeenCalledWith('WXYZ', 'tok', 1);
  });

  it('routes lobby-update with the members payload', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onLobbyUpdate = cb;
    const msg: ServerMessage = { type: 'lobby-update', state: 'waiting', capacity: 2, members: [] };
    dispatchServerMessage(conn, msg);
    expect(cb).toHaveBeenCalledWith(msg);
  });

  it('routes game-started to onGameStarted', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onGameStarted = cb;
    const state = {} as never;
    dispatchServerMessage(conn, { type: 'game-started', state, ownerId: 1, paused: false, pausedBy: 0 });
    expect(cb).toHaveBeenCalledWith(1, state, false, 0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/client && npx vitest run tests/network/connection.test.ts`
Expected: FAIL — `dispatchServerMessage` and the new `Connection` callbacks do not exist.

- [ ] **Step 3: Rewrite connection.ts**

Replace `packages/client/src/network/connection.ts`:

```typescript
import type { ClientMessage, RoomMemberView, SerializedSimState, ServerMessage } from '@orbital-dominion/shared';

export interface Connection {
  ws: WebSocket;
  connected: boolean;
  onSnapshot: ((state: SerializedSimState) => void) | null;
  onRoomCreated: ((code: string, sessionId: string, ownerId: number) => void) | null;
  onRoomJoined:
    | ((code: string, sessionId: string, role: 'player' | 'spectator', ownerId: number | null) => void)
    | null;
  onLobbyUpdate: ((msg: { state: 'waiting' | 'playing'; capacity: number; members: RoomMemberView[] }) => void) | null;
  onGameStarted:
    | ((ownerId: number | null, state: SerializedSimState, paused: boolean, pausedBy: number) => void)
    | null;
  onReconnected:
    | ((ownerId: number | null, state: SerializedSimState, paused: boolean, pausedBy: number) => void)
    | null;
  onInvited: ((fromName: string) => void) | null;
  onPaused: ((by: number) => void) | null;
  onPauseReleased: (() => void) | null;
  onResumed: (() => void) | null;
  onError: ((message: string) => void) | null;
}

/** Pure routing of a server message to the connection's callbacks. */
export function dispatchServerMessage(conn: Connection, msg: ServerMessage): void {
  switch (msg.type) {
    case 'snapshot':
      conn.onSnapshot?.(msg.state);
      break;
    case 'room-created':
      conn.onRoomCreated?.(msg.code, msg.sessionId, msg.ownerId);
      break;
    case 'room-joined':
      conn.onRoomJoined?.(msg.code, msg.sessionId, msg.role, msg.ownerId);
      break;
    case 'lobby-update':
      conn.onLobbyUpdate?.({ state: msg.state, capacity: msg.capacity, members: msg.members });
      break;
    case 'game-started':
      conn.onGameStarted?.(msg.ownerId, msg.state, msg.paused, msg.pausedBy);
      break;
    case 'reconnected':
      conn.onReconnected?.(msg.ownerId, msg.state, msg.paused, msg.pausedBy);
      break;
    case 'invited':
      conn.onInvited?.(msg.fromName);
      break;
    case 'paused':
      conn.onPaused?.(msg.by);
      break;
    case 'pause-released':
      conn.onPauseReleased?.();
      break;
    case 'resumed':
      conn.onResumed?.();
      break;
    case 'error':
      conn.onError?.(msg.message);
      break;
  }
}

export function connect(url: string): Connection {
  const conn: Connection = {
    ws: new WebSocket(url),
    connected: false,
    onSnapshot: null,
    onRoomCreated: null,
    onRoomJoined: null,
    onLobbyUpdate: null,
    onGameStarted: null,
    onReconnected: null,
    onInvited: null,
    onPaused: null,
    onPauseReleased: null,
    onResumed: null,
    onError: null,
  };

  conn.ws.onopen = () => {
    conn.connected = true;
  };
  conn.ws.onclose = () => {
    conn.connected = false;
  };
  conn.ws.onerror = () => {
    conn.connected = false;
  };
  conn.ws.onmessage = (event) => {
    dispatchServerMessage(conn, JSON.parse(event.data as string) as ServerMessage);
  };

  return conn;
}

export function send(conn: Connection, msg: ClientMessage): void {
  if (conn.connected) {
    conn.ws.send(JSON.stringify(msg));
  }
}
```

Update `packages/client/src/network/index.ts` to re-export the new symbol:

```typescript
export type { Connection } from './connection';
export { connect, dispatchServerMessage, send } from './connection';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/client && npx vitest run tests/network/connection.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/network/connection.ts packages/client/src/network/index.ts packages/client/tests/network/connection.test.ts
git commit -m "feat(client): room-aware network callbacks with testable dispatch"
```

---

## Task 4: Lobby DOM view

**Files:**

- Create: `packages/client/src/lobby/lobby-view.ts`

This module renders the `menu` and `waiting` screens and the in-game overlays into a container, given a `LobbyState` and a set of action callbacks. It is DOM glue (verified manually in Task 6); keep it dependency-light and free of game logic.

- [ ] **Step 1: Implement lobby-view.ts**

Create `packages/client/src/lobby/lobby-view.ts`:

```typescript
import type { FactionChoice } from '@orbital-dominion/shared';

import { FACTION_OPTIONS, type LobbyState } from './lobby-state';

export interface LobbyActions {
  onCreate(name: string): void;
  onJoin(code: string, name: string): void;
  onSetRole(role: 'player' | 'spectator'): void;
  onSetFaction(faction: FactionChoice): void;
  onStart(): void;
  /** Invite a spectator to take over a vacated slot, by their index in `members`. */
  onInvite(index: number): void;
  onAcceptInvite(): void;
}

const NAME_KEY = 'orbital-dominion:name';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

/** Create the lobby root and return a render function driven by LobbyState. */
export function createLobbyView(actions: LobbyActions): { root: HTMLElement; render: (state: LobbyState) => void } {
  const root = el('div', { className: 'lobby' });
  root.style.cssText =
    'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-family:monospace;color:#cfe;background:#001018;z-index:10;';

  const render = (state: LobbyState): void => {
    if (state.screen === 'in-game') {
      root.style.display = 'none';
      // Overlays (disconnect banner, invite prompt) are rendered by main.ts, not here.
      return;
    }
    root.style.display = 'flex';
    root.replaceChildren();

    if (state.screen === 'menu') {
      const panel = el('div');
      const name = el('input', { placeholder: 'Your name', value: localStorage.getItem(NAME_KEY) ?? '' });
      const code = el('input', { placeholder: 'Room code', maxLength: 4 });
      const create = el('button', { textContent: 'Create room' });
      const join = el('button', { textContent: 'Join room' });
      create.onclick = () => {
        localStorage.setItem(NAME_KEY, name.value);
        actions.onCreate(name.value || 'Player');
      };
      join.onclick = () => {
        localStorage.setItem(NAME_KEY, name.value);
        actions.onJoin(code.value.toUpperCase(), name.value || 'Player');
      };
      panel.append(el('h1', { textContent: 'Orbital Dominion' }), name, el('br'), create, el('hr'), code, join);
      if (state.error) panel.append(el('p', { textContent: state.error, style: 'color:#f88' as never }));
      root.append(panel);
      return;
    }

    // waiting
    const panel = el('div');
    panel.append(
      el('h2', { textContent: `Room ${state.code}` }),
      el('p', { textContent: 'Share this code with your opponent.' }),
    );

    const list = el('ul');
    state.members.forEach((m, index) => {
      const li = el('li', {
        textContent: `${m.name} — ${m.role}${m.role === 'player' ? ` (P${m.ownerId})` : ''}${m.connected ? '' : ' [disconnected]'}`,
      });
      // A player may invite a spectator (by their index) to fill a vacated slot.
      if (state.ownerId !== null && m.role === 'spectator') {
        const invite = el('button', { textContent: 'Invite' });
        invite.onclick = () => actions.onInvite(index);
        li.append(invite);
      }
      list.append(li);
    });
    panel.append(list);

    // Own controls: role toggle + faction picker.
    const playerSlotsFull = state.members.filter((m) => m.role === 'player').length >= state.capacity;
    const me = state.members.find((m) => m.ownerId === state.ownerId && state.ownerId !== null);
    const toPlayer = el('button', { textContent: 'Be a player', disabled: playerSlotsFull && me?.role !== 'player' });
    const toSpectator = el('button', { textContent: 'Spectate' });
    toPlayer.onclick = () => actions.onSetRole('player');
    toSpectator.onclick = () => actions.onSetRole('spectator');
    panel.append(toPlayer, toSpectator);

    if (me?.role === 'player') {
      const faction = el('select');
      for (const opt of FACTION_OPTIONS) {
        faction.append(
          el('option', { value: String(opt.value), textContent: opt.label, selected: me.faction === opt.value }),
        );
      }
      faction.onchange = () => {
        const raw = faction.value;
        actions.onSetFaction(raw === 'random' ? 'random' : Number(raw));
      };
      panel.append(el('br'), el('label', { textContent: 'Faction: ' }), faction);
    }

    if (state.isHost) {
      const start = el('button', { textContent: 'Start game', disabled: !playerSlotsFull });
      start.onclick = () => actions.onStart();
      panel.append(el('hr'), start);
    } else {
      panel.append(el('hr'), el('p', { textContent: 'Waiting for host to start…' }));
    }

    if (state.error) panel.append(el('p', { textContent: state.error, style: 'color:#f88' as never }));
    root.append(panel);
  };

  return { root, render };
}
```

The invite uses the member's **index** in `state.members` (the same order the server sends in `lobby-update`), so the server can map it back to the spectator's private sessionId — see the `invite-spectator { targetIndex }` message in the server plan. Session tokens are never exposed in `RoomMemberView`.

- [ ] **Step 2: Typecheck**

Run: `cd packages/client && npx tsc --noEmit` (or `npm run typecheck` from root)
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/lobby/lobby-view.ts
git commit -m "feat(client): lobby DOM view for menu and waiting room"
```

---

## Task 5: Restructure main.ts (lobby-first boot)

**Files:**

- Modify: `packages/client/src/main.ts`

The game (Pixi app + input + render loop) must initialize only when entering `in-game`. Extract the existing game setup into an `initGame(conn, ownerId)` function and gate it behind lobby state.

- [ ] **Step 1: Extract game initialization**

In `packages/client/src/main.ts`, move everything that currently happens after `const conn = connect(...)` (creating the Pixi `Application`, scene, session, input binding, HUD, pause menu, render loop) into a new function:

```typescript
async function initGame(
  conn: Connection,
  ownerId: number | null,
  initialState: SerializedSimState,
  paused: boolean,
  pausedBy: number,
): Promise<void> {
  // ... the existing boot() body from `const app = new Application()` down to
  // `app.ticker.add(createRenderLoop(...))`, with these changes:
  //   - session.playerSlot = ownerId ?? 0;
  //   - inputState.paused = paused; session.pausedBy = pausedBy;
  //   - applySnapshot(session, maneuver, inputState, deserializeState(initialState), true, snapshotDeps);
  //   - delete the old `conn.onJoined = ...` block (replaced by the call site below)
  //   - keep conn.onSnapshot / onPaused / onResumed / onPauseReleased / onError wiring
}
```

`initGame` no longer calls `connect` — it receives the already-open `conn`. Remove the top-level `connect('ws://localhost:4000')` from the old `boot`.

- [ ] **Step 2: Build the lobby boot**

Replace the top-level `boot()` with a lobby-driven boot:

```typescript
import { connect, send } from './network';
import type { Connection } from './network';
import type { SerializedSimState } from '@orbital-dominion/shared';
import { createLobbyView } from './lobby/lobby-view';
import { initialLobbyState, lobbyReducer } from './lobby/lobby-state';
import { clearSession, loadSession, saveSession } from './lobby/session-store';

function boot(): void {
  const conn = connect('ws://localhost:4000');
  let lobby = initialLobbyState();
  let gameStarted = false;

  const view = createLobbyView({
    onCreate: (name) => send(conn, { type: 'create', name }),
    onJoin: (code, name) => send(conn, { type: 'join', code, name }),
    onSetRole: (role) => send(conn, { type: 'set-role', role }),
    onSetFaction: (faction) => send(conn, { type: 'set-faction', faction }),
    onStart: () => send(conn, { type: 'start' }),
    onInvite: (index) => send(conn, { type: 'invite-spectator', targetIndex: index }),
    onAcceptInvite: () => send(conn, { type: 'accept-invite' }),
  });
  document.body.append(view.root);

  const apply = (next: typeof lobby): void => {
    lobby = next;
    view.render(lobby);
  };

  conn.onRoomCreated = (code, sessionId, ownerId) => {
    saveSession({ code, sessionId });
    apply(lobbyReducer(lobby, { type: 'room-created', code, sessionId, ownerId }));
  };
  conn.onRoomJoined = (code, sessionId, role, ownerId) => {
    saveSession({ code, sessionId });
    apply(lobbyReducer(lobby, { type: 'room-joined', code, sessionId, role, ownerId }));
  };
  conn.onLobbyUpdate = (msg) => apply(lobbyReducer(lobby, { type: 'lobby-update', ...msg }));
  conn.onInvited = (fromName) => {
    apply(lobbyReducer(lobby, { type: 'invited', fromName }));
    // Minimal prompt: confirm to accept the takeover.
    if (confirm(`${fromName} invites you to take over a slot. Accept?`)) send(conn, { type: 'accept-invite' });
  };
  conn.onError = (message) => apply(lobbyReducer(lobby, { type: 'error', message }));

  const enterGame = (ownerId: number | null, state: SerializedSimState, paused: boolean, pausedBy: number): void => {
    apply(lobbyReducer(lobby, { type: 'game-started', state, ownerId, paused, pausedBy }));
    if (gameStarted) return; // a reconnect re-enters but the game is already initialized
    gameStarted = true;
    void initGame(conn, ownerId, state, paused, pausedBy);
  };
  conn.onGameStarted = (ownerId, state, paused, pausedBy) => enterGame(ownerId, state, paused, pausedBy);
  conn.onReconnected = (ownerId, state, paused, pausedBy) => enterGame(ownerId, state, paused, pausedBy);

  // Auto-reconnect on reload if we have a stored session.
  const saved = loadSession();
  conn.ws.addEventListener('open', () => {
    if (saved) send(conn, { type: 'reconnect', code: saved.code, sessionId: saved.sessionId });
  });
  // If reconnect fails, the server sends `error`; clear the stale session so the menu shows.
  const priorOnError = conn.onError;
  conn.onError = (message) => {
    if (saved && lobby.screen === 'menu') clearSession();
    priorOnError?.(message);
  };
}

boot();
```

- [ ] **Step 3: Wire the in-game pause/quit and overlays**

Inside `initGame`, keep the existing `conn.onPaused`/`onResumed`/`onPauseReleased` handlers. For the **quit** button in the pause menu, also `clearSession()` before `location.reload()` so a quit doesn't auto-rejoin:

```typescript
const pauseMenu = createPauseMenu({
  onResume: () => send(conn, { type: 'resume' }),
  onQuit: () => {
    clearSession();
    conn.ws.close();
    location.reload();
  },
});
```

The disconnect/auto-pause banner reuses the existing pause UI: the server already broadcasts `paused`/`resumed` around disconnect grace (server plan Task 10), so no extra client overlay is required for v1. (A dedicated countdown banner can be a later polish task.)

- [ ] **Step 4: Typecheck + build**

Run: `npm run typecheck` (root)
Expected: PASS — no remaining references to the removed `conn.onJoined`.

Run: `cd packages/client && npx vite build`
Expected: build succeeds.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/main.ts
git commit -m "feat(client): lobby-first boot, initialize game on start/reconnect"
```

---

## Task 6: End-to-end manual verification

**Files:** none (verification only).

- [ ] **Step 1: Start server + client**

Run (root): `npm run dev`
Expected: server on :4000, client on :3000.

- [ ] **Step 2: Create + join a room in two tabs**

- Tab A (http://localhost:3000): enter a name, click **Create room** → a 4-letter code appears in the waiting room; you are host.
- Tab B: enter a name + the code, click **Join room** → both tabs' member lists show two players.
- In Tab B, change faction in the picker → Tab A's list reflects it via `lobby-update`.
- Tab A clicks **Start game** → both tabs enter the Pixi game; units are present and controllable for the owning player.

Expected: two independent tabs share one match; a third tab creating a _different_ room runs a separate match simultaneously (open a third and fourth tab to confirm isolation).

- [ ] **Step 3: Reconnect**

- In Tab B (a player), reload the page mid-game.
  Expected: Tab B auto-rejoins the same room and resumes; the match auto-pauses during the drop and resumes on return. Tab A sees `paused` then `resumed`.

- [ ] **Step 4: Takeover**

- Open Tab C and join the room as a spectator (slots full → spectator).
- Reload Tab B and do **not** let it reconnect quickly (or close it); while the slot is disconnected, in Tab A click **Invite** next to the spectator; accept in Tab C.
  Expected: Tab C becomes the player for that slot, the match resumes, and a returning Tab B is a spectator.

- [ ] **Step 5: Record results**

Note any deviation. All four flows passing = client feature complete.

---

## Self-review notes for the implementer

- **Invite addressing:** `invite-spectator` carries `targetIndex` (position in `members`), not a session token — the server resolves it to the spectator's private sessionId. This matches the server plan's protocol; tokens are never sent to other clients.
- **`playerSlot` == `ownerId`:** the existing game code (`getPlayerSlot`, `resolvePauseToggle`) treats slot as 1/2/0; map `ownerId ?? 0` into `session.playerSlot`.
- **The old `joined` message is gone** — ensure no client code references `conn.onJoined` after this plan.
- **Spectators receive `snapshot`s but `ownerId` is null** — `initGame` must tolerate a null slot (read-only view; burns are rejected server-side anyway).
