import { TICK_RATE } from '@orbital-dominion/shared';

import { createMatch, startMatchLoop } from './match';
import { createGameServer } from './network/ws-server';

const PORT = 4000;

const match = createMatch();
const stopLoop = startMatchLoop(match);

createGameServer(match, PORT);

console.log(`[server] game server running on ws://localhost:${PORT}`);
console.log(`[server] simulation ticking at ${TICK_RATE} Hz`);

process.on('SIGINT', () => {
  console.log('[server] shutting down...');
  stopLoop();
  process.exit(0);
});
