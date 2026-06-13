import { describe, expect, it } from 'vitest';

import type { RoomSocket } from '../../src/rooms/room';
import { createRoom } from '../../src/rooms/room';

const sock = (): RoomSocket => ({ send: () => {} });

describe('room membership', () => {
  it('makes the creator a host player with ownerId 1', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const host = room.members[0]!;
    expect(room.code).toBe('WXYZ');
    expect(room.state).toBe('waiting');
    expect(host).toMatchObject({ name: 'Ada', role: 'player', ownerId: 1 });
    expect(room.hostSessionId).toBe(host.sessionId);
  });

  it('assigns the next free ownerId to a second player, spectator beyond capacity', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const b = room.addMember('Linus', sock(), () => 0);
    const c = room.addMember('Guest', sock(), () => 0);
    expect(b.role).toBe('player');
    expect(b.ownerId).toBe(2);
    expect(c.role).toBe('spectator');
    expect(c.ownerId).toBeNull();
  });

  it('lets a spectator claim a freed player slot via setRole', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const c = room.addMember('Guest', sock(), () => 0); // ownerId 2 (player)
    expect(c.ownerId).toBe(2);
    room.setRole(c.sessionId, 'spectator');
    expect(c.ownerId).toBeNull();
    room.setRole(c.sessionId, 'player');
    expect(c.ownerId).toBe(2);
  });

  it('rejects switching to player when both slots are taken', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.addMember('Linus', sock(), () => 0); // ownerId 2
    const spec = room.addMember('Guest', sock(), () => 0); // spectator
    expect(() => room.setRole(spec.sessionId, 'player')).toThrow();
  });

  it('records a faction choice for a player', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.setFaction(room.members[0]!.sessionId, 'random');
    expect(room.members[0]!.faction).toBe('random');
  });
});
