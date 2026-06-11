import type { ServerWebSocket } from 'bun';

import type { Match } from '../match';
import { serializeState } from '../match';
import type { ClientMessage, ServerMessage } from './protocol';

export interface GameServer {
  port: number;
  clients: Set<ServerWebSocket>;
  match: Match;
}

export function broadcast(server: GameServer, msg: ServerMessage): void {
  const data = JSON.stringify(msg);
  for (const ws of server.clients) {
    ws.send(data);
  }
}

export function handleMessage(server: GameServer, _ws: ServerWebSocket, msg: ClientMessage): void {
  switch (msg.type) {
    case 'burn':
      server.match.pendingCommands.push({
        entityId: msg.entityId,
        dvx: msg.dvx,
        dvy: msg.dvy,
        slot: 1, // TEMPORARY — replaced by real slot lookup in the next commit
      });
      break;
    case 'pause':
      server.match.paused = true;
      broadcast(server, { type: 'paused' });
      break;
    case 'resume':
      server.match.paused = false;
      broadcast(server, { type: 'resumed' });
      break;
  }
}

export function createGameServer(match: Match, port: number): GameServer {
  const server: GameServer = {
    port,
    clients: new Set(),
    match,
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
        server.clients.add(ws);
        const state = serializeState(match);
        const joinMsg: ServerMessage = { type: 'joined', playerId: 'player1', playerSlot: 1, state };
        ws.send(JSON.stringify(joinMsg));
        console.log(`[server] client connected (${server.clients.size} total)`);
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
        server.clients.delete(ws);
        console.log(`[server] client disconnected (${server.clients.size} total)`);
      },
    },
  });

  return server;
}
