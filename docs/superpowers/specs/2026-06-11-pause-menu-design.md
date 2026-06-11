# Pause Menu — Design

**Date:** 2026-06-11
**Status:** Approved

## Summary

A synchronized pause menu. When a player pauses, the simulation halts for everyone and a full-screen pause menu opens on every connected client. Only the player who paused may resume; the server enforces this. Spectators cannot pause.

The underlying pause mechanic (Space → `pause`/`resume` messages → server stops ticking → `paused`/`resumed` broadcast → HUD indicator) already exists. This design adds the menu UI, pause ownership, and permission rules.

## Requirements

- Pausing opens a pause menu on **all** clients (players and spectators).
- Only players (slots 1 and 2) may pause; spectators may not.
- Only the player who paused may resume — except when ownership has been released (see disconnect rule), in which case any player may resume.
- If the pausing player disconnects, the game **stays paused** but pause ownership is released so the remaining player can resume.
- Menu contents: Resume, Settings (disabled stub), Quit (disconnect + page reload), and match info (who paused, sim tick/time, your slot).
- A client that joins mid-pause sees the menu correctly.
- Keybindings: Escape is layered — cancel burn-planning → deselect unit → toggle pause menu. Space remains a quick pause/resume toggle.

## Server & protocol

Pause state travels via protocol events plus the `joined` message (not `SerializedSimState` — snapshots are not broadcast while paused, so an event broadcast is needed regardless; putting the fields in the snapshot would be redundant churn).

### `Match` (packages/server/src/match.ts)

- New field `pausedBy: number` — `0` = not paused or ownership released, `1`/`2` = the pausing player's slot. (`paused: boolean` stays as the tick gate.)

### Protocol (packages/shared/src/network/protocol.ts)

- `paused` server message gains `by: number` (the pausing slot).
- New server message `{ type: 'pause-released' }` — pause ownership released, game still paused, any player may resume.
- `joined` message gains `paused: boolean` and `pausedBy: number` so late joiners render the menu correctly. (`pausedBy === 0` while `paused === true` means "released — any player may resume".)
- Client messages `pause`/`resume` are unchanged in shape.

### Rules (packages/server/src/network/ws-server.ts `handleMessage` / `handleClose`)

- `pause`: rejected with an `error` (to that socket only) if the sender is a spectator (slot 0) or the game is already paused. On success: `paused = true`, `pausedBy = slot`, broadcast `{ type: 'paused', by: slot }`.
- `resume`: accepted only when paused AND (`slot === pausedBy`, OR `pausedBy === 0` and the sender is a player). On success: `paused = false`, `pausedBy = 0`, broadcast `{ type: 'resumed' }`. Otherwise an `error` to that socket only.
- `handleClose`: if the closing socket's slot equals `pausedBy`, set `pausedBy = 0` (game **stays paused**) and broadcast `{ type: 'pause-released' }`.

## Client

### Pause menu module (packages/client/src/ui/pause-menu.ts)

Follows the `hud.ts` pattern: a `createPauseMenu(parent)` factory returning the root element and an `updatePauseMenu(...)` function. Renders a full-screen semi-transparent overlay with a centered CRT-styled box:

- **Title:** "⏸ PAUSED"
- **Match info:** "Paused by Player N" or "Pause released — any player may resume"; sim tick/time; the local client's slot.
- **Resume:** enabled only when the local client may resume (local slot === `pausedBy`, or `pausedBy === 0` and local slot is 1/2). Disabled with a hint ("Only Player N can resume") otherwise. Click sends `{ type: 'resume' }`.
- **Settings:** visible, disabled (stub for future options).
- **Quit:** closes the WebSocket and calls `location.reload()` — the client reconnects fresh and is assigned whatever slot is free.

The overlay replaces the existing `#hud-pause` HUD indicator, which is removed. As a DOM layer above the canvas it blocks unit-selection/burn-drag/camera input while paused.

### Connection (packages/client/src/network/connection.ts)

- `onPaused` callback gains the `by: number` payload.
- New `onPauseReleased` callback for the `pause-released` message.
- `onJoined` surfaces the new `paused`/`pausedBy` fields.

### State & input (packages/client/src/main.ts, packages/client/src/input/controls.ts)

- `inputState.paused` stays; `main.ts` additionally tracks `pausedBy`.
- One capture-phase keydown handler in `main.ts` owns Escape with explicit priority:
  1. burn-planning active → cancel planning (existing)
  2. unit selected → deselect (moves out of `controls.ts` so ordering is explicit)
  3. otherwise → toggle pause (send `pause`, or `resume` when permitted)
- Space remains a quick pause/resume toggle with the same permission awareness. The client does not send a `resume` it knows the server would reject; the server enforces regardless.
- The local pause flag changes **only** in response to server messages (`paused`/`resumed`/`pause-released`/`joined`), never optimistically on keypress.

## Testing

Server rules in `packages/server/tests/ws-server.test.ts` using the existing fake-socket pattern (`handleOpen`/`handleMessage`/`handleClose` against a `GameServer` with `FakeWs`):

- player pause sets `paused`/`pausedBy` and broadcasts `paused` with `by`
- spectator pause rejected with `error`, state unchanged
- pause while already paused rejected
- resume by non-pauser rejected; resume by pauser works and broadcasts `resumed`
- pauser disconnect releases ownership (`pausedBy = 0`), stays paused, broadcasts `pause-released`; after release, the other player may resume
- `joined` message carries `paused`/`pausedBy` for a late joiner during a pause

Client pause-menu DOM module mirrors however `hud.ts` is covered (no client UI tests exist today; the menu's enable/disable logic should at minimum be a pure function that is unit-testable).

## Out of scope

- Settings contents (stub only)
- Main menu / lobby (Quit just reloads)
- Reconnect identity (a reconnecting pauser does not regain pause ownership)
- Pause time limits or anti-grief cooldowns
