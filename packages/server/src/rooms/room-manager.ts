import { generateCode } from './codes';
import type { Clock, RoomMember, RoomSocket } from './room';
import { createRoom, Room } from './room';

/**
 * Storage seam for rooms. The default is an in-memory Map; a future multi-machine
 * deployment can back this with a shared store (e.g. Redis) without touching Room.
 */
export interface RoomStore {
  get(code: string): Room | undefined;
  set(code: string, room: Room): void;
  delete(code: string): void;
  has(code: string): boolean;
  values(): Iterable<Room>;
}

class MapRoomStore implements RoomStore {
  private map = new Map<string, Room>();
  get(code: string): Room | undefined {
    return this.map.get(code);
  }
  set(code: string, room: Room): void {
    this.map.set(code, room);
  }
  delete(code: string): void {
    this.map.delete(code);
  }
  has(code: string): boolean {
    return this.map.has(code);
  }
  values(): Iterable<Room> {
    return this.map.values();
  }
}

export interface JoinResult {
  room: Room;
  member: RoomMember;
}

export class RoomManager {
  constructor(
    private readonly clock: Clock = () => Date.now(),
    private readonly rng: () => number = Math.random,
    private readonly store: RoomStore = new MapRoomStore(),
  ) {}

  get(code: string): Room | undefined {
    return this.store.get(code);
  }

  create(name: string, socket: RoomSocket): JoinResult {
    const code = generateCode((c) => this.store.has(c), this.rng);
    const room = createRoom(code, name, socket, this.clock);
    this.store.set(code, room);
    return { room, member: room.members[0]! };
  }

  join(code: string, name: string, socket: RoomSocket): JoinResult {
    const room = this.store.get(code);
    if (!room) throw new Error('join: unknown room code');
    const member = room.addMember(name, socket, this.clock);
    return { room, member };
  }

  reconnect(code: string, sessionId: string, socket: RoomSocket): JoinResult {
    const room = this.store.get(code);
    if (!room) throw new Error('reconnect: unknown room code');
    const member = room.reattach(sessionId, socket, this.clock);
    return { room, member };
  }

  /** Remove rooms whose members are all disconnected past the grace window. */
  sweep(): void {
    for (const room of [...this.store.values()]) {
      if (room.allExpired(this.clock)) this.store.delete(room.code);
    }
  }

  /** Tick every playing, non-paused room's match. */
  tickRooms(tick: (room: Room) => void): void {
    for (const room of this.store.values()) {
      if (room.state === 'playing' && room.match && !room.match.paused && !room.disconnectPaused) {
        tick(room);
      }
    }
  }
}
