import type { ServerWebSocket } from 'bun';
import { describe, expect, it } from 'vitest';

import type { GameServer } from '../src/network/ws-server';
import { handleClose, handleMessage } from '../src/network/ws-server';
import { RoomManager } from '../src/rooms/room-manager';

type FakeWs = ServerWebSocket & { sent: string[] };
function fakeWs(): FakeWs {
  const ws = {
    sent: [] as string[],
    send(d: string) {
      ws.sent.push(d);
    },
  };
  return ws as unknown as FakeWs;
}
function server(): GameServer {
  return {
    clients: new Set(),
    rooms: new RoomManager(
      () => 1000,
      () => 0,
    ),
    socketRoom: new Map(),
  };
}
const lastOf = (ws: FakeWs) => JSON.parse(ws.sent.at(-1)!) as { type: string; [k: string]: unknown };

describe('lobby flow', () => {
  it('create then join puts two players in one room', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const created = JSON.parse(host.sent.at(-1)!) as { type: string; code: string; ownerId: number };
    expect(created.type).toBe('room-created');
    expect(created.ownerId).toBe(1);

    handleMessage(s, guest, { type: 'join', code: created.code, name: 'Linus' });
    expect(lastOf(guest).type).toBe('lobby-update');
    const room = s.rooms.get(created.code)!;
    expect(room.playerCount()).toBe(2);
  });

  it('host start transitions the room to playing and sends game-started', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, host, { type: 'start' });

    expect(s.rooms.get(code)!.state).toBe('playing');
    expect(lastOf(host).type).toBe('game-started');
  });

  it('rejects start from a non-host', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, guest, { type: 'start' });
    expect(s.rooms.get(code)!.state).toBe('waiting');
    expect(lastOf(guest).type).toBe('error');
  });
});

describe('in-game commands are room-scoped', () => {
  function playingRoom() {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, host, { type: 'start' });
    return { s, host, guest, code };
  }

  it('queues a burn against the issuing player ownerId', () => {
    const { s, host, code } = playingRoom();
    handleMessage(s, host, { type: 'burn', entityId: 7, dvx: 1, dvy: 2 });
    expect(s.rooms.get(code)!.match!.pendingCommands).toEqual([{ entityId: 7, dvx: 1, dvy: 2, slot: 1 }]);
  });

  it('auto-pauses on a mid-match player disconnect', () => {
    const { s, guest, code } = playingRoom();
    handleClose(s, guest);
    expect(s.rooms.get(code)!.disconnectPaused).toBe(true);
  });

  it('reconnects a dropped player, clears auto-pause, and replays state', () => {
    const { s, guest, code } = playingRoom();
    const room = s.rooms.get(code)!;
    const guestSession = room.members[1]!.sessionId;

    handleClose(s, guest);
    expect(room.disconnectPaused).toBe(true);

    const guest2 = fakeWs();
    handleMessage(s, guest2, { type: 'reconnect', code, sessionId: guestSession });

    expect(room.disconnectPaused).toBe(false);
    const types = guest2.sent.map((d) => (JSON.parse(d) as { type: string }).type);
    expect(types).toContain('reconnected');
  });
});

describe('reconnect and state guards', () => {
  it('restores identity (room-joined, isHost) when reconnecting to a WAITING room', () => {
    const s = server();
    const host = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const created = JSON.parse(host.sent.at(-1)!) as { code: string; sessionId: string };
    handleClose(s, host); // host drops before starting

    const host2 = fakeWs();
    handleMessage(s, host2, { type: 'reconnect', code: created.code, sessionId: created.sessionId });

    const joined = host2.sent
      .map((d) => JSON.parse(d) as { type: string; isHost?: boolean })
      .find((m) => m.type === 'room-joined');
    expect(joined).toBeDefined();
    expect(joined!.isHost).toBe(true);
  });

  it('rejects set-role while the match is playing', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, host, { type: 'start' });

    handleMessage(s, host, { type: 'set-role', role: 'spectator' });
    expect(s.rooms.get(code)!.members[0]!.role).toBe('player');
    expect((JSON.parse(host.sent.at(-1)!) as { type: string }).type).toBe('error');
  });

  it('rejects a second start once playing (does not wipe the match)', () => {
    const s = server();
    const host = fakeWs();
    const guest = fakeWs();
    handleMessage(s, host, { type: 'create', name: 'Ada' });
    const code = (JSON.parse(host.sent.at(-1)!) as { code: string }).code;
    handleMessage(s, guest, { type: 'join', code, name: 'Linus' });
    handleMessage(s, host, { type: 'start' });
    const match1 = s.rooms.get(code)!.match;

    handleMessage(s, host, { type: 'start' });
    expect(s.rooms.get(code)!.match).toBe(match1); // same match instance, not replaced
    expect((JSON.parse(host.sent.at(-1)!) as { type: string }).type).toBe('error');
  });
});
