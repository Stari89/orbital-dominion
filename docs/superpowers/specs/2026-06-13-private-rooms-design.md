# Private Rooms (Multiple Game Instances) — Design

**Date:** 2026-06-13
**Status:** Approved for planning

## Summary

Today the server runs exactly one game instance: `main.ts` creates a single
`Match` and a single `GameServer` whose `clients`/`slots` are global
singletons. Everyone who connects lands in the same match.

This feature introduces **private rooms, Jackbox-style**: a player creates a
room and gets a short shareable **code**; their opponent joins by typing the
code. Multiple independent matches run concurrently in one server process.
Rooms have a pre-game **waiting room**, a **host** who starts the match,
**reconnection** via session tokens with a grace window, **auto-pause** when a
player drops mid-match, and **spectators** — including the ability for the
remaining player to **invite a spectator to take over** a disconnected player's
slot.

Out of scope: real matchmaking/queues, accounts/auth, persistence across server
restarts, multi-machine load balancing (the scaling path is documented below as
future work but not built), and faction selection (slots keep their current
fixed factions).

## Goals

- Run many independent 1v1 matches concurrently in a single Bun process.
- Create/join rooms by short codes; no global room listing.
- Pre-game lobby: display name, waiting room showing joined players + factions,
  host-controlled start.
- Reconnect grace: a dropped player can rejoin the same room with the same code
  within a grace window; mid-match drops auto-pause the sim.
- Spectators per room; remaining player can invite a spectator to take over a
  disconnected player's slot (invite + accept handshake).
- Keep the units (RoomManager, Room, Match, WS layer, lobby UI) well-bounded and
  unit-testable without a live socket.

## Non-Goals

- Matchmaking queues, server browser, open-room listing.
- Accounts, authentication beyond the opaque per-room session token.
- Persistence (rooms live in process memory; a restart drops them).
- Multi-machine horizontal scaling (documented, not implemented).
- Faction choice (host → Hegemony, joiner → Dominion, as today).
- Win/lose/end-of-match flow (no win condition exists yet; rooms are `waiting`
  or `playing`).

## Architecture (Approach A: room registry in one Bun process)

A single Bun process holds a registry of rooms. Each room is a self-contained
shard: a whole match (both players + spectators) lives in one process and shares
no state with any other room. The WS layer holds no game state — sockets acquire
a room only via lobby messages.

New units under `packages/server/src/rooms/`:

### `codes.ts`

- `generateCode(isTaken: (code: string) => boolean, rng?: () => number): string`
  — returns a unique **4-letter uppercase** code (e.g. `WXYZ`), regenerating on
  collision. The RNG is injected so tests are deterministic; production defaults
  to `Math.random`. This is non-sim code, so `Math.random` is acceptable here
  (the determinism rules apply only to sim/combat code).

### `room.ts`

A `Room` owns:

- `code: string`
- `state: 'waiting' | 'playing'`
- `members: RoomMember[]`, where a member is
  `{ sessionId: string; slot: number; name: string; connected: boolean; socket: ServerWebSocket | null; disconnectedAt: number | null }`.
  - Slot `1` = host = Hegemony, `2` = joiner = Dominion, `0` = spectator.
- `match: Match | null` — created lazily via `createMatch()` only when the host
  starts. A waiting room holds no sim.
- `disconnectPaused: boolean` — set when a player drops mid-match; tracked
  separately from the player-initiated pause (`match.paused`) so a manual
  `resume` cannot un-pause a match that is waiting on a missing player. The match
  ticks only when neither pause is active.

Methods (pure-ish; injected clock for time so grace logic is testable):

- `addMember(name, socket, clock)` → assigns the next free slot (1, then 2, then
  spectator 0) and a fresh `sessionId`.
- `markDisconnected(sessionId, clock)` → sets `connected=false`,
  `disconnectedAt`, clears `socket`. If the member held a player slot and the
  room is `playing`, sets `disconnectPaused=true`.
- `reattach(sessionId, socket, clock)` → reconnects a disconnected member;
  clears `disconnectPaused` if this member's drop caused it.
- Takeover: `inviteSpectator`, `acceptInvite(sessionId)` → moves a spectator
  into a vacated player slot (inheriting that slot's faction + existing fleet —
  sim ownership is keyed by slot, so no entity rewrites are needed), clears
  `disconnectPaused`. Takeover **supersedes reconnect**: once a slot is filled by
  a spectator, the original player reconnecting is demoted to spectator.
- Membership predicates: `isHost`, `hasOpponent`, `allDisconnectedSince`, etc.

### `room-manager.ts`

Owns `Map<code, Room>` and the lifecycle operations:

- `create(name, socket)` → allocates a unique code (via `codes.ts`), creates a
  `waiting` room with the creator as host (slot 1), returns the room + sessionId.
- `join(code, name, socket)` → adds a member to an existing room (player slot 2
  if free, else spectator); errors on unknown code.
- `reconnect(code, sessionId, socket, clock)` → reattaches a disconnected
  member; errors if room gone, grace expired, or slot taken.
- `closeIfEmpty(code)` / `sweep(clock)` → destroys rooms whose members are all
  disconnected past the grace window.
- **Scaling seam:** code allocation and `code → Room` lookup go through a small
  internal interface so a shared store (e.g. Redis) can replace the in-memory
  `Map` later without touching `Room`/`Match`. No async or external store is
  introduced now.

### Scheduler (in `main.ts`)

- The existing always-on `setInterval` at `TICK_RATE` changes from "tick the one
  match" to: for every room in `playing` state with neither pause active, run
  `tickMatch(room.match)` and broadcast that snapshot to **that room's**
  connected sockets only.
- A second, slower interval runs `roomManager.sweep(clock)` for grace cleanup.
- `broadcast` becomes room-scoped (iterate a room's connected sockets, not a
  global set).

### `ws-server.ts`

Loses all game state. On `open`, a socket belongs to no room. It acquires one
only via lobby messages. `burn` / `pause` / `resume` first resolve the socket's
room, then act on that room's match — the existing slot-ownership checks move in
unchanged. On `close`, the socket's member is marked disconnected (starting its
grace timer and, if a player mid-match, auto-pause).

## Protocol

Added to `packages/shared/src/network/protocol.ts`.

### Client → Server

- `create { name }`
- `join { code, name }`
- `reconnect { code, sessionId }`
- `start` — host only; requires an opponent present.
- `invite-spectator { sessionId }` — remaining player → a spectator.
- `accept-invite` — the invited spectator.
- `leave`
- existing `burn` / `pause` / `resume` — now resolved against the socket's room.

### Server → Client

- `room-created { code, sessionId, slot }`
- `room-joined { code, sessionId, slot }`
- `lobby-update { state, members: [{ slot, name, connected }] }` — broadcast on
  any membership/state change.
- `game-started { state, playerSlot, paused, pausedBy }` — the `waiting →
playing` transition (reuses the old `joined` payload shape).
- `reconnected { state, playerSlot, paused, pausedBy }`
- `invited { fromName }` — to the spectator being invited.
- existing `snapshot` / `paused` / `pause-released` / `resumed` / `error`
  (`error` reused for bad code, grace expired, slot taken, etc.).

## Reconnection

- On `create`/`join` the server mints a random opaque `sessionId` and returns it.
  The client stores `{ code, sessionId }` in `localStorage`.
- On reload, the client offers to rejoin (or auto-sends `reconnect`).
- The server finds the disconnected member with that `sessionId`, reattaches the
  socket, cancels its grace timer, and — if that drop set `disconnectPaused` —
  resumes the match.
- Failure (room gone, grace expired, slot taken by a spectator takeover) returns
  `error`; the client falls back to the lobby menu and clears stored state.

## Spectators & takeover

- Spectators join via code anytime (waiting or playing) as slot-0 members and
  receive read-only snapshots.
- Takeover is offered only while a player slot is `disconnected` mid-match (i.e.
  during auto-pause). The remaining player sends `invite-spectator { sessionId }`;
  the spectator receives `invited` and replies `accept-invite`.
- On accept, the spectator's member takes the vacated slot (inheriting faction +
  fleet via slot-keyed sim ownership), `disconnectPaused` clears, the match
  resumes. The original player, if they reconnect later, is demoted to spectator.

## Client lobby UI

Vanilla DOM (project convention — no framework). New files under
`packages/client/src/lobby/` (DOM rendering + a `LobbyState` machine).
`network.ts` gains handlers for the new server messages; `main.ts` wires room
state → which view is mounted. The interpolation/render path is untouched.

States:

- **`menu`** — name input + Create / Join (code input). On reload, if
  `localStorage` holds `{ code, sessionId }`, show a "Rejoin `WXYZ`?" prompt that
  fires `reconnect`.
- **`waiting`** — shows the room code prominently for sharing; member list (slot,
  name, connected indicator, faction); host sees a **Start** button (enabled once
  an opponent is present), others see "Waiting for host…"; spectators listed
  separately.
- **`in-game`** — existing Pixi canvas + HUD, reached on `game-started`.
- **Overlays during play:**
  - Disconnect/auto-pause banner with grace countdown.
  - For the remaining player: an **Invite spectator** control listing spectators.
  - For an invited spectator: an **accept** prompt.

## Testing

Socket I/O stays thin so logic is unit-testable without a live WebSocket. Vitest
in `packages/server/tests/` mirroring `src/`; protocol type changes are
compile-checked by `npm run typecheck`.

- **`codes`** — uniqueness/collision regeneration with injected RNG; format (4
  uppercase letters).
- **`Room`** — slot assignment (host→1, joiner→2, spectator→0);
  `markDisconnected`/`reattach` with injected clock; grace expiry; takeover
  (invite→accept fills slot, supersedes reconnect, clears `disconnectPaused`);
  manual-pause vs disconnect-pause independence.
- **`RoomManager`** — create returns a unique code; join by code (bad code →
  error); `reconnect` matches sessionId; `sweep(clock)` destroys only
  fully-expired rooms; lookup via the scaling-seam interface.
- **Scheduler** — ticks only `playing`, non-paused rooms; broadcasts scoped per
  room.

## Future work: multi-machine scaling (sharding by room)

Not built now. The private-room model shards cleanly because a whole match lives
on one process and shares no state across rooms. To scale across machines later:

1. A routing front-end / load balancer maps `code → instance` with **sticky
   routing** so join/reconnect/spectators land on the process owning the match.
2. A shared directory (e.g. Redis) stores `code → instance` so the router knows
   where each room lives and codes stay globally unique.
3. On `create`, pick a least-loaded instance and register the code there.

The `RoomManager` / `Room` / `Match` units barely change — each instance owns a
subset of rooms. The code-allocation/lookup interface (above) is the seam this
slots into.

## Open questions / defaults chosen

- **Grace window length** — pick a concrete default during planning (e.g. 60s);
  exposed as a constant.
- **Room/spectator caps** — none enforced initially; revisit if abused.
- **Takeover supersedes reconnect** — chosen default; original returns as
  spectator.
