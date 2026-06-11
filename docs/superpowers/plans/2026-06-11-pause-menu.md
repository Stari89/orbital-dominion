# Pause Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A synchronized pause menu — any player pausing halts the sim for everyone and opens a menu on every client; only the pauser (or anyone, after ownership release on disconnect) may resume; spectators cannot pause.

**Architecture:** Pause ownership (`pausedBy`) lives on the server `Match` and is enforced in `handleMessage`/`handleClose`. State travels via protocol events (`paused` gains `by`, new `pause-released`) plus new `paused`/`pausedBy` fields on the `joined` message for late joiners. The client renders a vanilla-DOM overlay menu (hud.ts pattern) and keeps a layered Escape handler (cancel planning → deselect → toggle pause).

**Tech Stack:** TypeScript (strict, ESM), Bun WS server, Vitest, vanilla DOM. Spec: `docs/superpowers/specs/2026-06-11-pause-menu-design.md`.

**Branch:** `feature/pause-menu` (already created, spec committed).

**Conventions that apply to every task:**

- Run single-package tests from the package dir: `cd packages/server && npx vitest run tests/ws-server.test.ts`.
- `noUncheckedIndexedAccess` is on — use `!` on indexed reads you know are present (existing style).
- Commit messages: conventional commits, **no AI attribution of any kind** (no Co-Authored-By, no "Generated with").
- lint-staged + prettier run automatically on commit.

## File structure

| File                                               | Action | Responsibility                                                                |
| -------------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| `packages/shared/src/network/protocol.ts`          | Modify | `paused` gains `by`; new `pause-released`; `joined` gains `paused`/`pausedBy` |
| `packages/server/src/match.ts`                     | Modify | `Match.pausedBy` field                                                        |
| `packages/server/src/network/ws-server.ts`         | Modify | pause/resume permission rules, disconnect release, joined fields              |
| `packages/server/tests/ws-server.test.ts`          | Modify | server-rule tests                                                             |
| `packages/client/src/network/connection.ts`        | Modify | `onPaused(by)`, `onPauseReleased`, `onJoined(..., paused, pausedBy)`          |
| `packages/client/tests/network/connection.test.ts` | Modify | dispatch tests for new payloads                                               |
| `packages/client/src/ui/pause-menu.ts`             | Create | pure permission/text helpers + DOM overlay menu                               |
| `packages/client/tests/ui/pause-menu.test.ts`      | Create | tests for the pure helpers (node env, no DOM)                                 |
| `packages/client/src/ui/hud.ts`                    | Modify | remove `#hud-pause` indicator and `HudState.paused`                           |
| `packages/client/src/ui/index.ts`                  | Modify | barrel exports for pause-menu                                                 |
| `packages/client/src/input/controls.ts`            | Modify | remove keyboard handler (Space/Escape move to main.ts)                        |
| `packages/client/src/main.ts`                      | Modify | pausedBy tracking, menu wiring, layered Escape, permission-aware Space        |

---

### Task 1: Server pause/resume ownership rules

**Files:**

- Modify: `packages/shared/src/network/protocol.ts`
- Modify: `packages/server/src/match.ts`
- Modify: `packages/server/src/network/ws-server.ts`
- Test: `packages/server/tests/ws-server.test.ts`

- [ ] **Step 1: Write the failing tests**

Append to `packages/server/tests/ws-server.test.ts` (the `fakeWs`/`makeServer` helpers already exist at the top of the file):

```ts
describe('pause handling', () => {
  it('lets a player pause and broadcasts who paused', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });

    expect(server.match.paused).toBe(true);
    expect(server.match.pausedBy).toBe(1);
    const last = JSON.parse(b.sent.at(-1)!) as { type: string; by: number };
    expect(last).toEqual({ type: 'paused', by: 1 });
  });

  it('rejects a spectator pause with an error and leaves the match running', () => {
    const server = makeServer();
    const [a, b, spec] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, spec);

    handleMessage(server, spec, { type: 'pause' });

    expect(server.match.paused).toBe(false);
    expect(server.match.pausedBy).toBe(0);
    expect((JSON.parse(spec.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects pause while already paused, keeping the original owner', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleMessage(server, b, { type: 'pause' });

    expect(server.match.pausedBy).toBe(1);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects resume from the player who did not pause', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleMessage(server, b, { type: 'resume' });

    expect(server.match.paused).toBe(true);
    expect(server.match.pausedBy).toBe(1);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects resume while not paused', () => {
    const server = makeServer();
    const a = fakeWs();
    handleOpen(server, a);

    handleMessage(server, a, { type: 'resume' });

    expect(server.match.paused).toBe(false);
    expect((JSON.parse(a.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('lets the pauser resume and broadcasts resumed', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleMessage(server, a, { type: 'resume' });

    expect(server.match.paused).toBe(false);
    expect(server.match.pausedBy).toBe(0);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('resumed');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: FAIL — `pausedBy` does not exist on `Match` (TS error) / error messages not sent.

- [ ] **Step 3: Implement**

In `packages/shared/src/network/protocol.ts`, replace the `ServerMessage` type:

```ts
// Server → Client messages
export type ServerMessage =
  | { type: 'snapshot'; state: SerializedSimState }
  | { type: 'joined'; playerId: string; playerSlot: number; state: SerializedSimState }
  | { type: 'paused'; by: number }
  | { type: 'resumed' }
  | { type: 'error'; message: string };
```

(`pause-released` and the `joined` fields come in Tasks 2–3.)

In `packages/server/src/match.ts`, add `pausedBy` to the `Match` interface (after `paused`):

```ts
export interface Match {
  state: MatchState;
  paused: boolean;
  /** Slot that paused (1/2); 0 = not paused, or ownership released after the pauser disconnected. */
  pausedBy: number;
  pendingCommands: PendingBurn[];
  onSnapshot: ((state: SerializedSimState) => void) | null;
}
```

and in `createMatch`'s return statement:

```ts
return { state, paused: false, pausedBy: 0, pendingCommands: [], onSnapshot: null };
```

In `packages/server/src/network/ws-server.ts`, replace the `pause`/`resume` cases in `handleMessage`:

```ts
    case 'pause': {
      const slot = server.slots.get(ws) ?? 0;
      if (slot === 0) {
        const err: ServerMessage = { type: 'error', message: 'Spectators cannot pause' };
        ws.send(JSON.stringify(err));
        return;
      }
      if (server.match.paused) {
        const err: ServerMessage = { type: 'error', message: 'Game is already paused' };
        ws.send(JSON.stringify(err));
        return;
      }
      server.match.paused = true;
      server.match.pausedBy = slot;
      broadcast(server, { type: 'paused', by: slot });
      break;
    }
    case 'resume': {
      const slot = server.slots.get(ws) ?? 0;
      const { match } = server;
      // Pauser may resume; after ownership release (pausedBy === 0) any player may.
      const allowed = match.paused && slot !== 0 && (match.pausedBy === slot || match.pausedBy === 0);
      if (!allowed) {
        const err: ServerMessage = { type: 'error', message: 'Cannot resume' };
        ws.send(JSON.stringify(err));
        return;
      }
      match.paused = false;
      match.pausedBy = 0;
      broadcast(server, { type: 'resumed' });
      break;
    }
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: PASS (all, including the pre-existing slot/burn tests).

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/network/protocol.ts packages/server/src/match.ts packages/server/src/network/ws-server.ts packages/server/tests/ws-server.test.ts
git commit -m "feat: server-enforced pause ownership (players only, pauser resumes)"
```

---

### Task 2: Release pause ownership when the pauser disconnects

**Files:**

- Modify: `packages/shared/src/network/protocol.ts`
- Modify: `packages/server/src/network/ws-server.ts`
- Test: `packages/server/tests/ws-server.test.ts`

- [ ] **Step 1: Write the failing test**

Append inside the `describe('pause handling', ...)` block:

```ts
it('releases ownership when the pauser disconnects: stays paused, other player may resume', () => {
  const server = makeServer();
  const [a, b, spec] = [fakeWs(), fakeWs(), fakeWs()];
  handleOpen(server, a);
  handleOpen(server, b);
  handleOpen(server, spec);

  handleMessage(server, a, { type: 'pause' });
  handleClose(server, a);

  expect(server.match.paused).toBe(true);
  expect(server.match.pausedBy).toBe(0);
  expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('pause-released');

  // Spectator still cannot resume after release...
  handleMessage(server, spec, { type: 'resume' });
  expect(server.match.paused).toBe(true);

  // ...but the remaining player can.
  handleMessage(server, b, { type: 'resume' });
  expect(server.match.paused).toBe(false);
  expect(server.match.pausedBy).toBe(0);
});

it('does not release ownership when a non-pauser disconnects', () => {
  const server = makeServer();
  const [a, b] = [fakeWs(), fakeWs()];
  handleOpen(server, a);
  handleOpen(server, b);

  handleMessage(server, a, { type: 'pause' });
  handleClose(server, b);

  expect(server.match.paused).toBe(true);
  expect(server.match.pausedBy).toBe(1);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: FAIL — `pause-released` is not a valid `ServerMessage` (TS) / `pausedBy` stays 1 after close.

- [ ] **Step 3: Implement**

In `packages/shared/src/network/protocol.ts`, add the variant to `ServerMessage` (after `paused`):

```ts
  | { type: 'paused'; by: number }
  | { type: 'pause-released' }
```

In `packages/server/src/network/ws-server.ts`, replace `handleClose`:

```ts
export function handleClose(server: GameServer, ws: ServerWebSocket): void {
  const slot = server.slots.get(ws) ?? 0;
  server.clients.delete(ws);
  server.slots.delete(ws);
  // Pauser left: keep the game paused but let the remaining player resume.
  if (server.match.paused && slot !== 0 && server.match.pausedBy === slot) {
    server.match.pausedBy = 0;
    broadcast(server, { type: 'pause-released' });
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/network/protocol.ts packages/server/src/network/ws-server.ts packages/server/tests/ws-server.test.ts
git commit -m "feat: release pause ownership when the pausing player disconnects"
```

---

### Task 3: `joined` message carries pause state for late joiners

**Files:**

- Modify: `packages/shared/src/network/protocol.ts`
- Modify: `packages/server/src/network/ws-server.ts`
- Test: `packages/server/tests/ws-server.test.ts`

- [ ] **Step 1: Write the failing test**

Append inside `describe('pause handling', ...)`:

```ts
it('reports pause state in the joined message for late joiners', () => {
  const server = makeServer();
  const a = fakeWs();
  handleOpen(server, a);
  handleMessage(server, a, { type: 'pause' });

  const late = fakeWs();
  handleOpen(server, late);

  const joined = JSON.parse(late.sent[0]!) as { type: string; paused: boolean; pausedBy: number };
  expect(joined.type).toBe('joined');
  expect(joined.paused).toBe(true);
  expect(joined.pausedBy).toBe(1);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: FAIL — `joined.paused` is `undefined`.

- [ ] **Step 3: Implement**

In `packages/shared/src/network/protocol.ts`, replace the `joined` variant:

```ts
  | {
      type: 'joined';
      playerId: string;
      playerSlot: number;
      state: SerializedSimState;
      paused: boolean;
      pausedBy: number;
    }
```

In `packages/server/src/network/ws-server.ts` `handleOpen`, replace the `joinMsg` literal:

```ts
const joinMsg: ServerMessage = {
  type: 'joined',
  playerId: slot === 0 ? 'spectator' : `player${slot}`,
  playerSlot: slot,
  state: serializeState(server.match),
  paused: server.match.paused,
  pausedBy: server.match.pausedBy,
};
```

- [ ] **Step 4: Run tests + typecheck to verify**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: PASS.

Run from repo root: `npm run typecheck`
Expected: PASS (the client compiles — its `onJoined` dispatch ignores the new fields until Task 4).

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/network/protocol.ts packages/server/src/network/ws-server.ts packages/server/tests/ws-server.test.ts
git commit -m "feat: include pause state in the joined message"
```

---

### Task 4: Client connection surfaces pause ownership

**Files:**

- Modify: `packages/client/src/network/connection.ts`
- Test: `packages/client/tests/network/connection.test.ts`

- [ ] **Step 1: Write the failing tests**

In `packages/client/tests/network/connection.test.ts`:

(a) In the existing `'connects and dispatches joined/snapshot lifecycle messages'` test, update the joined/paused messages and assertions:

```ts
ws.message({ type: 'joined', playerId: 'player1', playerSlot: 1, state: sampleState, paused: false, pausedBy: 0 });
ws.message({ type: 'snapshot', state: sampleState });
ws.message({ type: 'paused', by: 1 });
ws.message({ type: 'resumed' });

expect(joined).toHaveBeenCalledWith(1, sampleState, false, 0);
expect(snapshot).toHaveBeenCalledWith(sampleState);
expect(paused).toHaveBeenCalledWith(1);
expect(resumed).toHaveBeenCalledTimes(1);
```

(b) Add a new test after it:

```ts
it('dispatches pause ownership through paused, pause-released, and joined', () => {
  const conn = connect('ws://localhost:4000');
  const ws = MockWebSocket.instances[0]!;
  const joined = vi.fn();
  const paused = vi.fn();
  const released = vi.fn();

  conn.onJoined = joined;
  conn.onPaused = paused;
  conn.onPauseReleased = released;

  ws.open();
  ws.message({ type: 'joined', playerId: 'spectator', playerSlot: 0, state: sampleState, paused: true, pausedBy: 2 });
  ws.message({ type: 'paused', by: 2 });
  ws.message({ type: 'pause-released' });

  expect(joined).toHaveBeenCalledWith(0, sampleState, true, 2);
  expect(paused).toHaveBeenCalledWith(2);
  expect(released).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd packages/client && npx vitest run tests/network/connection.test.ts`
Expected: FAIL — `onPauseReleased` does not exist on `Connection` (TS error).

- [ ] **Step 3: Implement**

In `packages/client/src/network/connection.ts`, update the interface:

```ts
export interface Connection {
  ws: WebSocket;
  onSnapshot: ((state: SerializedSimState) => void) | null;
  onJoined: ((playerSlot: number, state: SerializedSimState, paused: boolean, pausedBy: number) => void) | null;
  onPaused: ((by: number) => void) | null;
  onPauseReleased: (() => void) | null;
  onResumed: (() => void) | null;
  onError: ((message: string) => void) | null;
  connected: boolean;
}
```

Add `onPauseReleased: null,` to the `conn` literal in `connect` (after `onPaused: null,`), and update the message dispatch:

```ts
      case 'joined':
        conn.onJoined?.(msg.playerSlot, msg.state, msg.paused, msg.pausedBy);
        break;
      case 'paused':
        conn.onPaused?.(msg.by);
        break;
      case 'pause-released':
        conn.onPauseReleased?.();
        break;
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd packages/client && npx vitest run tests/network/connection.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/network/connection.ts packages/client/tests/network/connection.test.ts
git commit -m "feat: surface pause ownership through the client connection"
```

---

### Task 5: Pause-menu permission and text helpers (pure functions)

**Files:**

- Create: `packages/client/src/ui/pause-menu.ts`
- Test: `packages/client/tests/ui/pause-menu.test.ts`

These pure helpers are the unit-testable core; the DOM wrapper comes in Task 6. Client tests run in the default node environment (no jsdom), which is why the logic lives in plain functions.

- [ ] **Step 1: Write the failing tests**

Create `packages/client/tests/ui/pause-menu.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd packages/client && npx vitest run tests/ui/pause-menu.test.ts`
Expected: FAIL — cannot resolve `../../src/ui/pause-menu`.

- [ ] **Step 3: Implement**

Create `packages/client/src/ui/pause-menu.ts`:

```ts
/**
 * Pause-menu permission and text helpers. Pure functions, kept separate from
 * the DOM below so they can be unit-tested in a node environment.
 *
 * `pausedBy`: 1/2 = the pausing player's slot; 0 = ownership released (the
 * pauser disconnected while paused — any player may resume).
 */
export function canResume(localSlot: number, pausedBy: number): boolean {
  return localSlot > 0 && (pausedBy === 0 || pausedBy === localSlot);
}

export function pauseInfoText(pausedBy: number): string {
  return pausedBy === 0 ? 'Pause released — any player may resume' : `Paused by Player ${pausedBy}`;
}

export function resumeHint(localSlot: number, pausedBy: number): string | null {
  if (canResume(localSlot, pausedBy)) return null;
  if (localSlot === 0) return 'Spectators cannot resume';
  return `Only Player ${pausedBy} can resume`;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd packages/client && npx vitest run tests/ui/pause-menu.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/ui/pause-menu.ts packages/client/tests/ui/pause-menu.test.ts
git commit -m "feat: pause-menu permission and text helpers"
```

---

### Task 6: Pause-menu DOM overlay; retire the HUD pause indicator

**Files:**

- Modify: `packages/client/src/ui/pause-menu.ts`
- Modify: `packages/client/src/ui/hud.ts`
- Modify: `packages/client/src/ui/index.ts`
- Modify: `packages/client/src/main.ts` (only the `updateHud` call — full wiring is Task 7)

No new unit tests: the DOM factory follows the untested `createHud` pattern (node test env, no jsdom); all decision logic was tested in Task 5. Manual verification happens in Task 8.

- [ ] **Step 1: Add the DOM module**

Append to `packages/client/src/ui/pause-menu.ts`:

```ts
export interface PauseMenuState {
  paused: boolean;
  pausedBy: number;
  /** 1 or 2 for players, 0 for spectator. */
  localSlot: number;
  tick: number;
  time: number;
}

export interface PauseMenuHandlers {
  onResume: () => void;
  onQuit: () => void;
}

const OVERLAY_STYLE = `
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: none;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  font-family: "Courier New", "Lucida Console", monospace;
  font-size: 12px;
  color: #33ff33;
  z-index: 10;
`;

const PANEL_STYLE = `
  background: rgba(10, 10, 10, 0.9);
  border: 1px solid #1a3a1a;
  padding: 24px 48px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const BUTTON_STYLE = `
  background: rgba(10, 30, 10, 0.9);
  border: 1px solid #33ff33;
  color: #33ff33;
  font-family: inherit;
  font-size: 12px;
  padding: 6px 16px;
  cursor: pointer;
`;

/**
 * Create the pause-menu overlay and append it to document.body.
 * Hidden until updatePauseMenu is called with paused: true. The overlay
 * intercepts pointer events while visible, blocking canvas input.
 */
export function createPauseMenu(handlers: PauseMenuHandlers): HTMLElement {
  const root = document.createElement('div');
  root.style.cssText = OVERLAY_STYLE;
  root.innerHTML = `
    <div style="${PANEL_STYLE}">
      <div style="font-size: 18px; letter-spacing: 4px; margin-bottom: 8px;">⏸ PAUSED</div>
      <div id="pause-info"></div>
      <div id="pause-stats" style="color: #1f9f1f; margin-bottom: 12px;"></div>
      <button id="pause-resume" style="${BUTTON_STYLE}">RESUME</button>
      <div id="pause-hint" style="font-size: 10px; color: #1f9f1f;"></div>
      <button id="pause-settings" style="${BUTTON_STYLE} opacity: 0.4; cursor: default;" disabled>SETTINGS</button>
      <button id="pause-quit" style="${BUTTON_STYLE}">QUIT</button>
    </div>
  `;
  root.querySelector<HTMLButtonElement>('#pause-resume')!.addEventListener('click', handlers.onResume);
  root.querySelector<HTMLButtonElement>('#pause-quit')!.addEventListener('click', handlers.onQuit);
  document.body.appendChild(root);
  return root;
}

export function updatePauseMenu(root: HTMLElement, state: PauseMenuState): void {
  root.style.display = state.paused ? 'flex' : 'none';
  if (!state.paused) return;

  root.querySelector<HTMLElement>('#pause-info')!.textContent = pauseInfoText(state.pausedBy);
  const you = state.localSlot > 0 ? `PLAYER ${state.localSlot}` : 'SPECTATOR';
  root.querySelector<HTMLElement>('#pause-stats')!.textContent =
    `TICK ${state.tick} | T: ${state.time.toFixed(1)}s | YOU: ${you}`;

  const allowed = canResume(state.localSlot, state.pausedBy);
  const resumeBtn = root.querySelector<HTMLButtonElement>('#pause-resume')!;
  resumeBtn.disabled = !allowed;
  resumeBtn.style.opacity = allowed ? '1' : '0.4';
  resumeBtn.style.cursor = allowed ? 'pointer' : 'default';
  root.querySelector<HTMLElement>('#pause-hint')!.textContent = resumeHint(state.localSlot, state.pausedBy) ?? '';
}
```

- [ ] **Step 2: Retire the HUD pause indicator**

In `packages/client/src/ui/hud.ts`:

1. Remove `paused: boolean;` from `HudState`.
2. Remove the `#hud-pause` div from the `createHud` innerHTML.
3. Remove these lines from `updateHud`:

```ts
const pauseEl = root.querySelector<HTMLElement>('#hud-pause')!;
```

```ts
pauseEl.style.display = state.paused ? 'block' : 'none';
```

In `packages/client/src/main.ts`, remove the line `paused: inputState.paused,` from the `updateHud(hudRoot, { ... })` call in the ticker (otherwise the excess property fails typecheck).

- [ ] **Step 3: Export from the barrel**

Replace `packages/client/src/ui/index.ts`:

```ts
export type { HudState } from './hud';
export { createHud, updateHud } from './hud';
export type { PauseMenuHandlers, PauseMenuState } from './pause-menu';
export { canResume, createPauseMenu, pauseInfoText, resumeHint, updatePauseMenu } from './pause-menu';
```

- [ ] **Step 4: Verify**

Run from repo root: `npm run typecheck && npm run test`
Expected: both PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/ui/pause-menu.ts packages/client/src/ui/hud.ts packages/client/src/ui/index.ts packages/client/src/main.ts
git commit -m "feat: pause-menu overlay replaces the HUD pause indicator"
```

---

### Task 7: Wire the menu into main.ts; layered Escape; permission-aware Space

**Files:**

- Modify: `packages/client/src/main.ts`
- Modify: `packages/client/src/input/controls.ts`

No new unit tests: this is glue between already-tested pieces (connection callbacks, pure permission helpers, server rules). Manual verification in Task 8.

- [ ] **Step 1: Remove the keyboard handler from controls.ts**

In `packages/client/src/input/controls.ts`, delete the whole `onKeyDown` function:

```ts
const onKeyDown = (e: KeyboardEvent): void => {
  if (e.code === 'Space') {
    inputState.paused = !inputState.paused;
    e.preventDefault();
  } else if (e.code === 'Escape') {
    inputState.selectedParticle = null;
  }
};
```

and its registration/cleanup lines:

```ts
window.addEventListener('keydown', onKeyDown);
```

```ts
window.removeEventListener('keydown', onKeyDown);
```

Rationale: Space toggling `inputState.paused` locally desyncs from the server (the pause flag must only change on server messages), and Escape-deselect moves into main.ts so the layering order is explicit. Both keys are now owned by main.ts. (`InputState.paused` itself stays — it mirrors the server's pause state.)

- [ ] **Step 2: Wire pause state, menu, and keys in main.ts**

All edits in `packages/client/src/main.ts`:

(a) Extend the `./ui` import:

```ts
import { canResume, createHud, createPauseMenu, updateHud, updatePauseMenu } from './ui';
```

(b) After `let playerSlot = 0;`, add:

```ts
let pausedBy = 0;
```

(c) Replace the connection pause callbacks (`conn.onJoined`, `conn.onPaused`, `conn.onResumed` — keep `conn.onSnapshot` and `conn.onError` as they are):

```ts
conn.onJoined = (slot, serializedState, paused, pausedBySlot) => {
  playerSlot = slot;
  inputState.paused = paused;
  pausedBy = pausedBySlot;
  applyState(deserializeState(serializedState), true);
};

conn.onPaused = (by) => {
  inputState.paused = true;
  pausedBy = by;
};

conn.onResumed = () => {
  inputState.paused = false;
  pausedBy = 0;
};

conn.onPauseReleased = () => {
  pausedBy = 0;
};
```

(d) Replace the capture-phase `window.addEventListener('keydown', ...)` block with:

```ts
// The local pause flag changes only on server messages — these handlers just
// send requests the server is expected to accept.
const togglePause = (): void => {
  if (!inputState.paused) {
    if (playerSlot > 0) send(conn, { type: 'pause' });
  } else if (canResume(playerSlot, pausedBy)) {
    send(conn, { type: 'resume' });
  }
};

// Escape is layered: cancel burn-planning -> deselect -> toggle pause menu.
// Space stays as a quick pause toggle.
window.addEventListener(
  'keydown',
  (event) => {
    if (event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (maneuver.phase === 'planning') {
        cancelPlanning(maneuver);
        return;
      }
      if (inputState.selectedParticle !== null) {
        clearSelection();
        return;
      }
      togglePause();
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      event.stopImmediatePropagation();
      togglePause();
    }
  },
  { capture: true },
);
```

(e) After the `const hudRoot = createHud();` line, add:

```ts
const pauseMenu = createPauseMenu({
  onResume: () => {
    send(conn, { type: 'resume' });
  },
  onQuit: () => {
    conn.ws.close();
    location.reload();
  },
});
```

(f) At the end of the ticker callback, right after the `updateHud(hudRoot, { ... });` call, add:

```ts
updatePauseMenu(pauseMenu, {
  paused: inputState.paused,
  pausedBy,
  localSlot: playerSlot,
  tick: currentState?.tick ?? 0,
  time: currentState?.sim.time ?? 0,
});
```

(g) In the dev-only `window.__game` hook, add after `getPlayerSlot: () => playerSlot,`:

```ts
      getPausedBy: () => pausedBy,
```

- [ ] **Step 3: Verify**

Run from repo root: `npm run typecheck && npm run test && npm run lint`
Expected: all PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/client/src/main.ts packages/client/src/input/controls.ts
git commit -m "feat: wire pause menu with layered Escape and permission-aware resume"
```

---

### Task 8: Full verification and manual smoke test

**Files:** none (verification only)

- [ ] **Step 1: Full automated suite**

Run from repo root:

```bash
npm run test
npm run typecheck
npm run lint
```

Expected: all PASS.

- [ ] **Step 2: Manual smoke test (two clients)**

Start the pieces (two terminals, or background tasks):

```bash
cd packages/server && bun --watch src/main.ts    # ws://localhost:4000
cd packages/client && npx vite                    # note the printed localhost URL
```

Open **two** browser tabs (e.g. Playwright MCP tabs) at the Vite URL — first is Player 1, second is Player 2. Verify:

1. Press Escape (nothing selected) in tab 1 → pause menu opens in **both** tabs; menu says "Paused by Player 1"; sim freezes.
2. Tab 2: RESUME button is disabled with hint "Only Player 1 can resume"; pressing Space/Escape in tab 2 does not resume (client doesn't send; server would reject anyway — check via `window.__game.getPausedBy()` returning 1 and the game staying paused).
3. Tab 1: click RESUME (or press Escape/Space) → menu closes in both tabs, sim continues.
4. Pause from tab 1, then close tab 1 → tab 2's menu switches to "Pause released — any player may resume" and its RESUME enables; clicking it resumes.
5. Select a unit, press Escape → deselects (no pause). Press Escape again → pauses. During a burn drag, Escape cancels the drag only.
6. Click QUIT in a paused tab → page reloads and reconnects.
7. Open a third tab while paused → it joins as spectator with the menu already open, RESUME disabled with "Spectators cannot resume".

- [ ] **Step 3: Commit any fixes found, then hand off**

If the smoke test surfaces fixes, commit them individually. Then use the superpowers:finishing-a-development-branch skill (push + PR to master; the user merges).
