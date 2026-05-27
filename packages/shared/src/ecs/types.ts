import type { SimState } from '../physics/types';

/** Player ownership. 0 = neutral/unowned. */
export const OWNER_NEUTRAL = 0;
export const OWNER_PLAYER1 = 1;
export const OWNER_PLAYER2 = 2;

/** Faction identifiers */
export const Faction = {
  Collective: 0,
  Hegemony: 1,
  Dominion: 2,
} as const;
export type Faction = (typeof Faction)[keyof typeof Faction];

/**
 * Unit type identifiers. Grouped by faction.
 * 0 = none/unknown. 1-49 = generic. 50-99 = Collective. 100-149 = Hegemony. 150-199 = Dominion.
 */
export const UnitType = {
  None: 0,
  Probe: 1,
  CustomShip: 50,
  Monolith: 100,
  Prism: 101,
  Obelisk: 102,
  Lance: 103,
  FrameA: 150,
  FrameB: 151,
  FrameC: 152,
  FrameD: 153,
  FrameE: 154,
  Projectile: 200,   // kinetic round
  Missile: 201,      // guided missile
} as const;
export type UnitType = (typeof UnitType)[keyof typeof UnitType];

/** Extended game state — wraps SimState with entity components */
export interface GameState {
  sim: SimState;
  owner: Uint8Array;
  unitType: Uint8Array;
  hp: Float64Array;
  maxHp: Float64Array;
  energy: Float64Array;
  maxEnergy: Float64Array;
  // Combat components
  readonly target: Int32Array;        // target entity index (-1 = no target)
  readonly cooldown: Float64Array;    // weapon cooldown remaining (seconds)
  readonly weaponType: Uint8Array;    // WeaponType value per entity
  // Projectile components
  readonly projectileSource: Int32Array;    // owner player of the projectile (for friendly fire check)
  readonly projectileDamage: Float64Array;  // damage on hit
  readonly projectileLifetime: Float64Array; // seconds remaining before despawn
  readonly projectileTarget: Int32Array;    // target entity index (for missile guidance, -1 for dumb kinetic)
  tick: number;
  players: PlayerState[];
}

export interface PlayerState {
  id: number;
  faction: Faction;
  minerals: number;
  drift: number;
  alive: boolean;
}
