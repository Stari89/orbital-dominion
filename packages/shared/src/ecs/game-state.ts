import type { SimConfig } from '../physics/simulation';
import { createSimState } from '../physics/simulation';
import type { GameState } from './types';
import { Faction } from './types';

export interface GameConfig extends SimConfig {
  maxParticles: number;
  maxBodies: number;
}

export function createGameState(config: GameConfig): GameState {
  const sim = createSimState(config);
  const maxP = config.maxParticles;
  return {
    sim,
    owner: new Uint8Array(maxP),
    unitType: new Uint8Array(maxP),
    hp: new Float64Array(maxP),
    maxHp: new Float64Array(maxP),
    energy: new Float64Array(maxP),
    maxEnergy: new Float64Array(maxP),
    target: new Int32Array(maxP).fill(-1),
    cooldown: new Float64Array(maxP),
    weaponType: new Uint8Array(maxP),
    projectileSource: new Int32Array(maxP).fill(-1),
    projectileDamage: new Float64Array(maxP),
    projectileLifetime: new Float64Array(maxP),
    projectileTarget: new Int32Array(maxP).fill(-1),
    anchorBody: new Int32Array(maxP).fill(-1),
    anchorDx: new Float64Array(maxP),
    anchorDy: new Float64Array(maxP),
    tick: 0,
    players: [
      { id: 1, faction: Faction.Collective, minerals: 500, drift: 100, alive: true },
      { id: 2, faction: Faction.Hegemony, minerals: 500, drift: 100, alive: true },
    ],
  };
}
