import { createWorld, createGameLoop, createInputState, bindInput, addComponent } from './core';
import { spawnUnit } from './entities';
import type { MoveTarget, Selectable, Position, Team } from './entities';
import { movementSystem, combatSystem, createRenderSystem } from './systems';
import { getComponent, query } from './core';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const ctx = canvas.getContext('2d')!;
const world = createWorld();
const input = createInputState();

bindInput(canvas, input);

// Spawn initial player units
for (let i = 0; i < 5; i++) {
  spawnUnit(world, 100 + i * 30, 400 + i * 20, 'player');
}

// Spawn some enemies
for (let i = 0; i < 3; i++) {
  spawnUnit(world, 600 + i * 40, 200 + i * 30, 'enemy');
}

const renderSystem = createRenderSystem(ctx);

const gameLoop = createGameLoop(
  world,
  [movementSystem, combatSystem],
  renderSystem,
);

// Right-click to move selected units
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  for (const entity of query(world, 'selectable', 'team')) {
    const sel = getComponent<Selectable>(world, entity, 'selectable')!;
    const team = getComponent<Team>(world, entity, 'team')!;
    if (sel.selected && team.id === 'player') {
      addComponent<MoveTarget>(world, entity, 'moveTarget', { x, y });
    }
  }
});

// Left-click to select/deselect
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  // Deselect all
  for (const entity of query(world, 'selectable')) {
    const sel = getComponent<Selectable>(world, entity, 'selectable')!;
    sel.selected = false;
  }

  // Select clicked unit
  for (const entity of query(world, 'selectable', 'position', 'team')) {
    const pos = getComponent<Position>(world, entity, 'position')!;
    const team = getComponent<Team>(world, entity, 'team')!;
    if (team.id !== 'player') continue;

    const dx = mx - pos.x;
    const dy = my - pos.y;
    if (dx * dx + dy * dy < 12 * 12) {
      const sel = getComponent<Selectable>(world, entity, 'selectable')!;
      sel.selected = true;
      break;
    }
  }
});

// Resize canvas on window resize
window.addEventListener('resize', () => {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});

gameLoop.start();
