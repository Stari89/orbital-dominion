import { spawnEntity } from './spawn';
import type { Faction, GameState, UnitType } from './types';
import { Faction as F, UnitType as U } from './types';

/** World-space launch point for a fleet (position + co-orbital velocity). */
export interface SpawnAnchor {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One unit in a faction's starter fleet, offset relative to the anchor. */
export interface FleetUnit {
  unitType: UnitType;
  dx: number;
  dy: number;
}

/**
 * Per-faction starter fleet layouts (relative to the spawn anchor). Only the
 * fixed-fleet factions are defined; the Collective uses modular ships (separate
 * system) and has no entry.
 */
export const FACTION_FLEETS: Partial<Record<Faction, readonly FleetUnit[]>> = {
  [F.Hegemony]: [
    { unitType: U.Monolith, dx: 5, dy: 3 },
    { unitType: U.Monolith, dx: -5, dy: -3 },
    { unitType: U.Prism, dx: 0, dy: 8 },
    { unitType: U.Obelisk, dx: 15, dy: 0 },
  ],
  [F.Dominion]: [
    { unitType: U.FrameA, dx: 0, dy: 10 },
    { unitType: U.FrameA, dx: -5, dy: -5 },
    { unitType: U.FrameA, dx: -20, dy: 15 },
    { unitType: U.FrameA, dx: -15, dy: -10 },
    { unitType: U.FrameB, dx: -10, dy: 5 },
    { unitType: U.FrameB, dx: -12, dy: -8 },
    { unitType: U.FrameE, dx: 10, dy: 0 },
  ],
};

export interface SpawnFleetParams {
  ownerId: number;
  faction: Faction;
  anchor: SpawnAnchor;
}

/** Spawn a faction's starter fleet for `ownerId` around `anchor`. */
export function spawnFleet(state: GameState, params: SpawnFleetParams): void {
  const fleet = FACTION_FLEETS[params.faction];
  if (!fleet) throw new Error(`spawnFleet: no fleet defined for faction ${params.faction}`);
  for (const unit of fleet) {
    spawnEntity(state, {
      owner: params.ownerId,
      unitType: unit.unitType,
      x: params.anchor.x + unit.dx,
      y: params.anchor.y + unit.dy,
      vx: params.anchor.vx,
      vy: params.anchor.vy,
    });
  }
}
