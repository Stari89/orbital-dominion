import { describe, expect, it } from 'vitest';

import { processAttacks } from '../../../src/ecs/combat/attack';
import { WeaponType } from '../../../src/ecs/combat/weapons';
import { createGameState } from '../../../src/ecs/game-state';
import { spawnEntity } from '../../../src/ecs/spawn';
import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '../../../src/ecs/types';

describe('attack system', () => {
  describe('processAttacks', () => {
    it('energy hitscan should deal damage immediately', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker (Monolith) at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Target at (10, 0) — in range of Monolith (range 50)
      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Set up attack
      state.target[attacker] = target;
      state.cooldown[attacker] = 0;
      const initialHp = state.hp[target]!;

      const spawns = processAttacks(state, 0.016);

      // Should deal 15 damage (Monolith damage)
      expect(state.hp[target]).toBe(initialHp - 15);
      expect(spawns.length).toBe(0); // energy weapons don't spawn projectiles
    });

    it('cooldown should prevent firing', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker] = target;
      state.cooldown[attacker] = 5.0; // high cooldown
      const initialHp = state.hp[target]!;

      processAttacks(state, 0.016);

      // Should not fire while on cooldown
      expect(state.hp[target]).toBe(initialHp);
    });

    it('cooldown should tick down', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker] = target;
      state.cooldown[attacker] = 1.0;

      processAttacks(state, 0.5);

      // Cooldown should be reduced by dt
      expect(state.cooldown[attacker]).toBe(0.5);
    });

    it('energy cost should be subtracted on fire', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Monolith has energyCost 10
      state.target[attacker] = target;
      state.cooldown[attacker] = 0;
      state.energy[attacker] = 50;

      processAttacks(state, 0.016);

      // Energy should be reduced by 10 (Monolith energyCost)
      expect(state.energy[attacker]).toBe(40);
    });

    it('insufficient energy should block firing', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Monolith needs 10 energy, but has only 5
      state.target[attacker] = target;
      state.cooldown[attacker] = 0;
      state.energy[attacker] = 5;
      const initialHp = state.hp[target]!;

      processAttacks(state, 0.016);

      // Should not fire
      expect(state.hp[target]).toBe(initialHp);
      expect(state.energy[attacker]).toBe(5); // energy not consumed
    });

    it('kinetic weapon should return spawn request', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker] = target;
      state.cooldown[attacker] = 0;

      const spawns = processAttacks(state, 0.016);

      // Should return one spawn request
      expect(spawns.length).toBe(1);
      const spawn = spawns[0]!;
      expect(spawn.sourceIdx).toBe(attacker);
      expect(spawn.targetIdx).toBe(target);
      expect(spawn.damage).toBe(12); // FrameA damage
      expect(spawn.speed).toBe(80); // FrameA projectileSpeed
      expect(spawn.weaponType).toBe(WeaponType.Kinetic);
    });

    it('missile weapon should return spawn request', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameD,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker] = target;
      state.cooldown[attacker] = 0;

      const spawns = processAttacks(state, 0.016);

      expect(spawns.length).toBe(1);
      const spawn = spawns[0]!;
      expect(spawn.sourceIdx).toBe(attacker);
      expect(spawn.targetIdx).toBe(target);
      expect(spawn.damage).toBe(50); // FrameD damage
      expect(spawn.speed).toBe(40); // FrameD projectileSpeed
      expect(spawn.weaponType).toBe(WeaponType.Missile);
    });

    it('dead target should clear and not fire', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Kill the target
      state.hp[target] = 0;
      state.sim.particles.active[target] = 0;

      state.target[attacker] = target;
      state.cooldown[attacker] = 0;

      const spawns = processAttacks(state, 0.016);

      // Target should be cleared
      expect(state.target[attacker]).toBe(-1);
      // No spawn or damage
      expect(spawns.length).toBe(0);
    });

    it('should reset cooldown after firing', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker] = target;
      state.cooldown[attacker] = 0;

      processAttacks(state, 0.016);

      // Monolith cooldown is 1.0
      expect(state.cooldown[attacker]).toBe(1.0);
    });

    it('should handle multiple attackers independently', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 12 });

      const attacker1 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const attacker2 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 100,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target1 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target2 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 110,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker1] = target1;
      state.cooldown[attacker1] = 0;

      state.target[attacker2] = target2;
      state.cooldown[attacker2] = 0;

      const initialHp1 = state.hp[target1]!;
      const initialHp2 = state.hp[target2]!;

      const spawns = processAttacks(state, 0.016);

      // attacker1 (Monolith/energy) should deal instant damage
      expect(state.hp[target1]).toBe(initialHp1 - 15);

      // attacker2 (FrameA/kinetic) should spawn projectile
      expect(spawns.length).toBe(1);
      expect(spawns[0]!.sourceIdx).toBe(attacker2);
      expect(spawns[0]!.targetIdx).toBe(target2);

      // target2 should not take instant damage
      expect(state.hp[target2]).toBe(initialHp2);
    });

    it('should skip unarmed units', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Probe is unarmed
      const probe = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Probe,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Try to set target on unarmed unit
      state.target[probe] = target;
      const initialHp = state.hp[target]!;

      const spawns = processAttacks(state, 0.016);

      // Should not fire
      expect(state.hp[target]).toBe(initialHp);
      expect(spawns.length).toBe(0);
    });

    it('should skip dead attacker', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Kill the attacker
      state.hp[attacker] = 0;
      state.sim.particles.active[attacker] = 0;

      state.target[attacker] = target;
      state.cooldown[attacker] = 0;
      const initialHp = state.hp[target]!;

      const spawns = processAttacks(state, 0.016);

      // Should not fire
      expect(state.hp[target]).toBe(initialHp);
      expect(spawns.length).toBe(0);
    });

    it('should skip unit with no target', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // No target set (remains -1)
      state.cooldown[attacker] = 0;

      const spawns = processAttacks(state, 0.016);

      expect(spawns.length).toBe(0);
    });

    it('should handle rapid fire cycles', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA, // cooldown 0.8, lower than Monolith
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      state.target[attacker] = target;
      state.cooldown[attacker] = 0;

      // First attack
      let spawns = processAttacks(state, 0.016);
      expect(spawns.length).toBe(1);
      expect(state.cooldown[attacker]).toBe(0.8);

      // Cooldown prevents next attack
      spawns = processAttacks(state, 0.016);
      expect(spawns.length).toBe(0);
      expect(state.cooldown[attacker]).toBeLessThan(0.8);

      // After cooldown expires, can fire again
      state.cooldown[attacker] = 0;
      spawns = processAttacks(state, 0.016);
      expect(spawns.length).toBe(1);
      expect(state.cooldown[attacker]).toBe(0.8);
    });
  });
});
