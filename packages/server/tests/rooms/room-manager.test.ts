import { describe, expect, it } from 'vitest';

import type { RoomSocket } from '../../src/rooms/room';
import { RoomManager } from '../../src/rooms/room-manager';

const sock = (): RoomSocket => ({ send: () => {} });

/** Incrementing RNG so successive code draws differ — avoids collisions when one manager creates several rooms. */
function countingRng(): () => number {
  let n = 0;
  return () => {
    const v = (n % 26) / 26;
    n += 1;
    return v;
  };
}

describe('RoomManager', () => {
  it('creates a room with a unique code and the creator as host', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const { room, member } = rm.create('Ada', sock());
    expect(room.code).toMatch(/^[A-Z]{4}$/);
    expect(member.role).toBe('player');
    expect(rm.get(room.code)).toBe(room);
  });

  it('joins an existing room and errors on an unknown code', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const { room } = rm.create('Ada', sock());
    const joined = rm.join(room.code, 'Linus', sock());
    expect(joined.member.ownerId).toBe(2);
    expect(() => rm.join('ZZZZ', 'Nobody', sock())).toThrow();
  });

  it('reconnects a dropped member by sessionId', () => {
    const rm = new RoomManager(
      () => 1000,
      () => 0,
    );
    const { room, member } = rm.create('Ada', sock());
    room.markDisconnected(member.sessionId, () => 1000);
    const back = rm.reconnect(room.code, member.sessionId, sock());
    expect(back.member.connected).toBe(true);
  });

  it('sweep removes rooms whose members all expired', () => {
    let now = 1000;
    const rm = new RoomManager(
      () => now,
      () => 0,
    );
    const { room, member } = rm.create('Ada', sock());
    room.markDisconnected(member.sessionId, () => now);
    now = 1000 + 60_000 + 1;
    rm.sweep();
    expect(rm.get(room.code)).toBeUndefined();
  });

  it('ticks only playing, non-paused rooms', () => {
    const rm = new RoomManager(() => 1000, countingRng());
    const waiting = rm.create('Ada', sock()).room; // stays waiting
    const playing = rm.create('Bob', sock());
    rm.join(playing.room.code, 'Linus', sock());
    playing.room.start(() => 0);

    const ticked: string[] = [];
    rm.tickRooms((room) => ticked.push(room.code));
    expect(ticked).toEqual([playing.room.code]);
    expect(waiting.state).toBe('waiting');

    playing.room.match!.paused = true;
    const ticked2: string[] = [];
    rm.tickRooms((room) => ticked2.push(room.code));
    expect(ticked2).toEqual([]);
  });
});
