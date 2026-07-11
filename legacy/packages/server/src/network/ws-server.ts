import type { ServerWebSocket } from 'bun';

import { SELECTABLE_FACTIONS, serializeState } from '../match';
import type { Room, RoomMember, RoomSocket } from '../rooms/room';
import { RoomManager } from '../rooms/room-manager';
import type { ClientMessage, ServerMessage } from './protocol';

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

function memberOf(room: Room, ws: RoomSocket): RoomMember | undefined {
  return room.members.find((m) => m.socket === ws);
}

/**
 * Detach a socket from whatever room it currently belongs to before it
 * creates/joins/reconnects elsewhere. Without this, re-issuing create/join on an
 * already-assigned socket leaves a ghost member that keeps the old room alive and
 * receives stray broadcasts.
 */
function evictFromCurrentRoom(server: GameServer, ws: RoomSocket): void {
  const code = server.socketRoom.get(ws);
  if (!code) return;
  server.socketRoom.delete(ws);
  const room = server.rooms.get(code);
  if (!room) return;
  const member = memberOf(room, ws);
  if (member) room.markDisconnected(member.sessionId, () => Date.now());
  broadcastRoom(room, lobbyUpdate(room));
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
      evictFromCurrentRoom(server, ws);
      const { room, member } = server.rooms.create(msg.name, ws);
      server.socketRoom.set(ws, room.code);
      // Send lobby-update first (host receives it as a broadcast member), then room-created
      // so room-created is the last message the host sees — tests rely on at(-1).
      broadcastRoom(room, lobbyUpdate(room));
      sendTo(ws, { type: 'room-created', code: room.code, sessionId: member.sessionId, ownerId: member.ownerId! });
      break;
    }
    case 'join': {
      evictFromCurrentRoom(server, ws);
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
        isHost: joined.member.sessionId === joined.room.hostSessionId,
      });
      broadcastRoom(joined.room, lobbyUpdate(joined.room));
      break;
    }
    case 'reconnect': {
      evictFromCurrentRoom(server, ws);
      let r;
      try {
        r = server.rooms.reconnect(msg.code, msg.sessionId, ws);
      } catch {
        sendTo(ws, { type: 'error', message: 'Could not reconnect' });
        return;
      }
      server.socketRoom.set(ws, r.room.code);
      // Always restore the client's identity + waiting-room view (also covers a host
      // reconnecting). For a playing room, the follow-up `reconnected` moves it in-game.
      sendTo(ws, {
        type: 'room-joined',
        code: r.room.code,
        sessionId: r.member.sessionId,
        role: r.member.role,
        ownerId: r.member.ownerId,
        isHost: r.member.sessionId === r.room.hostSessionId,
      });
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
      // Resume only when the match is genuinely runnable: no player still missing AND no manual pause.
      if (r.room.state === 'playing' && r.room.match && !r.room.disconnectPaused && !r.room.match.paused) {
        broadcastRoom(r.room, { type: 'resumed' });
      }
      break;
    }
    case 'set-role': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member) return;
      if (room.state === 'playing') {
        sendTo(ws, { type: 'error', message: 'Cannot change role during a match' });
        return;
      }
      try {
        room.setRole(member.sessionId, msg.role);
      } catch {
        sendTo(ws, { type: 'error', message: 'Cannot change role' });
        return;
      }
      // Echo the caller's new role/ownerId/host so its own lobby view updates —
      // the broadcast lobby-update intentionally omits per-recipient identity.
      sendTo(ws, {
        type: 'room-joined',
        code: room.code,
        sessionId: member.sessionId,
        role: member.role,
        ownerId: member.ownerId,
        isHost: member.sessionId === room.hostSessionId,
      });
      broadcastRoom(room, lobbyUpdate(room));
      break;
    }
    case 'set-faction': {
      const room = resolveRoom(server, ws);
      const member = room && memberOf(room, ws);
      if (!room || !member) return;
      if (room.state === 'playing') {
        sendTo(ws, { type: 'error', message: 'Cannot change faction during a match' });
        return;
      }
      if (msg.faction !== 'random' && !(SELECTABLE_FACTIONS as readonly number[]).includes(msg.faction)) {
        sendTo(ws, { type: 'error', message: 'Invalid faction' });
        return;
      }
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
      if (room.state === 'playing') {
        sendTo(ws, { type: 'error', message: 'Match already started' });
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
      if (!room || inviter?.role !== 'player') return;
      if (room.state !== 'playing') {
        sendTo(ws, { type: 'error', message: 'Cannot invite outside a match' });
        return;
      }
      // targetIndex is the position in room.members — the same order the client
      // receives in lobby-update (room.view()), so indices line up. Tokens stay private.
      const invitee = room.members[msg.targetIndex];
      if (invitee?.role !== 'spectator') {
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
      const match = room.match;
      if (!match) {
        sendTo(ws, { type: 'error', message: 'No active match' });
        return;
      }
      sendTo(ws, {
        type: 'game-started',
        state: serializeState(match),
        ownerId: member.ownerId,
        paused: match.paused || room.disconnectPaused,
        pausedBy: match.pausedBy,
      });
      broadcastRoom(room, lobbyUpdate(room));
      // Resume only when nothing else keeps the match paused (another missing player or a manual pause).
      if (!room.disconnectPaused && !match.paused) broadcastRoom(room, { type: 'resumed' });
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
        if (room.disconnectPaused) {
          sendTo(ws, { type: 'error', message: 'Cannot resume: waiting for a player to reconnect' });
          return;
        }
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
    fetch(_req, bunServer) {
      if (bunServer.upgrade(_req)) return;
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
