# Private Rooms — Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single hardcoded game instance with a registry of private rooms (Jackbox-style 4-letter codes) so many independent 1v1 matches run concurrently in one Bun process, with a waiting room, host-controlled start, reconnection, auto-pause, spectators, and spectator takeover.

**Architecture:** A `RoomManager` holds `Map<code, Room>`. A `Room` owns its members (with role/ownerId/faction/team), lifecycle state (`waiting`/`playing`), and a lazily-created `Match`. The WS layer holds no game state — sockets acquire a room only via lobby messages. A single scheduler ticks every `playing`, non-paused room's match and broadcasts snapshots scoped to that room. `createMatch` is generalized to build a match from a roster while keeping a no-arg default that reproduces today's setup.

**Tech Stack:** TypeScript (strict, ESM), Bun (`Bun.serve`), Vitest. Shared sim code in `@orbital-dominion/shared`.

This is the **server** plan. The client lobby UI is a separate companion plan (`2026-06-13-private-rooms-client.md`). The spec lives at `docs/superpowers/specs/2026-06-13-private-rooms-design.md`.

---

## File Structure

**Shared (`packages/shared/src/`)**

- `network/protocol.ts` — _modify_: add `FactionChoice`, `RoomMemberView`, new `ClientMessage`/`ServerMessage` variants.
- `ecs/fleets.ts` — _create_: per-faction relative fleet layouts + `spawnFleet(state, { ownerId, faction, anchor })`.
- `ecs/index.ts` — _modify_: re-export fleets.

**Server (`packages/server/src/`)**

- `rooms/codes.ts` — _create_: `generateCode(isTaken, rng?)`.
- `rooms/room.ts` — _create_: `Room`, `createRoom`, member management, disconnect/reconnect, takeover, `start`.
- `rooms/room-manager.ts` — _create_: `RoomManager` over a `RoomStore` interface (scaling seam), `create`/`join`/`reconnect`/`leave`/`sweep`/`tickRooms`.
- `match.ts` — _modify_: generalize `createMatch(roster?)`, add `SPAWN_POINTS`, `DEFAULT_ROSTER`, `resolveFaction`, `SELECTABLE_FACTIONS`.
- `network/ws-server.ts` — _rewrite_: RoomManager-based open/message/close + room-scoped broadcast.
- `main.ts` — _modify_: wire RoomManager + game server + scheduler intervals.

**Tests (`packages/server/tests/`, `packages/shared/tests/`)**

- `shared/tests/network/protocol.test.ts` — _create_.
- `shared/tests/ecs/fleets.test.ts` — _create_.
- `server/tests/rooms/codes.test.ts` — _create_.
- `server/tests/rooms/room.test.ts` — _create_.
- `server/tests/rooms/room-manager.test.ts` — _create_.
- `server/tests/match.test.ts` — _modify_: add roster case (existing cases stay green).
- `server/tests/ws-server.test.ts` — _rewrite_: room-based.

Tests run from a package dir, e.g. `cd packages/server && npx vitest run tests/rooms/room.test.ts`.

---

## Task 1: Protocol types (shared)

**Files:**

- Modify: `packages/shared/src/network/protocol.ts`
- Test: `packages/shared/tests/network/protocol.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/shared/tests/network/protocol.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import type { ClientMessage, RoomMemberView, ServerMessage } from '../../src/network/protocol';

describe('room protocol shapes', () => {
  it('admits the new client lobby messages', () => {
    const msgs: ClientMessage[] = [
      { type: 'create', name: 'Ada' },
      { type: 'join', code: 'WXYZ', name: 'Linus' },
      { type: 'set-role', role: 'spectator' },
      { type: 'set-faction', faction: 'random' },
      { type: 'reconnect', code: 'WXYZ', sessionId: 'tok' },
      { type: 'start' },
      { type: 'invite-spectator', targetIndex: 2 },
      { type: 'accept-invite' },
      { type: 'leave' },
    ];
    expect(msgs).toHaveLength(9);
  });

  it('admits the new server lobby messages', () => {
    const members: RoomMemberView[] = [
      { name: 'Ada', role: 'player', ownerId: 1, faction: 1, team: 1, connected: true },
    ];
    const msgs: ServerMessage[] = [
      { type: 'room-created', code: 'WXYZ', sessionId: 'tok', ownerId: 1 },
      { type: 'room-joined', code: 'WXYZ', sessionId: 'tok', role: 'player', ownerId: 2 },
      { type: 'lobby-update', state: 'waiting', capacity: 2, members },
      { type: 'invited', fromName: 'Ada' },
    ];
    expect(msgs).toHaveLength(4);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/network/protocol.test.ts`
Expected: FAIL — TypeScript errors / module exports `RoomMemberView` etc. not found.

- [ ] **Step 3: Extend the protocol**

In `packages/shared/src/network/protocol.ts`, add after the existing `SerializedSimState`/`SerializedPlayerState` definitions and before the `ClientMessage` union:

```typescript
/** A faction id (see ecs/types Faction) or "random" (resolved server-side at start). */
export type FactionChoice = number | 'random';

/** A room member as shown to clients in the lobby. */
export interface RoomMemberView {
  name: string;
  role: 'player' | 'spectator';
  ownerId: number | null;
  faction: FactionChoice;
  team: number | null;
  connected: boolean;
}
```

Replace the `ClientMessage` union with:

```typescript
// Client → Server messages
export type ClientMessage =
  // lobby
  | { type: 'create'; name: string }
  | { type: 'join'; code: string; name: string }
  | { type: 'set-role'; role: 'player' | 'spectator' }
  | { type: 'set-faction'; faction: FactionChoice }
  | { type: 'reconnect'; code: string; sessionId: string }
  | { type: 'start' }
  | { type: 'invite-spectator'; targetIndex: number }
  | { type: 'accept-invite' }
  | { type: 'leave' }
  // in-game (now resolved against the socket's room)
  | { type: 'burn'; entityId: number; dvx: number; dvy: number }
  | { type: 'pause' }
  | { type: 'resume' };
```

Replace the `ServerMessage` union with:

```typescript
// Server → Client messages
export type ServerMessage =
  // lobby
  | { type: 'room-created'; code: string; sessionId: string; ownerId: number }
  | { type: 'room-joined'; code: string; sessionId: string; role: 'player' | 'spectator'; ownerId: number | null }
  | { type: 'lobby-update'; state: 'waiting' | 'playing'; capacity: number; members: RoomMemberView[] }
  | { type: 'invited'; fromName: string }
  // game lifecycle (ownerId is null for spectators)
  | { type: 'game-started'; state: SerializedSimState; ownerId: number | null; paused: boolean; pausedBy: number }
  | { type: 'reconnected'; state: SerializedSimState; ownerId: number | null; paused: boolean; pausedBy: number }
  | { type: 'snapshot'; state: SerializedSimState }
  | { type: 'paused'; by: number }
  | { type: 'pause-released' }
  | { type: 'resumed' }
  | { type: 'error'; message: string };
```

The old `joined` message is removed (replaced by `game-started`/`reconnected`); its consumers are updated in later tasks and in the client plan.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run tests/network/protocol.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/network/protocol.ts packages/shared/tests/network/protocol.test.ts
git commit -m "feat(protocol): add private-room lobby message types"
```

---

## Task 2: Room codes (server)

**Files:**

- Create: `packages/server/src/rooms/codes.ts`
- Test: `packages/server/tests/rooms/codes.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/server/tests/rooms/codes.test.ts`:

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/rooms/codes.test.ts`
Expected: FAIL — cannot find module `../../src/rooms/codes`.

- [ ] **Step 3: Implement codes.ts**

Create `packages/server/src/rooms/codes.ts`:

```typescript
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
      code += ALPHABET[idx];
    }
    if (!isTaken(code)) return code;
  }
  throw new Error('generateCode: exhausted attempts finding a free code');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/rooms/codes.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/rooms/codes.ts packages/server/tests/rooms/codes.test.ts
git commit -m "feat(rooms): add unique room code generator"
```

---

## Task 3: Room core — members, roles, factions

**Files:**

- Create: `packages/server/src/rooms/room.ts`
- Test: `packages/server/tests/rooms/room.test.ts`

A `Clock` is `() => number` (ms). Sockets are typed loosely as `RoomSocket` (a `send(data: string)` surface) so tests can use fakes without Bun.

- [ ] **Step 1: Write the failing test**

Create `packages/server/tests/rooms/room.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import { createRoom } from '../../src/rooms/room';
import type { RoomSocket } from '../../src/rooms/room';

const sock = (): RoomSocket => ({ send: () => {} });

describe('room membership', () => {
  it('makes the creator a host player with ownerId 1', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const host = room.members[0]!;
    expect(room.code).toBe('WXYZ');
    expect(room.state).toBe('waiting');
    expect(host).toMatchObject({ name: 'Ada', role: 'player', ownerId: 1 });
    expect(room.hostSessionId).toBe(host.sessionId);
  });

  it('assigns the next free ownerId to a second player, spectator beyond capacity', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const b = room.addMember('Linus', sock(), () => 0);
    const c = room.addMember('Guest', sock(), () => 0);
    expect(b.role).toBe('player');
    expect(b.ownerId).toBe(2);
    expect(c.role).toBe('spectator');
    expect(c.ownerId).toBeNull();
  });

  it('lets a spectator claim a freed player slot via setRole', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const c = room.addMember('Guest', sock(), () => 0); // ownerId 2 (player)
    expect(c.ownerId).toBe(2);
    room.setRole(c.sessionId, 'spectator');
    expect(c.ownerId).toBeNull();
    room.setRole(c.sessionId, 'player');
    expect(c.ownerId).toBe(2);
  });

  it('rejects switching to player when both slots are taken', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.addMember('Linus', sock(), () => 0); // ownerId 2
    const spec = room.addMember('Guest', sock(), () => 0); // spectator
    expect(() => room.setRole(spec.sessionId, 'player')).toThrow();
  });

  it('records a faction choice for a player', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.setFaction(room.members[0]!.sessionId, 'random');
    expect(room.members[0]!.faction).toBe('random');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: FAIL — cannot find module `../../src/rooms/room`.

- [ ] **Step 3: Implement room.ts core**

Create `packages/server/src/rooms/room.ts`:

```typescript
import type { FactionChoice, RoomMemberView } from '@orbital-dominion/shared';

import type { Match } from '../match';

/** Minimal socket surface a room needs (Bun's ServerWebSocket satisfies it). */
export interface RoomSocket {
  send(data: string): void;
}

export type Clock = () => number;

export const ROOM_CAPACITY = 2;

export interface RoomMember {
  sessionId: string;
  name: string;
  role: 'player' | 'spectator';
  ownerId: number | null;
  faction: FactionChoice;
  team: number | null;
  connected: boolean;
  socket: RoomSocket | null;
  disconnectedAt: number | null;
}

let sessionCounter = 0;
/** Opaque, unguessable-enough session token. Non-sim code, so Math.random is fine. */
function newSessionId(): string {
  sessionCounter += 1;
  return `s_${sessionCounter}_${Math.random().toString(36).slice(2, 10)}`;
}

export class Room {
  readonly code: string;
  state: 'waiting' | 'playing' = 'waiting';
  readonly config = { capacity: ROOM_CAPACITY };
  members: RoomMember[] = [];
  hostSessionId = '';
  match: Match | null = null;
  disconnectPaused = false;
  /** sessionId whose disconnect set disconnectPaused (so only their return clears it). */
  private pauseCausedBy: string | null = null;
  /** sessionId currently invited to take over a slot. */
  invitedSessionId: string | null = null;

  constructor(code: string) {
    this.code = code;
  }

  private freeOwnerId(): number | null {
    const taken = new Set(this.members.filter((m) => m.role === 'player').map((m) => m.ownerId));
    for (let id = 1; id <= this.config.capacity; id++) {
      if (!taken.has(id)) return id;
    }
    return null;
  }

  find(sessionId: string): RoomMember | undefined {
    return this.members.find((m) => m.sessionId === sessionId);
  }

  playerCount(): number {
    return this.members.filter((m) => m.role === 'player').length;
  }

  addMember(name: string, socket: RoomSocket, _clock: Clock): RoomMember {
    const ownerId = this.freeOwnerId();
    const member: RoomMember = {
      sessionId: newSessionId(),
      name,
      role: ownerId === null ? 'spectator' : 'player',
      ownerId,
      faction: 'random',
      team: ownerId, // 1v1: each player its own team; sim ignores team for now
      connected: true,
      socket,
      disconnectedAt: null,
    };
    this.members.push(member);
    return member;
  }

  setRole(sessionId: string, role: 'player' | 'spectator'): void {
    const m = this.find(sessionId);
    if (!m) throw new Error('setRole: unknown member');
    if (role === m.role) return;
    if (role === 'player') {
      const ownerId = this.freeOwnerId();
      if (ownerId === null) throw new Error('setRole: no free player slot');
      m.role = 'player';
      m.ownerId = ownerId;
      m.team = ownerId;
    } else {
      m.role = 'spectator';
      m.ownerId = null;
      m.team = null;
    }
  }

  setFaction(sessionId: string, faction: FactionChoice): void {
    const m = this.find(sessionId);
    if (!m) throw new Error('setFaction: unknown member');
    m.faction = faction;
  }

  view(): RoomMemberView[] {
    return this.members.map((m) => ({
      name: m.name,
      role: m.role,
      ownerId: m.ownerId,
      faction: m.faction,
      team: m.team,
      connected: m.connected,
    }));
  }
}

/** Create a room with `hostName` as the host (player, ownerId 1). */
export function createRoom(code: string, hostName: string, socket: RoomSocket, clock: Clock): Room {
  const room = new Room(code);
  const host = room.addMember(hostName, socket, clock);
  room.hostSessionId = host.sessionId;
  return room;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/rooms/room.ts packages/server/tests/rooms/room.test.ts
git commit -m "feat(rooms): add Room with member/role/faction management"
```

---

## Task 4: Room disconnect, reconnect, and grace

**Files:**

- Modify: `packages/server/src/rooms/room.ts`
- Test: `packages/server/tests/rooms/room.test.ts` (add cases)

`GRACE_MS` is the reconnect window. Default chosen: **60_000 ms**.

- [ ] **Step 1: Write the failing test (append)**

Append to `packages/server/tests/rooms/room.test.ts`:

```typescript
import { GRACE_MS } from '../../src/rooms/room';

describe('room disconnect/reconnect', () => {
  it('marks a member disconnected and clears its socket', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const id = room.members[0]!.sessionId;
    room.markDisconnected(id, () => 1000);
    const m = room.find(id)!;
    expect(m.connected).toBe(false);
    expect(m.disconnectedAt).toBe(1000);
    expect(m.socket).toBeNull();
  });

  it('auto-pauses when a player drops while playing, and clears on their return', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.addMember('Linus', sock(), () => 0);
    room.state = 'playing';
    const id = room.members[1]!.sessionId;
    room.markDisconnected(id, () => 1000);
    expect(room.disconnectPaused).toBe(true);
    room.reattach(id, sock(), () => 1500);
    expect(room.find(id)!.connected).toBe(true);
    expect(room.disconnectPaused).toBe(false);
  });

  it('does not auto-pause when a spectator drops', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.addMember('Linus', sock(), () => 0);
    const spec = room.addMember('Guest', sock(), () => 0);
    room.state = 'playing';
    room.markDisconnected(spec.sessionId, () => 1000);
    expect(room.disconnectPaused).toBe(false);
  });

  it('reports when all members are disconnected past the grace window', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.markDisconnected(room.members[0]!.sessionId, () => 1000);
    expect(room.allExpired(() => 1000 + GRACE_MS - 1)).toBe(false);
    expect(room.allExpired(() => 1000 + GRACE_MS + 1)).toBe(true);
  });

  it('reconnect throws if the grace window expired', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const id = room.members[0]!.sessionId;
    room.markDisconnected(id, () => 1000);
    expect(() => room.reattach(id, sock(), () => 1000 + GRACE_MS + 1)).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: FAIL — `GRACE_MS`, `markDisconnected`, `reattach`, `allExpired` not exported/defined.

- [ ] **Step 3: Add disconnect/reconnect to room.ts**

In `packages/server/src/rooms/room.ts`, add the constant near `ROOM_CAPACITY`:

```typescript
export const GRACE_MS = 60_000;
```

Add these methods to the `Room` class (after `setFaction`):

```typescript
  markDisconnected(sessionId: string, clock: Clock): void {
    const m = this.find(sessionId);
    if (!m) return;
    m.connected = false;
    m.disconnectedAt = clock();
    m.socket = null;
    if (m.role === 'player' && this.state === 'playing') {
      this.disconnectPaused = true;
      this.pauseCausedBy = sessionId;
    }
  }

  reattach(sessionId: string, socket: RoomSocket, clock: Clock): RoomMember {
    const m = this.find(sessionId);
    if (!m) throw new Error('reattach: unknown member');
    if (m.disconnectedAt !== null && clock() - m.disconnectedAt > GRACE_MS) {
      throw new Error('reattach: grace window expired');
    }
    m.connected = true;
    m.disconnectedAt = null;
    m.socket = socket;
    if (this.pauseCausedBy === sessionId) {
      this.disconnectPaused = false;
      this.pauseCausedBy = null;
    }
    return m;
  }

  /** True if every member is disconnected and past the grace window. */
  allExpired(clock: Clock): boolean {
    if (this.members.length === 0) return true;
    return this.members.every((m) => m.disconnectedAt !== null && clock() - m.disconnectedAt > GRACE_MS);
  }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/rooms/room.ts packages/server/tests/rooms/room.test.ts
git commit -m "feat(rooms): add disconnect grace, auto-pause, and reconnect"
```

---

## Task 5: Room takeover and start gate

**Files:**

- Modify: `packages/server/src/rooms/room.ts`
- Test: `packages/server/tests/rooms/room.test.ts` (add cases)

- [ ] **Step 1: Write the failing test (append)**

Append to `packages/server/tests/rooms/room.test.ts`:

```typescript
describe('room takeover and start gate', () => {
  it('canStart only when both player slots are filled', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    expect(room.canStart()).toBe(false);
    room.addMember('Linus', sock(), () => 0);
    expect(room.canStart()).toBe(true);
  });

  it('lets a spectator accept an invite into a vacated slot, inheriting faction', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const linus = room.addMember('Linus', sock(), () => 0); // ownerId 2
    room.setFaction(linus.sessionId, 2);
    const guest = room.addMember('Guest', sock(), () => 0); // spectator
    room.state = 'playing';
    room.markDisconnected(linus.sessionId, () => 1000);

    room.inviteSpectator(guest.sessionId);
    expect(room.invitedSessionId).toBe(guest.sessionId);
    room.acceptInvite(guest.sessionId);

    const promoted = room.find(guest.sessionId)!;
    expect(promoted.role).toBe('player');
    expect(promoted.ownerId).toBe(2);
    expect(promoted.faction).toBe(2); // inherited the vacated slot's faction
    expect(room.disconnectPaused).toBe(false);
    expect(room.invitedSessionId).toBeNull();
  });

  it('demotes the original player to spectator if they return after a takeover', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const linus = room.addMember('Linus', sock(), () => 0);
    const guest = room.addMember('Guest', sock(), () => 0);
    room.state = 'playing';
    room.markDisconnected(linus.sessionId, () => 1000);
    room.inviteSpectator(guest.sessionId);
    room.acceptInvite(guest.sessionId);

    const back = room.reattach(linus.sessionId, sock(), () => 1500);
    expect(back.role).toBe('spectator');
    expect(back.ownerId).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: FAIL — `canStart`, `inviteSpectator`, `acceptInvite` not defined.

- [ ] **Step 3: Add takeover + canStart to room.ts**

Add to the `Room` class (after `allExpired`):

```typescript
  canStart(): boolean {
    return this.playerCount() === this.config.capacity;
  }

  /** Mark a spectator as invited to fill a currently-vacated player slot. */
  inviteSpectator(sessionId: string): void {
    const m = this.find(sessionId);
    if (!m || m.role !== 'spectator') throw new Error('inviteSpectator: not a spectator');
    this.invitedSessionId = sessionId;
  }

  /** Promote the invited spectator into the disconnected slot, inheriting its faction. */
  acceptInvite(sessionId: string): RoomMember {
    if (this.invitedSessionId !== sessionId) throw new Error('acceptInvite: not invited');
    const m = this.find(sessionId)!;
    const vacated = this.members.find((p) => p.role === 'player' && !p.connected);
    if (!vacated) throw new Error('acceptInvite: no vacated slot');
    m.role = 'player';
    m.ownerId = vacated.ownerId;
    m.team = vacated.team;
    m.faction = vacated.faction;
    // The original occupant loses its claim; it becomes a spectator on return.
    vacated.role = 'spectator';
    vacated.ownerId = null;
    vacated.team = null;
    if (this.pauseCausedBy === vacated.sessionId) {
      this.disconnectPaused = false;
      this.pauseCausedBy = null;
    }
    this.invitedSessionId = null;
    return m;
  }
```

Note: because `acceptInvite` flips the vacated member to spectator, the later `reattach` of the original simply restores `connected=true` with `role='spectator'` — satisfying the demotion test. No change to `reattach` is needed.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/rooms/room.ts packages/server/tests/rooms/room.test.ts
git commit -m "feat(rooms): add spectator takeover and start gate"
```

---

## Task 6: Faction fleets (shared)

**Files:**

- Create: `packages/shared/src/ecs/fleets.ts`
- Modify: `packages/shared/src/ecs/index.ts`
- Test: `packages/shared/tests/ecs/fleets.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/shared/tests/ecs/fleets.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import { createGameState } from '../../src/ecs/game-state';
import { spawnFleet } from '../../src/ecs/fleets';
import { Faction, UnitType } from '../../src/ecs/types';

function state() {
  return createGameState({ maxBodies: 4, maxParticles: 100 });
}

describe('spawnFleet', () => {
  it('spawns the Hegemony starter fleet at the anchor with the given owner', () => {
    const s = state();
    spawnFleet(s, { ownerId: 1, faction: Faction.Hegemony, anchor: { x: 100, y: 0, vx: 0, vy: 5 } });
    expect(s.sim.particles.count).toBe(4); // 2 Monolith, Prism, Obelisk
    for (let i = 0; i < s.sim.particles.count; i++) {
      expect(s.owner[i]).toBe(1);
    }
    expect(Array.from(s.unitType.subarray(0, 4))).toContain(UnitType.Monolith);
    expect(Array.from(s.unitType.subarray(0, 4))).toContain(UnitType.Obelisk);
  });

  it('spawns the Dominion starter fleet (7 frames)', () => {
    const s = state();
    spawnFleet(s, { ownerId: 2, faction: Faction.Dominion, anchor: { x: 0, y: 0, vx: 0, vy: 0 } });
    expect(s.sim.particles.count).toBe(7);
  });

  it('throws for a faction with no defined fleet (Collective)', () => {
    const s = state();
    expect(() =>
      spawnFleet(s, { ownerId: 1, faction: Faction.Collective, anchor: { x: 0, y: 0, vx: 0, vy: 0 } }),
    ).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/ecs/fleets.test.ts`
Expected: FAIL — cannot find module `../../src/ecs/fleets`.

- [ ] **Step 3: Implement fleets.ts**

Create `packages/shared/src/ecs/fleets.ts`. The relative offsets reproduce the exact unit positions the old hardcoded `createMatch` used (Hegemony around a planet anchor; Dominion around an anchor 40 units further out):

```typescript
import { spawnEntity } from './spawn';
import type { Faction, GameState, UnitType } from './types';
import { Faction as F, UnitType as U } from './types';

/** World-space launch point for a fleet (position + co-orbital velocity). */
export interface SpawnAnchor {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One unit in a faction's starter fleet, offset relative to the anchor. */
export interface FleetUnit {
  unitType: UnitType;
  dx: number;
  dy: number;
}

/**
 * Per-faction starter fleet layouts (relative to the spawn anchor). Only the
 * fixed-fleet factions are defined; the Collective uses modular ships (separate
 * system) and has no entry.
 */
export const FACTION_FLEETS: Partial<Record<Faction, readonly FleetUnit[]>> = {
  [F.Hegemony]: [
    { unitType: U.Monolith, dx: 5, dy: 3 },
    { unitType: U.Monolith, dx: -5, dy: -3 },
    { unitType: U.Prism, dx: 0, dy: 8 },
    { unitType: U.Obelisk, dx: 15, dy: 0 },
  ],
  [F.Dominion]: [
    { unitType: U.FrameA, dx: 0, dy: 10 },
    { unitType: U.FrameA, dx: -5, dy: -5 },
    { unitType: U.FrameA, dx: -20, dy: 15 },
    { unitType: U.FrameA, dx: -15, dy: -10 },
    { unitType: U.FrameB, dx: -10, dy: 5 },
    { unitType: U.FrameB, dx: -12, dy: -8 },
    { unitType: U.FrameE, dx: 10, dy: 0 },
  ],
};

export interface SpawnFleetParams {
  ownerId: number;
  faction: Faction;
  anchor: SpawnAnchor;
}

/** Spawn a faction's starter fleet for `ownerId` around `anchor`. */
export function spawnFleet(state: GameState, params: SpawnFleetParams): void {
  const fleet = FACTION_FLEETS[params.faction];
  if (!fleet) throw new Error(`spawnFleet: no fleet defined for faction ${params.faction}`);
  for (const unit of fleet) {
    spawnEntity(state, {
      owner: params.ownerId,
      unitType: unit.unitType,
      x: params.anchor.x + unit.dx,
      y: params.anchor.y + unit.dy,
      vx: params.anchor.vx,
      vy: params.anchor.vy,
    });
  }
}
```

- [ ] **Step 4: Export from the ecs barrel**

In `packages/shared/src/ecs/index.ts`, add an export line alongside the existing exports:

```typescript
export * from './fleets';
```

(If the file uses explicit named re-exports rather than `export *`, add `export { FACTION_FLEETS, spawnFleet } from './fleets';` and the types `export type { SpawnAnchor, FleetUnit, SpawnFleetParams } from './fleets';` to match the existing style.)

- [ ] **Step 5: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run tests/ecs/fleets.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/ecs/fleets.ts packages/shared/src/ecs/index.ts packages/shared/tests/ecs/fleets.test.ts
git commit -m "feat(ecs): add per-faction starter fleet definitions and spawnFleet"
```

---

## Task 7: Generalize createMatch(roster)

**Files:**

- Modify: `packages/server/src/match.ts`
- Test: `packages/server/tests/match.test.ts` (add a case; existing cases stay green)

The no-arg `createMatch()` MUST keep working (used by `match.test.ts` and `commands.test.ts`, which assume owner 1 = Hegemony energy units spawned first, owner 2 = Dominion).

- [ ] **Step 1: Write the failing test (append)**

Append to `packages/server/tests/match.test.ts`:

```typescript
import { Faction, UnitType } from '@orbital-dominion/shared';
import { createMatch, DEFAULT_ROSTER } from '../src/match';

describe('createMatch roster', () => {
  it('still defaults to Hegemony (owner 1) vs Dominion (owner 2)', () => {
    const { state } = createMatch();
    expect(DEFAULT_ROSTER[0]).toMatchObject({ ownerId: 1, faction: Faction.Hegemony });
    expect(DEFAULT_ROSTER[1]).toMatchObject({ ownerId: 2, faction: Faction.Dominion });
    // owner 1 units are spawned first
    expect(state.owner[0]).toBe(1);
    expect(state.players.map((p) => p.id)).toEqual([1, 2]);
  });

  it('spawns from a custom roster (Dominion as owner 1)', () => {
    const { state } = createMatch([
      { ownerId: 1, faction: Faction.Dominion },
      { ownerId: 2, faction: Faction.Hegemony },
    ]);
    expect(state.owner[0]).toBe(1);
    expect(state.unitType[0]).toBe(UnitType.FrameA); // first Dominion unit
    expect(state.players[0]).toMatchObject({ id: 1, faction: Faction.Dominion });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/match.test.ts`
Expected: FAIL — `DEFAULT_ROSTER` not exported; `createMatch` takes no roster.

- [ ] **Step 3: Refactor match.ts**

In `packages/server/src/match.ts`:

a) Update the import from shared to add `spawnFleet`, `type SpawnAnchor`, and keep existing names. Remove the now-unused `OWNER_PLAYER1`/`OWNER_PLAYER2`/`spawnEntity` only if no longer referenced after the refactor:

```typescript
import type { SerializedSimState, SpawnAnchor } from '@orbital-dominion/shared';
import {
  addBody,
  applyBurn,
  BODY_KIND,
  createGameState,
  DT,
  Faction,
  findParticleIndexById,
  G,
  processAttacks,
  spawnFleet,
  spawnProjectiles,
  stepSimulation,
  TICK_RATE,
  tickProjectiles,
  UnitType,
  updateTargeting,
} from '@orbital-dominion/shared';
```

b) Add the roster types and defaults near the top (after the `Match` interface):

```typescript
/** One player's launch configuration for a match. */
export interface RosterEntry {
  ownerId: number;
  faction: Faction;
  minerals?: number;
  drift?: number;
}

/** Default 1v1 roster — reproduces the original hardcoded Hegemony vs Dominion setup. */
export const DEFAULT_ROSTER: readonly RosterEntry[] = [
  { ownerId: 1, faction: Faction.Hegemony, minerals: 500, drift: 200 },
  { ownerId: 2, faction: Faction.Dominion, minerals: 800, drift: 50 },
];
```

c) Inside `createMatch`, replace the signature and the inline `spawnEntity` fleet block + `state.players = [...]` block. Keep all the `addBody` celestial-body construction and the final momentum-cancellation pass unchanged. The spawn anchors are derived from `planetR`/`planetV`, which are already computed at the top of the body-construction block — declare `SPAWN_POINTS` right after `planetV` is known:

```typescript
export function createMatch(roster: readonly RosterEntry[] = DEFAULT_ROSTER): Match {
  const state = createGameState({ maxBodies: 18, maxParticles: 200 });

  // ... all existing addBody(...) celestial-body construction stays exactly as-is ...
  // planetR and planetV are computed in that block; reuse them below.

  // Launch anchors per player slot (index = ownerId - 1). Two near-planet
  // positions ~40 units apart reproduce the original fleet spacing.
  const SPAWN_POINTS: SpawnAnchor[] = [
    { x: planetR, y: 0, vx: 0, vy: planetV },
    { x: planetR + 40, y: 0, vx: 0, vy: planetV },
  ];

  for (const entry of roster) {
    const anchor = SPAWN_POINTS[entry.ownerId - 1];
    if (!anchor) throw new Error(`createMatch: no spawn point for ownerId ${entry.ownerId}`);
    spawnFleet(state, { ownerId: entry.ownerId, faction: entry.faction, anchor });
  }

  state.players = roster.map((entry) => ({
    id: entry.ownerId,
    faction: entry.faction,
    minerals: entry.minerals ?? 500,
    drift: entry.drift ?? 100,
    alive: true,
  }));

  // ... existing momentum-cancellation pass stays exactly as-is ...

  return { state, paused: false, pausedBy: 0, pendingCommands: [], onSnapshot: null };
}
```

Delete the old inline `spawnEntity(...)` fleet lines (the Hegemony Monolith/Prism/Obelisk and Dominion FrameA/B/E spawns) and the old hardcoded `state.players = [...]` assignment — they are replaced by the roster loop above. `planetR` and `planetV` must remain declared with `const`/wide-enough scope to be visible where `SPAWN_POINTS` uses them (they already are within `createMatch`).

- [ ] **Step 4: Run all server + shared tests**

Run: `cd packages/server && npx vitest run` then `cd packages/shared && npx vitest run`
Expected: PASS — including the pre-existing `match.test.ts` (13 bodies, zero momentum, orbits) and `commands.test.ts` (owner 1 Hegemony energy burns).

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/match.ts packages/server/tests/match.test.ts
git commit -m "refactor(match): build match from a roster, default to Hegemony vs Dominion"
```

---

## Task 8: Room.start()

**Files:**

- Modify: `packages/server/src/rooms/room.ts`, `packages/server/src/match.ts`
- Test: `packages/server/tests/rooms/room.test.ts` (add cases)

`start` resolves each player's `FactionChoice` (`'random'` → an implemented faction via injected rng), builds a roster, and calls `createMatch`.

- [ ] **Step 1: Add the faction resolver to match.ts (with test)**

Append to `packages/server/tests/match.test.ts`:

```typescript
import { resolveFaction, SELECTABLE_FACTIONS } from '../src/match';

describe('resolveFaction', () => {
  it('passes a concrete faction through unchanged', () => {
    expect(resolveFaction(Faction.Hegemony, () => 0)).toBe(Faction.Hegemony);
  });
  it('maps "random" deterministically via rng across the selectable set', () => {
    expect(SELECTABLE_FACTIONS).toEqual([Faction.Hegemony, Faction.Dominion]);
    expect(resolveFaction('random', () => 0)).toBe(Faction.Hegemony);
    expect(resolveFaction('random', () => 0.99)).toBe(Faction.Dominion);
  });
});
```

Run: `cd packages/server && npx vitest run tests/match.test.ts` → FAIL (`resolveFaction` missing).

In `packages/server/src/match.ts`, add (after `DEFAULT_ROSTER`); also import `FactionChoice`:

```typescript
import type { FactionChoice } from '@orbital-dominion/shared';

/** Factions a player may pick (the Collective uses modular ships — not yet selectable). */
export const SELECTABLE_FACTIONS: readonly Faction[] = [Faction.Hegemony, Faction.Dominion];

/** Resolve a faction choice; "random" picks from the selectable set via rng. */
export function resolveFaction(choice: FactionChoice, rng: () => number = Math.random): Faction {
  if (choice === 'random') {
    const idx = Math.min(SELECTABLE_FACTIONS.length - 1, Math.floor(rng() * SELECTABLE_FACTIONS.length));
    return SELECTABLE_FACTIONS[idx]!;
  }
  return choice as Faction;
}
```

Run again → PASS.

- [ ] **Step 2: Write the failing Room.start test (append to room.test.ts)**

```typescript
describe('room start', () => {
  it('creates a playing match from the player roster, resolving random factions', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.setFaction(room.members[0]!.sessionId, 1); // Hegemony
    const linus = room.addMember('Linus', sock(), () => 0);
    room.setFaction(linus.sessionId, 'random');

    room.start(() => 0); // rng 0 -> first selectable faction

    expect(room.state).toBe('playing');
    expect(room.match).not.toBeNull();
    expect(room.match!.state.players.map((p) => p.id)).toEqual([1, 2]);
  });

  it('throws if started without a full roster', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    expect(() => room.start(() => 0)).toThrow();
  });
});
```

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts` → FAIL (`start` missing).

- [ ] **Step 3: Implement Room.start**

In `packages/server/src/rooms/room.ts`, import the match helpers at the top:

```typescript
import { createMatch, resolveFaction } from '../match';
import type { RosterEntry } from '../match';
```

Add to the `Room` class (after `acceptInvite`):

```typescript
  /** Build the match from the current player roster and begin playing. */
  start(rng: () => number = Math.random): void {
    if (!this.canStart()) throw new Error('start: roster not full');
    const roster: RosterEntry[] = this.members
      .filter((m) => m.role === 'player' && m.ownerId !== null)
      .sort((a, b) => (a.ownerId! - b.ownerId!))
      .map((m) => ({ ownerId: m.ownerId!, faction: resolveFaction(m.faction, rng) }));
    this.match = createMatch(roster);
    this.state = 'playing';
  }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/rooms/room.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/rooms/room.ts packages/server/src/match.ts packages/server/tests/rooms/room.test.ts packages/server/tests/match.test.ts
git commit -m "feat(rooms): start a match from the room roster with faction resolution"
```

---

## Task 9: RoomManager

**Files:**

- Create: `packages/server/src/rooms/room-manager.ts`
- Test: `packages/server/tests/rooms/room-manager.test.ts`

The manager owns the rooms behind a `RoomStore` interface (the scaling seam) and provides lifecycle + a `tickRooms` used by the scheduler.

- [ ] **Step 1: Write the failing test**

Create `packages/server/tests/rooms/room-manager.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';

import { RoomManager } from '../../src/rooms/room-manager';
import type { RoomSocket } from '../../src/rooms/room';

const sock = (): RoomSocket => ({ send: () => {} });

describe('RoomManager', () => {
  it('creates a room with a unique code and the creator as host', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const { room, member } = rm.create('Ada', sock());
    expect(room.code).toMatch(/^[A-Z]{4}$/);
    expect(member.role).toBe('player');
    expect(rm.get(room.code)).toBe(room);
  });

  it('joins an existing room and errors on an unknown code', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const { room } = rm.create('Ada', sock());
    const joined = rm.join(room.code, 'Linus', sock());
    expect(joined.member.ownerId).toBe(2);
    expect(() => rm.join('ZZZZ', 'Nobody', sock())).toThrow();
  });

  it('reconnects a dropped member by sessionId', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const { room, member } = rm.create('Ada', sock());
    room.markDisconnected(member.sessionId, () => 1000);
    const back = rm.reconnect(room.code, member.sessionId, sock());
    expect(back.member.connected).toBe(true);
  });

  it('sweep removes rooms whose members all expired', () => {
    let now = 1000;
    const rm = new RoomManager(
      () => now,
      () => 0,
    );
    const { room, member } = rm.create('Ada', sock());
    room.markDisconnected(member.sessionId, () => now);
    now = 1000 + 60_000 + 1;
    rm.sweep();
    expect(rm.get(room.code)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/rooms/room-manager.test.ts`
Expected: FAIL — cannot find module `../../src/rooms/room-manager`.

- [ ] **Step 3: Implement room-manager.ts**

Create `packages/server/src/rooms/room-manager.ts`:

```typescript
import { generateCode } from './codes';
import { createRoom, Room } from './room';
import type { Clock, RoomMember, RoomSocket } from './room';

/**
 * Storage seam for rooms. The default is an in-memory Map; a future multi-machine
 * deployment can back this with a shared store (e.g. Redis) without touching Room.
 */
export interface RoomStore {
  get(code: string): Room | undefined;
  set(code: string, room: Room): void;
  delete(code: string): void;
  has(code: string): boolean;
  values(): Iterable<Room>;
}

class MapRoomStore implements RoomStore {
  private map = new Map<string, Room>();
  get(code: string): Room | undefined {
    return this.map.get(code);
  }
  set(code: string, room: Room): void {
    this.map.set(code, room);
  }
  delete(code: string): void {
    this.map.delete(code);
  }
  has(code: string): boolean {
    return this.map.has(code);
  }
  values(): Iterable<Room> {
    return this.map.values();
  }
}

export interface JoinResult {
  room: Room;
  member: RoomMember;
}

export class RoomManager {
  constructor(
    private readonly clock: Clock = () => Date.now(),
    private readonly rng: () => number = Math.random,
    private readonly store: RoomStore = new MapRoomStore(),
  ) {}

  get(code: string): Room | undefined {
    return this.store.get(code);
  }

  create(name: string, socket: RoomSocket): JoinResult {
    const code = generateCode((c) => this.store.has(c), this.rng);
    const room = createRoom(code, name, socket, this.clock);
    this.store.set(code, room);
    return { room, member: room.members[0]! };
  }

  join(code: string, name: string, socket: RoomSocket): JoinResult {
    const room = this.store.get(code);
    if (!room) throw new Error('join: unknown room code');
    const member = room.addMember(name, socket, this.clock);
    return { room, member };
  }

  reconnect(code: string, sessionId: string, socket: RoomSocket): JoinResult {
    const room = this.store.get(code);
    if (!room) throw new Error('reconnect: unknown room code');
    const member = room.reattach(sessionId, socket, this.clock);
    return { room, member };
  }

  /** Remove rooms whose members are all disconnected past the grace window. */
  sweep(): void {
    for (const room of [...this.store.values()]) {
      if (room.allExpired(this.clock)) this.store.delete(room.code);
    }
  }

  /** Tick every playing, non-paused room's match. Returns the rooms that ticked. */
  tickRooms(tick: (room: Room) => void): void {
    for (const room of this.store.values()) {
      if (room.state === 'playing' && room.match && !room.match.paused && !room.disconnectPaused) {
        tick(room);
      }
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/rooms/room-manager.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/rooms/room-manager.ts packages/server/tests/rooms/room-manager.test.ts
git commit -m "feat(rooms): add RoomManager over a RoomStore seam"
```

---

## Task 10: WS server (rewrite to RoomManager)

**Files:**

- Rewrite: `packages/server/src/network/ws-server.ts`
- Rewrite: `packages/server/tests/ws-server.test.ts`

The server tracks which room each socket is in. `burn`/`pause`/`resume` resolve the socket's room and act on its match. Snapshots broadcast only to the room's connected sockets.

- [ ] **Step 1: Write the failing test (rewrite the file)**

Replace `packages/server/tests/ws-server.test.ts` entirely:

```typescript
import type { ServerWebSocket } from 'bun';
import { describe, expect, it } from 'vitest';

import { RoomManager } from '../src/rooms/room-manager';
import { createGameServer, handleClose, handleMessage } from '../src/network/ws-server';
import type { GameServer } from '../src/network/ws-server';

type FakeWs = ServerWebSocket & { sent: string[] };
function fakeWs(): FakeWs {
  const ws = {
    sent: [] as string[],
    send(d: string) {
      ws.sent.push(d);
    },
  };
  return ws as unknown as FakeWs;
}
function server(): GameServer {
  return {
    clients: new Set(),
    rooms: new RoomManager(
      () => 1000,
      () => 0,
    ),
    socketRoom: new Map(),
  };
}
const lastOf = (ws: FakeWs) => JSON.parse(ws.sent.at(-1)!) as { type: string; [k: string]: unknown };

describe('lobby flow', () => {
  it('create then join puts two players in one room', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const created = JSON.parse(host.sent.at(-1)!) as { type: string; code: string; ownerId: number };
    expect(created.type).toBe('room-created');
    expect(created.ownerId).toBe(1);

    handleMessage(s, guest, { type: 'join', code: created.code, name: 'Linus' });
    expect(lastOf(guest).type).toBe('lobby-update');
    const room = s.rooms.get(created.code)!;
    expect(room.playerCount()).toBe(2);
  });

  it('host start transitions the room to playing and sends game-started', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, host, { type: 'start' });

    expect(s.rooms.get(code)!.state).toBe('playing');
    expect(lastOf(host).type).toBe('game-started');
  });

  it('rejects start from a non-host', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, guest, { type: 'start' });
    expect(s.rooms.get(code)!.state).toBe('waiting');
    expect(lastOf(guest).type).toBe('error');
  });
});

describe('in-game commands are room-scoped', () => {
  function playingRoom() {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, host, { type: 'start' });
    return { s, host, guest, code };
  }

  it("queues a burn against the issuing player's ownerId", () => {
    const { s, host, code } = playingRoom();
    handleMessage(s, host, { type: 'burn', entityId: 7, dvx: 1, dvy: 2 });
    expect(s.rooms.get(code)!.match!.pendingCommands).toEqual([{ entityId: 7, dvx: 1, dvy: 2, slot: 1 }]);
  });

  it('auto-pauses on a mid-match player disconnect', () => {
    const { s, guest, code } = playingRoom();
    handleClose(s, guest);
    expect(s.rooms.get(code)!.disconnectPaused).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: FAIL — `ws-server` no longer exports `handleOpen` with the old signature / `GameServer` shape changed.

- [ ] **Step 3: Rewrite ws-server.ts**

Replace `packages/server/src/network/ws-server.ts` entirely:

```typescript
import type { ServerWebSocket } from 'bun';

import { serializeState } from '../match';
import type { ClientMessage, ServerMessage } from './protocol';
import { RoomManager } from '../rooms/room-manager';
import type { Room, RoomSocket } from '../rooms/room';

export interface GameServer {
  clients: Set<RoomSocket>;
  rooms: RoomManager;
  /** Which room code each socket currently belongs to (absent until create/join). */
  socketRoom: Map<RoomSocket, string>;
}

function sendTo(ws: RoomSocket, msg: ServerMessage): void {
  ws.send(JSON.stringify(msg));
}

/** Broadcast to every connected socket in a room. */
export function broadcastRoom(room: Room, msg: ServerMessage): void {
  const data = JSON.stringify(msg);
  for (const m of room.members) {
    if (m.connected && m.socket) m.socket.send(data);
  }
}

function lobbyUpdate(room: Room): ServerMessage {
  return { type: 'lobby-update', state: room.state, capacity: room.config.capacity, members: room.view() };
}

function resolveRoom(server: GameServer, ws: RoomSocket): Room | undefined {
  const code = server.socketRoom.get(ws);
  return code ? server.rooms.get(code) : undefined;
}

function memberOf(room: Room, ws: RoomSocket) {
  return room.members.find((m) => m.socket === ws);
}

export function handleOpen(server: GameServer, ws: RoomSocket): void {
  server.clients.add(ws);
  // No room yet — the client must create/join/reconnect.
}

export function handleClose(server: GameServer, ws: RoomSocket): void {
  server.clients.delete(ws);
  const room = resolveRoom(server, ws);
  if (!room) return;
  const member = memberOf(room, ws);
  if (member) room.markDisconnected(member.sessionId, () => Date.now());
  server.socketRoom.delete(ws);
  if (room.disconnectPaused) broadcastRoom(room, { type: 'paused', by: 0 });
  broadcastRoom(room, lobbyUpdate(room));
}

export function handleMessage(server: GameServer, ws: RoomSocket, msg: ClientMessage): void {
  switch (msg.type) {
    case 'create': {
      const { room, member } = server.rooms.create(msg.name, ws);
      server.socketRoom.set(ws, room.code);
      sendTo(ws, { type: 'room-created', code: room.code, sessionId: member.sessionId, ownerId: member.ownerId! });
      broadcastRoom(room, lobbyUpdate(room));
      break;
    }
    case 'join': {
      let joined;
      try {
        joined = server.rooms.join(msg.code, msg.name, ws);
      } catch {
        sendTo(ws, { type: 'error', message: 'No such room' });
        return;
      }
      server.socketRoom.set(ws, joined.room.code);
      sendTo(ws, {
        type: 'room-joined',
        code: joined.room.code,
        sessionId: joined.member.sessionId,
        role: joined.member.role,
        ownerId: joined.member.ownerId,
      });
      broadcastRoom(joined.room, lobbyUpdate(joined.room));
      break;
    }
    case 'reconnect': {
      let r;
      try {
        r = server.rooms.reconnect(msg.code, msg.sessionId, ws);
      } catch {
        sendTo(ws, { type: 'error', message: 'Could not reconnect' });
        return;
      }
      server.socketRoom.set(ws, r.room.code);
      if (r.room.state === 'playing' && r.room.match) {
        sendTo(ws, {
          type: 'reconnected',
          state: serializeState(r.room.match),
          ownerId: r.member.ownerId,
          paused: r.room.match.paused || r.room.disconnectPaused,
          pausedBy: r.room.match.pausedBy,
        });
      }
      broadcastRoom(r.room, lobbyUpdate(r.room));
      // Reconnecting the dropped player clears the auto-pause; tell the room to resume.
      if (r.room.state === 'playing' && !r.room.disconnectPaused) broadcastRoom(r.room, { type: 'resumed' });
      break;
    }
    case 'set-role': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member) return;
      try {
        room.setRole(member.sessionId, msg.role);
      } catch {
        sendTo(ws, { type: 'error', message: 'Cannot change role' });
        return;
      }
      broadcastRoom(room, lobbyUpdate(room));
      break;
    }
    case 'set-faction': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member) return;
      room.setFaction(member.sessionId, msg.faction);
      broadcastRoom(room, lobbyUpdate(room));
      break;
    }
    case 'start': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member) return;
      if (member.sessionId !== room.hostSessionId) {
        sendTo(ws, { type: 'error', message: 'Only the host can start' });
        return;
      }
      if (!room.canStart()) {
        sendTo(ws, { type: 'error', message: 'Need a second player to start' });
        return;
      }
      room.start();
      const match = room.match!;
      for (const m of room.members) {
        if (m.connected && m.socket) {
          sendTo(m.socket, {
            type: 'game-started',
            state: serializeState(match),
            ownerId: m.ownerId,
            paused: match.paused,
            pausedBy: match.pausedBy,
          });
        }
      }
      break;
    }
    case 'invite-spectator': {
      const room = resolveRoom(server, ws);
      const inviter = room && memberOf(room, ws);
      if (!room || !inviter || inviter.role !== 'player') return;
      // targetIndex is the position in room.members — the same order the client
      // receives in lobby-update (room.view()), so indices line up. Tokens stay private.
      const invitee = room.members[msg.targetIndex];
      if (!invitee || invitee.role !== 'spectator') {
        sendTo(ws, { type: 'error', message: 'Cannot invite that spectator' });
        return;
      }
      try {
        room.inviteSpectator(invitee.sessionId);
      } catch {
        sendTo(ws, { type: 'error', message: 'Cannot invite that spectator' });
        return;
      }
      if (invitee.socket) sendTo(invitee.socket, { type: 'invited', fromName: inviter.name });
      break;
    }
    case 'accept-invite': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member) return;
      try {
        room.acceptInvite(member.sessionId);
      } catch {
        sendTo(ws, { type: 'error', message: 'No pending invite' });
        return;
      }
      const match = room.match!;
      sendTo(ws, {
        type: 'game-started',
        state: serializeState(match),
        ownerId: member.ownerId,
        paused: match.paused || room.disconnectPaused,
        pausedBy: match.pausedBy,
      });
      broadcastRoom(room, lobbyUpdate(room));
      if (!room.disconnectPaused) broadcastRoom(room, { type: 'resumed' });
      break;
    }
    case 'leave': {
      handleClose(server, ws);
      break;
    }
    case 'burn': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member || !room.match || member.role !== 'player' || member.ownerId === null) {
        sendTo(ws, { type: 'error', message: 'Cannot issue commands' });
        return;
      }
      room.match.pendingCommands.push({ entityId: msg.entityId, dvx: msg.dvx, dvy: msg.dvy, slot: member.ownerId });
      break;
    }
    case 'pause':
    case 'resume': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member || !room.match || member.role !== 'player' || member.ownerId === null) {
        sendTo(ws, { type: 'error', message: 'Cannot pause' });
        return;
      }
      const match = room.match;
      if (msg.type === 'pause') {
        if (match.paused) {
          sendTo(ws, { type: 'error', message: 'Already paused' });
          return;
        }
        match.paused = true;
        match.pausedBy = member.ownerId;
        broadcastRoom(room, { type: 'paused', by: member.ownerId });
      } else {
        const allowed = match.paused && (match.pausedBy === member.ownerId || match.pausedBy === 0);
        if (!allowed) {
          sendTo(ws, { type: 'error', message: 'Cannot resume' });
          return;
        }
        match.paused = false;
        match.pausedBy = 0;
        broadcastRoom(room, { type: 'resumed' });
      }
      break;
    }
  }
}

export function createGameServer(rooms: RoomManager, port: number): GameServer {
  const server: GameServer = { clients: new Set(), rooms, socketRoom: new Map() };

  Bun.serve({
    port,
    fetch(req, bunServer) {
      if (bunServer.upgrade(req)) return;
      return new Response('WebSocket server', { status: 200 });
    },
    websocket: {
      open(ws: ServerWebSocket) {
        handleOpen(server, ws);
      },
      message(ws: ServerWebSocket, raw) {
        try {
          handleMessage(server, ws, JSON.parse(String(raw)) as ClientMessage);
        } catch {
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid message' } satisfies ServerMessage));
        }
      },
      close(ws: ServerWebSocket) {
        handleClose(server, ws);
      },
    },
  });

  return server;
}
```

Note: `match.paused` already pauses ticking; `room.disconnectPaused` is checked separately by the scheduler (Task 11), so a manual `resume` cannot un-pause a disconnect-paused match.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/server && npx vitest run tests/ws-server.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/network/ws-server.ts packages/server/tests/ws-server.test.ts
git commit -m "feat(server): rewrite WS layer over RoomManager with lobby + room-scoped commands"
```

---

## Task 11: Scheduler + main wiring

**Files:**

- Modify: `packages/server/src/match.ts` (keep `tickMatch`/`serializeState`; export a per-room tick helper if needed)
- Rewrite: `packages/server/src/main.ts`
- Test: `packages/server/tests/rooms/room-manager.test.ts` (add a tick case)

- [ ] **Step 1: Write the failing test (append to room-manager.test.ts)**

```typescript
describe('tickRooms', () => {
  it('ticks only playing, non-paused rooms', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const waiting = rm.create('Ada', sock()).room; // stays waiting
    const playing = rm.create('Bob', sock());
    rm.join(playing.room.code, 'Linus', sock());
    playing.room.start(() => 0);

    const ticked: string[] = [];
    rm.tickRooms((room) => ticked.push(room.code));
    expect(ticked).toEqual([playing.room.code]);
    expect(waiting.state).toBe('waiting');

    // Pausing the playing room excludes it.
    playing.room.match!.paused = true;
    const ticked2: string[] = [];
    rm.tickRooms((room) => ticked2.push(room.code));
    expect(ticked2).toEqual([]);
  });
});
```

Run: `cd packages/server && npx vitest run tests/rooms/room-manager.test.ts` → PASS already if `tickRooms` from Task 9 is correct; if the playing-room construction reveals a gap, fix `tickRooms`. (This test exists to lock the behavior the scheduler relies on.)

- [ ] **Step 2: Rewrite main.ts**

Replace `packages/server/src/main.ts`:

```typescript
import { TICK_RATE } from '@orbital-dominion/shared';

import { serializeState, tickMatch } from './match';
import { broadcastRoom, createGameServer } from './network/ws-server';
import { RoomManager } from './rooms/room-manager';

const PORT = 4000;
const SWEEP_INTERVAL_MS = 5000;

const rooms = new RoomManager();
createGameServer(rooms, PORT);

// Single scheduler: tick every playing, non-paused room and broadcast its snapshot.
const tickInterval = setInterval(() => {
  rooms.tickRooms((room) => {
    tickMatch(room.match!);
    broadcastRoom(room, { type: 'snapshot', state: serializeState(room.match!) });
  });
}, 1000 / TICK_RATE);

// Slower sweep: destroy rooms whose members all expired past the grace window.
const sweepInterval = setInterval(() => {
  rooms.sweep();
}, SWEEP_INTERVAL_MS);

console.log(`[server] game server running on ws://localhost:${PORT}`);
console.log(`[server] simulation ticking at ${TICK_RATE} Hz`);

process.on('SIGINT', () => {
  console.log('[server] shutting down...');
  clearInterval(tickInterval);
  clearInterval(sweepInterval);
  process.exit(0);
});
```

Note: `tickMatch` currently calls `match.onSnapshot` if set; we no longer wire `onSnapshot` (the scheduler broadcasts directly), so leave `onSnapshot` null. `tickMatch`'s internal `if (match.paused) return;` guard still protects against a race, and the scheduler already filters paused/disconnect-paused rooms.

- [ ] **Step 3: Typecheck + full test run**

Run: `npm run typecheck` (from repo root)
Expected: PASS — no references to the removed `joined`/`slots`/`onSnapshot`-broadcast paths remain.

Run: `cd packages/server && npx vitest run` and `cd packages/shared && npx vitest run`
Expected: PASS.

- [ ] **Step 4: Manual smoke test**

Run: `cd packages/server && bun src/main.ts`
Expected: logs "game server running…"; no crash. Stop with Ctrl-C.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/main.ts packages/server/tests/rooms/room-manager.test.ts
git commit -m "feat(server): multi-room scheduler and grace sweep in main"
```

---

## Final verification

- [ ] **Run the whole suite + checks from repo root**

Run: `npm run test`
Expected: PASS across shared + server (+ client, unaffected by this plan).

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run lint`
Expected: PASS (no `any`, unused imports removed from `match.ts`).

- [ ] **Commit any lint fixups**

```bash
git add -A
git commit -m "chore(server): lint/typecheck fixups for private rooms"
```

---

## Notes for the implementer

- **Determinism:** `Math.random` appears only in non-sim code (codes, session ids, faction resolution). Do not introduce it into `packages/shared/src/physics` or `ecs/combat`.
- **`createMatch()` no-arg compatibility is load-bearing** — `match.test.ts` and `commands.test.ts` depend on the default Hegemony/Dominion roster and on owner-1 units spawning first. Keep `DEFAULT_ROSTER` first in spawn order.
- **The client still expects the old `joined` message until the client plan lands.** This server plan changes the protocol; run the client plan next so the two stay in sync. Between the two, the client will not connect correctly — that is expected mid-migration.
- **`team` is recorded but unused by the sim** — targeting remains owner-based per the spec; do not add team logic here.
