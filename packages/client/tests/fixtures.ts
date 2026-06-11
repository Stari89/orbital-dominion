import type { SerializedSimState } from '@the-game/shared';

/**
 * Minimal serialized state: one star plus `particleCount` active particles
 * owned by player 1, spaced 10 units apart on the x axis.
 */
export function makeSerializedState(particleCount: number): SerializedSimState {
  const indices = Array.from({ length: particleCount }, (_, i) => i);
  return {
    bodies: {
      count: 1,
      id: [1],
      mass: [1000],
      x: [0],
      y: [0],
      vx: [0],
      vy: [0],
      radius: [10],
      kind: [0],
    },
    particles: {
      count: particleCount,
      maxCount: 64,
      id: indices.map((i) => i + 100),
      x: indices.map((i) => i * 10),
      y: indices.map(() => 0),
      vx: indices.map(() => 0),
      vy: indices.map(() => 0),
      fuel: indices.map(() => 5),
      maxFuel: indices.map(() => 10),
      active: indices.map(() => 1),
    },
    owner: indices.map(() => 1),
    unitType: indices.map(() => 0),
    hp: indices.map(() => 50),
    maxHp: indices.map(() => 100),
    energy: indices.map(() => 0),
    maxEnergy: indices.map(() => 0),
    target: indices.map(() => -1),
    cooldown: indices.map(() => 0),
    weaponType: indices.map(() => 0),
    projectileSource: indices.map(() => -1),
    projectileDamage: indices.map(() => 0),
    projectileLifetime: indices.map(() => 0),
    projectileTarget: indices.map(() => -1),
    time: 12.5,
    tick: 42,
    players: [
      { id: 1, faction: 0, minerals: 0, drift: 0, alive: true },
      { id: 2, faction: 1, minerals: 0, drift: 0, alive: true },
    ],
  };
}
