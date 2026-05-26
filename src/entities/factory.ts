import { World, spawn, addComponent } from '@/core';
import type { Position, Velocity, Renderable, Health, Team, Selectable, Attacker } from './components';

export function spawnUnit(
  world: World,
  x: number,
  y: number,
  team: 'player' | 'enemy',
): number {
  const entity = spawn(world);
  addComponent<Position>(world, entity, 'position', { x, y });
  addComponent<Velocity>(world, entity, 'velocity', { x: 0, y: 0 });
  addComponent<Renderable>(world, entity, 'renderable', {
    shape: team === 'player' ? 'circle' : 'triangle',
    color: team === 'player' ? '#4fc3f7' : '#ef5350',
    size: 8,
  });
  addComponent<Health>(world, entity, 'health', { current: 100, max: 100 });
  addComponent<Team>(world, entity, 'team', { id: team });
  addComponent<Selectable>(world, entity, 'selectable', { selected: false });
  addComponent<Attacker>(world, entity, 'attacker', {
    damage: 10,
    range: 80,
    cooldown: 1,
    cooldownRemaining: 0,
  });
  return entity;
}
