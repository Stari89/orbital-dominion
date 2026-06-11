import { describe, expect, it } from 'vitest';

import { createCamera } from '../src/camera';
import {
  clearTrajectoryVisual,
  createTrajectoryVisual,
  updateBurnArrow,
  updateTrajectoryVisual,
} from '../src/trajectory';

describe('trajectory visual', () => {
  it('draws a polyline for predicted points without throwing', () => {
    const vis = createTrajectoryVisual();
    const camera = createCamera();
    const points = new Float64Array([0, 0, 10, 5, 20, 8, 30, 9]);

    updateTrajectoryVisual(vis, points, 4, camera, 800, 600, 'planned');
    expect(vis.gfx.getBounds().width).toBeGreaterThan(0);

    updateTrajectoryVisual(vis, points, 4, camera, 800, 600, 'ballistic');
    expect(vis.gfx.getBounds().width).toBeGreaterThan(0);
  });

  it('clears when fewer than 2 points and on clearTrajectoryVisual', () => {
    const vis = createTrajectoryVisual();
    const camera = createCamera();
    updateTrajectoryVisual(vis, new Float64Array([1, 1]), 1, camera, 800, 600, 'planned');
    expect(vis.gfx.getBounds().width).toBe(0);

    updateTrajectoryVisual(vis, new Float64Array([0, 0, 10, 10]), 2, camera, 800, 600, 'planned');
    clearTrajectoryVisual(vis);
    expect(vis.gfx.getBounds().width).toBe(0);
  });

  it('draws the burn arrow between two world points', () => {
    const vis = createTrajectoryVisual();
    const camera = createCamera();
    updateBurnArrow(vis, 0, 0, 10, 0, camera, 800, 600);
    expect(vis.gfx.getBounds().width).toBeGreaterThan(0);
  });
});
