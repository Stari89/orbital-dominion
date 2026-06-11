import type { SimState } from '@the-game/shared';
import { deserializeState, TICK_RATE } from '@the-game/shared';
import { Application, Container } from 'pixi.js';

type GameState = ReturnType<typeof deserializeState>;
import type { BodyVisual, InterpolationState, ParticleVisual, RenderKind } from '@the-game/render';
import {
  bodyKindFromId,
  createBodyVisual,
  createCamera,
  createGrid,
  createInterpolationState,
  createParticleVisual,
  getBodyPosition,
  getParticlePosition,
  paramsFor,
  pushSnapshot,
  screenToWorld,
  setAlpha,
  setParticleSelected,
  updateBodyVisual,
  updateGrid,
  updateParticleVisual,
} from '@the-game/render';
import { COLORS } from '@the-game/render';

import { bindInputHandlers, createInputState } from './input';
import { connect, send } from './network';
import { createHud, updateHud } from './ui';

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
const TICK_INTERVAL_MS = 1000 / TICK_RATE;

function findStarIndex(sim: SimState): number {
  for (let i = 0; i < sim.bodies.count; i++) {
    if (sim.bodies.kind[i] === 0) return i; // 0 = star
  }
  return 0;
}

async function boot(): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: window,
    backgroundColor: COLORS.background,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);

  const camera = createCamera();
  camera.zoom = 3;

  const worldContainer = new Container();
  app.stage.addChild(worldContainer);

  const grid = createGrid();
  worldContainer.addChild(grid);

  const bodyVisuals: BodyVisual[] = [];
  const particleVisuals: ParticleVisual[] = [];

  const rebuildVisuals = (sim: SimState): void => {
    for (const visual of bodyVisuals) {
      worldContainer.removeChild(visual.container);
    }
    for (const visual of particleVisuals) {
      worldContainer.removeChild(visual.container);
    }
    bodyVisuals.length = 0;
    particleVisuals.length = 0;

    for (let i = 0; i < sim.bodies.count; i++) {
      const id = sim.bodies.id[i]!;
      const kind = bodyKindFromId(sim.bodies.kind[i]!);
      const radius = sim.bodies.radius[i]!;
      const sel = PRESET_BY_KIND[sim.bodies.kind[i]!] ?? { kind: 'terrestrial' as const, presetId: 'earthlike' };
      const params = { ...paramsFor(sel.kind, sel.presetId), seed: id, radius };
      const vis = createBodyVisual(id, kind, radius, params, BODY_NAMES[i] ?? `Body ${id}`);
      worldContainer.addChild(vis.container);
      bodyVisuals.push(vis);
    }

    for (let i = 0; i < sim.particles.count; i++) {
      const vis = createParticleVisual(sim.particles.id[i]!);
      worldContainer.addChild(vis.container);
      particleVisuals.push(vis);
    }
  };

  // Keep the particle-visual pool sized to the live particle count. The count
  // grows when projectiles spawn and shrinks when they despawn; the render loop
  // iterates [0, count), so the pool must always have at least `count` entries
  // (otherwise it indexes past the end -> crash). Grow on demand and hide any
  // surplus (resetting their trails) so reused slots start clean.
  const reconcileParticleVisuals = (count: number): void => {
    while (particleVisuals.length < count) {
      const vis = createParticleVisual(particleVisuals.length);
      worldContainer.addChild(vis.container);
      particleVisuals.push(vis);
    }
    for (let i = count; i < particleVisuals.length; i++) {
      const vis = particleVisuals[i]!;
      vis.container.visible = false;
      vis.positions.length = 0;
      vis.trailHead = 0;
    }
  };

  const inputState = createInputState();
  const getScreenSize = () => ({ w: app.screen.width, h: app.screen.height });
  bindInputHandlers(app.canvas, camera, inputState, getScreenSize);

  const conn = connect('ws://localhost:4000');

  let currentState: GameState | null = null;
  let interp: InterpolationState | null = null;
  let lastSnapshotTime = performance.now();

  const clearSelection = (): void => {
    const selected = inputState.selectedParticle;
    if (selected !== null && particleVisuals[selected]) {
      setParticleSelected(particleVisuals[selected], false);
    }
    inputState.selectedParticle = null;
  };

  const applyState = (state: GameState, initial: boolean): void => {
    currentState = state;
    if (initial || interp === null) {
      rebuildVisuals(state.sim);
      interp = createInterpolationState(state.sim);
    } else {
      pushSnapshot(interp, state.sim);
    }

    // Particle count changes as projectiles spawn/despawn — keep the pool in sync.
    reconcileParticleVisuals(state.sim.particles.count);

    if (inputState.selectedParticle !== null && inputState.selectedParticle >= state.sim.particles.count) {
      clearSelection();
    }

    lastSnapshotTime = performance.now();
  };

  conn.onJoined = (_playerSlot, serializedState) => {
    applyState(deserializeState(serializedState), true);
  };

  conn.onSnapshot = (serializedState) => {
    applyState(deserializeState(serializedState), false);
  };

  conn.onPaused = () => {
    inputState.paused = true;
  };

  conn.onResumed = () => {
    inputState.paused = false;
  };

  conn.onError = (message) => {
    console.error(`[network] ${message}`);
  };

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.code !== 'Space') {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      send(conn, { type: inputState.paused ? 'resume' : 'pause' });
    },
    { capture: true },
  );

  app.canvas.addEventListener('click', (event: MouseEvent) => {
    if (event.button !== 0 || currentState === null) {
      return;
    }

    const { w, h } = getScreenSize();
    const world = screenToWorld(camera, event.clientX, event.clientY, w, h);
    let bestDist = 5 / camera.zoom;
    let bestIdx: number | null = null;

    for (let i = 0; i < currentState.sim.particles.count; i++) {
      if (currentState.sim.particles.active[i] !== 1) continue;
      const dx = currentState.sim.particles.x[i]! - world.wx;
      const dy = currentState.sim.particles.y[i]! - world.wy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    if (inputState.selectedParticle !== null && particleVisuals[inputState.selectedParticle]) {
      setParticleSelected(particleVisuals[inputState.selectedParticle]!, false);
    }
    inputState.selectedParticle = bestIdx;
    if (bestIdx !== null && particleVisuals[bestIdx]) {
      setParticleSelected(particleVisuals[bestIdx]!, true);
    }
  });

  const hudRoot = createHud();

  let lastTime = performance.now();
  let frameCount = 0;
  let fpsTimer = 0;
  let currentFps = 0;

  app.ticker.add(() => {
    const now = performance.now();
    const frameDt = (now - lastTime) / 1000;
    lastTime = now;

    frameCount++;
    fpsTimer += frameDt;
    if (fpsTimer >= 1) {
      currentFps = frameCount;
      frameCount = 0;
      fpsTimer -= 1;
    }

    const screenW = app.screen.width;
    const screenH = app.screen.height;
    updateGrid(grid, camera, screenW, screenH);

    if (interp !== null && currentState !== null) {
      setAlpha(interp, (now - lastSnapshotTime) / TICK_INTERVAL_MS);

      const starIndex = findStarIndex(currentState.sim);
      const starPos = getBodyPosition(interp, starIndex);
      for (let i = 0; i < currentState.sim.bodies.count; i++) {
        const pos = getBodyPosition(interp, i);
        updateBodyVisual(bodyVisuals[i]!, pos.x, pos.y, starPos.x, starPos.y, camera, screenW, screenH);
      }

      for (let i = 0; i < currentState.sim.particles.count; i++) {
        const pos = getParticlePosition(interp, i);
        const activeFlag = currentState.sim.particles.active[i]!;
        const active = activeFlag === 1;
        updateParticleVisual(particleVisuals[i]!, pos.x, pos.y, active, camera, screenW, screenH);
      }
    }

    const selected =
      currentState !== null &&
      inputState.selectedParticle !== null &&
      inputState.selectedParticle < currentState.sim.particles.count
        ? inputState.selectedParticle
        : null;

    updateHud(hudRoot, {
      time: currentState?.sim.time ?? 0,
      paused: inputState.paused,
      selectedId: selected !== null ? currentState!.sim.particles.id[selected]! : null,
      selectedFuel: selected !== null ? currentState!.sim.particles.fuel[selected]! : null,
      selectedMaxFuel: selected !== null ? currentState!.sim.particles.maxFuel[selected]! : null,
      fps: currentFps,
    });
  });
}

void boot();
