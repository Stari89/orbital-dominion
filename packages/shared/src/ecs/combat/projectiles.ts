import type { GameState } from '../types';
import { UnitType } from '../types';
import { WeaponType } from './weapons';
import { applyDamage } from '../health';
import type { ProjectileSpawn } from './attack';
import { addParticle } from '../../physics/simulation';

const HIT_RADIUS = 2.0;
const HIT_RADIUS_SQ = HIT_RADIUS * HIT_RADIUS;
const MISSILE_TURN_RATE = 0.5; // fraction of ideal velocity applied per second for guidance
const DEFAULT_LIFETIME = 5.0; // seconds

/**
 * Spawn projectile entities from attack system spawn requests.
 */
export function spawnProjectiles(state: GameState, spawns: ProjectileSpawn[]): void {
  for (const spawn of spawns) {
    const sim = state.sim;
    const sx = sim.particles.x[spawn.sourceIdx]!;
    const sy = sim.particles.y[spawn.sourceIdx]!;
    const tx = sim.particles.x[spawn.targetIdx]!;
    const ty = sim.particles.y[spawn.targetIdx]!;

    // Direction from source to target
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist === 0) continue; // skip degenerate case
    
    const nx = dx / dist;
    const ny = dy / dist;

    // Spawn particle at source position with velocity toward target
    let idx: number;
    try {
      idx = addParticle(sim, {
        id: state.tick * 1000 + sim.particles.count,
        x: sx,
        y: sy,
        vx: nx * spawn.speed,
        vy: ny * spawn.speed,
        fuel: 0,
        maxFuel: 0,
      });
    } catch {
      continue; // capacity exceeded
    }

    // Set ECS components
    const unitT = spawn.weaponType === WeaponType.Missile ? UnitType.Missile : UnitType.Projectile;
    state.unitType[idx] = unitT;
    state.owner[idx] = state.owner[spawn.sourceIdx]!;
    state.hp[idx] = 1;
    state.maxHp[idx] = 1;
    state.weaponType[idx] = WeaponType.None; // projectiles don't have weapons
    state.target[idx] = -1;
    
    // Projectile-specific
    state.projectileSource[idx] = state.owner[spawn.sourceIdx]!;
    state.projectileDamage[idx] = spawn.damage;
    state.projectileLifetime[idx] = DEFAULT_LIFETIME;
    state.projectileTarget[idx] = spawn.weaponType === WeaponType.Missile ? spawn.targetIdx : -1;
  }
}

/**
 * Tick projectiles: move missiles toward target, check collisions, despawn expired.
 */
export function tickProjectiles(state: GameState, dt: number): void {
  const { sim, unitType, hp, owner, projectileSource, projectileDamage, projectileLifetime, projectileTarget } = state;
  const { x, y, vx, vy, active } = sim.particles;
  const count = sim.particles.count;

  for (let i = 0; i < count; i++) {
    if (!active[i]) continue;
    const ut = unitType[i]!;
    if (ut !== UnitType.Projectile && ut !== UnitType.Missile) continue;

    // Decrement lifetime
    projectileLifetime[i] = projectileLifetime[i]! - dt;
    if (projectileLifetime[i]! <= 0) {
      // Despawn
      active[i] = 0;
      hp[i] = 0;
      continue;
    }

    // Missile guidance — adjust velocity toward target
    if (ut === UnitType.Missile) {
      const tgt = projectileTarget[i]!;
      if (tgt >= 0 && active[tgt] && hp[tgt]! > 0) {
        const dx = x[tgt]! - x[i]!;
        const dy = y[tgt]! - y[i]!;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) {
          const speed = Math.sqrt(vx[i]! * vx[i]! + vy[i]! * vy[i]!);
          const idealVx = (dx / dist) * speed;
          const idealVy = (dy / dist) * speed;
          const turnAmount = MISSILE_TURN_RATE * dt;
          vx[i] = vx[i]! + (idealVx - vx[i]!) * turnAmount;
          vy[i] = vy[i]! + (idealVy - vy[i]!) * turnAmount;
          // Normalize to maintain speed
          const newSpeed = Math.sqrt(vx[i]! * vx[i]! + vy[i]! * vy[i]!);
          if (newSpeed > 0) {
            vx[i] = (vx[i]! / newSpeed) * speed;
            vy[i] = (vy[i]! / newSpeed) * speed;
          }
        }
      }
    }

    // Collision detection — check all enemy entities
    const projOwner = projectileSource[i]!;
    const px = x[i]!;
    const py = y[i]!;

    for (let j = 0; j < count; j++) {
      if (j === i) continue;
      if (!active[j] || hp[j]! <= 0) continue;
      if (owner[j] === projOwner) continue; // skip friendlies
      // Skip other projectiles
      const jType = unitType[j]!;
      if (jType === UnitType.Projectile || jType === UnitType.Missile) continue;

      const dx = x[j]! - px;
      const dy = y[j]! - py;
      const distSq = dx * dx + dy * dy;

      if (distSq <= HIT_RADIUS_SQ) {
        // Hit! Calculate kinetic damage bonus
        let damage = projectileDamage[i]!;
        if (ut === UnitType.Projectile) {
          // Kinetic bonus: damage * (1 + closingSpeed / 50)
          const projVx = vx[i]!;
          const projVy = vy[i]!;
          const tgtVx = vx[j]!;
          const tgtVy = vy[j]!;
          // Closing speed = relative velocity toward target
          const relVx = projVx - tgtVx;
          const relVy = projVy - tgtVy;
          const closingSpeed = Math.sqrt(relVx * relVx + relVy * relVy);
          damage = damage * (1 + closingSpeed / 50);
        }

        applyDamage(state, j, damage);

        // Despawn projectile
        active[i] = 0;
        hp[i] = 0;
        break; // projectile destroyed on first hit
      }
    }
  }
}
