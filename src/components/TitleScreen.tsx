import React, { useRef } from 'react';
import {
  Crosshair,
  Flame,
  Hammer,
  Infinity as InfinityIcon,
  Trophy,
  Unlock,
  Users,
  Wifi,
} from 'lucide-react';
import { MAX_EQUIPPED_RELICS } from '../game/metaProgression';
import {
  getBossWeakness,
  getStageConfig,
  getStageEnemyDifficulty,
  getStageHardModeImmunity,
  isBossWeaknessWeapon,
  STAGE_SUMMARIES,
} from '../game/stages';
import type { MetaSaveData, StageId } from '../game/types';
import { MELEE_WEAPON_DEFS, WEAPON_DEFS } from '../game/weapons';
import { GAME_IMAGE_PATHS } from '../render/assets';
import { TitleMechaCanvas } from './TitleMechaCanvas';

interface TitleScreenProps {
  bestScore: number;
  metaSave: MetaSaveData;
  selectedStage: StageId;
  onSelectStage: (stage: StageId) => void;
  infiniteLives: boolean;
  onToggleInfiniteLives: () => void;
  hardMode: boolean;
  onToggleHardMode: () => void;
  unlockAllArsenal: boolean;
  onToggleUnlockAll: () => void;
  onStartSolo: () => void;
  onStartLocal2P: () => void;
  onOpenOnlineLobby: () => void;
  onOpenForge: () => void;
  onOpenLeaderboard: () => void;
  paused?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestScore,
  metaSave,
  selectedStage,
  onSelectStage,
  infiniteLives,
  onToggleInfiniteLives,
  hardMode,
  onToggleHardMode,
  unlockAllArsenal,
  onToggleUnlockAll,
  onStartSolo,
  onStartLocal2P,
  onOpenOnlineLobby,
  onOpenForge,
  onOpenLeaderboard,
  paused = false,
}) => {
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  const primaryDef = WEAPON_DEFS[metaSave.equippedPrimary];
  const meleeDef = MELEE_WEAPON_DEFS[metaSave.equippedMelee];
  const stageSummary = STAGE_SUMMARIES[selectedStage - 1];
  const stageDiff = getStageEnemyDifficulty(selectedStage);
  const stageCfg = getStageConfig(selectedStage);
  const bossKind = stageCfg.bossSpec.kind;
  const weakness = getBossWeakness(bossKind);
  const stageHardImmunity = getStageHardModeImmunity(selectedStage);
  const hasCounter =
    !hardMode &&
    (isBossWeaknessWeapon(bossKind, metaSave.equippedPrimary) ||
      isBossWeaknessWeapon(bossKind, metaSave.equippedSecondary) ||
      isBossWeaknessWeapon(bossKind, metaSave.equippedMelee));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070b11]">
      {/* Hardcore Sci-Fi Mecha Iron-Jungle Key Art Backdrop (subtle GPU parallax) */}
      <img
        ref={bgImgRef}
        src={GAME_IMAGE_PATHS.titleKeyArt}
        alt="魂斗罗重生机甲战区背景"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right select-none pointer-events-none will-change-transform"
        style={{ transform: 'scale(1.035)' }}
      />

      {/* Measured left-third contrast scrim keeping the armored mecha razor-sharp on the right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(96deg, rgba(6,10,16,0.95) 0%, rgba(6,10,16,0.84) 37%, rgba(6,10,16,0.28) 62%, rgba(6,10,16,0.06) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
        style={{
          background: 'linear-gradient(to top, rgba(5,8,13,0.94), rgba(5,8,13,0))',
        }}
      />

      {/* Live 60fps Dynamic Particles + Mecha Searchlight, Visor/Reactor Pulse & Gyro Reticle */}
      <TitleMechaCanvas bgImgRef={bgImgRef} paused={paused} />

      {/* Subtle Industrial Steel Viewfinder Corner Brackets */}
      <div className="absolute inset-4 md:inset-6 pointer-events-none z-10" aria-hidden="true">
        <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-cyan-400/40" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-amber-400/45" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-amber-400/35" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-cyan-400/40" />
      </div>

      {/* Main Asymmetric Left-Third Composition over calm negative space */}
      <main className="relative z-10 h-full w-full flex flex-col justify-between px-7 py-7 md:px-14 md:py-9">
        {/* Top Minimal Resource Readout */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs tracking-widest text-slate-300/85 font-mono-num">
            <span className="text-amber-300 font-bold">{metaSave.difficultyTier}BC</span>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <span>第 {metaSave.runCount + 1} 轮</span>
          </div>

          <div className="flex items-center gap-5 text-right px-3 py-1.5 rounded bg-[#070b11]/65 border border-slate-700/45">
            <div>
              <span className="text-[11px] tracking-widest text-cyan-400/90 block">细胞</span>
              <span
                data-testid="title-cells"
                className="font-mono-num text-xl font-bold text-cyan-200 hud-stroke"
              >
                ◈ {metaSave.cells.toLocaleString()}
              </span>
            </div>
            {bestScore > 0 && (
              <div>
                <span className="text-[11px] tracking-widest text-amber-400/90 block">最高分</span>
                <span className="font-mono-num text-xl font-bold text-amber-200 hud-stroke">
                  {bestScore.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Center-Left Bespoke Hardcore Mecha Title Emblem + Concise Menu */}
        <div className="max-w-[490px] my-auto">
          {/* Custom Armored-Steel Inline SVG Title Lockup: 魂斗罗重生 */}
          <div className="mb-4" aria-label="魂斗罗重生">
            <svg
              viewBox="0 0 540 152"
              className="w-full max-w-[448px] h-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.92)]"
              role="img"
              aria-label="魂斗罗重生 CONTRA REBORN"
            >
              <defs>
                <linearGradient id="rebornArmor" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff7ed" />
                  <stop offset="38%" stopColor="#fbbf24" />
                  <stop offset="56%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
                <linearGradient id="rebornSlash" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="52%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Armored mecha chevron crest */}
              <polygon points="8,18 68,18 56,28 16,28" fill="#ef4444" />
              <polygon points="76,18 112,18 100,28 66,28" fill="#38bdf8" />
              <polygon points="120,21 258,21 248,26 116,26" fill="rgba(148,163,184,0.38)" />

              {/* Main Chinese Display Title */}
              <text
                x="8"
                y="96"
                fill="url(#rebornArmor)"
                stroke="#070b11"
                strokeWidth="9"
                paintOrder="stroke fill"
                fontFamily="'Noto Sans SC', 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif"
                fontWeight="900"
                fontSize="74"
                letterSpacing="7"
              >
                魂斗罗重生
              </text>

              {/* High-contrast mecha energy divider */}
              <polygon points="10,111 478,111 452,116 10,116" fill="url(#rebornSlash)" />

              {/* Industrial stencil subtitle */}
              <text
                x="12"
                y="142"
                fill="#cbd5e1"
                stroke="#070b11"
                strokeWidth="4"
                paintOrder="stroke fill"
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="700"
                fontSize="24"
                letterSpacing="9"
              >
                CONTRA REBORN
              </text>
            </svg>
          </div>

          {/* Compact 10-Stage Selector */}
          <div className="mb-3.5" data-testid="stage-selector">
            <div className="flex items-center justify-between text-[11px] text-slate-300/90 mb-1.5 gap-2">
              <span className="font-semibold tracking-wider text-amber-200 whitespace-nowrap shrink-0">
                关卡选择
              </span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-slate-200 truncate">{stageSummary.bossName}</span>
                <span
                  className={`font-mono-num whitespace-nowrap shrink-0 ${
                    hardMode ? 'text-rose-400 font-bold' : 'text-cyan-300'
                  }`}
                >
                  {hardMode
                    ? `困难 ×5 · 3小BOSS`
                    : `敌${Math.round(stageDiff.hpMult * 100)}% · 细胞×${stageDiff.cellDropMult}`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {STAGE_SUMMARIES.map((st) => {
                const active = st.id === selectedStage;
                const isSequel = st.id >= 7;
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`stage-btn-${st.id}`}
                    aria-pressed={active}
                    onClick={() => onSelectStage(st.id)}
                    className={`px-1.5 py-1.5 rounded border text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1a293d] text-white shadow-[0_0_14px_rgba(56,189,248,0.28)]'
                        : isSequel
                          ? 'bg-[#141124]/88 hover:bg-[#1e1a36] border-fuchsia-500/35 text-slate-200'
                          : 'bg-[#0c1420]/85 hover:bg-[#152233] border-slate-700/75 text-slate-300'
                    }`}
                    style={active ? { borderColor: st.accentColor } : undefined}
                  >
                    <span className="font-mono-num mr-0.5" style={{ color: st.accentColor }}>
                      {st.id}
                    </span>
                    {st.shortName.replace(/^(?:第)?\d+(?:关)?\s*/, '')}
                  </button>
                );
              })}
            </div>

            <div
              data-testid="stage-boss-weakness"
              className={`mt-1.5 flex items-center justify-between gap-2 text-[11px] rounded px-2.5 py-1 border ${
                hardMode
                  ? 'bg-rose-950/55 border-rose-500/60 text-rose-200'
                  : 'bg-[#0a121d]/82 border-slate-700/65 text-slate-300'
              }`}
            >
              {hardMode ? (
                <>
                  <span className="truncate font-bold text-rose-300">
                    弱点免疫 · 全敌护盾 · 近战过热
                  </span>
                  <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap shrink-0">
                    免疫{stageHardImmunity === 'ranged' ? '远程' : '近战'}为主
                  </span>
                </>
              ) : (
                <>
                  <span className="truncate">
                    <span className="text-slate-400 mr-1">弱点</span>
                    <span className="font-bold" style={{ color: weakness.accentColor }}>
                      {weakness.label}
                    </span>
                  </span>
                  {hasCounter && (
                    <span className="text-[11px] font-bold text-emerald-300 whitespace-nowrap shrink-0">
                      ✓ 已克制
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Primary Action Cluster */}
          <div className="flex flex-col gap-2.5 max-w-sm">
            <button
              type="button"
              data-start="true"
              onClick={onStartSolo}
              className="group relative flex items-center justify-between px-5 py-3.5 bg-[#dc2626] hover:bg-[#ef4444] active:translate-y-[1px] text-white font-semibold rounded-md border border-amber-300/50 shadow-[0_8px_26px_rgba(220,38,38,0.42)] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-base sm:text-lg tracking-wide whitespace-nowrap">
                <Crosshair className="w-5 h-5 shrink-0" />
                开始任务 · {stageSummary.shortName}
              </span>
              <span className="text-xs font-mono-num text-amber-100/90 whitespace-nowrap">
                ENTER
              </span>
            </button>

            <button
              type="button"
              data-testid="open-forge-btn"
              onClick={onOpenForge}
              className="flex items-center justify-between px-5 py-3 bg-[#101c2b]/92 hover:bg-[#17293f] active:translate-y-[1px] text-slate-100 font-semibold text-sm rounded-md border border-cyan-400/55 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 cursor-pointer"
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Hammer className="w-4 h-4 text-cyan-300 shrink-0" />
                合成工坊
              </span>
              <span className="font-mono-num text-xs text-cyan-300 whitespace-nowrap">
                ◈ {metaSave.cells.toLocaleString()}
              </span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onStartLocal2P}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 bg-[#0e1724]/90 hover:bg-[#172538] active:translate-y-[1px] text-slate-100 font-medium text-xs sm:text-sm rounded-md border border-slate-600/65 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                本地双人
              </button>

              <button
                type="button"
                onClick={onOpenOnlineLobby}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 bg-[#0e1724]/90 hover:bg-[#172538] active:translate-y-[1px] text-slate-100 font-medium text-xs sm:text-sm rounded-md border border-amber-500/45 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer whitespace-nowrap"
              >
                <Wifi className="w-4 h-4 text-amber-400 shrink-0" />
                在线联机
              </button>

              <button
                type="button"
                data-testid="open-leaderboard-btn"
                onClick={onOpenLeaderboard}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 bg-[#0e1724]/90 hover:bg-[#172538] active:translate-y-[1px] text-amber-200 font-semibold text-xs sm:text-sm rounded-md border border-amber-400/50 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                排行榜
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="toggle-hard-mode-title"
                aria-pressed={hardMode}
                onClick={onToggleHardMode}
                className={`flex items-center justify-between px-2.5 py-2.5 text-xs sm:text-sm font-semibold rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 cursor-pointer ${
                  hardMode
                    ? 'bg-rose-950/90 hover:bg-rose-900/90 border-rose-500/85 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.28)]'
                    : 'bg-[#0e1724]/90 hover:bg-[#172538] border-slate-700/75 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Flame
                    className={`w-3.5 h-3.5 shrink-0 ${
                      hardMode ? 'text-rose-400' : 'text-slate-400'
                    }`}
                  />
                  困难模式
                </span>
                <span
                  className={`font-mono-num text-[10px] font-bold px-1 py-0.5 rounded whitespace-nowrap ${
                    hardMode
                      ? 'bg-rose-500/30 text-rose-200 border border-rose-400/60'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {hardMode ? '开' : '关'}
                </span>
              </button>

              <button
                type="button"
                data-testid="toggle-infinite-lives-title"
                aria-pressed={infiniteLives}
                onClick={onToggleInfiniteLives}
                className={`flex items-center justify-between px-2.5 py-2.5 text-xs sm:text-sm font-medium rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 cursor-pointer ${
                  infiniteLives
                    ? 'bg-emerald-950/85 hover:bg-emerald-900/90 border-emerald-400/80 text-emerald-100'
                    : 'bg-[#0e1724]/90 hover:bg-[#172538] border-slate-700/75 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <InfinityIcon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      infiniteLives ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  />
                  无限生命
                </span>
                <span
                  className={`font-mono-num text-[10px] font-bold px-1 py-0.5 rounded whitespace-nowrap ${
                    infiniteLives
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {infiniteLives ? '开' : '关'}
                </span>
              </button>

              <button
                type="button"
                data-testid="toggle-unlock-all-title"
                aria-pressed={unlockAllArsenal}
                onClick={onToggleUnlockAll}
                className={`flex items-center justify-between px-2.5 py-2.5 text-xs sm:text-sm font-medium rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer ${
                  unlockAllArsenal
                    ? 'bg-amber-950/85 hover:bg-amber-900/90 border-amber-400/80 text-amber-100'
                    : 'bg-[#0e1724]/90 hover:bg-[#172538] border-slate-700/75 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Unlock
                    className={`w-3.5 h-3.5 shrink-0 ${
                      unlockAllArsenal ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  />
                  全解锁
                </span>
                <span
                  className={`font-mono-num text-[10px] font-bold px-1 py-0.5 rounded whitespace-nowrap ${
                    unlockAllArsenal
                      ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {unlockAllArsenal ? '开' : '关'}
                </span>
              </button>
            </div>
          </div>

          {/* Unboxed Active Loadout Summary */}
          <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300/85">
            <span className="font-semibold" style={{ color: primaryDef.accentColor }}>
              [{primaryDef.code}] {primaryDef.shortName}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-semibold" style={{ color: meleeDef.accentColor }}>
              [{meleeDef.code}] {meleeDef.shortName}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-emerald-300 font-mono-num">
              芯片 {metaSave.equippedRelics.length}/{MAX_EQUIPPED_RELICS}
            </span>
          </div>
        </div>

        {/* Single Concise Borderless Control Hint */}
        <footer className="text-xs text-slate-300/80">
          <p className="m-0">
            WASD 移动 · J 射击 · U 近战 · K/空格 跳跃 · Shift 翻滚 · Q 切枪 · E 钩爪 · C 道具
          </p>
        </footer>
      </main>
    </div>
  );
};
