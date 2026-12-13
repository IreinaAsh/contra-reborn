import type { GameSnapshot, PlayerInput } from '../game/types';
import type { ClientMessage, RoomStatePayload, ServerMessage } from '../shared/protocol';

export interface MultiplayerCallbacks {
  onOpen?: () => void;
  onClose?: () => void;
  onRoomState?: (room: RoomStatePayload) => void;
  onError?: (message: string) => void;
  onGameStarted?: (roomCode: string) => void;
  onSnapshot?: (snapshot: GameSnapshot) => void;
  onLatency?: (ms: number) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks = {};
  private pingTimer: number | null = null;

  public setCallbacks(cb: MultiplayerCallbacks): void {
    this.callbacks = cb;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(): Promise<void> {
    if (this.isConnected()) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const customWsUrl = (import.meta as { env?: Record<string, string | undefined> }).env
        ?.VITE_WS_URL;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = customWsUrl?.trim() || `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      let settled = false;

      ws.onopen = () => {
        settled = true;
        this.startPing();
        this.callbacks.onOpen?.();
        resolve();
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          reject(new Error('无法连接联机服务器（静态托管下请使用单人或本地双人）'));
        }
      };

      ws.onclose = () => {
        this.stopPing();
        this.callbacks.onClose?.();
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }
        if (msg.type === 'pong') {
          this.callbacks.onLatency?.(Math.max(1, Date.now() - msg.ts));
        } else if (msg.type === 'room:state') {
          this.callbacks.onRoomState?.(msg.room);
        } else if (msg.type === 'room:error') {
          this.callbacks.onError?.(msg.message);
        } else if (msg.type === 'game:started') {
          this.callbacks.onGameStarted?.(msg.roomCode);
        } else if (msg.type === 'game:snapshot') {
          this.callbacks.onSnapshot?.(msg.snapshot);
        }
      };
    });
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', ts: Date.now() });
    }, 3000);
  }

  private stopPing(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public createRoom(name: string): void {
    this.send({ type: 'room:create', name });
  }

  public joinRoom(roomCode: string, name: string): void {
    this.send({ type: 'room:join', roomCode, name });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public startGame(): void {
    this.send({ type: 'game:start' });
  }

  public restartGame(): void {
    this.send({ type: 'game:restart' });
  }

  public sendInput(input: PlayerInput): void {
    this.send({ type: 'game:input', input });
  }

  public disconnect(): void {
    this.stopPing();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }
}
