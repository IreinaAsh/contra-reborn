import React from 'react';
import {
  ArrowRight,
  Crown,
  Hammer,
  Home,
  Infinity as InfinityIcon,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { formatStageTimer } from '../game/leaderboard';
import { ALL_MATERIAL_TYPES, BOSS_WEAPON_REWARDS, MATERIAL_META } from '../game/metaProgression';
import type { RunLoot, StageId } from '../game/types';

export interface RunSummary {
  outcome: 'paused' | 'victory' | 'gameover';
  stageId: StageId;
  stageName: string;
  hasNextStage: boolean;
  score: number;
  bestScore: number;
  totalKills: number;
  clearTimeSec: number;
  zoneName: string;
  maxWeaponLevel: number;
  runLoot: RunLoot;
  bonusCells: number;
  difficultyTier: number;
  runNumber: number;
  usedInfiniteLives?: boolean;
  usedUnlockAll?: boolean;
  recordedToLeaderboard?: boolean;
  hardMode?: boolean;
}

interface StatusModalProps {
  summary: RunSummary;
  infiniteLives?: boolean;
  onToggleInfiniteLives?: () => void;
  onResume?: () => void;
  onNextStage?: () => void;
  onOpenForge?: () => void;
  onOpenLeaderboard?: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  summary,
  infiniteLives,
  onToggleInfiniteLives,
  onResume,
  onNextStage,
  onOpenForge,
  onOpenLeaderboard,
  onRestart,
  onBackToTitle,
}) => {
  const isPause = summary.outcome === 'paused';
  const isVictory = summary.outcome === 'victory';

  const timeStr = formatStageTimer(summary.clearTimeSec);
  const totalCellsGained = summary.runLoot.cells + summary.bonusCells;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a10]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isPause ? '任务暂停' : isVictory ? '任务胜利' : '任务失败'}
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#111924] border border-slate-700/90 rounded-lg shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        <div
          className={`px-5 py-3.5 sm:px-6 sm:py-5 border-b border-slate-800 ${
            isVictory
              ? 'bg-[#1a2717]'
              : isPause
                ? 'bg-[#0e1622]'
                : 'bg-[#261114]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isVictory && <Trophy className="w-6 h-6 text-amber-400" />}
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-white m-0">
              {isPause
                ? '已暂停'
                : isVictory
                  ? summary.hasNextStage
                    ? `第 ${summary.stageId} 关通关`
                    : '全关卡通关'
                  : '任务失败'}
            </h2>
          </div>
          <p className="text-xs text-slate-300 mt-1 mb-0">
            {summary.stageName}
            {summary.hardMode ? ' · 困难模式' : ''} · 第 {summary.runNumber} 轮 ·{' '}
            {summary.difficultyTier}BC · {summary.zoneName}
          </p>
        </div>

        <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
          {/* 3 Tabular-Nums Stat Tiles */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-[#0a1018] border border-slate-800 rounded text-center">
              <span className="block text-[11px] text-slate-400">总战绩</span>
              <span className="font-mono-num text-xl font-bold text-amber-300">
                {Math.round(summary.score).toLocaleString()}
              </span>
            </div>
            <div className="p-3 bg-[#0a1018] border border-slate-800 rounded text-center">
              <span className="block text-[11px] text-slate-400">
                {isVictory ? '通关用时' : '本局用时'}
              </span>
              <span
                data-testid="summary-clear-time"
                className="font-mono-num text-xl font-bold text-slate-100"
              >
                {timeStr}
              </span>
            </div>
            <div className="p-3 bg-[#0a1018] border border-slate-800 rounded text-center">
              <span className="block text-[11px] text-slate-400">击破敌军</span>
              <span className="font-mono-num text-xl font-bold text-sky-300">
                {summary.totalKills}
              </span>
            </div>
          </div>

          {/* Banked Roguelite Harvest Summary */}
          {!isPause && (
            <div className="p-3.5 bg-[#0a121d] border border-cyan-500/35 rounded space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-cyan-300">本局战利品</span>
                <span className="font-mono-num text-base font-extrabold text-cyan-200">
                  ◈ +{totalCellsGained}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                {ALL_MATERIAL_TYPES.map((k) => {
                  const baseQty = summary.runLoot.materials[k] ?? 0;
                  const bonusQty = isVictory
                    ? k === 'boss_core'
                      ? 2
                      : k === 'xeno' || k === 'quantum'
                        ? 1
                        : 0
                    : 0;
                  const qty = baseQty + bonusQty;
                  return (
                    <span key={k} className="font-mono-num">
                      <span style={{ color: MATERIAL_META[k].color }}>
                        {MATERIAL_META[k].short}
                      </span>{' '}
                      +{qty}
                    </span>
                  );
                })}
              </div>
              <div
                data-testid="leaderboard-eligibility-note"
                className={`pt-1 border-t border-slate-800/80 text-[11px] font-medium ${
                  summary.usedInfiniteLives || summary.usedUnlockAll
                    ? 'text-slate-400'
                    : 'text-amber-300'
                }`}
              >
                {summary.usedInfiniteLives && summary.usedUnlockAll
                  ? '无限生命 / 武备全解锁不计入排行榜'
                  : summary.usedInfiniteLives
                    ? '无限生命模式不计入排行榜'
                    : summary.usedUnlockAll
                      ? '武备全解锁不计入排行榜'
                      : summary.recordedToLeaderboard
                        ? '✓ 已计入排行榜'
                        : '标准模式'}
              </div>
            </div>
          )}

          {/* Boss Special Weapon Permanent Unlock Callout */}
          {isVictory && BOSS_WEAPON_REWARDS[summary.stageId] && (() => {
            const reward = BOSS_WEAPON_REWARDS[summary.stageId];
            return (
              <div
                data-testid="boss-weapon-unlock-banner"
                className="p-3.5 bg-[#191224] border border-amber-400/60 rounded space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                    解锁 BOSS 武器
                  </span>
                  <span className="text-[11px] font-semibold text-slate-300">
                    {reward.kind === 'melee' ? '近战' : '远程'}
                  </span>
                </div>
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  <span className="font-display font-extrabold" style={{ color: reward.accentColor }}>
                    [{reward.code}]
                  </span>
                  <span>{reward.name}</span>
                </div>
                <p className="text-[11px] text-slate-300 m-0 leading-snug">{reward.trait}</p>
              </div>
            );
          })()}

          <div className="flex flex-col gap-2.5">
            {isPause && onResume && (
              <button
                type="button"
                onClick={onResume}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-[#dc2626] hover:bg-[#ef4444] text-white font-semibold rounded transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                继续 (Esc)
              </button>
            )}

            {isPause && onToggleInfiniteLives && infiniteLives !== undefined && (
              <button
                type="button"
                data-testid="pause-toggle-infinite-lives"
                aria-pressed={infiniteLives}
                onClick={onToggleInfiniteLives}
                className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold rounded border transition-colors cursor-pointer ${
                  infiniteLives
                    ? 'bg-emerald-950/85 hover:bg-emerald-900 border-emerald-400/80 text-emerald-100'
                    : 'bg-[#0e1724] hover:bg-[#172437] border-slate-700 text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  <InfinityIcon
                    className={`w-4 h-4 ${infiniteLives ? 'text-emerald-300' : 'text-slate-400'}`}
                  />
                  无限生命
                </span>
                <span className="font-mono-num text-xs">
                  {infiniteLives ? '开' : '关'}
                </span>
              </button>
            )}

            {isVictory && summary.hasNextStage && onNextStage && (
              <button
                type="button"
                data-testid="next-stage-btn"
                onClick={onNextStage}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded border border-emerald-300/60 transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                下一关（第 {summary.stageId + 1} 关）
              </button>
            )}

            {!isPause && onOpenForge && (
              <button
                type="button"
                data-testid="postrun-forge-btn"
                onClick={onOpenForge}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-cyan-700 hover:bg-cyan-600 text-white font-semibold rounded border border-cyan-400/50 transition-colors cursor-pointer"
              >
                <Hammer className="w-4 h-4" />
                合成工坊
              </button>
            )}

            {!isPause && onOpenLeaderboard && (
              <button
                type="button"
                data-testid="postrun-leaderboard-btn"
                onClick={onOpenLeaderboard}
                className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-[#152030] hover:bg-[#1d2d42] text-amber-200 font-semibold text-sm rounded border border-amber-400/45 transition-colors cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                排行榜
              </button>
            )}

            <button
              type="button"
              data-start={!isPause ? 'true' : undefined}
              onClick={onRestart}
              className={`w-full flex items-center justify-center gap-2 px-5 py-3 font-semibold rounded transition-colors cursor-pointer ${
                isPause || (isVictory && summary.hasNextStage)
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600'
                  : 'bg-[#dc2626] hover:bg-[#ef4444] text-white'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              {isVictory ? '重玩本关' : '重新开始'}
            </button>

            <button
              type="button"
              onClick={onBackToTitle}
              className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0c121b] hover:bg-slate-800 text-slate-300 hover:text-white text-sm font-medium rounded border border-slate-800 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              返回主菜单
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
