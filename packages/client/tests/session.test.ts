import { deserializeState } from '@orbital-dominion/shared';
import { describe, expect, it } from 'vitest';

import { createInputState } from '../src/input/controls';
import { beginPlanning, createManeuverState } from '../src/input/maneuver';
import type { SnapshotDeps } from '../src/session';
import { applySnapshot, createSession } from '../src/session';
import { makeSerializedState } from './fixtures';

interface DepsLog {
  deps: SnapshotDeps;
  rebuilds: number;
  reconciles: number[];
  selectionClears: number;
}

function makeDeps(): DepsLog {
  const log: DepsLog = {
    rebuilds: 0,
    reconciles: [],
    selectionClears: 0,
    deps: {
      rebuildVisuals: () => {
        log.rebuilds++;
      },
      reconcileParticles: (count) => {
        log.reconciles.push(count);
      },
      clearSelection: () => {
        log.selectionClears++;
      },
    },
  };
  return log;
}

describe('applySnapshot', () => {
  it('rebuilds visuals and creates interpolation on the initial snapshot', () => {
    const session = createSession();
    const log = makeDeps();
    applySnapshot(
      session,
      createManeuverState(),
      createInputState(),
      deserializeState(makeSerializedState(2)),
      true,
      log.deps,
    );

    expect(log.rebuilds).toBe(1);
    expect(session.interp).not.toBeNull();
    expect(session.interp!.prev).toBeNull();
    expect(session.predCtx).not.toBeNull();
    expect(log.reconciles).toEqual([2]);
    expect(session.currentState).not.toBeNull();
  });

  it('pushes subsequent snapshots into the interpolation buffer without rebuilding', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(2)), true, log.deps);
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), false, log.deps);

    expect(log.rebuilds).toBe(1);
    expect(session.interp!.prev).not.toBeNull();
    expect(log.reconciles).toEqual([2, 3]);
  });

  it('rebuilds even on a non-initial snapshot if interpolation is missing', () => {
    const session = createSession();
    const log = makeDeps();
    applySnapshot(
      session,
      createManeuverState(),
      createInputState(),
      deserializeState(makeSerializedState(1)),
      false,
      log.deps,
    );
    expect(log.rebuilds).toBe(1);
  });

  it('cancels burn planning when the planned unit dies', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), true, log.deps);

    beginPlanning(maneuver, 2, 0, 0);
    const next = makeSerializedState(3);
    next.particles.active[2] = 0;
    applySnapshot(session, maneuver, inputState, deserializeState(next), false, log.deps);

    expect(maneuver.phase).toBe('idle');
  });

  it('cancels burn planning when the planned index falls out of range', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), true, log.deps);

    beginPlanning(maneuver, 2, 0, 0);
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(1)), false, log.deps);

    expect(maneuver.phase).toBe('idle');
  });

  it('keeps an in-range, alive planning drag running', () => {
    const session = createSession();
    const log = makeDeps();
    const maneuver = createManeuverState();
    const inputState = createInputState();
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), true, log.deps);

    beginPlanning(maneuver, 1, 0, 0);
    applySnapshot(session, maneuver, inputState, deserializeState(makeSerializedState(3)), false, log.deps);

    expect(maneuver.phase).toBe('planning');
  });

  it('clears a selection that fell out of range', () => {
    const session = createSession();
    const log = makeDeps();
    const inputState = createInputState();
    inputState.selectedParticle = 5;
    applySnapshot(session, createManeuverState(), inputState, deserializeState(makeSerializedState(2)), true, log.deps);

    expect(log.selectionClears).toBe(1);
  });

  it('keeps an in-range selection', () => {
    const session = createSession();
    const log = makeDeps();
    const inputState = createInputState();
    inputState.selectedParticle = 1;
    applySnapshot(session, createManeuverState(), inputState, deserializeState(makeSerializedState(2)), true, log.deps);

    expect(log.selectionClears).toBe(0);
  });

  it('stamps lastSnapshotTime', () => {
    const session = createSession();
    session.lastSnapshotTime = -1;
    const log = makeDeps();
    applySnapshot(
      session,
      createManeuverState(),
      createInputState(),
      deserializeState(makeSerializedState(1)),
      true,
      log.deps,
    );
    expect(session.lastSnapshotTime).toBeGreaterThanOrEqual(0);
  });
});
