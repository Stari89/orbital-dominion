import { describe, expect, it } from 'vitest';

import type { RoomSocket } from '../../src/rooms/room';
import { createRoom, GRACE_MS } from '../../src/rooms/room';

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

describe('room disconnect/reconnect', () => {
  it('marks a member disconnected and clears its socket', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const id = room.members[0]!.sessionId;
    room.markDisconnected(id, () => 1000);
    const m = room.find(id)!;
    expect(m.connected).toBe(false);
    expect(m.disconnectedAt).toBe(1000);
    expect(m.socket).toBeNull();
  });

  it('auto-pauses when a player drops while playing, and clears on their return', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.addMember('Linus', sock(), () => 0);
    room.state = 'playing';
    const id = room.members[1]!.sessionId;
    room.markDisconnected(id, () => 1000);
    expect(room.disconnectPaused).toBe(true);
    room.reattach(id, sock(), () => 1500);
    expect(room.find(id)!.connected).toBe(true);
    expect(room.disconnectPaused).toBe(false);
  });

  it('does not auto-pause when a spectator drops', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.addMember('Linus', sock(), () => 0);
    const spec = room.addMember('Guest', sock(), () => 0);
    room.state = 'playing';
    room.markDisconnected(spec.sessionId, () => 1000);
    expect(room.disconnectPaused).toBe(false);
  });

  it('reports when all members are disconnected past the grace window', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.markDisconnected(room.members[0]!.sessionId, () => 1000);
    expect(room.allExpired(() => 1000 + GRACE_MS - 1)).toBe(false);
    expect(room.allExpired(() => 1000 + GRACE_MS + 1)).toBe(true);
  });

  it('reconnect throws if the grace window expired', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const id = room.members[0]!.sessionId;
    room.markDisconnected(id, () => 1000);
    expect(() => room.reattach(id, sock(), () => 1000 + GRACE_MS + 1)).toThrow();
  });
});

describe('room takeover and start gate', () => {
  it('canStart only when both player slots are filled', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    expect(room.canStart()).toBe(false);
    room.addMember('Linus', sock(), () => 0);
    expect(room.canStart()).toBe(true);
  });

  it('lets a spectator accept an invite into a vacated slot, inheriting faction', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const linus = room.addMember('Linus', sock(), () => 0); // ownerId 2
    room.setFaction(linus.sessionId, 2);
    const guest = room.addMember('Guest', sock(), () => 0); // spectator
    room.state = 'playing';
    room.markDisconnected(linus.sessionId, () => 1000);

    room.inviteSpectator(guest.sessionId);
    expect(room.invitedSessionId).toBe(guest.sessionId);
    room.acceptInvite(guest.sessionId);

    const promoted = room.find(guest.sessionId)!;
    expect(promoted.role).toBe('player');
    expect(promoted.ownerId).toBe(2);
    expect(promoted.faction).toBe(2); // inherited the vacated slot's faction
    expect(room.disconnectPaused).toBe(false);
    expect(room.invitedSessionId).toBeNull();
  });

  it('demotes the original player to spectator if they return after a takeover', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const linus = room.addMember('Linus', sock(), () => 0);
    const guest = room.addMember('Guest', sock(), () => 0);
    room.state = 'playing';
    room.markDisconnected(linus.sessionId, () => 1000);
    room.inviteSpectator(guest.sessionId);
    room.acceptInvite(guest.sessionId);

    const back = room.reattach(linus.sessionId, sock(), () => 1500);
    expect(back.role).toBe('spectator');
    expect(back.ownerId).toBeNull();
  });
});

describe('room start', () => {
  it('creates a playing match from the player roster, resolving random factions', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    room.setFaction(room.members[0]!.sessionId, 1); // Hegemony
    const linus = room.addMember('Linus', sock(), () => 0);
    room.setFaction(linus.sessionId, 'random');

    room.start(() => 0); // rng 0 -> first selectable faction

    expect(room.state).toBe('playing');
    expect(room.match).not.toBeNull();
    expect(room.match!.state.players.map((p) => p.id)).toEqual([1, 2]);
  });

  it('throws if started without a full roster', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    expect(() => room.start(() => 0)).toThrow();
  });
});

describe('room reconnect/host/pause hardening', () => {
  it('rejects reattach while the member is still live on a different socket', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const id = room.members[0]!.sessionId;
    // Still connected on its original socket → a second socket cannot seize it.
    expect(() => room.reattach(id, sock(), () => 1000)).toThrow();
  });

  it('hands the host role to a remaining player when the host disconnects', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const linus = room.addMember('Linus', sock(), () => 0);
    room.markDisconnected(room.hostSessionId, () => 1000);
    expect(room.hostSessionId).toBe(linus.sessionId);
  });

  it('keeps the match paused after a takeover if another player is still disconnected', () => {
    const room = createRoom('WXYZ', 'Ada', sock(), () => 0);
    const linus = room.addMember('Linus', sock(), () => 0); // P2
    const guest = room.addMember('Guest', sock(), () => 0); // spectator
    room.state = 'playing';
    room.markDisconnected(room.members[0]!.sessionId, () => 1000); // P1 (Ada) drops
    room.markDisconnected(linus.sessionId, () => 1000); // P2 (Linus) drops
    expect(room.disconnectPaused).toBe(true);

    room.inviteSpectator(guest.sessionId);
    room.acceptInvite(guest.sessionId); // fills the first vacated slot only

    // One player slot is still disconnected → stay paused.
    expect(room.disconnectPaused).toBe(true);
  });
});
