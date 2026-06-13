import { randomUUID } from 'node:crypto';

import type { FactionChoice, RoomMemberView } from '@orbital-dominion/shared';

import type { Match, RosterEntry } from '../match';
import { createMatch, resolveFaction } from '../match';

/** Minimal socket surface a room needs (Bun's ServerWebSocket satisfies it). */
export interface RoomSocket {
  send(data: string): void;
}

export type Clock = () => number;

export const ROOM_CAPACITY = 2;
export const GRACE_MS = 60_000;

export interface RoomMember {
  sessionId: string;
  name: string;
  role: 'player' | 'spectator';
  ownerId: number | null;
  faction: FactionChoice;
  team: number | null;
  connected: boolean;
  socket: RoomSocket | null;
  disconnectedAt: number | null;
}

/** Opaque, unguessable session token (a reconnecting client must present it). */
function newSessionId(): string {
  return randomUUID();
}

export class Room {
  readonly code: string;
  state: 'waiting' | 'playing' = 'waiting';
  readonly config = { capacity: ROOM_CAPACITY };
  members: RoomMember[] = [];
  hostSessionId = '';
  match: Match | null = null;
  disconnectPaused = false;
  /** sessionId currently invited to take over a slot. */
  invitedSessionId: string | null = null;

  constructor(code: string) {
    this.code = code;
  }

  /**
   * A playing match is disconnect-paused exactly while any player slot is currently
   * disconnected. Derived (not a latch) so it stays correct when multiple players
   * drop/return or a takeover fills one of several vacated slots.
   */
  private recomputeDisconnectPause(): void {
    this.disconnectPaused = this.state === 'playing' && this.members.some((m) => m.role === 'player' && !m.connected);
  }

  /** Hand the host role to another connected member (preferring a player) when the host leaves. */
  private reassignHost(): void {
    const players = this.members.filter((m) => m.connected && m.role === 'player');
    const next = players[0] ?? this.members.find((m) => m.connected);
    if (next) this.hostSessionId = next.sessionId;
  }

  private freeOwnerId(): number | null {
    const taken = new Set(this.members.filter((m) => m.role === 'player').map((m) => m.ownerId));
    for (let id = 1; id <= this.config.capacity; id++) {
      if (!taken.has(id)) return id;
    }
    return null;
  }

  find(sessionId: string): RoomMember | undefined {
    return this.members.find((m) => m.sessionId === sessionId);
  }

  playerCount(): number {
    return this.members.filter((m) => m.role === 'player').length;
  }

  addMember(name: string, socket: RoomSocket, _clock: Clock): RoomMember {
    const ownerId = this.freeOwnerId();
    const member: RoomMember = {
      sessionId: newSessionId(),
      name,
      role: ownerId === null ? 'spectator' : 'player',
      ownerId,
      faction: 'random',
      team: ownerId, // 1v1: each player its own team; sim ignores team for now
      connected: true,
      socket,
      disconnectedAt: null,
    };
    this.members.push(member);
    return member;
  }

  setRole(sessionId: string, role: 'player' | 'spectator'): void {
    const m = this.find(sessionId);
    if (!m) throw new Error('setRole: unknown member');
    if (role === m.role) return;
    if (role === 'player') {
      const ownerId = this.freeOwnerId();
      if (ownerId === null) throw new Error('setRole: no free player slot');
      m.role = 'player';
      m.ownerId = ownerId;
      m.team = ownerId;
    } else {
      m.role = 'spectator';
      m.ownerId = null;
      m.team = null;
    }
  }

  setFaction(sessionId: string, faction: FactionChoice): void {
    const m = this.find(sessionId);
    if (!m) throw new Error('setFaction: unknown member');
    m.faction = faction;
  }

  markDisconnected(sessionId: string, clock: Clock): void {
    const m = this.find(sessionId);
    if (!m) return;
    m.connected = false;
    m.disconnectedAt = clock();
    m.socket = null;
    if (this.hostSessionId === sessionId) this.reassignHost();
    this.recomputeDisconnectPause();
  }

  reattach(sessionId: string, socket: RoomSocket, clock: Clock): RoomMember {
    const m = this.find(sessionId);
    if (!m) throw new Error('reattach: unknown member');
    // Reject seizing a slot whose member is still live on another socket (hijack guard).
    // A normal same-tab reload closes the old socket first, so the member is already
    // disconnected by the time the reconnect arrives.
    if (m.connected && m.socket && m.socket !== socket) {
      throw new Error('reattach: session already active');
    }
    if (m.disconnectedAt !== null && clock() - m.disconnectedAt > GRACE_MS) {
      throw new Error('reattach: grace window expired');
    }
    m.connected = true;
    m.disconnectedAt = null;
    m.socket = socket;
    this.recomputeDisconnectPause();
    return m;
  }

  canStart(): boolean {
    return this.playerCount() === this.config.capacity;
  }

  /** Build the match from the current player roster and begin playing. */
  start(rng: () => number = Math.random): void {
    if (!this.canStart()) throw new Error('start: roster not full');
    const roster: RosterEntry[] = this.members
      .filter((m) => m.role === 'player' && m.ownerId !== null)
      .sort((a, b) => a.ownerId! - b.ownerId!)
      .map((m) => ({ ownerId: m.ownerId!, faction: resolveFaction(m.faction, rng) }));
    this.match = createMatch(roster);
    this.state = 'playing';
  }

  /** Mark a spectator as invited to fill a currently-vacated player slot. */
  inviteSpectator(sessionId: string): void {
    const m = this.find(sessionId);
    if (m?.role !== 'spectator') throw new Error('inviteSpectator: not a spectator');
    this.invitedSessionId = sessionId;
  }

  /** Promote the invited spectator into the disconnected slot, inheriting its faction. */
  acceptInvite(sessionId: string): RoomMember {
    if (this.invitedSessionId !== sessionId) throw new Error('acceptInvite: not invited');
    const m = this.find(sessionId)!;
    const vacated = this.members.find((p) => p.role === 'player' && !p.connected);
    if (!vacated) throw new Error('acceptInvite: no vacated slot');
    m.role = 'player';
    m.ownerId = vacated.ownerId;
    m.team = vacated.team;
    m.faction = vacated.faction;
    // The original occupant loses its claim; it becomes a spectator on return.
    vacated.role = 'spectator';
    vacated.ownerId = null;
    vacated.team = null;
    this.invitedSessionId = null;
    // Filling this slot may or may not clear the pause — only if no OTHER player is
    // still disconnected (e.g. when both players dropped and only one is replaced).
    this.recomputeDisconnectPause();
    return m;
  }

  /** True if every member is disconnected and past the grace window. */
  allExpired(clock: Clock): boolean {
    if (this.members.length === 0) return true;
    return this.members.every((m) => m.disconnectedAt !== null && clock() - m.disconnectedAt > GRACE_MS);
  }

  view(): RoomMemberView[] {
    return this.members.map((m) => ({
      name: m.name,
      role: m.role,
      ownerId: m.ownerId,
      faction: m.faction,
      team: m.team,
      connected: m.connected,
    }));
  }
}

/** Create a room with `hostName` as the host (player, ownerId 1). */
export function createRoom(code: string, hostName: string, socket: RoomSocket, clock: Clock): Room {
  const room = new Room(code);
  const host = room.addMember(hostName, socket, clock);
  room.hostSessionId = host.sessionId;
  return room;
}
