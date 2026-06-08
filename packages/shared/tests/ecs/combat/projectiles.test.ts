import { describe, expect, it } from 'vitest';

import type { ProjectileSpawn } from '../../../src/ecs/combat/attack';
import { spawnProjectiles, tickProjectiles } from '../../../src/ecs/combat/projectiles';
import { WeaponType } from '../../../src/ecs/combat/weapons';
import { createGameState } from '../../../src/ecs/game-state';
import { spawnEntity } from '../../../src/ecs/spawn';
import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '../../../src/ecs/types';

describe('projectile system', () => {
  describe('spawnProjectiles', () => {
    it('should spawn projectile with correct velocity toward target', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      // Source at (0, 0)
      const source = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      // Target at (100, 0)
      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 100,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);

      // Should have spawned a new particle (index 2)
      const projectileIdx = 2;
      expect(state.sim.particles.active[projectileIdx]).toBe(1);
      expect(state.unitType[projectileIdx]).toBe(UnitType.Projectile);
      expect(state.owner[projectileIdx]).toBe(OWNER_PLAYER1);
      expect(state.projectileSource[projectileIdx]).toBe(OWNER_PLAYER1);
      expect(state.projectileDamage[projectileIdx]).toBe(12);
      expect(state.projectileLifetime[projectileIdx]).toBe(5.0);
      expect(state.projectileTarget[projectileIdx]).toBe(-1); // kinetic don't track target

      // Velocity should be toward target (1, 0) * 80
      expect(state.sim.particles.vx[projectileIdx]).toBeCloseTo(80, 1);
      expect(state.sim.particles.vy[projectileIdx]).toBeCloseTo(0, 1);
    });

    it('should spawn missile with target tracking', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 0,
        y: 50,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 40,
          weaponType: WeaponType.Missile,
        },
      ];

      spawnProjectiles(state, spawns);

      const projectileIdx = 2;
      expect(state.unitType[projectileIdx]).toBe(UnitType.Missile);
      expect(state.projectileTarget[projectileIdx]).toBe(target); // missile tracks target
      expect(state.sim.particles.vy[projectileIdx]).toBeCloseTo(40, 1);
    });

    it('should handle diagonal shots correctly', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 30,
        y: 40,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);

      const projectileIdx = 2;
      const vx = state.sim.particles.vx[projectileIdx]!;
      const vy = state.sim.particles.vy[projectileIdx]!;
      const speed = Math.sqrt(vx * vx + vy * vy);

      // Speed should be 80
      expect(speed).toBeCloseTo(80, 1);

      // Direction should be toward (30, 40)
      const dist = Math.sqrt(30 * 30 + 40 * 40); // 50
      const expectedVx = (30 / dist) * 80;
      const expectedVy = (40 / dist) * 80;
      expect(vx).toBeCloseTo(expectedVx, 1);
      expect(vy).toBeCloseTo(expectedVy, 1);
    });

    it('should skip degenerate case (source == target position)', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);

      // Should not spawn projectile (count remains 2)
      expect(state.sim.particles.count).toBe(2);
    });

    it('should handle multiple projectiles', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const attacker1 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const attacker2 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 50,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 100,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: attacker1,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
        {
          sourceIdx: attacker2,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);

      // Should have 5 particles now (2 attackers + 1 target + 2 projectiles)
      expect(state.sim.particles.count).toBe(5);
    });
  });

  describe('tickProjectiles', () => {
    it('should despawn projectile after lifetime expires', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 1000,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);
      const projectileIdx = 2;

      // Set lifetime to 0.5 seconds
      state.projectileLifetime[projectileIdx] = 0.5;

      // Tick 0.6 seconds
      tickProjectiles(state, 0.6);

      // Should be despawned
      expect(state.sim.particles.active[projectileIdx]).toBe(0);
      expect(state.hp[projectileIdx]).toBe(0);
    });

    it('should hit target and deal damage', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 1.5,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);
      const projectileIdx = 2;
      const initialHp = state.hp[target]!;

      // Move projectile very close to target (within HIT_RADIUS = 2.0)
      state.sim.particles.x[projectileIdx] = 1.0;
      state.sim.particles.y[projectileIdx] = 0;

      tickProjectiles(state, 0.016);

      // Target should take damage with kinetic bonus
      // Closing speed ≈ 80 (projectile moving at 80 toward stationary target)
      // Damage = 50 * (1 + 80/50) = 50 * 2.6 = 130
      expect(state.hp[target]).toBeLessThan(initialHp);
      expect(state.hp[target]).toBeCloseTo(initialHp - 130, 1);

      // Projectile should be destroyed
      expect(state.sim.particles.active[projectileIdx]).toBe(0);
      expect(state.hp[projectileIdx]).toBe(0);
    });

    it('should calculate kinetic damage with closing speed', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameB, // 200 HP - tougher target
        x: 1.0,
        y: 0,
        vx: -20,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);
      const projectileIdx = 2;
      const initialHp = state.hp[target]!;

      // Move projectile close to target to trigger collision
      state.sim.particles.x[projectileIdx] = 0.9;
      state.sim.particles.y[projectileIdx] = 0;

      // Projectile at 80 m/s toward target moving at -20 m/s
      // Closing speed = 80 - (-20) = 100
      // Damage = 50 * (1 + 100/50) = 50 * 3 = 150

      tickProjectiles(state, 0.016);

      expect(state.hp[target]).toBeCloseTo(initialHp - 150, 1);
    });

    it('should not hit friendlies', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const friendly = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 1.0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.Monolith,
        x: 100,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);
      const projectileIdx = 3;
      const initialHp = state.hp[friendly]!;

      // Projectile is right on top of friendly
      state.sim.particles.x[projectileIdx] = 1.0;
      state.sim.particles.y[projectileIdx] = 0;

      tickProjectiles(state, 0.016);

      // Friendly should NOT take damage
      expect(state.hp[friendly]).toBe(initialHp);

      // Projectile should still be active
      expect(state.sim.particles.active[projectileIdx]).toBe(1);
    });

    it('should ignore other projectiles in collision detection', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source1 = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const source2 = spawnEntity(state, {
        owner: OWNER_PLAYER2,
        unitType: UnitType.FrameA,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const target = spawnEntity(state, {
        owner: OWNER_PLAYER1,
        unitType: UnitType.Monolith,
        x: 100,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source1,
          targetIdx: target,
          damage: 50,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
        {
          sourceIdx: source2,
          targetIdx: target,
          damage: 50,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);

      const proj1 = 3;
      const proj2 = 4;

      // Place projectiles at same location
      state.sim.particles.x[proj1] = 50;
      state.sim.particles.y[proj1] = 0;
      state.sim.particles.x[proj2] = 50;
      state.sim.particles.y[proj2] = 0;

      tickProjectiles(state, 0.016);

      // Both projectiles should still be active (not colliding with each other)
      expect(state.sim.particles.active[proj1]).toBe(1);
      expect(state.sim.particles.active[proj2]).toBe(1);
    });

    it('missile should adjust velocity toward moving target', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 50,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 40,
          weaponType: WeaponType.Missile,
        },
      ];

      spawnProjectiles(state, spawns);
      const missileIdx = 2;

      // Initially missile heading toward (50, 0)
      expect(state.sim.particles.vx[missileIdx]).toBeCloseTo(40, 1);
      expect(state.sim.particles.vy[missileIdx]).toBeCloseTo(0, 1);

      // Move target upward
      state.sim.particles.x[target] = 50;
      state.sim.particles.y[target] = 50;

      // Tick to apply guidance
      tickProjectiles(state, 1.0);

      // Missile should now have positive vy component
      const vy = state.sim.particles.vy[missileIdx]!;
      expect(vy).toBeGreaterThan(0);

      // Speed should be maintained at 40
      const vx = state.sim.particles.vx[missileIdx]!;
      const speed = Math.sqrt(vx * vx + vy * vy);
      expect(speed).toBeCloseTo(40, 1);
    });

    it('missile should not adjust velocity if target is dead', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 50,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 40,
          weaponType: WeaponType.Missile,
        },
      ];

      spawnProjectiles(state, spawns);
      const missileIdx = 2;

      const initialVx = state.sim.particles.vx[missileIdx]!;
      const initialVy = state.sim.particles.vy[missileIdx]!;

      // Kill target
      state.hp[target] = 0;
      state.sim.particles.active[target] = 0;

      // Tick
      tickProjectiles(state, 1.0);

      // Velocity should not have changed
      expect(state.sim.particles.vx[missileIdx]).toBeCloseTo(initialVx, 1);
      expect(state.sim.particles.vy[missileIdx]).toBeCloseTo(initialVy, 1);
    });

    it('should handle missile hitting target', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 1.0,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 50,
          speed: 40,
          weaponType: WeaponType.Missile,
        },
      ];

      spawnProjectiles(state, spawns);
      const missileIdx = 2;
      const initialHp = state.hp[target]!;

      // Missile very close to target
      state.sim.particles.x[missileIdx] = 1.0;
      state.sim.particles.y[missileIdx] = 0;

      tickProjectiles(state, 0.016);

      // Target should take base damage (no kinetic bonus for missiles)
      expect(state.hp[target]).toBe(initialHp - 50);

      // Missile should be destroyed
      expect(state.sim.particles.active[missileIdx]).toBe(0);
    });

    it('should tick lifetime down gradually', () => {
      const state = createGameState({ maxBodies: 5, maxParticles: 10 });

      const source = spawnEntity(state, {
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
        x: 1000,
        y: 0,
        vx: 0,
        vy: 0,
      });

      const spawns: ProjectileSpawn[] = [
        {
          sourceIdx: source,
          targetIdx: target,
          damage: 12,
          speed: 80,
          weaponType: WeaponType.Kinetic,
        },
      ];

      spawnProjectiles(state, spawns);
      const projectileIdx = 2;

      expect(state.projectileLifetime[projectileIdx]).toBe(5.0);

      tickProjectiles(state, 1.0);
      expect(state.projectileLifetime[projectileIdx]).toBe(4.0);

      tickProjectiles(state, 2.5);
      expect(state.projectileLifetime[projectileIdx]).toBe(1.5);

      // Still active
      expect(state.sim.particles.active[projectileIdx]).toBe(1);

      tickProjectiles(state, 2.0);
      // Should despawn
      expect(state.sim.particles.active[projectileIdx]).toBe(0);
    });
  });
});
