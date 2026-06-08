import { describe, expect, it } from 'vitest';

import { createGameState } from '../../src/ecs/game-state';
import { applyDamage, heal, isAlive } from '../../src/ecs/health';
import { spawnEntity } from '../../src/ecs/spawn';
import { OWNER_PLAYER1, UnitType } from '../../src/ecs/types';

describe('health system', () => {
  function spawnMonolith() {
    const state = createGameState({ maxBodies: 5, maxParticles: 10 });
    const idx = spawnEntity(state, {
      owner: OWNER_PLAYER1,
      unitType: UnitType.Monolith, // HP: 200
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    });
    return { state, idx };
  }

  describe('applyDamage', () => {
    it('should reduce HP by damage amount', () => {
      const { state, idx } = spawnMonolith();
      const remaining = applyDamage(state, idx, 50);
      expect(remaining).toBe(150);
      expect(state.hp[idx]).toBe(150);
    });

    it('should mark entity inactive when HP reaches 0', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 200);
      expect(state.hp[idx]).toBe(0);
      expect(state.sim.particles.active[idx]).toBe(0);
    });

    it('should clamp HP to 0 on overkill', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 9999);
      expect(state.hp[idx]).toBe(0);
      expect(state.sim.particles.active[idx]).toBe(0);
    });

    it('should ignore zero or negative damage', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 0);
      expect(state.hp[idx]).toBe(200);
      applyDamage(state, idx, -10);
      expect(state.hp[idx]).toBe(200);
    });
  });

  describe('heal', () => {
    it('should increase HP up to maxHp', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 100); // 200 -> 100
      heal(state, idx, 50);
      expect(state.hp[idx]).toBe(150);
    });

    it('should clamp at maxHp', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 10); // 200 -> 190
      heal(state, idx, 999);
      expect(state.hp[idx]).toBe(200);
    });

    it('should not heal dead entities', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 200); // dead
      heal(state, idx, 100);
      expect(state.hp[idx]).toBe(0);
      expect(state.sim.particles.active[idx]).toBe(0);
    });
  });

  describe('isAlive', () => {
    it('should return true for healthy entity', () => {
      const { state, idx } = spawnMonolith();
      expect(isAlive(state, idx)).toBe(true);
    });

    it('should return false for destroyed entity', () => {
      const { state, idx } = spawnMonolith();
      applyDamage(state, idx, 200);
      expect(isAlive(state, idx)).toBe(false);
    });
  });
});
