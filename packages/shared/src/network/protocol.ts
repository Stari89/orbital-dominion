/** Serialized player state for network transport. */
export interface SerializedPlayerState {
  id: number;
  faction: number;
  minerals: number;
  drift: number;
  alive: boolean;
}

/** Serialized sim state for network transport (plain arrays, not typed). */
export interface SerializedSimState {
  bodies: {
    count: number;
    id: number[];
    mass: number[];
    x: number[];
    y: number[];
    vx: number[];
    vy: number[];
    radius: number[];
    kind: number[];
  };
  particles: {
    count: number;
    maxCount: number;
    id: number[];
    x: number[];
    y: number[];
    vx: number[];
    vy: number[];
    fuel: number[];
    maxFuel: number[];
    active: number[];
  };
  owner: number[];
  unitType: number[];
  hp: number[];
  maxHp: number[];
  energy: number[];
  maxEnergy: number[];
  target: number[];
  cooldown: number[];
  weaponType: number[];
  projectileSource: number[];
  projectileDamage: number[];
  projectileLifetime: number[];
  projectileTarget: number[];
  anchorBody: number[];
  anchorDx: number[];
  anchorDy: number[];
  time: number;
  tick: number;
  players: SerializedPlayerState[];
}

/** A faction id (see ecs/types Faction) or "random" (resolved server-side at start). */
export type FactionChoice = number | 'random';

/** A room member as shown to clients in the lobby. */
export interface RoomMemberView {
  name: string;
  role: 'player' | 'spectator';
  ownerId: number | null;
  faction: FactionChoice;
  team: number | null;
  connected: boolean;
}

// Client → Server messages
export type ClientMessage =
  // lobby
  | { type: 'create'; name: string }
  | { type: 'join'; code: string; name: string }
  | { type: 'set-role'; role: 'player' | 'spectator' }
  | { type: 'set-faction'; faction: FactionChoice }
  | { type: 'reconnect'; code: string; sessionId: string }
  | { type: 'start' }
  | { type: 'invite-spectator'; targetIndex: number }
  | { type: 'accept-invite' }
  | { type: 'leave' }
  // in-game (now resolved against the socket's room)
  | { type: 'burn'; entityId: number; dvx: number; dvy: number }
  | { type: 'pause' }
  | { type: 'resume' };

// Server → Client messages
export type ServerMessage =
  // lobby
  | { type: 'room-created'; code: string; sessionId: string; ownerId: number }
  | {
      type: 'room-joined';
      code: string;
      sessionId: string;
      role: 'player' | 'spectator';
      ownerId: number | null;
      isHost: boolean;
    }
  | { type: 'lobby-update'; state: 'waiting' | 'playing'; capacity: number; members: RoomMemberView[] }
  | { type: 'invited'; fromName: string }
  // game lifecycle (ownerId is null for spectators)
  | { type: 'game-started'; state: SerializedSimState; ownerId: number | null; paused: boolean; pausedBy: number }
  | { type: 'reconnected'; state: SerializedSimState; ownerId: number | null; paused: boolean; pausedBy: number }
  | { type: 'snapshot'; state: SerializedSimState }
  | { type: 'paused'; by: number }
  | { type: 'pause-released' }
  | { type: 'resumed' }
  | { type: 'error'; message: string };
