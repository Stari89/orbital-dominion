import type { ServerWebSocket } from 'bun';
import { describe, expect, it } from 'vitest';

import { createMatch } from '../src/match';
import type { GameServer } from '../src/network/ws-server';
import { handleClose, handleMessage, handleOpen } from '../src/network/ws-server';

type FakeWs = ServerWebSocket & { sent: string[] };

function fakeWs(): FakeWs {
  const ws = {
    sent: [] as string[],
    send(data: string) {
      ws.sent.push(data);
    },
  };
  return ws as unknown as FakeWs;
}

function makeServer(): GameServer {
  return { port: 0, clients: new Set(), match: createMatch(), slots: new Map() };
}

describe('player slots', () => {
  it('assigns slots 1, 2, then spectator, and reports them in the joined message', () => {
    const server = makeServer();
    const [a, b, c] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, c);

    const joinedOf = (ws: FakeWs) => JSON.parse(ws.sent[0]!) as { playerId: string; playerSlot: number };
    expect(joinedOf(a)).toMatchObject({ playerId: 'player1', playerSlot: 1 });
    expect(joinedOf(b)).toMatchObject({ playerId: 'player2', playerSlot: 2 });
    expect(joinedOf(c)).toMatchObject({ playerId: 'spectator', playerSlot: 0 });
  });

  it('frees a slot on disconnect so the next client can claim it', () => {
    const server = makeServer();
    const [a, b, c] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleClose(server, a);
    handleOpen(server, c);
    expect((JSON.parse(c.sent[0]!) as { playerSlot: number }).playerSlot).toBe(1);
  });
});

describe('burn message handling', () => {
  it("queues a player's burn with their slot", () => {
    const server = makeServer();
    const ws = fakeWs();
    handleOpen(server, ws);
    handleMessage(server, ws, { type: 'burn', entityId: 7, dvx: 1, dvy: 2 });
    expect(server.match.pendingCommands).toEqual([{ entityId: 7, dvx: 1, dvy: 2, slot: 1 }]);
  });

  it('rejects spectator burns with an error and queues nothing', () => {
    const server = makeServer();
    const [a, b, spec] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, spec);
    handleMessage(server, spec, { type: 'burn', entityId: 7, dvx: 1, dvy: 2 });
    expect(server.match.pendingCommands).toHaveLength(0);
    const last = JSON.parse(spec.sent.at(-1)!) as { type: string };
    expect(last.type).toBe('error');
  });
});
