import { ColorMatrixFilter, Container } from 'pixi.js';

/**
 * Apply a CRT-style color tint to reinforce the phosphor green aesthetic.
 * No blur — the CRT feel comes from the color palette and grid.
 */
export function applyBloom(container: Container): void {
  // Slight green tint to reinforce the CRT phosphor look
  const tint = new ColorMatrixFilter();
  tint.matrix = [
    0.9, 0, 0, 0, 0,
    0, 1.1, 0, 0, 0.02,
    0, 0, 0.9, 0, 0,
    0, 0, 0, 1, 0,
  ];

  container.filters = [tint];
}
