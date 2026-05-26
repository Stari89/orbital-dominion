import { World, query, getComponent } from '@/core';
import type { Position, Velocity, MoveTarget } from '@/entities';

const MOVE_SPEED = 100; // pixels per second

export function movementSystem(world: World, dt: number): void {
  for (const entity of query(world, 'position', 'velocity', 'moveTarget')) {
    const pos = getComponent<Position>(world, entity, 'position')!;
    const target = getComponent<MoveTarget>(world, entity, 'moveTarget')!;

    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 2) {
      // Arrived
      const vel = getComponent<Velocity>(world, entity, 'velocity')!;
      vel.x = 0;
      vel.y = 0;
      world.components.get('moveTarget')?.delete(entity);
    } else {
      const vel = getComponent<Velocity>(world, entity, 'velocity')!;
      vel.x = (dx / dist) * MOVE_SPEED;
      vel.y = (dy / dist) * MOVE_SPEED;
    }
  }

  for (const entity of query(world, 'position', 'velocity')) {
    const pos = getComponent<Position>(world, entity, 'position')!;
    const vel = getComponent<Velocity>(world, entity, 'velocity')!;
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
  }
}
