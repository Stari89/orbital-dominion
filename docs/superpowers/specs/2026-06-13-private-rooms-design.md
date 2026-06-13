# Private Rooms (Multiple Game Instances) — Design

**Date:** 2026-06-13
**Status:** Approved for planning

## Summary

Today the server runs exactly one game instance: `main.ts` creates a single
`Match` and a single `GameServer` whose `clients`/`slots` are global
singletons. Everyone who connects lands in the same match.

This feature introduces **private rooms, Jackbox-style**: a player creates a
room and gets a short shareable **code**; others join by typing the code.
Multiple independent matches run concurrently in one server process. Rooms have
a pre-game **waiting room** where each joined user chooses to be a **player or
spectator** and (as a player) picks a **faction**; a **host** starts the match.
Rooms support **reconnection** via session tokens with a grace window,
**auto-pause** when a player drops mid-match, **unlimited spectators**, and the
ability for a remaining player to **invite a spectator to take over** a
disconnected player's slot.

**Scope philosophy: future-proof the infrastructure, ship 1v1.** The room,
roster, and protocol data models are designed so player-count and teams are
**not hardcoded** — but the playable deliverable is **1v1 with faction choice**.
Multi-player team gameplay (2v2/3v3/4v4, free-for-all up to 8, team-aware
combat, balanced spawn placement, win conditions) is a separate follow-up
feature that builds on this infrastructure without a lobby/protocol rewrite.

## Goals

- Run many independent matches concurrently in a single Bun process.
- Create/join rooms by short codes; no global room listing.
- Pre-game lobby with display name; each joined user chooses **player or
  spectator**; players choose a **faction** (or random); host-controlled start.
- Reconnect grace: a dropped player can rejoin the same room within a grace
  window; mid-match player drops auto-pause the sim.
- Unlimited spectators per room; a remaining player can invite a spectator to
  take over a disconnected player's slot (invite + accept handshake).
- **Generalize the singleton sim launch** so a match is created from a roster
  (each player's owner id + chosen faction + spawn point) rather than a
  hardcoded two-player setup — the seam multi-player gameplay will extend.
- Keep the units (RoomManager, Room, Match launch, WS layer, lobby UI)
  well-bounded and unit-testable without a live socket.

## Non-Goals

- **Team gameplay** (2v2/3v3/4v4): a `team` field is recorded in the roster data
  model for future-proofing, but the sim does **not** yet do team-aware
  targeting/friendly-fire — combat stays owner-based (effectively FFA). Deferred
  to the multi-player gameplay spec.
- **More than 2 players per match** at runtime: room `capacity` is configurable
  in the data model but fixed at 2 for this feature. >2-player spawn placement
  and map balance is real game-design work, deferred.
- **Collective faction as a selectable option**: the Collective's ships are
  **modular amalgamations** assembled from modules (hence `CustomShip:50`), not a
  fixed starter fleet like Hegemony/Dominion — that's a separate ship-building
  system, unbuilt today. The data model enumerates all three factions + random;
  the _selectable_ set is the two fixed-fleet factions (Hegemony, Dominion) until
  the Collective's modular-ship system exists.
- Matchmaking queues / server browser / open-room listing.
- Accounts / authentication beyond the opaque per-room session token.
- Persistence (rooms live in process memory; a restart drops them).
- Multi-machine horizontal scaling (documented as future work, not implemented).
- Win/lose / end-of-match flow (no win condition exists yet; rooms are `waiting`
  or `playing`).

## Architecture (Approach A: room registry in one Bun process)

A single Bun process holds a registry of rooms. Each room is a self-contained
shard: a whole match (all its players + spectators) lives in one process and
shares no state with any other room. The WS layer holds no game state — sockets
acquire a room only via lobby messages.

New units under `packages/server/src/rooms/`:

### `codes.ts`

- `generateCode(isTaken: (code: string) => boolean, rng?: () => number): string`
  — returns a unique **4-letter uppercase** code (e.g. `WXYZ`), regenerating on
  collision. The RNG is injected so tests are deterministic; production defaults
  to `Math.random`. This is non-sim code, so `Math.random` is acceptable
  (determinism rules apply only to sim/combat code).

### `room.ts`

A `Room` owns:

- `code: string`
- `state: 'waiting' | 'playing'`
- `config: { capacity: number }` — max players (fixed at **2** for this
  feature; the field exists so larger lobbies need no model change).
- `members: RoomMember[]`, where a member is
  `{ sessionId: string; name: string; role: 'player' | 'spectator';
   ownerId: number | null; faction: FactionChoice; team: number | null;
   connected: boolean; socket: ServerWebSocket | null; disconnectedAt: number | null }`.
  - `ownerId` — the sim owner index (`1..capacity`) assigned to players in join
    order; `null` for spectators. (Owner is a `Uint8Array` in the sim, already
    supporting many owners.)
  - `faction: FactionChoice` — `Faction | 'random'`; selectable set is the
    implemented factions (Hegemony, Dominion). Resolved to a concrete faction at
    start (see Roles & factions).
  - `team` — recorded for future-proofing; in 1v1 each player is its own team.
    The sim ignores it until the gameplay spec.
- `hostSessionId: string` — the creator; the only member who can `start`.
- `match: Match | null` — created lazily at start from the resolved roster. A
  waiting room holds no sim.
- `disconnectPaused: boolean` — set when a _player_ drops mid-match; tracked
  separately from the player-initiated pause (`match.paused`) so a manual
  `resume` cannot un-pause a match waiting on a missing player. The match ticks
  only when neither pause is active.

Methods (pure-ish; injected clock for time so grace logic is testable):

- `addMember(name, socket, clock)` → adds a member; default `role='player'` with
  the next free `ownerId` if a player slot is open, else `role='spectator'`.
- `setRole(sessionId, role)` / `setFaction(sessionId, faction)` → waiting-room
  loadout changes; switching to player claims a free `ownerId` (rejected if full),
  switching to spectator frees it.
- `markDisconnected(sessionId, clock)` → `connected=false`, set `disconnectedAt`,
  clear `socket`; if the member is a player and the room is `playing`, set
  `disconnectPaused=true`.
- `reattach(sessionId, socket, clock)` → reconnect a disconnected member; clear
  `disconnectPaused` if this member's drop caused it.
- Takeover: `inviteSpectator`, `acceptInvite(sessionId)` → moves a spectator into
  a vacated player `ownerId` (inheriting that owner's faction + existing fleet —
  sim ownership is keyed by owner id, so no entity rewrites are needed), clears
  `disconnectPaused`. Takeover **supersedes reconnect**: once an owner id is
  filled by a spectator, the original player reconnecting is demoted to spectator.
- Predicates: `isHost`, `playerCount`, `canStart` (players ≥ 2 for 1v1),
  `allDisconnectedSince`, etc.

### `room-manager.ts`

Owns `Map<code, Room>` and the lifecycle operations:

- `create(name, socket)` → allocates a unique code, creates a `waiting` room with
  the creator as host (player, `ownerId=1`), returns the room + sessionId.
- `join(code, name, socket)` → adds a member to an existing room; errors on
  unknown code.
- `reconnect(code, sessionId, socket, clock)` → reattaches a disconnected member;
  errors if room gone, grace expired, or slot taken.
- `closeIfEmpty(code)` / `sweep(clock)` → destroys rooms whose members are all
  disconnected past the grace window.
- **Scaling seam:** code allocation and `code → Room` lookup go through a small
  internal interface so a shared store (e.g. Redis) can replace the in-memory
  `Map` later without touching `Room`/`Match`. No async or external store now.

### Match launch (generalize `createMatch`)

Today `createMatch()` hardcodes the solar system plus exactly two fleets
(Hegemony for P1, Dominion for P2) at fixed positions, and builds a fixed
`state.players` array. This is generalized:

- The shared starter fleets become a **per-faction fleet definition** —
  `spawnFleet(state, { ownerId, faction, spawnPoint })` places that faction's
  starter units at a given spawn point (extracted from the current inline
  spawns; Hegemony and Dominion only).
- A **spawn-point list** provides one launch position per player slot (two
  positions for 1v1, derived from today's near-planet placements). Designed as a
  list so more positions slot in later.
- `createMatch(roster)` builds the celestial bodies (unchanged), then for each
  roster entry `{ ownerId, faction, spawnPoint }` calls `spawnFleet`, and builds
  `state.players` from the roster. The momentum-cancellation pass at the end is
  unchanged.
- `Room.start()` resolves each player's `FactionChoice` (`'random'` → a concrete
  implemented faction via injected RNG), assigns spawn points by owner id, and
  calls `createMatch(roster)`.

### Scheduler (in `main.ts`)

- The existing always-on `setInterval` at `TICK_RATE` changes from "tick the one
  match" to: for every `playing` room with neither pause active, run
  `tickMatch(room.match)` and broadcast that snapshot to **that room's**
  connected sockets only.
- A second, slower interval runs `roomManager.sweep(clock)` for grace cleanup.
- `broadcast` becomes room-scoped (iterate a room's connected sockets).

### `ws-server.ts`

Loses all game state. On `open`, a socket belongs to no room; it acquires one
only via lobby messages. `burn` / `pause` / `resume` first resolve the socket's
room, then act on that room's match — the existing slot-ownership checks move in
unchanged (validated against `ownerId`). On `close`, the socket's member is
marked disconnected (starting its grace timer and, if a player mid-match,
auto-pause).

## Roles & factions

- On join a user defaults to **player** (claiming the next free owner id) if a
  player slot is open, else **spectator**. In the waiting room they may toggle
  role freely (subject to `capacity`) and, as a player, pick a faction.
- **Faction choice** is among the implemented factions (Hegemony, Dominion) plus
  **random**. `'random'` is resolved to a concrete faction at `start` via an
  injected RNG (non-sim setup code), fixed before the sim is created.
- The host starts the match once `canStart` holds (2 players for 1v1). Spectators
  do not block or enable start.

## Protocol

Added to `packages/shared/src/network/protocol.ts`. `FactionChoice = Faction |
'random'`.

### Client → Server

- `create { name }`
- `join { code, name }`
- `set-role { role: 'player' | 'spectator' }`
- `set-faction { faction: FactionChoice }`
- `reconnect { code, sessionId }`
- `start` — host only; requires `canStart`.
- `invite-spectator { sessionId }` — a remaining player → a spectator.
- `accept-invite` — the invited spectator.
- `leave`
- existing `burn` / `pause` / `resume` — now resolved against the socket's room.

### Server → Client

- `room-created { code, sessionId, ownerId }`
- `room-joined { code, sessionId, role, ownerId }`
- `lobby-update { state, capacity, members: [{ name, role, ownerId, faction, team, connected }] }`
  — broadcast on any membership / role / faction / state change.
- `game-started { state, ownerId, paused, pausedBy }` — the `waiting → playing`
  transition (reuses the old `joined` payload shape; `ownerId=null` for
  spectators).
- `reconnected { state, ownerId, paused, pausedBy }`
- `invited { fromName }` — to the spectator being invited.
- existing `snapshot` / `paused` / `pause-released` / `resumed` / `error`
  (`error` reused for bad code, grace expired, slot taken, room full, etc.).

## Reconnection

- On `create`/`join` the server mints a random opaque `sessionId` and returns it.
  The client stores `{ code, sessionId }` in `localStorage`.
- On reload the client offers to rejoin (or auto-sends `reconnect`).
- The server finds the disconnected member with that `sessionId`, reattaches the
  socket, cancels its grace timer, and — if that drop set `disconnectPaused` —
  resumes the match.
- Failure (room gone, grace expired, slot taken by a takeover) returns `error`;
  the client falls back to the lobby menu and clears stored state.

## Spectators & takeover

- Spectators join via code anytime (waiting or playing) and receive read-only
  snapshots. There is no spectator cap.
- Takeover is offered only while a player owner id is `disconnected` mid-match
  (during auto-pause). A remaining player sends `invite-spectator { sessionId }`;
  the spectator receives `invited` and replies `accept-invite`.
- On accept, the spectator takes the vacated owner id (inheriting faction + fleet
  via owner-keyed sim ownership), `disconnectPaused` clears, the match resumes.
  The original player, if they reconnect later, is demoted to spectator.

## Client lobby UI

Vanilla DOM (project convention — no framework). New files under
`packages/client/src/lobby/` (DOM rendering + a `LobbyState` machine).
`network.ts` gains handlers for the new server messages; `main.ts` wires room
state → which view is mounted. The interpolation/render path is untouched.

States:

- **`menu`** — name input + Create / Join (code input). On reload, if
  `localStorage` holds `{ code, sessionId }`, show a "Rejoin `WXYZ`?" prompt that
  fires `reconnect`.
- **`waiting`** — shows the room code prominently for sharing; member list with
  name, role, faction, connected indicator; a **role toggle** (player/spectator,
  disabled when the player slots are full) and a **faction picker** for players;
  host sees a **Start** button (enabled when `canStart`), others see "Waiting for
  host…"; spectators listed separately.
- **`in-game`** — existing Pixi canvas + HUD, reached on `game-started`.
- **Overlays during play:**
  - Disconnect/auto-pause banner with grace countdown.
  - For a remaining player: an **Invite spectator** control listing spectators.
  - For an invited spectator: an **accept** prompt.

## Testing

Socket I/O stays thin so logic is unit-testable without a live WebSocket. Vitest
in `packages/server/tests/` mirroring `src/`; protocol type changes are
compile-checked by `npm run typecheck`.

- **`codes`** — uniqueness/collision regeneration with injected RNG; format.
- **`Room`** — owner-id assignment in join order; `setRole`/`setFaction`
  (claim/free owner id, reject when full); `markDisconnected`/`reattach` with
  injected clock; grace expiry; takeover (invite→accept fills owner id,
  supersedes reconnect, clears `disconnectPaused`); manual-pause vs
  disconnect-pause independence; `canStart`.
- **`RoomManager`** — create returns a unique code; join by code (bad code →
  error); `reconnect` matches sessionId; `sweep(clock)` destroys only
  fully-expired rooms; lookup via the scaling-seam interface.
- **Match launch** — `spawnFleet` places the correct faction's starter units at a
  given spawn point; `createMatch(roster)` builds `state.players` from the roster;
  `'random'` resolves deterministically with an injected RNG.
- **Scheduler** — ticks only `playing`, non-paused rooms; broadcasts scoped per
  room.

## Future work

### Multi-player gameplay (separate spec)

Builds on this infrastructure with no lobby/protocol rewrite:

- **Teams** — add an owner→team mapping to the sim; targeting skips same-team
  (not just same-owner) and the projectile friendly-fire check honors teams.
- **>2 players** — raise `capacity`, add balanced spawn points for up to 8
  fleets, FFA and team modes.
- **Collective modular-ship system** — the Collective assembles ships from
  modules rather than fielding a fixed fleet; once that system exists the
  Collective becomes a selectable faction.
- **Win/lose conditions** — per-player and per-team match-end flow.

### Multi-machine scaling (sharding by room)

The private-room model shards cleanly because a whole match lives on one process
and shares no state across rooms. To scale across machines later:

1. A routing front-end / load balancer maps `code → instance` with **sticky
   routing** so join/reconnect/spectators land on the owning process.
2. A shared directory (e.g. Redis) stores `code → instance` so the router knows
   where each room lives and codes stay globally unique.
3. On `create`, pick a least-loaded instance and register the code there.

The `RoomManager`/`Room`/match-launch units barely change — each instance owns a
subset of rooms. The code-allocation/lookup interface (above) is the seam.

## Open questions / defaults chosen

- **Grace window length** — pick a concrete default during planning (e.g. 60s),
  exposed as a constant.
- **Room caps** — no cap on concurrent rooms or spectators initially; revisit if
  abused.
- **Takeover supersedes reconnect** — chosen default; original returns as
  spectator.
- **Selectable factions = Hegemony, Dominion** until the Collective's
  modular-ship system exists.
