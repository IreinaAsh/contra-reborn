import type { GameSnapshot, PlayerInput, PlayerSlot } from '../game/types';

export interface RoomMemberInfo {
  slot: PlayerSlot;
  name: string;
  connected: boolean;
  ready: boolean;
}

export interface RoomStatePayload {
  roomCode: string;
  hostSlot: PlayerSlot;
  status: 'lobby' | 'playing';
  members: RoomMemberInfo[];
  yourSlot: PlayerSlot;
}

export type ClientMessage =
  | { type: 'room:create'; name: string }
  | { type: 'room:join'; roomCode: string; name: string }
  | { type: 'room:leave' }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'game:start' }
  | { type: 'game:restart' }
  | { type: 'game:input'; input: PlayerInput }
  | { type: 'ping'; ts: number };

export type ServerMessage =
  | { type: 'room:state'; room: RoomStatePayload }
  | { type: 'room:error'; message: string }
  | { type: 'room:closed'; reason: string }
  | { type: 'game:started'; roomCode: string }
  | { type: 'game:snapshot'; snapshot: GameSnapshot }
  | { type: 'pong'; ts: number };

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}
