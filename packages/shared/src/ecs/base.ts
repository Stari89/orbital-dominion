import { BODY_KIND } from '../physics/types';
import { spawnEntity } from './spawn';
import type { GameState } from './types';
import { UnitType } from './types';

/** A base may sit on any body except a star or a gas giant. */
export function canPlaceBaseOn(kind: number): boolean {
  return kind !== BODY_KIND.Star && kind !== BODY_KIND.GasGiant;
}

export interface SpawnBaseParams {
  ownerId: number;
  /** Index into sim.bodies of the body to anchor the base to. */
  bodyIndex: number;
  /** World-space offset from the body center (default 0). */
  dx?: number;
  dy?: number;
}

/**
 * Spawn a main base for `ownerId`, anchored to `bodyIndex`. The base is placed
 * at the body's position + (dx, dy), co-moving with the body. Returns the
 * particle index, or -1 if the sim is at capacity. Throws if the body index is
 * out of range or the body kind cannot host a base.
 */
export function spawnBase(state: GameState, params: SpawnBaseParams): number {
  const { bodies } = state.sim;
  const bi = params.bodyIndex;
  if (bi < 0 || bi >= bodies.count) {
    throw new Error(`spawnBase: body index ${bi} out of range`);
  }
  if (!canPlaceBaseOn(bodies.kind[bi]!)) {
    throw new Error(`spawnBase: cannot place a base on body kind ${bodies.kind[bi]}`);
  }
  const dx = params.dx ?? 0;
  const dy = params.dy ?? 0;
  const idx = spawnEntity(state, {
    owner: params.ownerId,
    unitType: UnitType.Base,
    x: bodies.x[bi]! + dx,
    y: bodies.y[bi]! + dy,
    vx: bodies.vx[bi]!,
    vy: bodies.vy[bi]!,
  });
  if (idx === -1) return -1;
  state.anchorBody[idx] = bi;
  state.anchorDx[idx] = dx;
  state.anchorDy[idx] = dy;
  return idx;
}
