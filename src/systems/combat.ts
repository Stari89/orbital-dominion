import { World, query, getComponent, despawn } from '@/core';
import type { Position, Health, Team, Attacker, AttackTarget } from '@/entities';

export function combatSystem(world: World, dt: number): void {
  for (const entity of query(world, 'attacker', 'attackTarget', 'position', 'team')) {
    const attacker = getComponent<Attacker>(world, entity, 'attacker')!;
    const target = getComponent<AttackTarget>(world, entity, 'attackTarget')!;
    const pos = getComponent<Position>(world, entity, 'position')!;
    const targetPos = getComponent<Position>(world, target.entity, 'position');

    // Target gone — clear
    if (!targetPos) {
      world.components.get('attackTarget')?.delete(entity);
      continue;
    }

    const dx = targetPos.x - pos.x;
    const dy = targetPos.y - pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > attacker.range) {
      // Move towards target (handled by giving a moveTarget)
      continue;
    }

    // In range — attack on cooldown
    attacker.cooldownRemaining -= dt;
    if (attacker.cooldownRemaining <= 0) {
      attacker.cooldownRemaining = attacker.cooldown;

      const targetHealth = getComponent<Health>(world, target.entity, 'health');
      if (targetHealth) {
        targetHealth.current -= attacker.damage;
        if (targetHealth.current <= 0) {
          despawn(world, target.entity);
          world.components.get('attackTarget')?.delete(entity);
        }
      }
    }
  }
}
