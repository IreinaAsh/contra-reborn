import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Infinity as InfinityIcon, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { TouchButton } from '../game/inputManager';
import { formatStageTimer } from '../game/leaderboard';
import { MINI_BOSS_SPECS } from '../game/stageExtensions';
import { getBossWeakness, isBossWeaknessWeapon } from '../game/stages';
import type { GameSnapshot, PlayerState } from '../game/types';
import { MELEE_WEAPON_DEFS, TACTICAL_ITEM_DEFS, WEAPON_DEFS } from '../game/weapons';
import { GAME_IMAGE_PATHS } from '../render/assets';

interface GameHudProps {
  snapshot: GameSnapshot;
  muted: boolean;
  roomCode: string | null;
  latencyMs: number | null;
  grappleLevel?: number;
  maxAirJumps?: number;
  onToggleInfiniteLives?: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTouchInput: (btn: TouchButton, down: boolean) => void;
}

const HpSocketIcon: React.FC<{ filled: boolean; critical: boolean }> = ({
  filled,
  critical,
}) => (
  <svg viewBox="0 0 18 14" className="w-3.5 h-3 shrink-0" aria-hidden="true">
    <polygon
      points="3,1 15,1 17,7 15,13 3,13 1,7"
      fill={filled ? (critical ? '#ef4444' : '#f59e0b') : '#111827'}
      stroke="#05080d"
      strokeWidth="2"
    />
    {filled && <polygon points="4,3 14,3 13,5 5,5" fill="#fef3c7" opacity="0.7" />}
  </svg>
);

const PlayerCluster: React.FC<{
  player: PlayerState;
  align: 'left' | 'right';
  grappleLevel: number;
  maxAirJumps: number;
  infiniteLives: boolean;
  hardMode: boolean;
}> = ({ player, align, grappleLevel, maxAirJumps, infiniteLives, hardMode }) => {
  const isP1 = player.slot === 1;
  const portrait = isP1 ? GAME_IMAGE_PATHS.portraitP1 : GAME_IMAGE_PATHS.portraitP2;
  const accentBorder = isP1 ? 'border-red-500/80' : 'border-sky-500/80';
  const activeWeapon = player.weapons[player.activeWeaponIndex];
  const activeDef = WEAPON_DEFS[activeWeapon.type];
  const meleeDef = MELEE_WEAPON_DEFS[player.meleeWeapon];
  const meleeLevel = player.meleeLevel ?? 1;
  const dodgeReady = player.dodgeCooldown <= 0.02;
  const grappleReady = grappleLevel > 0 && player.grapple.cooldown <= 0.02;
  const meleeHeat = Math.round(player.meleeHeat ?? 0);
  const meleeOverheated = hardMode && (player.meleeOverheatTimer ?? 0) > 0;

  return (
    <div
      className={`flex items-start gap-1.5 sm:gap-2.5 bg-[#0a1019]/88 border border-slate-700/80 rounded-md px-2 py-1.5 sm:px-3 sm:py-2 shadow-[0_6px_18px_rgba(0,0,0,0.65)] max-w-[238px] sm:max-w-none ${
        align === 'right' ? 'flex-row-reverse text-right' : ''
      }`}
    >
      {/* Commando HD Portrait + Lives Counter */}
      <div className="relative shrink-0">
        <img
          src={portrait}
          alt={player.name}
          referrerPolicy="no-referrer"
          className={`w-9 h-9 sm:w-11 sm:h-11 rounded object-cover border-2 ${accentBorder}`}
        />
        <span
          data-testid={`lives-p${player.slot}`}
          className={`absolute -bottom-1.5 -right-1.5 px-1 text-[10px] sm:text-[11px] font-mono-num font-bold rounded bg-[#090d12] border leading-tight ${
            infiniteLives
              ? 'border-emerald-400 text-emerald-300'
              : `${accentBorder} text-white`
          }`}
        >
          {infiniteLives ? '×∞' : `×${player.lives}`}
        </span>
      </div>

      {/* Stats + Dual Weapon + Melee/Dodge Rack */}
      <div className="min-w-0 sm:min-w-[186px] flex-1">
        <div
          className={`flex items-baseline justify-between gap-2 sm:gap-3 ${
            align === 'right' ? 'flex-row-reverse' : ''
          }`}
        >
          <span
            className={`font-display text-xs sm:text-sm font-bold tracking-wide truncate ${
              isP1 ? 'text-red-400' : 'text-sky-400'
            }`}
          >
            {player.name}
          </span>
          <span
            data-testid={`score-p${player.slot}`}
            className="font-mono-num text-sm sm:text-lg font-bold text-amber-200 leading-none hud-stroke"
          >
            {Math.round(player.score).toString().padStart(6, '0')}
          </span>
        </div>

        {/* HP Armor Pips + Buff Timers */}
        <div
          className={`flex flex-wrap items-center gap-0.5 mt-1 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          {Array.from({ length: Math.min(10, player.maxHp) }).map((_, i) => (
            <HpSocketIcon key={i} filled={i < player.hp} critical={player.hp === 1} />
          ))}
          {player.berserkTimer > 0 && (
            <span className="ml-1 text-[10px] font-mono-num font-bold text-red-400">
              狂暴{Math.ceil(player.berserkTimer)}s
            </span>
          )}
          {player.rapidTimer > 0 && (
            <span className="ml-1 text-[10px] font-mono-num font-bold text-yellow-300">
              ⚡{Math.ceil(player.rapidTimer)}s
            </span>
          )}
          {player.barrierTimer > 0 && (
            <span className="ml-1 text-[10px] font-mono-num font-bold text-sky-300">
              B:{Math.ceil(player.barrierTimer)}s
            </span>
          )}
          {player.surgeTimer > 0 && (
            <span className="ml-1 text-[10px] font-mono-num font-bold text-cyan-300">
              突进{Math.ceil(player.surgeTimer)}s
            </span>
          )}
          {player.perfectDodgeTimer > 0 && (
            <span className="ml-1 text-[10px] font-mono-num font-bold text-amber-300">
              闪避暴击!
            </span>
          )}
          {player.chillTimer > 0 && (
            <span className="ml-1 text-[10px] font-mono-num font-bold text-sky-200">
              ❄缓速
            </span>
          )}
        </div>

        {/* Dual Ranged Slots + Melee Blade Slot + Grapple & Air-Jump Indicators */}
        <div
          className={`mt-1.5 flex items-center gap-1 ${
            align === 'right' ? 'flex-row-reverse' : ''
          }`}
        >
          {player.weapons.map((slot, idx) => {
            const def = WEAPON_DEFS[slot.type];
            const selected = idx === player.activeWeaponIndex;
            const slotDisarmed =
              (idx === 0 && player.disarmedSlot === 'primary') ||
              (idx === 1 && player.disarmedSlot === 'secondary');
            const ammoRatio = slot.maxAmmo > 0 ? slot.ammo / slot.maxAmmo : 1;
            const ammoColor =
              slot.ammo <= 0
                ? 'text-red-400 font-bold'
                : ammoRatio <= 0.3
                  ? 'text-amber-300 font-bold'
                  : 'text-emerald-300/95';
            return (
              <div
                key={idx}
                data-testid={
                  selected ? `active-weapon-p${player.slot}` : `reserve-weapon-p${player.slot}`
                }
                title={`${def.name} LV.${slot.level} · 弹药 ${slot.ammo}/${slot.maxAmmo}`}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] leading-none ${
                  slotDisarmed
                    ? 'bg-purple-950/90 border-fuchsia-400/90 text-fuchsia-200'
                    : selected
                      ? 'bg-[#172231] border-amber-400/80 text-white'
                      : 'bg-[#0c121b] border-slate-700/60 text-slate-400'
                }`}
              >
                <span className="font-display font-extrabold" style={{ color: def.accentColor }}>
                  {def.code}
                </span>
                {slotDisarmed ? (
                  <span className="text-[10px] font-bold text-fuchsia-300">锁</span>
                ) : (
                  <span
                    data-testid={`ammo-p${player.slot}-slot${idx}`}
                    className={`font-mono-num text-[10px] ${ammoColor}`}
                  >
                    {slot.ammo <= 0 ? '空' : `${slot.ammo}/${slot.maxAmmo}`}
                  </span>
                )}
              </div>
            );
          })}

          {/* Attached Supply Gun Effects (shared across Primary & Secondary weapons!) */}
          {(player.supplyEffects ?? []).map((eff) => {
            const effDef = WEAPON_DEFS[eff];
            return (
              <span
                key={eff}
                data-testid={`supply-fx-p${player.slot}-${eff}`}
                title={`补给附加特效：${effDef.name}（主武器与副武器同时共享）`}
                className="px-1 py-0.5 rounded border border-dashed border-amber-400/80 bg-amber-950/65 text-[10px] font-display font-extrabold leading-none"
                style={{ color: effDef.accentColor }}
              >
                +{effDef.code}
              </span>
            );
          })}

          {/* Melee Blade Slot */}
          <div
            data-testid={`melee-p${player.slot}`}
            title={`近战武器 (U): ${meleeDef.name} LV.${meleeLevel}`}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] leading-none ${
              player.disarmedSlot === 'melee'
                ? 'border-fuchsia-400/90 bg-purple-950/90 text-fuchsia-200'
                : meleeOverheated
                  ? 'border-orange-500/90 bg-orange-950/90 text-orange-200'
                  : meleeLevel >= 2
                    ? 'border-cyan-400/80 bg-[#0d1c27] text-cyan-100'
                    : 'border-slate-600/80 bg-[#121822] text-slate-300'
            }`}
          >
            <span
              className="font-display font-extrabold"
              style={{ color: meleeLevel >= 2 ? meleeDef.accentColor : '#94a3b8' }}
            >
              {meleeDef.code}
            </span>
            {player.disarmedSlot === 'melee' ? (
              <span className="text-[10px] font-bold text-fuchsia-300">锁</span>
            ) : meleeOverheated ? (
              <span className="font-mono-num text-[10px] font-bold text-orange-300">
                热{Math.ceil(player.meleeOverheatTimer ?? 0)}s
              </span>
            ) : (
              <span className="font-mono-num text-[9px] opacity-90">
                {meleeLevel === 3 ? 'MAX' : `L${meleeLevel}`}
              </span>
            )}
          </div>

          {/* Grapple Hook Ready Indicator (shown when unlocked) */}
          {grappleLevel > 0 && (
            <span
              data-testid={`grapple-p${player.slot}`}
              title={grappleReady ? '战术钩爪就绪 (E)' : '钩爪冷却中'}
              className={`px-1 py-0.5 rounded border text-[10px] font-mono-num font-bold leading-none ${
                grappleReady
                  ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-500'
              }`}
            >
              E爪
            </span>
          )}

          {/* Air-Jump Pips (shown when Double/Triple Jump unlocked) */}
          {maxAirJumps > 0 && (
            <span
              title={`剩余空中跳跃：${player.airJumpsLeft}/${maxAirJumps}`}
              className="flex items-center gap-0.5 text-[10px] leading-none"
            >
              {Array.from({ length: maxAirJumps }).map((_, i) => (
                <span
                  key={i}
                  className={i < player.airJumpsLeft ? 'text-sky-300' : 'text-slate-600'}
                >
                  ▲
                </span>
              ))}
            </span>
          )}

          {/* Carried Single-Use Tactical Weapon Slot (Press C) */}
          {player.tacticalItem && (
            <span
              data-testid={`item-p${player.slot}`}
              title={`一次性武器 (按 C 启爆): ${TACTICAL_ITEM_DEFS[player.tacticalItem].description}`}
              className="px-1.5 py-0.5 rounded border text-[10px] font-mono-num font-bold leading-none bg-[#171225] text-amber-100"
              style={{ borderColor: TACTICAL_ITEM_DEFS[player.tacticalItem].color }}
            >
              [C]{TACTICAL_ITEM_DEFS[player.tacticalItem].shortName}
            </span>
          )}

          {/* Dodge Ready Dot */}
          <span
            title={dodgeReady ? '战术翻滚就绪 (Shift)' : '翻滚冷却中'}
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              dodgeReady ? 'bg-cyan-400' : 'bg-slate-600'
            }`}
          />
        </div>

        {/* Hard Mode Melee Overheat Gauge & Disarm Warning Strip */}
        {(hardMode || player.disarmedSlot) && (
          <div
            className={`mt-1 flex flex-wrap items-center gap-2 ${
              align === 'right' ? 'justify-end' : 'justify-start'
            }`}
          >
            {hardMode && (
              <div
                data-testid={`melee-heat-p${player.slot}`}
                className="flex items-center gap-1.5 text-[10px]"
              >
                <span className={meleeOverheated ? 'font-bold text-orange-400' : 'text-slate-400'}>
                  {meleeOverheated ? '近战过热' : '近战热量'}
                </span>
                <div className="w-16 h-1.5 bg-slate-900 border border-slate-700/80 rounded-sm overflow-hidden">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${Math.min(100, Math.max(0, meleeHeat))}%`,
                      backgroundColor: meleeOverheated
                        ? '#ef4444'
                        : meleeHeat >= 70
                          ? '#f97316'
                          : '#38bdf8',
                    }}
                  />
                </div>
              </div>
            )}
            {player.disarmedSlot && (
              <span
                data-testid={`disarm-warning-p${player.slot}`}
                className="px-1.5 py-0.5 rounded bg-purple-950/90 border border-fuchsia-400/80 text-[10px] font-bold text-fuchsia-200 whitespace-nowrap"
              >
                已缴械 · 按Q切枪击杀缴械者
              </span>
            )}
          </div>
        )}

        {/* Collected In-Run Power Scrolls Row (shown only when > 0) */}
        {(player.scrolls.brutality > 0 ||
          player.scrolls.tactics > 0 ||
          player.scrolls.survival > 0) && (
          <div
            data-testid={`scrolls-p${player.slot}`}
            className={`mt-1 flex items-center gap-2 text-[10px] font-mono-num leading-none ${
              align === 'right' ? 'justify-end' : 'justify-start'
            }`}
          >
            {player.scrolls.brutality > 0 && (
              <span className="text-red-400 font-bold">暴+{player.scrolls.brutality}</span>
            )}
            {player.scrolls.tactics > 0 && (
              <span className="text-fuchsia-300 font-bold">战+{player.scrolls.tactics}</span>
            )}
            {player.scrolls.survival > 0 && (
              <span className="text-emerald-300 font-bold">生+{player.scrolls.survival}</span>
            )}
          </div>
        )}

        {/* Active Weapon Forge Grade Indicator (Lv.1 .. Lv.3 MAX) */}
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3].map((tier) => (
            <div
              key={tier}
              className="h-1.5 flex-1 rounded-sm border border-slate-800"
              style={{
                backgroundColor:
                  tier <= activeWeapon.level
                    ? activeWeapon.level === 3
                      ? '#38bdf8'
                      : activeDef.accentColor
                    : '#111827',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = React.memo(({
  snapshot,
  muted,
  roomCode,
  latencyMs,
  grappleLevel = 0,
  maxAirJumps = 0,
  onToggleInfiniteLives,
  onToggleMute,
  onPause,
  onRestart,
  onTouchInput,
}) => {
  const touchZoneRef = useRef<HTMLDivElement | null>(null);
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joystickActive, setJoystickActive] = useState(false);
  const [activeDirs, setActiveDirs] = useState<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
  }>({ up: false, down: false, left: false, right: false });

  // Prevent mobile long-press browser context menus, text selection, and page scroll on touch controls
  useEffect(() => {
    const zone = touchZoneRef.current;
    if (!zone) return;
    const prevent = (e: Event) => {
      e.preventDefault();
    };
    zone.addEventListener('contextmenu', prevent, { passive: false });
    zone.addEventListener('selectstart', prevent, { passive: false });
    zone.addEventListener('touchstart', prevent, { passive: false });
    zone.addEventListener('touchmove', prevent, { passive: false });
    return () => {
      zone.removeEventListener('contextmenu', prevent);
      zone.removeEventListener('selectstart', prevent);
      zone.removeEventListener('touchstart', prevent);
      zone.removeEventListener('touchmove', prevent);
    };
  }, []);

  const applyJoystickDirs = useCallback(
    (next: { up: boolean; down: boolean; left: boolean; right: boolean }) => {
      setActiveDirs((prev) => {
        if (
          prev.up === next.up &&
          prev.down === next.down &&
          prev.left === next.left &&
          prev.right === next.right
        ) {
          return prev;
        }
        if (prev.up !== next.up) onTouchInput('up', next.up);
        if (prev.down !== next.down) onTouchInput('down', next.down);
        if (prev.left !== next.left) onTouchInput('left', next.left);
        if (prev.right !== next.right) onTouchInput('right', next.right);
        return next;
      });
    },
    [onTouchInput]
  );

  const updateJoystickFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = joystickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxRadius = Math.max(24, rect.width * 0.34);
      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = Math.atan2(rawDy, rawDx);

      setKnobOffset({
        x: dist > 0.5 ? Math.cos(angle) * clampedDist : 0,
        y: dist > 0.5 ? Math.sin(angle) * clampedDist : 0,
      });

      const deadzone = maxRadius * 0.22;
      if (dist < deadzone) {
        applyJoystickDirs({ up: false, down: false, left: false, right: false });
        return;
      }

      // Smooth 8-directional angular sectors (each 45 deg wide)
      const deg = (angle * 180) / Math.PI;
      const right = deg > -67.5 && deg < 67.5;
      const left = deg > 112.5 || deg < -112.5;
      const down = deg > 22.5 && deg < 157.5;
      const up = deg < -22.5 && deg > -157.5;
      applyJoystickDirs({ up, down, left, right });
    },
    [applyJoystickDirs]
  );

  const clearJoystick = useCallback(() => {
    joystickPointerIdRef.current = null;
    setJoystickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    applyJoystickDirs({ up: false, down: false, left: false, right: false });
  }, [applyJoystickDirs]);

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    joystickPointerIdRef.current = e.pointerId;
    setJoystickActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoystickPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointerIdRef.current !== null && joystickPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    clearJoystick();
  };

  const bindActionButton = (btn: TouchButton, momentary = false) => ({
    draggable: false as const,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    },
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure for synthetic events
      }
      onTouchInput(btn, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (!momentary) onTouchInput(btn, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (!momentary) onTouchInput(btn, false);
    },
    onLostPointerCapture: () => {
      if (!momentary) onTouchInput(btn, false);
    },
  });

  const p1 = snapshot.players[0];
  const p2 = snapshot.players[1];
  const boss = snapshot.boss;
  const bossHpPct = boss.active
    ? Math.max(0, Math.round((boss.coreHp / Math.max(1, boss.coreMaxHp)) * 100))
    : 0;
  const totalMaterials =
    snapshot.runLoot.materials.alloy +
    snapshot.runLoot.materials.plasma +
    snapshot.runLoot.materials.xeno +
    snapshot.runLoot.materials.quantum +
    (snapshot.runLoot.materials.boss_core ?? 0);

  const bossPhaseLabel =
    boss.phase === 3 ? '狂暴终阶段' : boss.phase === 2 ? '过载二阶段' : '第一阶段';
  const bossBarColor =
    boss.phase === 3 ? '#a855f7' : boss.phase === 2 ? '#ef4444' : '#f97316';
  const activeMiniBoss = !boss.active
    ? snapshot.enemies.find((e) => e.isMiniBoss && e.activated && e.state !== 'ko')
    : undefined;
  const stageTimerText = formatStageTimer(snapshot.time);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {/* Top Perimeter Bar */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: P1 Cluster */}
        <div className="flex flex-col gap-1.5">
          {p1.active && (
            <PlayerCluster
              player={p1}
              align="left"
              grappleLevel={grappleLevel}
              maxAirJumps={maxAirJumps}
              infiniteLives={snapshot.infiniteLives}
              hardMode={Boolean(snapshot.hardMode)}
            />
          )}
          {roomCode && (
            <div className="text-[11px] font-mono-num text-amber-200/90 hud-stroke px-1">
              房间 {roomCode}
              {latencyMs !== null ? ` · ${latencyMs}ms` : ''}
            </div>
          )}
        </div>

        {/* Top-Center: Live Stage Timer + Boss/Mini-Boss HP Bar OR Compact Roguelite Progress */}
        <div className="flex flex-col items-center max-w-md flex-1 pt-0.5 min-w-0">
          {/* Always-visible compact Stage Clear Timer */}
          <div className="flex items-center gap-2 mb-1 px-2.5 py-0.5 rounded bg-[#0a1019]/85 border border-slate-700/80 text-[11px] font-mono-num text-amber-200 shadow-[0_3px_10px_rgba(0,0,0,0.55)]">
            <Clock className="w-3 h-3 text-amber-400 shrink-0" />
            <span data-testid="hud-stage-timer" className="font-bold tracking-wider">
              {stageTimerText}
            </span>
            {snapshot.hardMode && (
              <span
                data-testid="hud-hard-mode-badge"
                className="px-1.5 py-0.2 rounded bg-rose-950/90 border border-rose-500/80 text-[10px] font-sans font-bold text-rose-300"
              >
                困难 ×5
              </span>
            )}
            {snapshot.usedInfiniteLives && (
              <span className="text-[10px] font-sans text-emerald-300/90">· 无限生命</span>
            )}
          </div>

          {boss.active && !boss.defeated ? (
            <div className="hidden sm:block w-full max-w-sm bg-[#0a1019]/90 border border-red-600/75 rounded px-3 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.75)]">
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <span className="font-display font-bold tracking-wider text-red-300 truncate">
                  {boss.name} · {bossPhaseLabel}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(boss.shieldHitsLeft ?? 0) > 0 && (
                    <span
                      data-testid="boss-hit-shield-hud"
                      className="px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/80 text-[10px] font-mono-num font-bold text-sky-200 leading-none"
                    >
                      弹幕盾×{boss.shieldHitsLeft}
                    </span>
                  )}
                  <span className="font-mono-num font-bold text-amber-200">{bossHpPct}%</span>
                </div>
              </div>
              <div className="h-2.5 w-full bg-[#180d10] rounded-sm overflow-hidden border border-red-950">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${bossHpPct}%`,
                    backgroundColor:
                      (boss.shieldHitsLeft ?? 0) > 0 || boss.armorState === 'shielded'
                        ? '#38bdf8'
                        : boss.armorState === 'vulnerable'
                          ? '#facc15'
                          : bossBarColor,
                  }}
                />
              </div>
              {(() => {
                if (snapshot.hardMode || boss.weaknessImmune) {
                  return (
                    <div
                      data-testid="boss-weakness-hud"
                      className="mt-1 flex items-center justify-between gap-2 text-[10px]"
                    >
                      <span className="truncate font-bold text-rose-400">
                        弱点免疫（困难模式）
                      </span>
                    </div>
                  );
                }
                const weakness = getBossWeakness(boss.kind);
                const p1ActiveWeapon = p1.weapons[p1.activeWeaponIndex]?.type;
                const counterActive =
                  (p1ActiveWeapon && isBossWeaknessWeapon(boss.kind, p1ActiveWeapon)) ||
                  isBossWeaknessWeapon(boss.kind, p1.meleeWeapon);
                return (
                  <div
                    data-testid="boss-weakness-hud"
                    className="mt-1 flex items-center justify-between gap-2 text-[10px]"
                  >
                    <span className="truncate font-bold" style={{ color: weakness.accentColor }}>
                      弱点：{weakness.shortLabel}
                    </span>
                    {counterActive && (
                      <span className="font-bold text-emerald-300 whitespace-nowrap shrink-0">
                        ✓ 克制
                      </span>
                    )}
                  </div>
                );
              })()}
              {(boss.shieldHitsLeft ?? 0) > 0 ? (
                <div className="mt-1 text-[10px] font-semibold tracking-wider text-center text-sky-300">
                  弹幕护盾 {boss.shieldHitsLeft}/{boss.shieldHitsMax}
                </div>
              ) : (
                boss.armorState !== 'open' && (
                  <div
                    className={`mt-1 text-[10px] font-semibold tracking-wider text-center ${
                      boss.armorState === 'shielded' ? 'text-sky-300' : 'text-amber-300'
                    }`}
                  >
                    {boss.armorState === 'shielded'
                      ? '相位护盾 · 减伤75%'
                      : '核心暴露 · 伤×1.65'}
                  </div>
                )
              )}
            </div>
          ) : activeMiniBoss ? (
            (() => {
              const mbPct = Math.max(
                0,
                Math.round((activeMiniBoss.hp / Math.max(1, activeMiniBoss.maxHp)) * 100)
              );
              const mbSpec = activeMiniBoss.miniBossKind
                ? MINI_BOSS_SPECS[activeMiniBoss.miniBossKind]
                : null;
              const mbShield = activeMiniBoss.shieldHitsLeft ?? 0;
              const mbEnraged = Boolean(activeMiniBoss.miniBossEnraged);
              return (
                <div
                  data-testid="miniboss-hud"
                  className={`hidden sm:block w-full max-w-sm bg-[#0a1019]/90 border rounded px-3 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.75)] ${
                    mbEnraged ? 'border-red-500/85' : 'border-amber-500/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span
                      className={`font-display font-bold tracking-wider truncate ${
                        mbEnraged ? 'text-rose-300' : 'text-amber-300'
                      }`}
                    >
                      {mbEnraged ? '狂暴小BOSS · ' : '小BOSS · '}
                      {activeMiniBoss.miniBossName ?? mbSpec?.name ?? '精锐领主'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {mbShield > 0 && (
                        <span
                          data-testid="miniboss-hit-shield-hud"
                          className="px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/80 text-[10px] font-mono-num font-bold text-sky-200 leading-none"
                        >
                          弹幕盾×{mbShield}
                        </span>
                      )}
                      <span className="font-mono-num font-bold text-amber-100">{mbPct}%</span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-[#1a130b] rounded-sm overflow-hidden border border-amber-950">
                    <div
                      className="h-full transition-all duration-100"
                      style={{
                        width: `${mbPct}%`,
                        backgroundColor:
                          mbShield > 0
                            ? '#38bdf8'
                            : mbEnraged
                              ? '#ef4444'
                              : mbSpec?.accentColor ?? '#f59e0b',
                      }}
                    />
                  </div>
                  {mbSpec && (
                    <div className="mt-1 text-[10px] text-slate-300/90 truncate">
                      {mbShield > 0
                        ? `弹幕护盾 ${mbShield}/${activeMiniBoss.shieldHitsMax}`
                        : mbSpec.subtitle}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-200/95 hud-stroke">
              <span
                data-testid="hud-run-cells"
                className="font-mono-num font-bold text-cyan-300"
              >
                ◈ {snapshot.runLoot.cells}
              </span>
              {totalMaterials > 0 && (
                <span className="font-mono-num text-amber-200">材料×{totalMaterials}</span>
              )}
              {snapshot.activeCheckpointIndex > 0 && (
                <span className="font-mono-num font-bold text-emerald-300">
                  CP{snapshot.activeCheckpointIndex}
                </span>
              )}
              {snapshot.difficultyTier > 0 && (
                <span className="font-mono-num font-bold text-red-400">
                  {snapshot.difficultyTier}BC
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: P2 Cluster (if active) + Utility Icon Controls */}
        <div className="flex items-start gap-2.5">
          {p2.active && (
            <PlayerCluster
              player={p2}
              align="right"
              grappleLevel={grappleLevel}
              maxAirJumps={maxAirJumps}
              infiniteLives={snapshot.infiniteLives}
              hardMode={Boolean(snapshot.hardMode)}
            />
          )}

          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
            {onToggleInfiniteLives && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-toggle-infinite-lives"
                aria-pressed={snapshot.infiniteLives}
                aria-label={snapshot.infiniteLives ? '关闭无限生命模式' : '开启无限生命模式'}
                title={snapshot.infiniteLives ? '无限生命：已开启（点击关闭）' : '无限生命：已关闭（点击开启）'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleInfiniteLives();
                }}
                className={`w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded border transition-colors cursor-pointer ${
                  snapshot.infiniteLives
                    ? 'bg-emerald-950/90 hover:bg-emerald-900 border-emerald-400/85 text-emerald-300'
                    : 'bg-[#0a1019]/88 hover:bg-[#1a2636] border-slate-700/80 text-slate-400'
                }`}
              >
                <InfinityIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? '取消静音' : '静音'}
              title="静音 (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded bg-[#0a1019]/88 hover:bg-[#1a2636] border border-slate-700/80 text-slate-200 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="重新开始"
              title="重新开始 (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded bg-[#0a1019]/88 hover:bg-[#1a2636] border border-slate-700/80 text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="暂停游戏"
              title="暂停 (P / Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded bg-[#0a1019]/88 hover:bg-[#1a2636] border border-slate-700/80 text-slate-200 transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls (hidden on desktop md+) */}
      <div
        ref={touchZoneRef}
        data-testid="mobile-touch-controls"
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="touch-pad-zone flex md:hidden items-end justify-between gap-2 pb-2 pointer-events-none select-none"
      >
        {/* Virtual 8-Directional Analog Joystick (raised clear of bottom action row) */}
        <div
          ref={joystickRef}
          data-testid="mobile-joystick"
          role="application"
          aria-label="虚拟方向摇杆"
          onPointerDown={handleJoystickPointerDown}
          onPointerMove={handleJoystickPointerMove}
          onPointerUp={handleJoystickPointerEnd}
          onPointerCancel={handleJoystickPointerEnd}
          onLostPointerCapture={clearJoystick}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className={`touch-pad-zone pointer-events-auto mb-20 sm:mb-12 relative w-36 h-36 rounded-full shrink-0 flex items-center justify-center border-2 transition-colors ${
            joystickActive
              ? 'bg-[#0a1424]/78 border-amber-400/85 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
              : 'bg-[#0a1019]/62 border-slate-600/75 shadow-[0_6px_18px_rgba(0,0,0,0.55)]'
          }`}
        >
          {/* Inner precision guide ring */}
          <div className="pointer-events-none absolute inset-4 rounded-full border border-slate-500/35" />

          {/* 4 cardinal directional indicators */}
          <span
            className={`pointer-events-none absolute top-1.5 text-[11px] font-bold leading-none transition-colors ${
              activeDirs.up ? 'text-amber-300' : 'text-slate-400/75'
            }`}
          >
            ▲
          </span>
          <span
            className={`pointer-events-none absolute bottom-1.5 text-[11px] font-bold leading-none transition-colors ${
              activeDirs.down ? 'text-amber-300' : 'text-slate-400/75'
            }`}
          >
            ▼
          </span>
          <span
            className={`pointer-events-none absolute left-2 text-[11px] font-bold leading-none transition-colors ${
              activeDirs.left ? 'text-amber-300' : 'text-slate-400/75'
            }`}
          >
            ◀
          </span>
          <span
            className={`pointer-events-none absolute right-2 text-[11px] font-bold leading-none transition-colors ${
              activeDirs.right ? 'text-amber-300' : 'text-slate-400/75'
            }`}
          >
            ▶
          </span>

          {/* Animated Thumbstick Knob */}
          <div
            data-testid="mobile-joystick-knob"
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className={`pointer-events-none w-14 h-14 rounded-full border-2 flex items-center justify-center transition-colors ${
              joystickActive
                ? 'bg-gradient-to-br from-amber-400 to-orange-600 border-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.65)]'
                : 'bg-gradient-to-br from-slate-600 to-slate-800 border-slate-300/80 shadow-[0_4px_12px_rgba(0,0,0,0.75)]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full border ${
                joystickActive
                  ? 'bg-amber-200/75 border-white/80'
                  : 'bg-slate-400/35 border-slate-200/50'
              }`}
            />
          </div>
        </div>

        <div
          data-testid="mobile-action-cluster"
          className="touch-pad-zone pointer-events-auto flex flex-col items-end gap-2 shrink-0"
        >
          <div className="flex items-center justify-end gap-1.5">
            {p1.tacticalItem && (
              <button
                type="button"
                aria-label="使用一次性道具"
                {...bindActionButton('useItem', true)}
                className="touch-pad-btn w-11 h-11 rounded-full bg-amber-800/90 active:bg-amber-600 border border-amber-300/90 text-amber-100 text-xs font-bold"
              >
                道具
              </button>
            )}
            {grappleLevel > 0 && (
              <button
                type="button"
                aria-label="钩爪"
                {...bindActionButton('grapple', true)}
                className="touch-pad-btn w-11 h-11 rounded-full bg-sky-900/90 active:bg-sky-700 border border-sky-400/80 text-sky-100 text-xs font-bold"
              >
                钩爪
              </button>
            )}
            <button
              type="button"
              aria-label="翻滚"
              {...bindActionButton('dodge')}
              className="touch-pad-btn w-11 h-11 rounded-full bg-slate-800/85 active:bg-cyan-700 border border-cyan-400/70 text-cyan-200 text-xs font-bold"
            >
              翻滚
            </button>
            <button
              type="button"
              aria-label="切换武器"
              {...bindActionButton('swap', true)}
              className="touch-pad-btn w-11 h-11 rounded-full bg-slate-800/85 active:bg-amber-700 border border-amber-400/70 text-amber-200 text-xs font-bold"
            >
              切枪
            </button>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              aria-label="近战"
              {...bindActionButton('melee')}
              className="touch-pad-btn w-13 h-13 rounded-full bg-cyan-700/90 active:bg-cyan-500 border border-cyan-300/80 text-white text-xs font-bold"
            >
              近战
            </button>
            <button
              type="button"
              aria-label="跳跃"
              {...bindActionButton('jump')}
              className="touch-pad-btn w-13 h-13 rounded-full bg-sky-700/85 active:bg-sky-500 border border-sky-300/80 text-white text-xs font-bold"
            >
              跳跃
            </button>
            <button
              type="button"
              aria-label="射击"
              {...bindActionButton('shoot')}
              className="touch-pad-btn w-15 h-15 rounded-full bg-red-600/90 active:bg-red-500 border border-amber-300/80 text-white text-sm font-bold"
            >
              射击
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
