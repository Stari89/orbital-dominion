import type { SerializedSimState } from '@orbital-dominion/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { connect, send } from '../../src/network';

class MockWebSocket {
  static instances: MockWebSocket[] = [];

  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  open(): void {
    this.onopen?.();
  }

  close(): void {
    this.onclose?.();
  }

  error(): void {
    this.onerror?.();
  }

  message(data: unknown): void {
    this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent<string>);
  }
}

const sampleState: SerializedSimState = {
  bodies: {
    count: 1,
    id: [0],
    mass: [1],
    x: [0],
    y: [0],
    vx: [0],
    vy: [0],
  },
  particles: {
    count: 1,
    maxCount: 1,
    id: [100],
    x: [10],
    y: [20],
    vx: [0],
    vy: [0],
    fuel: [50],
    maxFuel: [50],
    active: [1],
  },
  owner: [1],
  unitType: [1],
  hp: [100],
  maxHp: [100],
  energy: [50],
  maxEnergy: [50],
  time: 12,
  tick: 120,
  players: [{ id: 1, faction: 0, minerals: 500, drift: 100, alive: true }],
};

describe('network connection', () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  it('connects and dispatches joined/snapshot lifecycle messages', () => {
    const conn = connect('ws://localhost:4000');
    const ws = MockWebSocket.instances[0]!;
    const joined = vi.fn();
    const snapshot = vi.fn();
    const paused = vi.fn();
    const resumed = vi.fn();

    conn.onJoined = joined;
    conn.onSnapshot = snapshot;
    conn.onPaused = paused;
    conn.onResumed = resumed;

    expect(conn.connected).toBe(false);

    ws.open();
    expect(conn.connected).toBe(true);

    ws.message({ type: 'joined', playerId: 'player1', playerSlot: 1, state: sampleState, paused: false, pausedBy: 0 });
    ws.message({ type: 'snapshot', state: sampleState });
    ws.message({ type: 'paused', by: 1 });
    ws.message({ type: 'resumed' });

    expect(joined).toHaveBeenCalledWith(1, sampleState, false, 0);
    expect(snapshot).toHaveBeenCalledWith(sampleState);
    expect(paused).toHaveBeenCalledWith(1);
    expect(resumed).toHaveBeenCalledTimes(1);
  });

  it('dispatches pause ownership through paused, pause-released, and joined', () => {
    const conn = connect('ws://localhost:4000');
    const ws = MockWebSocket.instances[0]!;
    const joined = vi.fn();
    const paused = vi.fn();
    const released = vi.fn();

    conn.onJoined = joined;
    conn.onPaused = paused;
    conn.onPauseReleased = released;

    ws.open();
    ws.message({ type: 'joined', playerId: 'spectator', playerSlot: 0, state: sampleState, paused: true, pausedBy: 2 });
    ws.message({ type: 'paused', by: 2 });
    ws.message({ type: 'pause-released' });

    expect(joined).toHaveBeenCalledWith(0, sampleState, true, 2);
    expect(paused).toHaveBeenCalledWith(2);
    expect(released).toHaveBeenCalledTimes(1);
  });

  it('sends messages only while the socket is open', () => {
    const conn = connect('ws://localhost:4000');
    const ws = MockWebSocket.instances[0]!;

    send(conn, { type: 'pause' });
    expect(ws.sent).toEqual([]);

    ws.open();
    send(conn, { type: 'resume' });
    ws.close();
    send(conn, { type: 'pause' });

    expect(ws.sent).toEqual([JSON.stringify({ type: 'resume' })]);
  });

  it('surfaces server error messages and stops sending after socket errors', () => {
    const conn = connect('ws://localhost:4000');
    const ws = MockWebSocket.instances[0]!;
    const onError = vi.fn();

    conn.onError = onError;

    ws.open();
    ws.message({ type: 'error', message: 'Invalid message' });
    ws.error();
    send(conn, { type: 'resume' });

    expect(onError).toHaveBeenCalledWith('Invalid message');
    expect(ws.sent).toEqual([]);
  });
});
