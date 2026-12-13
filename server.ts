import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { GameSimulation } from './src/game/engine';
import type { PlayerInput, PlayerSlot } from './src/game/types';
import { EMPTY_INPUT } from './src/game/types';
import {
  type ClientMessage,
  generateRoomCode,
  normalizeRoomCode,
  type RoomStatePayload,
  type ServerMessage,
} from './src/shared/protocol';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface ConnectedClient {
  ws: WebSocket;
  slot: PlayerSlot;
  name: string;
  ready: boolean;
  input: PlayerInput;
  pendingJumpEdge: boolean;
  pendingShootEdge: boolean;
  pendingSwapEdge: boolean;
  pendingMeleeEdge: boolean;
  pendingDodgeEdge: boolean;
  pendingGrappleEdge: boolean;
  pendingUseItemEdge: boolean;
}

interface GameRoom {
  code: string;
  hostSlot: PlayerSlot;
  status: 'lobby' | 'playing';
  clients: Map<PlayerSlot, ConnectedClient>;
  sim: GameSimulation | null;
  loopTimer: NodeJS.Timeout | null;
  snapshotCounter: number;
}

const rooms = new Map<string, GameRoom>();
const clientRoomMap = new Map<WebSocket, { room: GameRoom; slot: PlayerSlot }>();

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(room: GameRoom): void {
  const members = ([1, 2] as PlayerSlot[]).map((slot) => {
    const c = room.clients.get(slot);
    return {
      slot,
      name: c ? c.name : slot === 1 ? '等待 P1...' : '等待 P2 加入...',
      connected: Boolean(c),
      ready: c ? c.ready : false,
    };
  });

  for (const [slot, client] of room.clients.entries()) {
    const payload: RoomStatePayload = {
      roomCode: room.code,
      hostSlot: room.hostSlot,
      status: room.status,
      members,
      yourSlot: slot,
    };
    sendJson(client.ws, { type: 'room:state', room: payload });
  }
}

function stopRoomLoop(room: GameRoom): void {
  if (room.loopTimer) {
    clearInterval(room.loopTimer);
    room.loopTimer = null;
  }
}

function startRoomSimulation(room: GameRoom): void {
  stopRoomLoop(room);
  const p1 = room.clients.get(1);
  const p2 = room.clients.get(2);
  room.status = 'playing';
  room.sim = new GameSimulation(
    'online2p',
    p1?.name || '比尔 P1',
    p2?.name || '兰斯 P2'
  );
  room.sim.players[0].active = Boolean(p1);
  room.sim.players[0].dead = !p1;
  room.sim.players[1].active = Boolean(p2);
  room.sim.players[1].dead = !p2;
  room.snapshotCounter = 0;

  for (const client of room.clients.values()) {
    sendJson(client.ws, { type: 'game:started', roomCode: room.code });
  }
  broadcastRoomState(room);

  const FIXED_DT = 1 / 60;
  let lastTs = Date.now();

  room.loopTimer = setInterval(() => {
    if (!room.sim) return;
    const now = Date.now();
    const dt = Math.min(0.05, (now - lastTs) / 1000 || FIXED_DT);
    lastTs = now;

    const getInputForSlot = (slot: PlayerSlot): PlayerInput => {
      const c = room.clients.get(slot);
      if (!c) return EMPTY_INPUT;
      const inp: PlayerInput = {
        ...c.input,
        jumpJustPressed: c.pendingJumpEdge,
        shootJustPressed: c.pendingShootEdge,
        swapJustPressed: c.pendingSwapEdge,
        meleeJustPressed: c.pendingMeleeEdge,
        dodgeJustPressed: c.pendingDodgeEdge,
        grappleJustPressed: c.pendingGrappleEdge,
        useItemJustPressed: c.pendingUseItemEdge,
      };
      c.pendingJumpEdge = false;
      c.pendingShootEdge = false;
      c.pendingSwapEdge = false;
      c.pendingMeleeEdge = false;
      c.pendingDodgeEdge = false;
      c.pendingGrappleEdge = false;
      c.pendingUseItemEdge = false;
      return inp;
    };

    const snapshot = room.sim.step(dt, [getInputForSlot(1), getInputForSlot(2)]);
    room.snapshotCounter++;

    // Send every 2nd tick (30Hz) or immediately if events occurred
    if (room.snapshotCounter % 2 === 0 || snapshot.events.length > 0) {
      const encoded = JSON.stringify({ type: 'game:snapshot', snapshot } satisfies ServerMessage);
      for (const client of room.clients.values()) {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.send(encoded);
        }
      }
    }
  }, 16);
}

function removeClientFromRoom(ws: WebSocket): void {
  const entry = clientRoomMap.get(ws);
  if (!entry) return;
  const { room, slot } = entry;
  clientRoomMap.delete(ws);
  room.clients.delete(slot);

  if (room.clients.size === 0) {
    stopRoomLoop(room);
    rooms.delete(room.code);
    return;
  }

  // Promote remaining player to host if host left
  if (room.hostSlot === slot) {
    const remainingSlot = Array.from(room.clients.keys())[0];
    room.hostSlot = remainingSlot;
  }

  // If game running, mark disconnected player inactive
  if (room.sim) {
    const p = room.sim.players[slot - 1];
    if (p) {
      p.active = false;
      p.dead = true;
    }
  }

  broadcastRoomState(room);
}

function handleClientMessage(ws: WebSocket, raw: string): void {
  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    return;
  }

  if (msg.type === 'ping') {
    sendJson(ws, { type: 'pong', ts: msg.ts });
    return;
  }

  if (msg.type === 'room:create') {
    removeClientFromRoom(ws);
    let code = generateRoomCode();
    while (rooms.has(code)) {
      code = generateRoomCode();
    }
    const room: GameRoom = {
      code,
      hostSlot: 1,
      status: 'lobby',
      clients: new Map(),
      sim: null,
      loopTimer: null,
      snapshotCounter: 0,
    };
    const cleanName = (msg.name || '比尔 P1').trim().slice(0, 14) || '比尔 P1';
    room.clients.set(1, {
      ws,
      slot: 1,
      name: cleanName,
      ready: true,
      input: { ...EMPTY_INPUT },
      pendingJumpEdge: false,
      pendingShootEdge: false,
      pendingSwapEdge: false,
      pendingMeleeEdge: false,
      pendingDodgeEdge: false,
      pendingGrappleEdge: false,
      pendingUseItemEdge: false,
    });
    rooms.set(code, room);
    clientRoomMap.set(ws, { room, slot: 1 });
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'room:join') {
    const code = normalizeRoomCode(msg.roomCode || '');
    const room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'room:error', message: `房间 ${code || '????'} 不存在，请检查房间号。` });
      return;
    }
    const openSlot: PlayerSlot | null = !room.clients.has(1)
      ? 1
      : !room.clients.has(2)
        ? 2
        : null;
    if (!openSlot) {
      sendJson(ws, { type: 'room:error', message: `房间 ${code} 已满（2/2）。` });
      return;
    }
    removeClientFromRoom(ws);
    const defaultName = openSlot === 1 ? '比尔 P1' : '兰斯 P2';
    const cleanName = (msg.name || defaultName).trim().slice(0, 14) || defaultName;
    room.clients.set(openSlot, {
      ws,
      slot: openSlot,
      name: cleanName,
      ready: true,
      input: { ...EMPTY_INPUT },
      pendingJumpEdge: false,
      pendingShootEdge: false,
      pendingSwapEdge: false,
      pendingMeleeEdge: false,
      pendingDodgeEdge: false,
      pendingGrappleEdge: false,
      pendingUseItemEdge: false,
    });
    clientRoomMap.set(ws, { room, slot: openSlot });

    // If game is already running, let P2 hot-join immediately!
    if (room.status === 'playing' && room.sim) {
      const p = room.sim.players[openSlot - 1];
      p.active = true;
      p.name = cleanName;
      p.lives = Math.max(p.lives, 3);
      p.hp = p.maxHp;
      p.dead = false;
      p.x = Math.max(room.sim.cameraX + 120, room.sim.players[0].x - 30);
      p.y = 180;
      p.invulnTimer = 2.6;
      sendJson(ws, { type: 'game:started', roomCode: room.code });
    }
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'room:leave') {
    removeClientFromRoom(ws);
    return;
  }

  const entry = clientRoomMap.get(ws);
  if (!entry) return;
  const { room, slot } = entry;
  const client = room.clients.get(slot);
  if (!client) return;

  if (msg.type === 'room:ready') {
    client.ready = Boolean(msg.ready);
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'game:start' || msg.type === 'game:restart') {
    if (room.hostSlot !== slot) {
      sendJson(ws, { type: 'room:error', message: '仅房主可开始或重开任务。' });
      return;
    }
    startRoomSimulation(room);
    return;
  }

  if (msg.type === 'game:input' && msg.input) {
    client.input = {
      left: Boolean(msg.input.left),
      right: Boolean(msg.input.right),
      up: Boolean(msg.input.up),
      down: Boolean(msg.input.down),
      jump: Boolean(msg.input.jump),
      jumpJustPressed: false,
      shoot: Boolean(msg.input.shoot),
      shootJustPressed: false,
      swapJustPressed: false,
      melee: Boolean(msg.input.melee),
      meleeJustPressed: false,
      dodgeJustPressed: false,
      grappleJustPressed: false,
      useItemJustPressed: false,
    };
    if (msg.input.jumpJustPressed) client.pendingJumpEdge = true;
    if (msg.input.shootJustPressed) client.pendingShootEdge = true;
    if (msg.input.swapJustPressed) client.pendingSwapEdge = true;
    if (msg.input.meleeJustPressed) client.pendingMeleeEdge = true;
    if (msg.input.dodgeJustPressed) client.pendingDodgeEdge = true;
    if (msg.input.grappleJustPressed) client.pendingGrappleEdge = true;
    if (msg.input.useItemJustPressed) client.pendingUseItemEdge = true;
  }
}

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/download-project', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'contra-reborn-full-project.zip');
    res.download(zipPath, 'contra-reborn-full-project.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'Archive not found' });
      }
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      handleClientMessage(ws, data.toString());
    });
    ws.on('close', () => {
      removeClientFromRoom(ws);
    });
    ws.on('error', () => {
      removeClientFromRoom(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: !disableHmr,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Contra HD Server] Listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
