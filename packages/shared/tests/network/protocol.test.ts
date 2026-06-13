import { describe, expect, it } from 'vitest';

import type { ClientMessage, RoomMemberView, ServerMessage } from '../../src/network/protocol';

describe('room protocol shapes', () => {
  it('admits the new client lobby messages', () => {
    const msgs: ClientMessage[] = [
      { type: 'create', name: 'Ada' },
      { type: 'join', code: 'WXYZ', name: 'Linus' },
      { type: 'set-role', role: 'spectator' },
      { type: 'set-faction', faction: 'random' },
      { type: 'reconnect', code: 'WXYZ', sessionId: 'tok' },
      { type: 'start' },
      { type: 'invite-spectator', targetIndex: 2 },
      { type: 'accept-invite' },
      { type: 'leave' },
    ];
    expect(msgs).toHaveLength(9);
  });

  it('admits the new server lobby messages', () => {
    const members: RoomMemberView[] = [
      { name: 'Ada', role: 'player', ownerId: 1, faction: 1, team: 1, connected: true },
    ];
    const msgs: ServerMessage[] = [
      { type: 'room-created', code: 'WXYZ', sessionId: 'tok', ownerId: 1 },
      { type: 'room-joined', code: 'WXYZ', sessionId: 'tok', role: 'player', ownerId: 2, isHost: false },
      { type: 'lobby-update', state: 'waiting', capacity: 2, members },
      { type: 'invited', fromName: 'Ada' },
    ];
    expect(msgs).toHaveLength(4);
  });
});
