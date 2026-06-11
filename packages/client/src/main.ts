import type { PredictionContext, SimState } from '@the-game/shared';
import {
  createPredictionContext,
  deserializeState,
  getBurnBudget,
  OWNER_NEUTRAL,
  predictTrajectory,
  TICK_RATE,
} from '@the-game/shared';
import { Application, Container } from 'pixi.js';

type GameState = ReturnType<typeof deserializeState>;
import type { BodyVisual, InterpolationState, ParticleVisual, RenderKind } from '@the-game/render';
import {
  bodyKindFromId,
  clearTrajectoryVisual,
  createBodyVisual,
  createCamera,
  createGrid,
  createInterpolationState,
  createParticleVisual,
  createTrajectoryVisual,
  getBodyPosition,
  getParticlePosition,
  paramsFor,
  pushSnapshot,
  screenToWorld,
  setAlpha,
  setParticleSelected,
  updateBodyVisual,
  updateBurnArrow,
  updateGrid,
  updateParticleVisual,
  updateTrajectoryVisual,
} from '@the-game/render';
import { COLORS } from '@the-game/render';

import {
  beginPlanning,
  bindInputHandlers,
  cancelPlanning,
  computeBurn,
  createInputState,
  createManeuverState,
  updatePlanning,
} from './input';
import { connect, send } from './network';
import { canResume, createHud, createPauseMenu, updateHud, updatePauseMenu } from './ui';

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

  const ballisticVis = createTrajectoryVisual();
  const plannedVis = createTrajectoryVisual();
  const arrowVis = createTrajectoryVisual();
  worldContainer.addChild(ballisticVis.gfx, plannedVis.gfx, arrowVis.gfx);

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

  const maneuver = createManeuverState();
  let predCtx: PredictionContext | null = null;
  let playerSlot = 0;
  let pausedBy = 0;
  let suppressClick = false;

  const conn = connect('ws://localhost:4000');

  let currentState: GameState | null = null;

  // Dev-only hook for tooling/automation (e.g. driving the canvas in tests).
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__game = {
      camera,
      inputState,
      maneuver,
      getState: () => currentState,
      getPlayerSlot: () => playerSlot,
      getPausedBy: () => pausedBy,
    };
  }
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

    predCtx ??= createPredictionContext(state.sim.bodies.count);

    // A unit that dies mid-drag cancels the drag.
    if (
      maneuver.phase === 'planning' &&
      (maneuver.particleIndex >= state.sim.particles.count || state.sim.particles.active[maneuver.particleIndex] !== 1)
    ) {
      cancelPlanning(maneuver);
    }

    if (inputState.selectedParticle !== null && inputState.selectedParticle >= state.sim.particles.count) {
      clearSelection();
    }

    lastSnapshotTime = performance.now();
  };

  conn.onJoined = (slot, serializedState, paused, pausedBySlot) => {
    playerSlot = slot;
    inputState.paused = paused;
    pausedBy = pausedBySlot;
    applyState(deserializeState(serializedState), true);
  };

  conn.onSnapshot = (serializedState) => {
    applyState(deserializeState(serializedState), false);
  };

  conn.onPaused = (by) => {
    inputState.paused = true;
    pausedBy = by;
  };

  conn.onResumed = () => {
    inputState.paused = false;
    pausedBy = 0;
  };

  conn.onPauseReleased = () => {
    pausedBy = 0;
  };

  conn.onError = (message) => {
    console.error(`[network] ${message}`);
  };

  // The local pause flag changes only on server messages — these handlers just
  // send requests the server is expected to accept.
  const togglePause = (): void => {
    if (!inputState.paused) {
      if (playerSlot > 0) send(conn, { type: 'pause' });
    } else if (canResume(playerSlot, pausedBy)) {
      send(conn, { type: 'resume' });
    }
  };

  // Escape is layered: cancel burn-planning -> deselect -> toggle pause menu.
  // Space stays as a quick pause toggle.
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.code === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (maneuver.phase === 'planning') {
          cancelPlanning(maneuver);
          return;
        }
        if (inputState.selectedParticle !== null) {
          clearSelection();
          return;
        }
        togglePause();
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        event.stopImmediatePropagation();
        togglePause();
      }
    },
    { capture: true },
  );

  app.canvas.addEventListener('mousedown', (event: MouseEvent) => {
    if (event.button !== 0 || currentState === null) return;
    const sel = inputState.selectedParticle;
    if (sel === null || playerSlot === 0 || currentState.owner[sel] !== playerSlot) return;

    const { w, h } = getScreenSize();
    const world = screenToWorld(camera, event.clientX, event.clientY, w, h);
    const dx = currentState.sim.particles.x[sel]! - world.wx;
    const dy = currentState.sim.particles.y[sel]! - world.wy;
    if (Math.sqrt(dx * dx + dy * dy) > 5 / camera.zoom) return;

    beginPlanning(maneuver, sel, world.wx, world.wy);
  });

  app.canvas.addEventListener('mousemove', (event: MouseEvent) => {
    if (maneuver.phase !== 'planning') return;
    const { w, h } = getScreenSize();
    const world = screenToWorld(camera, event.clientX, event.clientY, w, h);
    updatePlanning(maneuver, world.wx, world.wy);
  });

  app.canvas.addEventListener('mouseup', (event: MouseEvent) => {
    if (event.button !== 0 || maneuver.phase !== 'planning' || currentState === null) return;
    const idx = maneuver.particleIndex;
    const plan = computeBurn(maneuver, camera.zoom, getBurnBudget(currentState, idx));
    if (plan.mag > 0) {
      send(conn, {
        type: 'burn',
        entityId: currentState.sim.particles.id[idx]!,
        dvx: plan.dvx,
        dvy: plan.dvy,
      });
    }
    cancelPlanning(maneuver);
    suppressClick = true; // the click event that follows this mouseup must not re-select
  });

  app.canvas.addEventListener('click', (event: MouseEvent) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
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
  const pauseMenu = createPauseMenu({
    onResume: () => {
      send(conn, { type: 'resume' });
    },
    onQuit: () => {
      conn.ws.close();
      location.reload();
    },
  });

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

    if (selected !== null && currentState !== null && predCtx !== null) {
      // Draw after each predict: the context reuses its points buffer across calls.
      const ballistic = predictTrajectory(predCtx, currentState.sim, selected, 0, 0);
      updateTrajectoryVisual(ballisticVis, ballistic.points, ballistic.count, camera, screenW, screenH, 'ballistic');

      if (maneuver.phase === 'planning') {
        const plan = computeBurn(maneuver, camera.zoom, getBurnBudget(currentState, selected));
        const planned = predictTrajectory(predCtx, currentState.sim, selected, plan.dvx, plan.dvy);
        updateTrajectoryVisual(plannedVis, planned.points, planned.count, camera, screenW, screenH, 'planned');
        updateBurnArrow(
          arrowVis,
          currentState.sim.particles.x[selected]!,
          currentState.sim.particles.y[selected]!,
          maneuver.currentWorldX,
          maneuver.currentWorldY,
          camera,
          screenW,
          screenH,
        );
      } else {
        clearTrajectoryVisual(plannedVis);
        clearTrajectoryVisual(arrowVis);
      }
    } else {
      clearTrajectoryVisual(ballisticVis);
      clearTrajectoryVisual(plannedVis);
      clearTrajectoryVisual(arrowVis);
    }

    let planning: { dv: number; budgetAfter: number } | null = null;
    if (selected !== null && currentState !== null && maneuver.phase === 'planning') {
      const budget = getBurnBudget(currentState, selected);
      const plan = computeBurn(maneuver, camera.zoom, budget);
      planning = { dv: plan.mag, budgetAfter: budget - plan.mag };
    }

    const ownerOf = (idx: number): 'yours' | 'enemy' | 'neutral' => {
      const owner = currentState!.owner[idx]!;
      if (owner === OWNER_NEUTRAL) return 'neutral';
      return playerSlot > 0 && owner === playerSlot ? 'yours' : 'enemy';
    };

    updateHud(hudRoot, {
      time: currentState?.sim.time ?? 0,
      fps: currentFps,
      playerSlot,
      selectedId: selected !== null ? currentState!.sim.particles.id[selected]! : null,
      selectedOwner: selected !== null ? ownerOf(selected) : null,
      selectedHp: selected !== null ? currentState!.hp[selected]! : null,
      selectedMaxHp: selected !== null ? currentState!.maxHp[selected]! : null,
      selectedBudget: selected !== null ? getBurnBudget(currentState!, selected) : null,
      planning,
    });

    updatePauseMenu(pauseMenu, {
      paused: inputState.paused,
      pausedBy,
      localSlot: playerSlot,
      tick: currentState?.tick ?? 0,
      time: currentState?.sim.time ?? 0,
    });
  });
}

void boot();
