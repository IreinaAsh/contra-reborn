import React, { useState } from 'react';
import { Check, Copy, Play, Plus, Radio, Users, X } from 'lucide-react';
import { GAME_IMAGE_PATHS } from '../render/assets';
import { normalizeRoomCode, type RoomStatePayload } from '../shared/protocol';

interface OnlineLobbyModalProps {
  connected: boolean;
  connecting: boolean;
  latencyMs: number | null;
  room: RoomStatePayload | null;
  error: string | null;
  initialRoomCode: string;
  onClose: () => void;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onStartOnlineGame: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  connected,
  connecting,
  latencyMs,
  room,
  error,
  initialRoomCode,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartOnlineGame,
}) => {
  const [playerName, setPlayerName] = useState('突击队员');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = () => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${room.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeRoomCode(joinCode);
    if (clean.length === 4) {
      onJoinRoom(clean, playerName);
    }
  };

  const isHost = room ? room.yourSlot === room.hostSlot : false;
  const connectedCount = room ? room.members.filter((m) => m.connected).length : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a10]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="双人在线联机大厅"
    >
      <div className="w-full max-w-xl bg-[#111924] border border-slate-700/80 rounded-lg shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0d141e]">
          <div className="flex items-center gap-3">
            <Radio className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-2xl font-bold tracking-wider text-slate-100 m-0">
              在线联机
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono-num text-slate-400">
              {connecting
                ? '连接中...'
                : connected
                  ? latencyMs !== null
                    ? `已连接 · ${latencyMs}ms`
                    : 'WebSocket 已连接'
                  : '未连接'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭联机大厅"
              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-2.5 bg-red-950/70 border border-red-700/70 rounded text-sm text-red-200">
              {error}
            </div>
          )}

          {!room ? (
            <>
              <div>
                <label
                  htmlFor="callsign-input"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  战士代号
                </label>
                <input
                  id="callsign-input"
                  type="text"
                  maxLength={14}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="输入你的代号"
                  className="w-full px-3.5 py-2.5 bg-[#0a1018] border border-slate-700 rounded text-slate-100 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Create Room */}
                <div className="p-4 bg-[#0d141e] border border-slate-800 rounded-md flex flex-col justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-100 m-0">创建房间</h3>
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => onCreateRoom(playerName)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#dc2626] hover:bg-[#ef4444] disabled:opacity-50 text-white text-sm font-semibold rounded transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    创建房间
                  </button>
                </div>

                {/* Join Room */}
                <form
                  onSubmit={handleJoinSubmit}
                  className="p-4 bg-[#0d141e] border border-slate-800 rounded-md flex flex-col justify-between gap-3"
                >
                  <div>
                    <label
                      htmlFor="room-code-input"
                      className="block text-sm font-semibold text-slate-100 mb-1.5"
                    >
                      加入房间
                    </label>
                    <input
                      id="room-code-input"
                      type="text"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                      placeholder="输入4位房间号"
                      className="w-full px-3 py-2 bg-[#0a1018] border border-slate-700 rounded text-amber-300 font-mono-num text-base tracking-[0.25em] uppercase text-center focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={connecting || joinCode.length < 4}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-slate-100 text-sm font-semibold rounded border border-slate-600 transition-colors cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-sky-400" />
                    加入房间
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* Active Room Lobby View */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#0b111a] border border-amber-500/30 rounded-md">
                <div>
                  <span className="text-xs text-slate-400 block">房间号</span>
                  <span
                    data-testid="room-code"
                    className="font-mono-num text-3xl font-bold tracking-[0.28em] text-amber-300"
                  >
                    {room.roomCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium rounded border border-slate-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-300" />
                      复制链接
                    </>
                  )}
                </button>
              </div>

              {/* Player 1 & Player 2 Slots */}
              <div className="grid grid-cols-2 gap-4">
                {room.members.map((m) => {
                  const portrait =
                    m.slot === 1 ? GAME_IMAGE_PATHS.portraitP1 : GAME_IMAGE_PATHS.portraitP2;
                  const accent = m.slot === 1 ? 'border-red-500/60' : 'border-sky-500/60';
                  return (
                    <div
                      key={m.slot}
                      className={`p-3.5 rounded-md bg-[#0d141e] border ${
                        m.connected ? accent : 'border-slate-800'
                      } flex items-center gap-3`}
                    >
                      <img
                        src={portrait}
                        alt={`P${m.slot} 角色头像`}
                        referrerPolicy="no-referrer"
                        className={`w-12 h-12 rounded object-cover border border-slate-700 shrink-0 ${
                          m.connected ? 'opacity-100' : 'opacity-35 grayscale'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <span
                            className={
                              m.slot === 1
                                ? 'font-bold text-red-400'
                                : 'font-bold text-sky-400'
                            }
                          >
                            P{m.slot}
                          </span>
                          {m.slot === room.hostSlot && <span>· 房主</span>}
                          {m.slot === room.yourSlot && <span>· 你</span>}
                        </div>
                        <p className="text-sm font-semibold text-slate-100 truncate m-0">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-slate-400 m-0 whitespace-nowrap">
                          {m.connected ? '已就绪' : '等待加入'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Room Actions */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded border border-slate-700 transition-colors cursor-pointer"
                >
                  退出
                </button>

                {isHost ? (
                  <button
                    type="button"
                    onClick={onStartOnlineGame}
                    className="flex items-center gap-2 px-6 py-2.5 bg-[#dc2626] hover:bg-[#ef4444] text-white text-sm font-semibold rounded shadow-[0_6px_18px_rgba(220,38,38,0.4)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4" />
                    {connectedCount >= 2 ? '开始双人任务' : '开始任务'}
                  </button>
                ) : (
                  <span className="text-xs text-amber-300 font-medium">
                    等待房主开始...
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
