import type { ClientMessage, SerializedSimState, ServerMessage } from '@orbital-dominion/shared';

export interface Connection {
  ws: WebSocket;
  onSnapshot: ((state: SerializedSimState) => void) | null;
  onJoined: ((playerSlot: number, state: SerializedSimState, paused: boolean, pausedBy: number) => void) | null;
  onPaused: ((by: number) => void) | null;
  onPauseReleased: (() => void) | null;
  onResumed: (() => void) | null;
  onError: ((message: string) => void) | null;
  connected: boolean;
}

export function connect(url: string): Connection {
  const conn: Connection = {
    ws: new WebSocket(url),
    onSnapshot: null,
    onJoined: null,
    onPaused: null,
    onPauseReleased: null,
    onResumed: null,
    onError: null,
    connected: false,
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
    const msg = JSON.parse(event.data as string) as ServerMessage;
    switch (msg.type) {
      case 'snapshot':
        conn.onSnapshot?.(msg.state);
        break;
      case 'joined':
        conn.onJoined?.(msg.playerSlot, msg.state, msg.paused, msg.pausedBy);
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
  };

  return conn;
}

export function send(conn: Connection, msg: ClientMessage): void {
  if (conn.connected) {
    conn.ws.send(JSON.stringify(msg));
  }
}
