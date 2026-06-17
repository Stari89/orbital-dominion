import type { ClientMessage, RoomMemberView, SerializedSimState, ServerMessage } from '@orbital-dominion/shared';

export interface Connection {
  ws: WebSocket;
  connected: boolean;
  onSnapshot: ((state: SerializedSimState) => void) | null;
  onRoomCreated: ((code: string, sessionId: string, ownerId: number) => void) | null;
  onRoomJoined:
    | ((code: string, sessionId: string, role: 'player' | 'spectator', ownerId: number | null, isHost: boolean) => void)
    | null;
  onLobbyUpdate: ((msg: { state: 'waiting' | 'playing'; capacity: number; members: RoomMemberView[] }) => void) | null;
  onGameStarted:
    | ((ownerId: number | null, state: SerializedSimState, paused: boolean, pausedBy: number) => void)
    | null;
  onReconnected:
    | ((ownerId: number | null, state: SerializedSimState, paused: boolean, pausedBy: number) => void)
    | null;
  onInvited: ((fromName: string) => void) | null;
  onPaused: ((by: number) => void) | null;
  onPauseReleased: (() => void) | null;
  onResumed: (() => void) | null;
  onError: ((message: string) => void) | null;
}

/** Pure routing of a server message to the connection's callbacks. */
export function dispatchServerMessage(conn: Connection, msg: ServerMessage): void {
  switch (msg.type) {
    case 'snapshot':
      conn.onSnapshot?.(msg.state);
      break;
    case 'room-created':
      conn.onRoomCreated?.(msg.code, msg.sessionId, msg.ownerId);
      break;
    case 'room-joined':
      conn.onRoomJoined?.(msg.code, msg.sessionId, msg.role, msg.ownerId, msg.isHost);
      break;
    case 'lobby-update':
      conn.onLobbyUpdate?.({ state: msg.state, capacity: msg.capacity, members: msg.members });
      break;
    case 'game-started':
      conn.onGameStarted?.(msg.ownerId, msg.state, msg.paused, msg.pausedBy);
      break;
    case 'reconnected':
      conn.onReconnected?.(msg.ownerId, msg.state, msg.paused, msg.pausedBy);
      break;
    case 'invited':
      conn.onInvited?.(msg.fromName);
      break;
    case 'paused':
      conn.onPaused?.(msg.by);
      break;
    case 'pause-released':
      conn.onPauseReleased?.();
      break;
    case 'resumed':
      conn.onResumed?.();
      break;
    case 'error':
      conn.onError?.(msg.message);
      break;
  }
}

export function connect(url: string): Connection {
  const conn: Connection = {
    ws: new WebSocket(url),
    connected: false,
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

  conn.ws.onopen = () => {
    conn.connected = true;
  };
  conn.ws.onclose = () => {
    conn.connected = false;
  };
  conn.ws.onerror = () => {
    conn.connected = false;
  };
  conn.ws.onmessage = (event) => {
    dispatchServerMessage(conn, JSON.parse(event.data as string) as ServerMessage);
  };

  return conn;
}

export function send(conn: Connection, msg: ClientMessage): void {
  if (conn.connected) {
    conn.ws.send(JSON.stringify(msg));
  }
}
