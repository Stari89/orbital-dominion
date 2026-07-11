import { describe, expect, it } from 'vitest';

import { updateTargeting } from '../../../src/ecs/combat/targeting';
import { WeaponType } from '../../../src/ecs/combat/weapons';
import { createGameState } from '../../../src/ecs/game-state';
import { spawnEntity } from '../../../src/ecs/spawn';
import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '../../../src/ecs/types';

describe('targeting system', () => {
  describe('updateTargeting', () => {
    it('should target nearest enemy in range', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith, // range: 50
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy 1 at (20, 0) — distance 20, in range
      const _enemy1 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 20,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy 2 at (10, 0) — distance 10, in range, closer
      const enemy2 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Attacker should target nearest enemy (enemy2 at distance 10)
      expect(state.target[attacker]).toBe(enemy2);
    });

    it('should not target friendlies', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Friendly unit at (10, 0)
      const _friendly = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Should not target friendly
      expect(state.target[attacker]).toBe(-1);
    });

    it('should not target enemies outside range', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA, // range: 40
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy at (50, 0) — distance 50, outside range
      const _enemy = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 50,
        y: 0,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Should not target out of range
      expect(state.target[attacker]).toBe(-1);
    });

    it('should not target dead enemies', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy at (10, 0)
      const enemy = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Kill the enemy
      state.hp[enemy] = 0;
      state.sim.particles.active[enemy] = 0;

      updateTargeting(state);

      // Should not target dead enemy
      expect(state.target[attacker]).toBe(-1);
    });

    it('should not target if unarmed', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Spawn a probe (unarmed)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Probe,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Verify probe is unarmed
      expect(state.weaponType[attacker]).toBe(WeaponType.None);

      // Enemy at (10, 0)
      spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 10,
        y: 0,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Unarmed attacker should not target
      expect(state.target[attacker]).toBe(-1);
    });

    it('should clear target for dead attacker', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Set a target manually first
      state.target[attacker] = 1;

      // Kill the attacker
      state.hp[attacker] = 0;
      state.sim.particles.active[attacker] = 0;

      updateTargeting(state);

      // Dead attacker's target should be cleared
      expect(state.target[attacker]).toBe(-1);
    });

    it('should handle multiple attackers targeting independently', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 12 });

      // Attacker 1 at (0, 0)
      const attacker1 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Attacker 2 at (100, 0) — far away
      const attacker2 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 100,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy 1 at (20, 0) — close to attacker1
      const enemy1 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 20,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy 2 at (105, 0) — close to attacker2
      const enemy2 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 105,
        y: 0,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Each attacker should target its closest enemy
      expect(state.target[attacker1]).toBe(enemy1);
      expect(state.target[attacker2]).toBe(enemy2);
    });

    it('should handle distance calculations with 2D coordinates', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith, // range: 50
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy at (30, 40) — distance = sqrt(900 + 1600) = 50, exactly at range
      const enemy = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 30,
        y: 40,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Should target at exactly range limit
      expect(state.target[attacker]).toBe(enemy);
    });

    it('should not target enemy just outside range', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Attacker at (0, 0)
      const attacker = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA, // range: 40
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Enemy at (41, 0) — just outside range
      const _enemy2 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 41,
        y: 0,
        vx: 0,
        vy: 0,
      });

      updateTargeting(state);

      // Should not target just outside range
      expect(state.target[attacker]).toBe(-1);
    });
  });
});
