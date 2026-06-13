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

let sessionCounter = 0;
/** Opaque, unguessable-enough session token. Non-sim code, so Math.random is fine. */
function newSessionId(): string {
  sessionCounter += 1;
  return `s_${sessionCounter}_${Math.random().toString(36).slice(2, 10)}`;
}

export class Room {
  readonly code: string;
  state: 'waiting' | 'playing' = 'waiting';
  readonly config = { capacity: ROOM_CAPACITY };
  members: RoomMember[] = [];
  hostSessionId = '';
  match: Match | null = null;
  disconnectPaused = false;
  /** sessionId whose disconnect set disconnectPaused (so only their return clears it). */
  private pauseCausedBy: string | null = null;
  /** sessionId currently invited to take over a slot. */
  invitedSessionId: string | null = null;

  constructor(code: string) {
    this.code = code;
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
    if (m.role === 'player' && this.state === 'playing') {
      this.disconnectPaused = true;
      this.pauseCausedBy = sessionId;
    }
  }

  reattach(sessionId: string, socket: RoomSocket, clock: Clock): RoomMember {
    const m = this.find(sessionId);
    if (!m) throw new Error('reattach: unknown member');
    if (m.disconnectedAt !== null && clock() - m.disconnectedAt > GRACE_MS) {
      throw new Error('reattach: grace window expired');
    }
    m.connected = true;
    m.disconnectedAt = null;
    m.socket = socket;
    if (this.pauseCausedBy === sessionId) {
      this.disconnectPaused = false;
      this.pauseCausedBy = null;
    }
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
    if (this.pauseCausedBy === vacated.sessionId) {
      this.disconnectPaused = false;
      this.pauseCausedBy = null;
    }
    this.invitedSessionId = null;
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
