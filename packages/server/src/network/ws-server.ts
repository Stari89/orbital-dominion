import type { ServerWebSocket } from 'bun';

import type { Match } from '../match';
import { serializeState } from '../match';
import type { ClientMessage, ServerMessage } from './protocol';

export interface GameServer {
  port: number;
  clients: Set<ServerWebSocket>;
  match: Match;
  /** Player slot per connected socket: 1, 2, or 0 (spectator). */
  slots: Map<ServerWebSocket, number>;
}

export function broadcast(server: GameServer, msg: ServerMessage): void {
  const data = JSON.stringify(msg);
  for (const ws of server.clients) {
    ws.send(data);
  }
}

/** First free player slot: 1, then 2, else 0 (spectator). */
function assignSlot(slots: Map<ServerWebSocket, number>): number {
  const taken = new Set(slots.values());
  if (!taken.has(1)) return 1;
  if (!taken.has(2)) return 2;
  return 0;
}

export function handleOpen(server: GameServer, ws: ServerWebSocket): void {
  server.clients.add(ws);
  const slot = assignSlot(server.slots);
  server.slots.set(ws, slot);
  const joinMsg: ServerMessage = {
    type: 'joined',
    playerId: slot === 0 ? 'spectator' : `player${slot}`,
    playerSlot: slot,
    state: serializeState(server.match),
    paused: server.match.paused,
    pausedBy: server.match.pausedBy,
  };
  ws.send(JSON.stringify(joinMsg));
}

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

export function handleMessage(server: GameServer, ws: ServerWebSocket, msg: ClientMessage): void {
  switch (msg.type) {
    case 'burn': {
      const slot = server.slots.get(ws) ?? 0;
      if (slot === 0) {
        const err: ServerMessage = { type: 'error', message: 'Spectators cannot issue commands' };
        ws.send(JSON.stringify(err));
        return;
      }
      server.match.pendingCommands.push({ entityId: msg.entityId, dvx: msg.dvx, dvy: msg.dvy, slot });
      break;
    }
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
  }
}

export function createGameServer(match: Match, port: number): GameServer {
  const server: GameServer = {
    port,
    clients: new Set(),
    match,
    slots: new Map(),
  };

  // Wire snapshot broadcast
  match.onSnapshot = (state) => {
    broadcast(server, { type: 'snapshot', state });
  };

  Bun.serve({
    port,
    fetch(req, bunServer) {
      if (bunServer.upgrade(req)) {
        return;
      }
      return new Response('WebSocket server', { status: 200 });
    },
    websocket: {
      open(ws) {
        handleOpen(server, ws);
        console.log(`[server] client connected as slot ${server.slots.get(ws)} (${server.clients.size} total)`);
      },
      message(ws, raw) {
        try {
          const msg = JSON.parse(String(raw)) as ClientMessage;
          handleMessage(server, ws, msg);
        } catch {
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid message' }));
        }
      },
      close(ws) {
        handleClose(server, ws);
        console.log(`[server] client disconnected (${server.clients.size} total)`);
      },
    },
  });

  return server;
}
