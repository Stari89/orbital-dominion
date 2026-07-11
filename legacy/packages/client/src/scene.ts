import type { BodyVisual, Camera, ParticleVisual, RenderKind, TrajectoryVisual } from '@orbital-dominion/render';
import {
  bodyKindFromId,
  createBodyVisual,
  createCamera,
  createGrid,
  createParticleVisual,
  createTrajectoryVisual,
  paramsFor,
  setParticleSelected,
} from '@orbital-dominion/render';
import type { SimState } from '@orbital-dominion/shared';
import type { Application } from 'pixi.js';
import { Container } from 'pixi.js';

const PRESET_BY_KIND: Record<number, { kind: RenderKind; presetId: string }> = {
  0: { kind: 'star', presetId: 'main-sequence' },
  1: { kind: 'terrestrial', presetId: 'earthlike' },
  2: { kind: 'rocky', presetId: 'moon' },
  3: { kind: 'gasgiant', presetId: 'banded' },
  4: { kind: 'rocky', presetId: 'desert' },
  5: { kind: 'rocky', presetId: 'ice' },
};

const BODY_NAMES = [
  'Sol',
  'Varek-7',
  'Kael',
  'Iri',
  'Tovak',
  'Tovak I',
  'Tovak II',
  'Tovak III',
  'Tovak IV',
  'Sevrin',
  'Comet-1',
  'Comet-2',
  'Comet-3',
];

/** The Pixi side of the client: containers, camera, and visual pools. */
export interface Scene {
  camera: Camera;
  worldContainer: Container;
  grid: ReturnType<typeof createGrid>;
  ballisticVis: TrajectoryVisual;
  plannedVis: TrajectoryVisual;
  arrowVis: TrajectoryVisual;
  bodyVisuals: BodyVisual[];
  particleVisuals: ParticleVisual[];
}

export function createScene(app: Application): Scene {
  const camera = createCamera();
  camera.zoom = 3;

  const worldContainer = new Container();
  app.stage.addChild(worldContainer);

  const grid = createGrid();
  worldContainer.addChild(grid);

  const ballisticVis = createTrajectoryVisual();
  const plannedVis = createTrajectoryVisual();
  const arrowVis = createTrajectoryVisual();
  worldContainer.addChild(ballisticVis.gfx, plannedVis.gfx, arrowVis.gfx);

  return {
    camera,
    worldContainer,
    grid,
    ballisticVis,
    plannedVis,
    arrowVis,
    bodyVisuals: [],
    particleVisuals: [],
  };
}

export function rebuildVisuals(scene: Scene, sim: SimState): void {
  for (const visual of scene.bodyVisuals) {
    scene.worldContainer.removeChild(visual.container);
  }
  for (const visual of scene.particleVisuals) {
    scene.worldContainer.removeChild(visual.container);
  }
  scene.bodyVisuals.length = 0;
  scene.particleVisuals.length = 0;

  for (let i = 0; i < sim.bodies.count; i++) {
    const id = sim.bodies.id[i]!;
    const kind = bodyKindFromId(sim.bodies.kind[i]!);
    const radius = sim.bodies.radius[i]!;
    const sel = PRESET_BY_KIND[sim.bodies.kind[i]!] ?? { kind: 'terrestrial' as const, presetId: 'earthlike' };
    const params = { ...paramsFor(sel.kind, sel.presetId), seed: id, radius };
    const vis = createBodyVisual(id, kind, radius, params, BODY_NAMES[i] ?? `Body ${id}`);
    scene.worldContainer.addChild(vis.container);
    scene.bodyVisuals.push(vis);
  }

  for (let i = 0; i < sim.particles.count; i++) {
    const vis = createParticleVisual(sim.particles.id[i]!);
    scene.worldContainer.addChild(vis.container);
    scene.particleVisuals.push(vis);
  }
}

/**
 * Keep the particle-visual pool sized to the live particle count. The count
 * grows when projectiles spawn and shrinks when they despawn; the render loop
 * iterates [0, count), so the pool must always have at least `count` entries
 * (otherwise it indexes past the end -> crash). Grow on demand and hide any
 * surplus (resetting their trails) so reused slots start clean.
 */
export function reconcileParticleVisuals(scene: Scene, count: number): void {
  while (scene.particleVisuals.length < count) {
    const vis = createParticleVisual(scene.particleVisuals.length);
    scene.worldContainer.addChild(vis.container);
    scene.particleVisuals.push(vis);
  }
  for (let i = count; i < scene.particleVisuals.length; i++) {
    const vis = scene.particleVisuals[i]!;
    vis.container.visible = false;
    vis.positions.length = 0;
    vis.trailHead = 0;
  }
}

/** Toggle the selection highlight on a particle visual, if it exists. */
export function setSelectionHighlight(scene: Scene, index: number, on: boolean): void {
  const vis = scene.particleVisuals[index];
  if (vis) setParticleSelected(vis, on);
}
