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

describe('pause handling', () => {
  it('lets a player pause and broadcasts who paused', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });

    expect(server.match.paused).toBe(true);
    expect(server.match.pausedBy).toBe(1);
    const last = JSON.parse(b.sent.at(-1)!) as { type: string; by: number };
    expect(last).toEqual({ type: 'paused', by: 1 });
  });

  it('rejects a spectator pause with an error and leaves the match running', () => {
    const server = makeServer();
    const [a, b, spec] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, spec);

    handleMessage(server, spec, { type: 'pause' });

    expect(server.match.paused).toBe(false);
    expect(server.match.pausedBy).toBe(0);
    expect((JSON.parse(spec.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects pause while already paused, keeping the original owner', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleMessage(server, b, { type: 'pause' });

    expect(server.match.pausedBy).toBe(1);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects resume from the player who did not pause', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleMessage(server, b, { type: 'resume' });

    expect(server.match.paused).toBe(true);
    expect(server.match.pausedBy).toBe(1);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects resume while not paused', () => {
    const server = makeServer();
    const a = fakeWs();
    handleOpen(server, a);

    handleMessage(server, a, { type: 'resume' });

    expect(server.match.paused).toBe(false);
    expect((JSON.parse(a.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('lets the pauser resume and broadcasts resumed', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleMessage(server, a, { type: 'resume' });

    expect(server.match.paused).toBe(false);
    expect(server.match.pausedBy).toBe(0);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('resumed');
  });

  it('releases ownership when the pauser disconnects: stays paused, other player may resume', () => {
    const server = makeServer();
    const [a, b, spec] = [fakeWs(), fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);
    handleOpen(server, spec);

    handleMessage(server, a, { type: 'pause' });
    handleClose(server, a);

    expect(server.match.paused).toBe(true);
    expect(server.match.pausedBy).toBe(0);
    expect((JSON.parse(b.sent.at(-1)!) as { type: string }).type).toBe('pause-released');

    // Spectator still cannot resume after release...
    handleMessage(server, spec, { type: 'resume' });
    expect(server.match.paused).toBe(true);

    // ...but the remaining player can.
    handleMessage(server, b, { type: 'resume' });
    expect(server.match.paused).toBe(false);
    expect(server.match.pausedBy).toBe(0);
  });

  it('does not release ownership when a non-pauser disconnects', () => {
    const server = makeServer();
    const [a, b] = [fakeWs(), fakeWs()];
    handleOpen(server, a);
    handleOpen(server, b);

    handleMessage(server, a, { type: 'pause' });
    handleClose(server, b);

    expect(server.match.paused).toBe(true);
    expect(server.match.pausedBy).toBe(1);
  });

  it('reports pause state in the joined message for late joiners', () => {
    const server = makeServer();
    const a = fakeWs();
    handleOpen(server, a);
    handleMessage(server, a, { type: 'pause' });

    const late = fakeWs();
    handleOpen(server, late);

    const joined = JSON.parse(late.sent[0]!) as { type: string; paused: boolean; pausedBy: number };
    expect(joined.type).toBe('joined');
    expect(joined.paused).toBe(true);
    expect(joined.pausedBy).toBe(1);
  });
});
