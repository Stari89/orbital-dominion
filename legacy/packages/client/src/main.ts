import { COLORS } from '@orbital-dominion/render';
import type { SerializedSimState, SimState } from '@orbital-dominion/shared';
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
import type { LobbyState } from './lobby/lobby-state';
import { initialLobbyState, lobbyReducer } from './lobby/lobby-state';
import { createLobbyView } from './lobby/lobby-view';
import { clearSession, loadSession, saveSession } from './lobby/session-store';
import { createRenderLoop } from './loop';
import type { Connection } from './network';
import { connect, send } from './network';
import { createScene, rebuildVisuals, reconcileParticleVisuals, setSelectionHighlight } from './scene';
import type { SnapshotDeps } from './session';
import { applySnapshot, createSession } from './session';
import { createHud, createPauseMenu } from './ui';

/** Initialize the Pixi game once a match has started (or been rejoined). */
async function initGame(
  conn: Connection,
  ownerId: number | null,
  initialState: SerializedSimState,
  paused: boolean,
  pausedBy: number,
): Promise<void> {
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

  // Seed the initial game state from the start/reconnect payload.
  session.playerSlot = ownerId ?? 0;
  inputState.paused = paused;
  session.pausedBy = pausedBy;
  applySnapshot(session, maneuver, inputState, deserializeState(initialState), true, snapshotDeps);

  // TODO: snapshots arriving during the `await app.init` above are dropped until
  // this handler is registered; the next 10Hz tick recovers. Fine for v1.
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
      clearSession();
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

/** Lobby-first boot: show the lobby, start the game when a match begins. */
function boot(): void {
  const conn = connect('ws://localhost:4000');
  let lobby = initialLobbyState();
  let gameStarted = false;

  const view = createLobbyView({
    onCreate: (name) => {
      send(conn, { type: 'create', name });
    },
    onJoin: (code, name) => {
      send(conn, { type: 'join', code, name });
    },
    onSetRole: (role) => {
      send(conn, { type: 'set-role', role });
    },
    onSetFaction: (faction) => {
      send(conn, { type: 'set-faction', faction });
    },
    onStart: () => {
      send(conn, { type: 'start' });
    },
    onInvite: (targetIndex) => {
      send(conn, { type: 'invite-spectator', targetIndex });
    },
    onAcceptInvite: () => {
      send(conn, { type: 'accept-invite' });
    },
  });
  document.body.append(view.root, view.overlay);

  const apply = (next: LobbyState): void => {
    lobby = next;
    view.render(lobby);
  };

  // Paint the initial menu immediately — a first-time visitor (no saved session)
  // never receives a server event to trigger the first render otherwise.
  view.render(lobby);

  const saved = loadSession();
  // Set only while an auto-reconnect attempt is outstanding, so a server error
  // caused by that attempt clears the stale session — but an unrelated error
  // (e.g. a bad join code typed on the menu) does NOT wipe a valid session.
  let reconnecting = false;

  conn.onRoomCreated = (code, sessionId, ownerId) => {
    reconnecting = false;
    saveSession({ code, sessionId });
    apply(lobbyReducer(lobby, { type: 'room-created', code, sessionId, ownerId }));
  };
  conn.onRoomJoined = (code, sessionId, role, ownerId, isHost) => {
    reconnecting = false;
    saveSession({ code, sessionId });
    apply(lobbyReducer(lobby, { type: 'room-joined', code, sessionId, role, ownerId, isHost }));
  };
  conn.onLobbyUpdate = (msg) => {
    apply(lobbyReducer(lobby, { type: 'lobby-update', ...msg }));
  };
  conn.onInvited = (fromName) => {
    apply(lobbyReducer(lobby, { type: 'invited', fromName }));
    if (confirm(`${fromName} invites you to take over a slot. Accept?`)) send(conn, { type: 'accept-invite' });
  };
  conn.onError = (message) => {
    // Only a failed auto-reconnect should drop the stored session.
    if (reconnecting) {
      reconnecting = false;
      clearSession();
    }
    apply(lobbyReducer(lobby, { type: 'error', message }));
  };

  // Enter (and lazily initialize) the game. A reconnect after a fresh page load
  // initializes the game; a reconnect within the same page just refreshes state.
  const enterGame = (ownerId: number | null, state: SerializedSimState, paused: boolean, pausedBy: number): void => {
    if (gameStarted) return;
    gameStarted = true;
    void initGame(conn, ownerId, state, paused, pausedBy);
  };
  conn.onGameStarted = (ownerId, state, paused, pausedBy) => {
    apply(lobbyReducer(lobby, { type: 'game-started', state, ownerId, paused, pausedBy }));
    enterGame(ownerId, state, paused, pausedBy);
  };
  conn.onReconnected = (ownerId, state, paused, pausedBy) => {
    reconnecting = false;
    apply(lobbyReducer(lobby, { type: 'reconnected', state, ownerId, paused, pausedBy }));
    enterGame(ownerId, state, paused, pausedBy);
  };

  // Auto-reconnect on reload if we have a stored session (this tab's, via sessionStorage).
  conn.ws.addEventListener('open', () => {
    if (saved) {
      reconnecting = true;
      send(conn, { type: 'reconnect', code: saved.code, sessionId: saved.sessionId });
    }
  });
}

boot();
