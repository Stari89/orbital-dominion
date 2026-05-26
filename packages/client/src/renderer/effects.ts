import { BlurFilter, ColorMatrixFilter, Container } from 'pixi.js';

/**
 * Apply a CRT-style bloom/glow effect to a container.
 * Uses a blur filter with reduced alpha to simulate glow.
 */
export function applyBloom(container: Container): void {
  const bloom = new BlurFilter({
    strength: 1.5,
    quality: 2,
  });
  bloom.resolution = 0.5; // lower res for performance (glow doesn't need sharpness)

  // Slight green tint to reinforce the CRT phosphor look
  const tint = new ColorMatrixFilter();
  tint.matrix = [
    0.9, 0, 0, 0, 0,
    0, 1.1, 0, 0, 0.02,
    0, 0, 0.9, 0, 0,
    0, 0, 0, 1, 0,
  ];

  container.filters = [bloom, tint];
}
