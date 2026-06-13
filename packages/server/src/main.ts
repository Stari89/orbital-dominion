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
