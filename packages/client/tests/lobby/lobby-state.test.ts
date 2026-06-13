import type { ServerMessage } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { initialLobbyState, lobbyReducer } from '../../src/lobby/lobby-state';

const members = [{ name: 'Ada', role: 'player' as const, ownerId: 1, faction: 1, team: 1, connected: true }];

describe('lobbyReducer', () => {
  it('starts on the menu screen', () => {
    expect(initialLobbyState().screen).toBe('menu');
  });

  it('moves to waiting and records identity on room-created', () => {
    const s = lobbyReducer(initialLobbyState(), {
      type: 'room-created',
      code: 'WXYZ',
      sessionId: 'tok',
      ownerId: 1,
    } as ServerMessage);
    expect(s.screen).toBe('waiting');
    expect(s.code).toBe('WXYZ');
    expect(s.sessionId).toBe('tok');
    expect(s.ownerId).toBe(1);
    expect(s.isHost).toBe(true);
  });

  it('records identity but not host on room-joined', () => {
    const s = lobbyReducer(initialLobbyState(), {
      type: 'room-joined',
      code: 'WXYZ',
      sessionId: 'tok2',
      role: 'player',
      ownerId: 2,
      isHost: false,
    } as ServerMessage);
    expect(s.screen).toBe('waiting');
    expect(s.isHost).toBe(false);
    expect(s.ownerId).toBe(2);
  });

  it('updates the member list on lobby-update', () => {
    let s = lobbyReducer(initialLobbyState(), {
      type: 'room-created',
      code: 'WXYZ',
      sessionId: 'tok',
      ownerId: 1,
    } as ServerMessage);
    s = lobbyReducer(s, { type: 'lobby-update', state: 'waiting', capacity: 2, members } as ServerMessage);
    expect(s.members).toEqual(members);
    expect(s.capacity).toBe(2);
  });

  it('moves to in-game on game-started and records the player slot', () => {
    let s = lobbyReducer(initialLobbyState(), {
      type: 'room-created',
      code: 'WXYZ',
      sessionId: 'tok',
      ownerId: 1,
    } as ServerMessage);
    s = lobbyReducer(s, {
      type: 'game-started',
      state: {} as never,
      ownerId: 1,
      paused: false,
      pausedBy: 0,
    } as ServerMessage);
    expect(s.screen).toBe('in-game');
  });

  it('records an error message', () => {
    const s = lobbyReducer(initialLobbyState(), { type: 'error', message: 'No such room' } as ServerMessage);
    expect(s.error).toBe('No such room');
  });

  it('flags a takeover invite', () => {
    let s = lobbyReducer(initialLobbyState(), {
      type: 'room-joined',
      code: 'WXYZ',
      sessionId: 't',
      role: 'spectator',
      ownerId: null,
      isHost: false,
    } as ServerMessage);
    s = lobbyReducer(s, { type: 'invited', fromName: 'Ada' } as ServerMessage);
    expect(s.invitedBy).toBe('Ada');
  });
});
