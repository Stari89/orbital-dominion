import { UnitType } from '../types';

/** Weapon type identifiers */
export const WeaponType = {
  None: 0,
  Kinetic: 1, // ballistic projectile, gravity-affected
  Energy: 2, // hitscan, instant, LOS required
  Missile: 3, // guided projectile, limited fuel
} as const;
export type WeaponType = (typeof WeaponType)[keyof typeof WeaponType];

export interface WeaponStats {
  type: WeaponType;
  damage: number; // base damage per hit
  range: number; // max engagement range (world units)
  cooldown: number; // seconds between shots
  projectileSpeed: number; // initial speed (0 for hitscan energy)
  energyCost: number; // energy drained per shot (Hegemony only)
}

const WEAPON_ENTRIES: ReadonlyArray<readonly [number, WeaponStats]> = [
  // Hegemony — energy weapons
  [
    UnitType.Monolith,
    { type: WeaponType.Energy, damage: 15, range: 50, cooldown: 1.0, projectileSpeed: 0, energyCost: 10 },
  ],
  [UnitType.Prism, { type: WeaponType.Energy, damage: 8, range: 60, cooldown: 1.5, projectileSpeed: 0, energyCost: 5 }],
  [
    UnitType.Lance,
    { type: WeaponType.Energy, damage: 80, range: 120, cooldown: 8.0, projectileSpeed: 0, energyCost: 40 },
  ],
  // Dominion — kinetic + missiles
  [
    UnitType.FrameA,
    { type: WeaponType.Kinetic, damage: 12, range: 40, cooldown: 0.8, projectileSpeed: 80, energyCost: 0 },
  ],
  [
    UnitType.FrameB,
    { type: WeaponType.Kinetic, damage: 25, range: 45, cooldown: 1.5, projectileSpeed: 60, energyCost: 0 },
  ],
  [
    UnitType.FrameD,
    { type: WeaponType.Missile, damage: 50, range: 80, cooldown: 3.0, projectileSpeed: 40, energyCost: 0 },
  ],
  // Collective
  [
    UnitType.CustomShip,
    { type: WeaponType.Kinetic, damage: 15, range: 35, cooldown: 1.0, projectileSpeed: 70, energyCost: 0 },
  ],
];

const WEAPON_MAP = new Map<number, WeaponStats>(WEAPON_ENTRIES);

/** Get weapon stats for a unit type. Returns undefined for unarmed units. */
export function getWeaponStats(unitType: number): WeaponStats | undefined {
  return WEAPON_MAP.get(unitType);
}
