import { COLORS } from '@orbital-dominion/render';
import type { SimState } from '@orbital-dominion/shared';
import { deserializeState } from '@orbital-dominion/shared';
import { Application } from 'pixi.js';

import { bindGameMouse } from './game-input';
import {
  applySelection,
  bindGameKeys,
  bindInputHandlers,
  cancelPlanning,
  createInputState,
  createManeuverState,
  resolvePauseToggle,
} from './input';
import { createRenderLoop } from './loop';
import { connect, send } from './network';
import { createScene, rebuildVisuals, reconcileParticleVisuals, setSelectionHighlight } from './scene';
import type { SnapshotDeps } from './session';
import { applySnapshot, createSession } from './session';
import { createHud, createPauseMenu } from './ui';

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

  const scene = createScene(app);
  const session = createSession();
  const inputState = createInputState();
  const maneuver = createManeuverState();
  const getScreenSize = (): { w: number; h: number } => ({ w: app.screen.width, h: app.screen.height });

  bindInputHandlers(app.canvas, scene.camera, inputState, getScreenSize);

  const conn = connect('ws://localhost:4000');

  const setHighlight = (index: number, on: boolean): void => {
    setSelectionHighlight(scene, index, on);
  };
  const clearSelection = (): void => {
    applySelection(inputState, null, setHighlight);
  };

  const snapshotDeps: SnapshotDeps = {
    rebuildVisuals: (sim: SimState) => {
      rebuildVisuals(scene, sim);
    },
    reconcileParticles: (count: number) => {
      reconcileParticleVisuals(scene, count);
    },
    clearSelection,
  };

  conn.onJoined = (slot, serializedState, paused, pausedBySlot) => {
    session.playerSlot = slot;
    inputState.paused = paused;
    session.pausedBy = pausedBySlot;
    applySnapshot(session, maneuver, inputState, deserializeState(serializedState), true, snapshotDeps);
  };

  conn.onSnapshot = (serializedState) => {
    applySnapshot(session, maneuver, inputState, deserializeState(serializedState), false, snapshotDeps);
  };

  conn.onPaused = (by) => {
    inputState.paused = true;
    session.pausedBy = by;
  };

  conn.onResumed = () => {
    inputState.paused = false;
    session.pausedBy = 0;
  };

  conn.onPauseReleased = () => {
    session.pausedBy = 0;
  };

  conn.onError = (message) => {
    console.error(`[network] ${message}`);
  };

  // The local pause flag changes only on server messages — the toggle just
  // sends a request the server is expected to accept.
  const togglePause = (): void => {
    const request = resolvePauseToggle(inputState.paused, session.playerSlot, session.pausedBy);
    if (request !== null) send(conn, { type: request });
  };

  bindGameKeys({
    getManeuverPhase: () => maneuver.phase,
    getSelectedParticle: () => inputState.selectedParticle,
    cancelBurn: () => {
      cancelPlanning(maneuver);
    },
    deselect: clearSelection,
    togglePause,
  });

  bindGameMouse(app.canvas, {
    camera: scene.camera,
    maneuver,
    inputState,
    getScreenSize,
    getState: () => session.currentState,
    getPlayerSlot: () => session.playerSlot,
    sendBurn: (entityId, dvx, dvy) => {
      send(conn, { type: 'burn', entityId, dvx, dvy });
    },
    setHighlight,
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

  // Dev-only hook for tooling/automation (e.g. driving the canvas in tests).
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__game = {
      camera: scene.camera,
      inputState,
      maneuver,
      getState: () => session.currentState,
      getPlayerSlot: () => session.playerSlot,
      getPausedBy: () => session.pausedBy,
    };
  }

  app.ticker.add(createRenderLoop({ scene, session, inputState, maneuver, hudRoot, pauseMenu, getScreenSize }));
}

void boot();
