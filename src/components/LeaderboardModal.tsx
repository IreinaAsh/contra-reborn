import React, { useMemo, useState } from 'react';
import { Clock, Flame, ShieldAlert, Trophy, X } from 'lucide-react';
import { formatStageTimer, type LeaderboardData } from '../game/leaderboard';
import { STAGE_SUMMARIES } from '../game/stages';
import type { StageId } from '../game/types';

interface LeaderboardModalProps {
  data: LeaderboardData;
  onClose: () => void;
}

type LeaderboardTab = 'cells' | 'clear';

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ data, onClose }) => {
  const [tab, setTab] = useState<LeaderboardTab>('cells');
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');

  const filteredClears = useMemo(() => {
    if (stageFilter === 'all') return data.clearRecords;
    return data.clearRecords.filter((r) => r.stageId === stageFilter);
  }, [data.clearRecords, stageFilter]);

  const rankBadgeStyle = (rank: number) => {
    if (rank === 1) return 'bg-amber-400/20 border-amber-300 text-amber-200';
    if (rank === 2) return 'bg-slate-300/20 border-slate-300 text-slate-100';
    if (rank === 3) return 'bg-orange-500/20 border-orange-400 text-orange-200';
    return 'bg-[#0b121c] border-slate-700/80 text-slate-400';
  };

  return (
    <div
      data-testid="leaderboard-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050910]/85 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="标准模式排行榜"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#0e1520] border border-slate-700/90 rounded-lg shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#121c2a] border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-wider text-white m-0">
                排行榜
              </h2>
              <p className="text-[11px] text-amber-200/85 m-0 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                仅统计标准模式（非无限生命）
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-leaderboard-btn"
            aria-label="关闭排行榜"
            onClick={onClose}
            className="w-8 h-8 rounded border border-slate-700 bg-[#0b111a] hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3.5 pb-2.5 bg-[#0b111b] border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="leaderboard-tab-cells"
              onClick={() => setTab('cells')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                tab === 'cells'
                  ? 'bg-cyan-950/85 border-cyan-400 text-cyan-100'
                  : 'bg-[#101824] border-slate-700/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Flame className="w-4 h-4 text-cyan-300" />
              细胞榜 ({data.cellRecords.length})
            </button>
            <button
              type="button"
              data-testid="leaderboard-tab-clear"
              onClick={() => setTab('clear')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                tab === 'clear'
                  ? 'bg-amber-950/85 border-amber-400 text-amber-100'
                  : 'bg-[#101824] border-slate-700/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Clock className="w-4 h-4 text-amber-300" />
              通关榜 ({data.clearRecords.length})
            </button>
          </div>

          {tab === 'clear' && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                  stageFilter === 'all'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-[#0f1724] border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                全部
              </button>
              {STAGE_SUMMARIES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStageFilter(st.id)}
                  className={`px-1.5 py-1 rounded text-[11px] font-mono-num font-bold border cursor-pointer transition-colors ${
                    stageFilter === st.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#0f1724] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  S{st.id}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'cells' ? (
            data.cellRecords.length === 0 ? (
              <div
                data-testid="leaderboard-empty-cells"
                className="py-12 text-center border border-dashed border-slate-700/80 rounded-md bg-[#0a1019]"
              >
                <p className="text-sm font-semibold text-slate-200 m-0">
                  暂无细胞纪录
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.cellRecords.map((entry, index) => {
                  const rank = index + 1;
                  return (
                    <div
                      key={entry.id}
                      data-testid={`cell-rank-row-${rank}`}
                      className="grid grid-cols-[44px_1fr_auto] sm:grid-cols-[48px_110px_1fr_110px_90px] items-center gap-2.5 px-3 py-2.5 rounded-md bg-[#111b29] border border-slate-800/90"
                    >
                      <span
                        className={`inline-flex items-center justify-center h-7 rounded border font-mono-num text-xs font-extrabold ${rankBadgeStyle(
                          rank
                        )}`}
                      >
                        #{rank}
                      </span>

                      <div className="min-w-0">
                        <div className="text-xs font-bold text-amber-300 truncate">
                          {entry.stageShortName}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {entry.outcome === 'victory' ? '通关' : '撤离'} · {entry.weaponName}
                        </div>
                      </div>

                      <div className="hidden sm:flex items-center gap-3 text-xs text-slate-300 font-mono-num">
                        <span>战绩 {entry.score.toLocaleString()}</span>
                        <span className="text-slate-500">|</span>
                        <span>击杀 {entry.kills}</span>
                        <span className="text-slate-500">|</span>
                        <span>{formatStageTimer(entry.clearTimeSec)}</span>
                      </div>

                      <div className="text-right font-mono-num">
                        <span className="text-base font-extrabold text-cyan-300">
                          ◈ {entry.cells.toLocaleString()}
                        </span>
                      </div>

                      <div className="hidden sm:block text-right text-[11px] font-mono-num text-slate-400">
                        第{entry.runNumber}轮
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredClears.length === 0 ? (
            <div
              data-testid="leaderboard-empty-clear"
              className="py-12 text-center border border-dashed border-slate-700/80 rounded-md bg-[#0a1019]"
            >
              <p className="text-sm font-semibold text-slate-200 m-0">
                {stageFilter === 'all' ? '暂无通关纪录' : `第 ${stageFilter} 关暂无通关纪录`}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredClears.map((entry, index) => {
                const rank = index + 1;
                return (
                  <div
                    key={entry.id}
                    data-testid={`clear-rank-row-${rank}`}
                    className="grid grid-cols-[44px_1fr_auto] sm:grid-cols-[48px_110px_1fr_110px_96px] items-center gap-2.5 px-3 py-2.5 rounded-md bg-[#111b29] border border-slate-800/90"
                  >
                    <span
                      className={`inline-flex items-center justify-center h-7 rounded border font-mono-num text-xs font-extrabold ${rankBadgeStyle(
                        rank
                      )}`}
                    >
                      #{rank}
                    </span>

                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-300 truncate">
                        {entry.stageShortName}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {entry.difficultyTier}BC · {entry.weaponName}
                      </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-3 text-xs text-slate-300 font-mono-num">
                      <span>◈ {entry.cells.toLocaleString()}</span>
                      <span className="text-slate-500">|</span>
                      <span>战绩 {entry.score.toLocaleString()}</span>
                      <span className="text-slate-500">|</span>
                      <span>击杀 {entry.kills}</span>
                    </div>

                    <div className="text-right font-mono-num">
                      <span className="text-base font-extrabold text-amber-300">
                        {formatStageTimer(entry.clearTimeSec)}
                      </span>
                    </div>

                    <div className="hidden sm:block text-right text-[11px] font-mono-num text-slate-400">
                      第{entry.runNumber}轮
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
