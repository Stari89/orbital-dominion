import type { SerializedSimState } from '@orbital-dominion/shared';

/**
 * Minimal serialized state: bodies with the given kinds (default: one star)
 * plus `particleCount` active particles owned by player 1, spaced 10 units
 * apart on the x axis.
 */
export function makeSerializedState(particleCount: number, bodyKinds: number[] = [0]): SerializedSimState {
  const indices = Array.from({ length: particleCount }, (_, i) => i);
  const bodyIndices = bodyKinds.map((_, i) => i);
  return {
    bodies: {
      count: bodyKinds.length,
      id: bodyIndices.map((i) => i + 1),
      mass: bodyIndices.map(() => 1000),
      x: bodyIndices.map((i) => i * 100),
      y: bodyIndices.map(() => 0),
      vx: bodyIndices.map(() => 0),
      vy: bodyIndices.map(() => 0),
      radius: bodyIndices.map(() => 10),
      kind: [...bodyKinds],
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
    anchorBody: indices.map(() => -1),
    anchorDx: indices.map(() => 0),
    anchorDy: indices.map(() => 0),
    time: 12.5,
    tick: 42,
    players: [
      { id: 1, faction: 0, minerals: 0, drift: 0, alive: true },
      { id: 2, faction: 1, minerals: 0, drift: 0, alive: true },
    ],
  };
}
