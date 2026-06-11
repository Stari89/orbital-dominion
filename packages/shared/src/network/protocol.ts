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
  time: number;
  tick: number;
  players: SerializedPlayerState[];
}

// Client → Server messages
// `burn` is id-based: particle indices can be reused by projectile spawns,
// entity ids are stable.
export type ClientMessage =
  | { type: 'burn'; entityId: number; dvx: number; dvy: number }
  | { type: 'pause' }
  | { type: 'resume' };

// Server → Client messages
export type ServerMessage =
  | { type: 'snapshot'; state: SerializedSimState }
  | {
      type: 'joined';
      playerId: string;
      playerSlot: number;
      state: SerializedSimState;
      paused: boolean;
      pausedBy: number;
    }
  | { type: 'paused'; by: number }
  | { type: 'pause-released' }
  | { type: 'resumed' }
  | { type: 'error'; message: string };
