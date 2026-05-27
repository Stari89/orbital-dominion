export { OWNER_NEUTRAL, OWNER_PLAYER1, OWNER_PLAYER2, Faction, UnitType } from './types';
export type { GameState, PlayerState } from './types';
export { createGameState } from './game-state';
export type { GameConfig } from './game-state';
export type { UnitStats } from './units';
export { getUnitStats } from './units';
export type { SpawnParams } from './spawn';
export { spawnEntity } from './spawn';
export { applyDamage, heal, isAlive } from './health';
