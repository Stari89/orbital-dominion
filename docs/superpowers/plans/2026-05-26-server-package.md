# Plan #3: Server Package — Authoritative Simulation

## Overview

Create the `packages/server/` package with Bun. The server owns the simulation state, processes player commands, steps the sim at fixed rate, and broadcasts snapshots to connected clients via WebSocket. The client stops running its own sim and instead receives/interpolates server state.

## Architecture

```
packages/server/
├── src/
│   ├── main.ts              # Entry point: start server, create match
│   ├── match.ts             # Match lifecycle: create sim, game loop, tick
│   ├── network/
│   │   ├── index.ts
│   │   ├── ws-server.ts     # WebSocket server (Bun native)
│   │   └── protocol.ts      # Message types (client→server, server→client)
│   └── commands/
│       ├── index.ts
│       └── handler.ts       # Process incoming player commands
├── package.json
└── tsconfig.json
```

## Protocol

**Client → Server:**

- `{ type: "join", playerId: string }` — join the match
- `{ type: "thrust", particleIndex: number, dvx: number, dvy: number }` — thrust command
- `{ type: "pause" }` / `{ type: "resume" }` — pause/resume (single-player only)

**Server → Client:**

- `{ type: "snapshot", state: SerializedSimState, tick: number }` — full state every N ticks
- `{ type: "joined", playerId: string, config: MatchConfig }` — confirm join + initial state
- `{ type: "paused" }` / `{ type: "resumed" }` — pause state change

**SerializedSimState:** JSON-friendly version of SimState (arrays as regular number arrays, not typed arrays, for transport). We'll add binary serialization later if needed.

## Tick Model

- Server runs sim at TICK_RATE (10Hz)
- Broadcasts snapshot every tick (100ms interval)
- Client receives snapshots, pushes to interpolation system
- Client renders at display refresh rate, interpolating between last two snapshots

---

## Task 1: Server Package Scaffold

**Files to create:**

- `packages/server/package.json`
- `packages/server/tsconfig.json`
- `packages/server/src/main.ts` (placeholder)

### package.json

```json
{
  "name": "@orbital-dominion/server",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun --watch src/main.ts",
    "start": "bun src/main.ts",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@orbital-dominion/shared": "*"
  },
  "devDependencies": {
    "@types/bun": "latest",
    "typescript": "^5.8.0"
  }
}
```

### tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": "src",
    "types": ["bun-types"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"],
  "references": [{ "path": "../shared" }]
}
```

### src/main.ts (placeholder)

```typescript
console.log('[server] starting...');
```

### Steps

1. Create all files
2. Run `npm install` from root
3. Verify `bun packages/server/src/main.ts` prints the message
4. Commit: `feat: scaffold server package`

---

## Task 2: Protocol Types

**Files:**

- Create: `packages/server/src/network/protocol.ts`
- Create: `packages/server/src/network/index.ts`

### protocol.ts

Define all message types shared between client and server. These types will also be consumed by the client later.

```typescript
/** Serialized sim state for network transport (plain arrays, not typed) */
export interface SerializedSimState {
  bodies: {
    count: number;
    id: number[];
    mass: number[];
    x: number[];
    y: number[];
    vx: number[];
    vy: number[];
  };
  particles: {
    count: number;
    maxCount: number;
    id: number[];
    x: number[];
    y: number[];
    vx: number[];
    vy: number[];
    fuel: number[];
    maxFuel: number[];
    active: number[];
  };
  time: number;
  tick: number;
}

// Client → Server messages
export type ClientMessage =
  | { type: 'join'; playerId: string }
  | { type: 'thrust'; particleIndex: number; dvx: number; dvy: number }
  | { type: 'pause' }
  | { type: 'resume' };

// Server → Client messages
export type ServerMessage =
  | { type: 'snapshot'; state: SerializedSimState }
  | { type: 'joined'; playerId: string; state: SerializedSimState }
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'error'; message: string };
```

### Steps

1. Create protocol.ts and index.ts
2. Typecheck passes
3. Commit: `feat: add network protocol types`

---

## Task 3: Match / Game Loop

**Files:**

- Create: `packages/server/src/match.ts`

### match.ts

The match manages the simulation lifecycle: creates the demo scenario, runs the fixed-rate game loop, collects commands, and produces snapshots.

```typescript
import {
  createSimState,
  addBody,
  addParticle,
  stepSimulation,
  applyThrust,
  G,
  DT,
  TICK_RATE,
} from '@orbital-dominion/shared';
import type { SimState, ThrustCommand } from '@orbital-dominion/shared';
import type { SerializedSimState } from './network/protocol';

export interface Match {
  sim: SimState;
  tick: number;
  paused: boolean;
  pendingCommands: ThrustCommand[];
  onSnapshot: ((state: SerializedSimState) => void) | null;
}

export function createMatch(): Match {
  const sim = createSimState({ maxBodies: 10, maxParticles: 200 });

  // Demo scenario (same as client had)
  addBody(sim, { id: 0, mass: 50000, x: 0, y: 0, vx: 0, vy: 0 });

  const planetR = 100;
  const planetV = Math.sqrt((G * 50000) / planetR);
  addBody(sim, { id: 1, mass: 1000, x: planetR, y: 0, vx: 0, vy: planetV });

  const moonR = 20;
  const moonV = Math.sqrt((G * 1000) / moonR);
  addBody(sim, { id: 2, mass: 10, x: planetR + moonR, y: 0, vx: 0, vy: planetV + moonV });

  const sat1R = 40;
  const sat1V = Math.sqrt((G * 50000) / sat1R);
  addParticle(sim, { id: 100, x: sat1R, y: 0, vx: 0, vy: sat1V, fuel: 50, maxFuel: 50 });

  const sat2R = 60;
  const sat2V = Math.sqrt((G * 50000) / sat2R);
  addParticle(sim, { id: 101, x: 0, y: sat2R, vx: -sat2V, vy: 0, fuel: 30, maxFuel: 30 });

  const sat3R = 130;
  const sat3V = Math.sqrt((G * 50000) / sat3R);
  addParticle(sim, { id: 102, x: -sat3R, y: 0, vx: 0, vy: -sat3V, fuel: 80, maxFuel: 80 });

  return { sim, tick: 0, paused: false, pendingCommands: [], onSnapshot: null };
}

export function serializeState(match: Match): SerializedSimState {
  const { sim, tick } = match;
  return {
    bodies: {
      count: sim.bodies.count,
      id: Array.from(sim.bodies.id.subarray(0, sim.bodies.count)),
      mass: Array.from(sim.bodies.mass.subarray(0, sim.bodies.count)),
      x: Array.from(sim.bodies.x.subarray(0, sim.bodies.count)),
      y: Array.from(sim.bodies.y.subarray(0, sim.bodies.count)),
      vx: Array.from(sim.bodies.vx.subarray(0, sim.bodies.count)),
      vy: Array.from(sim.bodies.vy.subarray(0, sim.bodies.count)),
    },
    particles: {
      count: sim.particles.count,
      maxCount: sim.particles.maxCount,
      id: Array.from(sim.particles.id.subarray(0, sim.particles.count)),
      x: Array.from(sim.particles.x.subarray(0, sim.particles.count)),
      y: Array.from(sim.particles.y.subarray(0, sim.particles.count)),
      vx: Array.from(sim.particles.vx.subarray(0, sim.particles.count)),
      vy: Array.from(sim.particles.vy.subarray(0, sim.particles.count)),
      fuel: Array.from(sim.particles.fuel.subarray(0, sim.particles.count)),
      maxFuel: Array.from(sim.particles.maxFuel.subarray(0, sim.particles.count)),
      active: Array.from(sim.particles.active.subarray(0, sim.particles.count)),
    },
    time: sim.time,
    tick,
  };
}

export function tickMatch(match: Match): void {
  if (match.paused) return;

  // Process pending commands
  for (const cmd of match.pendingCommands) {
    applyThrust(match.sim, cmd);
  }
  match.pendingCommands.length = 0;

  // Step simulation
  stepSimulation(match.sim, DT);
  match.tick++;

  // Broadcast snapshot
  if (match.onSnapshot) {
    match.onSnapshot(serializeState(match));
  }
}

export function startMatchLoop(match: Match): () => void {
  const interval = setInterval(() => tickMatch(match), 1000 / TICK_RATE);
  return () => clearInterval(interval);
}
```

### Steps

1. Create match.ts
2. Typecheck passes
3. Commit: `feat: add match game loop with fixed-rate simulation`

---

## Task 4: WebSocket Server

**Files:**

- Create: `packages/server/src/network/ws-server.ts`
- Modify: `packages/server/src/main.ts`

### ws-server.ts

Use Bun's native WebSocket server:

```typescript
import type { ServerWebSocket } from 'bun';
import type { Match } from '../match';
import { serializeState, tickMatch } from '../match';
import type { ClientMessage, ServerMessage } from './protocol';

export interface GameServer {
  port: number;
  clients: Set<ServerWebSocket<{ playerId: string }>>;
  match: Match;
}

export function broadcast(server: GameServer, msg: ServerMessage): void {
  const data = JSON.stringify(msg);
  for (const ws of server.clients) {
    ws.send(data);
  }
}

export function handleMessage(server: GameServer, ws: ServerWebSocket<{ playerId: string }>, msg: ClientMessage): void {
  switch (msg.type) {
    case 'thrust':
      server.match.pendingCommands.push({
        particleIndex: msg.particleIndex,
        dvx: msg.dvx,
        dvy: msg.dvy,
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
      if (bunServer.upgrade(req, { data: { playerId: '' } })) {
        return;
      }
      return new Response('WebSocket server', { status: 200 });
    },
    websocket: {
      open(ws) {
        server.clients.add(ws);
        // Send current state on join
        const state = serializeState(match);
        const joinMsg: ServerMessage = { type: 'joined', playerId: 'player1', state };
        ws.send(JSON.stringify(joinMsg));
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
      },
    },
  });

  return server;
}
```

### main.ts

```typescript
import { createMatch, startMatchLoop } from './match';
import { createGameServer } from './network/ws-server';

const PORT = 4000;

const match = createMatch();
const stopLoop = startMatchLoop(match);

createGameServer(match, PORT);

console.log(`[server] game server running on ws://localhost:${PORT}`);
console.log(`[server] simulation ticking at ${10} Hz`);

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('[server] shutting down...');
  stopLoop();
  process.exit(0);
});
```

### Steps

1. Create ws-server.ts, update main.ts
2. Run `bun packages/server/src/main.ts` — should start and print the message
3. Commit: `feat: add WebSocket game server with Bun`

---

## Task 5: Client — Connect to Server

**Files:**

- Create: `packages/client/src/network/connection.ts`
- Create: `packages/client/src/network/index.ts`
- Modify: `packages/client/src/main.ts`

### connection.ts

```typescript
import type { ClientMessage, ServerMessage, SerializedSimState } from './protocol';

export type { ClientMessage, ServerMessage, SerializedSimState };

// Copy protocol types here for client use (avoids importing from server)
// OR better: move protocol.ts to packages/shared so both can use it

export interface Connection {
  ws: WebSocket;
  onSnapshot: ((state: SerializedSimState) => void) | null;
  onJoined: ((state: SerializedSimState) => void) | null;
  onPaused: (() => void) | null;
  onResumed: (() => void) | null;
  connected: boolean;
}

export function connect(url: string): Connection {
  const conn: Connection = {
    ws: new WebSocket(url),
    onSnapshot: null,
    onJoined: null,
    onPaused: null,
    onResumed: null,
    connected: false,
  };

  conn.ws.onopen = () => {
    conn.connected = true;
  };

  conn.ws.onmessage = (event) => {
    const msg = JSON.parse(event.data as string) as ServerMessage;
    switch (msg.type) {
      case 'snapshot':
        conn.onSnapshot?.(msg.state);
        break;
      case 'joined':
        conn.onJoined?.(msg.state);
        break;
      case 'paused':
        conn.onPaused?.();
        break;
      case 'resumed':
        conn.onResumed?.();
        break;
    }
  };

  return conn;
}

export function send(conn: Connection, msg: ClientMessage): void {
  if (conn.connected) {
    conn.ws.send(JSON.stringify(msg));
  }
}
```

### Changes to main.ts

The client should:

1. Connect to `ws://localhost:4000`
2. On `joined` message: initialize visuals from received state
3. On `snapshot` message: push to interpolation system
4. Remove the local `stepSimulation` calls — server owns the sim now
5. Pause/resume sends messages to server instead of toggling local flag
6. Thrust commands send to server

The client still keeps a local copy of state for rendering (from snapshots), but does NOT step the simulation itself.

### Steps

1. Move protocol types to `packages/shared/src/network/protocol.ts` (so both client and server can import)
2. Create client connection module
3. Rewrite main.ts to use server snapshots instead of local sim
4. Typecheck both packages
5. Test: start server with `bun packages/server/src/main.ts`, then `npm run dev` in client — should see same simulation but server-driven
6. Commit: `feat: connect client to server, remove local simulation`

---

## Task 6: Deserialize Snapshots on Client

**Files:**

- Create: `packages/shared/src/network/deserialize.ts`

Since the server sends plain arrays and the client's interpolation system expects SimState (typed arrays), we need a deserializer:

```typescript
import type { SimState } from '../physics/types';
import type { SerializedSimState } from './protocol';

export function deserializeState(data: SerializedSimState): SimState {
  const bc = data.bodies.count;
  const pc = data.particles.count;
  return {
    bodies: {
      count: bc,
      id: Float64Array.from(data.bodies.id),
      mass: Float64Array.from(data.bodies.mass),
      x: Float64Array.from(data.bodies.x),
      y: Float64Array.from(data.bodies.y),
      vx: Float64Array.from(data.bodies.vx),
      vy: Float64Array.from(data.bodies.vy),
    },
    particles: {
      count: pc,
      maxCount: data.particles.maxCount,
      id: Float64Array.from(data.particles.id),
      x: Float64Array.from(data.particles.x),
      y: Float64Array.from(data.particles.y),
      vx: Float64Array.from(data.particles.vx),
      vy: Float64Array.from(data.particles.vy),
      fuel: Float64Array.from(data.particles.fuel),
      maxFuel: Float64Array.from(data.particles.maxFuel),
      active: Uint8Array.from(data.particles.active),
    },
    time: data.time,
  };
}
```

### Steps

1. Move protocol.ts to shared, create deserialize.ts
2. Update imports in server and client
3. Typecheck all packages
4. Commit: `feat: add state serialization in shared package`

---

## Summary

6 tasks. After completion:

- Server runs authoritative simulation at 10Hz
- Client connects via WebSocket, receives snapshots
- Client interpolates and renders at display refresh rate
- Player commands (thrust, pause) flow through server
- Protocol types shared between client and server
- Architecture is correct for future multiplayer

Note: Tasks 5 and 6 are tightly coupled — they should be done together or in sequence (6 before 5).
