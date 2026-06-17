import type { SerializedSimState } from '@orbital-dominion/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Connection } from '../../src/network';
import { connect, dispatchServerMessage, send } from '../../src/network';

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

const STATE = {} as SerializedSimState;

function stub(): Connection {
  return {
    ws: {} as WebSocket,
    connected: true,
    onSnapshot: null,
    onRoomCreated: null,
    onRoomJoined: null,
    onLobbyUpdate: null,
    onGameStarted: null,
    onReconnected: null,
    onInvited: null,
    onPaused: null,
    onPauseReleased: null,
    onResumed: null,
    onError: null,
  };
}

describe('dispatchServerMessage', () => {
  it('routes room-created to onRoomCreated', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onRoomCreated = cb;
    dispatchServerMessage(conn, { type: 'room-created', code: 'WXYZ', sessionId: 'tok', ownerId: 1 });
    expect(cb).toHaveBeenCalledWith('WXYZ', 'tok', 1);
  });

  it('routes room-joined to onRoomJoined', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onRoomJoined = cb;
    dispatchServerMessage(conn, {
      type: 'room-joined',
      code: 'WXYZ',
      sessionId: 'tok',
      role: 'spectator',
      ownerId: null,
      isHost: false,
    });
    expect(cb).toHaveBeenCalledWith('WXYZ', 'tok', 'spectator', null, false);
  });

  it('routes lobby-update with the structured payload (no type field)', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onLobbyUpdate = cb;
    dispatchServerMessage(conn, { type: 'lobby-update', state: 'waiting', capacity: 2, members: [] });
    expect(cb).toHaveBeenCalledWith({ state: 'waiting', capacity: 2, members: [] });
  });

  it('routes game-started to onGameStarted', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onGameStarted = cb;
    dispatchServerMessage(conn, { type: 'game-started', state: STATE, ownerId: 1, paused: false, pausedBy: 0 });
    expect(cb).toHaveBeenCalledWith(1, STATE, false, 0);
  });

  it('routes reconnected to onReconnected', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onReconnected = cb;
    dispatchServerMessage(conn, { type: 'reconnected', state: STATE, ownerId: 2, paused: true, pausedBy: 0 });
    expect(cb).toHaveBeenCalledWith(2, STATE, true, 0);
  });

  it('routes invited to onInvited', () => {
    const conn = stub();
    const cb = vi.fn();
    conn.onInvited = cb;
    dispatchServerMessage(conn, { type: 'invited', fromName: 'Ada' });
    expect(cb).toHaveBeenCalledWith('Ada');
  });

  it('routes snapshot/paused/resumed/error to their callbacks', () => {
    const conn = stub();
    const snap = vi.fn();
    const paused = vi.fn();
    const resumed = vi.fn();
    const err = vi.fn();
    conn.onSnapshot = snap;
    conn.onPaused = paused;
    conn.onResumed = resumed;
    conn.onError = err;
    dispatchServerMessage(conn, { type: 'snapshot', state: STATE });
    dispatchServerMessage(conn, { type: 'paused', by: 1 });
    dispatchServerMessage(conn, { type: 'resumed' });
    dispatchServerMessage(conn, { type: 'error', message: 'boom' });
    expect(snap).toHaveBeenCalledWith(STATE);
    expect(paused).toHaveBeenCalledWith(1);
    expect(resumed).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalledWith('boom');
  });
});

describe('connect (WebSocket lifecycle)', () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  it('marks connected on open and routes incoming messages to callbacks', () => {
    const conn = connect('ws://localhost:4000');
    const ws = MockWebSocket.instances[0]!;
    const started = vi.fn();
    conn.onGameStarted = started;

    expect(conn.connected).toBe(false);
    ws.open();
    expect(conn.connected).toBe(true);

    ws.message({ type: 'game-started', state: STATE, ownerId: 1, paused: false, pausedBy: 0 });
    expect(started).toHaveBeenCalledWith(1, STATE, false, 0);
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

  it('stops sending after a socket error', () => {
    const conn = connect('ws://localhost:4000');
    const ws = MockWebSocket.instances[0]!;
    ws.open();
    ws.error();
    send(conn, { type: 'resume' });
    expect(ws.sent).toEqual([]);
  });
});
