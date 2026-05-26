import { World, query, getComponent } from '@/core';
import type { Position, Renderable, Health } from '@/entities';

export function createRenderSystem(ctx: CanvasRenderingContext2D) {
  return function renderSystem(world: World, _interpolation: number): void {
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);

    // Draw grid
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw entities
    for (const entity of query(world, 'position', 'renderable')) {
      const pos = getComponent<Position>(world, entity, 'position')!;
      const rend = getComponent<Renderable>(world, entity, 'renderable')!;

      ctx.fillStyle = rend.color;

      if (rend.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, rend.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (rend.shape === 'rect') {
        ctx.fillRect(pos.x - rend.size, pos.y - rend.size, rend.size * 2, rend.size * 2);
      } else if (rend.shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y - rend.size);
        ctx.lineTo(pos.x - rend.size, pos.y + rend.size);
        ctx.lineTo(pos.x + rend.size, pos.y + rend.size);
        ctx.closePath();
        ctx.fill();
      }

      // Health bar
      const health = getComponent<Health>(world, entity, 'health');
      if (health && health.current < health.max) {
        const barWidth = rend.size * 2;
        const barHeight = 3;
        const barX = pos.x - rend.size;
        const barY = pos.y - rend.size - 6;
        const ratio = health.current / health.max;

        ctx.fillStyle = '#333';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        ctx.fillStyle = ratio > 0.5 ? '#4caf50' : ratio > 0.25 ? '#ff9800' : '#f44336';
        ctx.fillRect(barX, barY, barWidth * ratio, barHeight);
      }
    }
  };
}
