import type { FactionChoice, RoomMemberView, ServerMessage } from '@orbital-dominion/shared';

export type LobbyScreen = 'menu' | 'waiting' | 'in-game';

export interface LobbyState {
  screen: LobbyScreen;
  code: string | null;
  sessionId: string | null;
  ownerId: number | null;
  isHost: boolean;
  capacity: number;
  members: RoomMemberView[];
  error: string | null;
  /** Name of the player who invited us to take over a slot, or null. */
  invitedBy: string | null;
}

export function initialLobbyState(): LobbyState {
  return {
    screen: 'menu',
    code: null,
    sessionId: null,
    ownerId: null,
    isHost: false,
    capacity: 2,
    members: [],
    error: null,
    invitedBy: null,
  };
}

/** Pure reduction of a server message into the next lobby view model. */
export function lobbyReducer(state: LobbyState, msg: ServerMessage): LobbyState {
  switch (msg.type) {
    case 'room-created':
      return {
        ...state,
        screen: 'waiting',
        code: msg.code,
        sessionId: msg.sessionId,
        ownerId: msg.ownerId,
        isHost: true,
        error: null,
      };
    case 'room-joined':
      // Also used to restore a reconnecting client (incl. a returning host) and to
      // echo a role change, so `isHost`/`ownerId` come from the message, not assumptions.
      return {
        ...state,
        screen: 'waiting',
        code: msg.code,
        sessionId: msg.sessionId,
        ownerId: msg.ownerId,
        isHost: msg.isHost,
        error: null,
      };
    case 'lobby-update':
      // Membership/capacity refresh only — never changes which screen we're on.
      return { ...state, capacity: msg.capacity, members: msg.members };
    case 'game-started':
      return { ...state, screen: 'in-game', ownerId: msg.ownerId, invitedBy: null, error: null };
    case 'reconnected':
      return { ...state, screen: 'in-game', ownerId: msg.ownerId, invitedBy: null, error: null };
    case 'invited':
      return { ...state, invitedBy: msg.fromName };
    case 'error':
      return { ...state, error: msg.message };
    default:
      return state;
  }
}

/** Selectable faction options for the picker (the Collective uses modular ships — not yet selectable). */
export const FACTION_OPTIONS: { label: string; value: FactionChoice }[] = [
  { label: 'Hegemony', value: 1 },
  { label: 'Dominion', value: 2 },
  { label: 'Random', value: 'random' },
];
