import React, { useState } from 'react';
import {
  Check,
  Cpu,
  Crosshair,
  Crown,
  Flame,
  Hammer,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_BASE_SUPPLY_WEAPONS,
  ALL_MATERIAL_TYPES,
  BOSS_WEAPON_REWARDS,
  buyMobilityUpgrade,
  buyPermanentUpgrade,
  canAffordRecipe,
  canCraftAdvancedRecipe,
  craftRelic,
  craftSynthesisRecipe,
  formatCellCount,
  getMeleeLevel,
  getMeleeStatLevel,
  getMeleeStatUpgradeCost,
  getMeleeUpgradeCost,
  getMobilityUpgradeCost,
  getMobilityUpgradeMaterials,
  getPermanentUpgradeCost,
  getPermanentUpgradeMaterials,
  getWeaponLevel,
  getWeaponStatLevel,
  getWeaponStatUpgradeCost,
  getWeaponUpgradeCost,
  isBossSpecialMelee,
  isBossSpecialRanged,
  isSuperMelee,
  isSuperRanged,
  isUltimateMelee,
  isUltimateRanged,
  MATERIAL_META,
  MAX_EQUIPPED_RELICS,
  MAX_WEAPON_STAT_LEVEL,
  MOBILITY_UPGRADES,
  PERMANENT_UPGRADES,
  RELIC_DEFS,
  SUPER_SYNTHESIS_RECIPES,
  SYNTHESIS_RECIPES,
  ULTIMATE_SYNTHESIS_RECIPES,
  upgradeMeleeWeapon,
  upgradeMeleeWeaponStat,
  upgradeRangedWeapon,
  upgradeRangedWeaponStat,
} from '../game/metaProgression';
import type { SynthesisRecipe } from '../game/metaProgression';
import type {
  MaterialType,
  MeleeWeaponType,
  MetaSaveData,
  MobilityUpgradeId,
  PermanentUpgradeId,
  RelicId,
  WeaponStatKind,
  WeaponType,
} from '../game/types';
import { STAGE_IDS } from '../game/stages';
import { MELEE_WEAPON_DEFS, WEAPON_DEFS } from '../game/weapons';

interface ForgeModalProps {
  save: MetaSaveData;
  onUpdateSave: (next: MetaSaveData) => void;
  unlockAllArsenal?: boolean;
  onToggleUnlockAll?: () => void;
  onClose: () => void;
  onStartRun: () => void;
}

type ForgeTab = 'weapons' | 'mobility' | 'relics' | 'upgrades';

const DIFFICULTY_LABELS = ['0BC 常规战区', '1BC 强化战区', '2BC 炼狱战区', '3BC 终焉细胞'];
const COST_MATERIAL_ORDER: MaterialType[] = ['boss_core', 'alloy', 'plasma', 'xeno', 'quantum'];
const ANCIENT_CATEGORY_META: Record<
  'bow' | 'crossbow' | 'thrown' | 'flying_sword' | 'artifact',
  { label: string; cls: string }
> = {
  bow: { label: '古弓', cls: 'text-amber-300 border-amber-500/45 bg-amber-950/40' },
  crossbow: { label: '机弩', cls: 'text-orange-300 border-orange-500/45 bg-orange-950/40' },
  thrown: { label: '暗器', cls: 'text-cyan-300 border-cyan-500/45 bg-cyan-950/40' },
  flying_sword: { label: '飞剑', cls: 'text-fuchsia-300 border-fuchsia-500/45 bg-fuchsia-950/40' },
  artifact: { label: '法宝', cls: 'text-sky-300 border-sky-500/45 bg-sky-950/40' },
};

function getAncientCategoryTag(weapon: WeaponType): { label: string; cls: string } | null {
  const cat = WEAPON_DEFS[weapon]?.weaponCategory;
  if (!cat || cat === 'firearm') return null;
  return ANCIENT_CATEGORY_META[cat];
}

export const ForgeModal: React.FC<ForgeModalProps> = ({
  save,
  onUpdateSave,
  unlockAllArsenal = false,
  onToggleUnlockAll,
  onClose,
  onStartRun,
}) => {
  const [tab, setTab] = useState<ForgeTab>('weapons');
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
  };

  const handleEquipPrimary = (w: WeaponType) => {
    if (save.equippedPrimary === w) return;
    const nextSecondary =
      save.equippedSecondary === w ? save.equippedPrimary : save.equippedSecondary;
    onUpdateSave({
      ...save,
      equippedPrimary: w,
      equippedSecondary: nextSecondary,
    });
    flashNotice(`主武器已装备：${WEAPON_DEFS[w].name}`);
  };

  const handleEquipSecondary = (w: WeaponType) => {
    if (save.equippedSecondary === w) return;
    const nextPrimary =
      save.equippedPrimary === w ? save.equippedSecondary : save.equippedPrimary;
    onUpdateSave({
      ...save,
      equippedPrimary: nextPrimary,
      equippedSecondary: w,
    });
    flashNotice(`副武器已装备：${WEAPON_DEFS[w].name}`);
  };

  const handleEquipMelee = (m: MeleeWeaponType) => {
    onUpdateSave({ ...save, equippedMelee: m });
    flashNotice(`近战武器已装备：${MELEE_WEAPON_DEFS[m].name}`);
  };

  const handleCraftWeapon = (recipeId: string) => {
    const next = craftSynthesisRecipe(save, recipeId);
    if (!next) return;
    onUpdateSave(next);
    const recipe =
      SYNTHESIS_RECIPES.find((r) => r.id === recipeId) ??
      SUPER_SYNTHESIS_RECIPES.find((r) => r.id === recipeId) ??
      ULTIMATE_SYNTHESIS_RECIPES.find((r) => r.id === recipeId);
    if (recipe) flashNotice(`合成成功并自动装备：${recipe.name}`);
  };

  const handleUpgradeRanged = (w: WeaponType) => {
    const next = upgradeRangedWeapon(save, w);
    if (!next) return;
    onUpdateSave(next);
    const lv = getWeaponLevel(next, w);
    flashNotice(`强化成功：${WEAPON_DEFS[w].shortName} 晋升 LV.${lv}`);
  };

  const handleUpgradeMelee = (m: MeleeWeaponType) => {
    const next = upgradeMeleeWeapon(save, m);
    if (!next) return;
    onUpdateSave(next);
    const lv = getMeleeLevel(next, m);
    const tierTag = lv === 2 ? '觉醒专属刀光!' : '极光剑气 MAX!';
    flashNotice(`强化成功：${MELEE_WEAPON_DEFS[m].shortName} LV.${lv} · ${tierTag}`);
  };

  const handleUpgradeRangedStat = (w: WeaponType, stat: WeaponStatKind) => {
    const next = upgradeRangedWeaponStat(save, w, stat);
    if (!next) return;
    onUpdateSave(next);
    const lv = getWeaponStatLevel(next, w, stat);
    flashNotice(
      `强化成功：${WEAPON_DEFS[w].shortName} ${stat === 'attack' ? '基础攻击力' : '攻击速度'} Lv.${lv}/${MAX_WEAPON_STAT_LEVEL}`
    );
  };

  const handleUpgradeMeleeStat = (m: MeleeWeaponType, stat: WeaponStatKind) => {
    const next = upgradeMeleeWeaponStat(save, m, stat);
    if (!next) return;
    onUpdateSave(next);
    const lv = getMeleeStatLevel(next, m, stat);
    flashNotice(
      `强化成功：${MELEE_WEAPON_DEFS[m].shortName} ${stat === 'attack' ? '基础攻击力' : '刀光数量'} Lv.${lv}/${MAX_WEAPON_STAT_LEVEL}`
    );
  };

  const handleCraftOrToggleRelic = (relicId: RelicId) => {
    const unlocked = save.unlockedRelics.includes(relicId);
    if (!unlocked) {
      const next = craftRelic(save, relicId);
      if (!next) return;
      onUpdateSave(next);
      flashNotice(`芯片合成完毕：${RELIC_DEFS[relicId].name}`);
      return;
    }

    const equipped = save.equippedRelics.includes(relicId);
    if (equipped) {
      onUpdateSave({
        ...save,
        equippedRelics: save.equippedRelics.filter((id) => id !== relicId),
      });
      flashNotice(`已卸下芯片：${RELIC_DEFS[relicId].name}`);
    } else if (save.equippedRelics.length < MAX_EQUIPPED_RELICS) {
      onUpdateSave({
        ...save,
        equippedRelics: [...save.equippedRelics, relicId],
      });
      flashNotice(`已装载芯片：${RELIC_DEFS[relicId].name}`);
    } else {
      flashNotice(`芯片插槽已满 (${MAX_EQUIPPED_RELICS}/${MAX_EQUIPPED_RELICS})，请先卸下一枚芯片`);
    }
  };

  const handleBuyUpgrade = (id: PermanentUpgradeId) => {
    const next = buyPermanentUpgrade(save, id);
    if (!next) return;
    onUpdateSave(next);
    const def = PERMANENT_UPGRADES.find((u) => u.id === id);
    if (def) flashNotice(`基因强化成功：${def.name} Lv.${next.upgrades[id]}`);
  };

  const handleBuyMobility = (id: MobilityUpgradeId) => {
    const next = buyMobilityUpgrade(save, id);
    if (!next) return;
    onUpdateSave(next);
    const def = MOBILITY_UPGRADES.find((u) => u.id === id);
    if (def) flashNotice(`体能进化成功：${def.name} Lv.${next.mobility[id]}`);
  };

  const maxUnlockedBC = Math.min(3, save.clears);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a10]/88 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="战备合成工坊"
      data-testid="forge-modal"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#0e1520] border border-slate-700/90 rounded-lg shadow-[0_24px_70px_rgba(0,0,0,0.9)] overflow-hidden">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[#131d2c] border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-amber-500/15 border border-amber-400/50 flex items-center justify-center">
              <Hammer className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wider text-white m-0 leading-none">
                合成工坊
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleUnlockAll && (
              <button
                type="button"
                data-testid="toggle-unlock-all-forge"
                aria-pressed={unlockAllArsenal}
                onClick={onToggleUnlockAll}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  unlockAllArsenal
                    ? 'bg-amber-950/85 hover:bg-amber-900 border-amber-400/80 text-amber-100'
                    : 'bg-[#0a1018] hover:bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <Unlock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    unlockAllArsenal ? 'text-amber-300' : 'text-slate-400'
                  }`}
                />
                <span>武备全解锁</span>
                <span
                  className={`font-mono-num text-[10px] font-bold px-1 py-0.5 rounded ${
                    unlockAllArsenal
                      ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {unlockAllArsenal ? '开' : '关'}
                </span>
              </button>
            )}

            {/* Boss Cell Difficulty Switcher */}
            <div className="flex items-center gap-1 bg-[#0a1018] border border-slate-700/80 rounded px-2 py-1">
              {[0, 1, 2, 3].map((tier) => {
                const unlocked = tier <= maxUnlockedBC;
                const active = save.difficultyTier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onUpdateSave({ ...save, difficultyTier: tier })}
                    title={unlocked ? DIFFICULTY_LABELS[tier] : '击败戈尔贡 Boss 解锁更高细胞难度'}
                    className={`px-2 py-0.5 text-xs font-mono-num font-bold rounded transition-colors ${
                      active
                        ? 'bg-red-600 text-white'
                        : unlocked
                          ? 'text-slate-300 hover:bg-slate-800 cursor-pointer'
                          : 'text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {tier}BC
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭工坊"
              className="w-9 h-9 flex items-center justify-center rounded bg-[#0a1018] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Banked Resource Strip & Active Loadout Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-[#0a1018] border-b border-slate-800/90 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-cyan-400 font-bold">◈ 能量细胞</span>
              <span
                data-testid="forge-cells"
                className="font-mono-num text-base font-extrabold text-cyan-200"
              >
                {save.cells}
              </span>
            </div>
            {ALL_MATERIAL_TYPES.map((key) => (
              <div key={key} className="flex items-center gap-1 text-slate-300">
                <span
                  className="inline-block w-2 h-2 rounded-sm"
                  style={{ backgroundColor: MATERIAL_META[key].color }}
                />
                <span>{MATERIAL_META[key].short}</span>
                <span
                  data-testid={`forge-mat-${key}`}
                  className="font-mono-num font-bold text-white"
                >
                  {save.materials[key] ?? 0}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span>出战:</span>
            <span className="font-semibold text-amber-300">
              [{WEAPON_DEFS[save.equippedPrimary].code}] {WEAPON_DEFS[save.equippedPrimary].shortName}
            </span>
            <span className="text-slate-600">/</span>
            <span className="font-semibold text-slate-200">
              [{WEAPON_DEFS[save.equippedSecondary].code}]{' '}
              {WEAPON_DEFS[save.equippedSecondary].shortName}
            </span>
            <span className="text-slate-600">/</span>
            <span className="font-semibold text-cyan-300">
              [{MELEE_WEAPON_DEFS[save.equippedMelee].code}]{' '}
              {MELEE_WEAPON_DEFS[save.equippedMelee].shortName}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono-num text-emerald-300">
              芯片 {save.equippedRelics.length}/{MAX_EQUIPPED_RELICS}
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-2 px-5 pt-3 bg-[#0e1520] border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="forge-tab-weapons"
              onClick={() => setTab('weapons')}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                tab === 'weapons'
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Swords className="w-4 h-4" />
              武器
            </button>
            <button
              type="button"
              data-testid="forge-tab-mobility"
              onClick={() => setTab('mobility')}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                tab === 'mobility'
                  ? 'border-sky-400 text-sky-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-4 h-4" />
              机动
            </button>
            <button
              type="button"
              data-testid="forge-tab-relics"
              onClick={() => setTab('relics')}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                tab === 'relics'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-4 h-4" />
              芯片 ({save.equippedRelics.length}/{MAX_EQUIPPED_RELICS})
            </button>
            <button
              type="button"
              data-testid="forge-tab-upgrades"
              onClick={() => setTab('upgrades')}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                tab === 'upgrades'
                  ? 'border-red-400 text-red-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="w-4 h-4" />
              基因
            </button>
          </div>

          {notice && (
            <span className="hidden md:inline-block text-xs font-medium text-amber-300 pb-1">
              {notice}
            </span>
          )}
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'weapons' && (
            <>
              {/* Quick Equip Panel for Already Unlocked Arsenal */}
              <section className="p-3.5 bg-[#0a1018] border border-slate-800 rounded-md space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    远程配装
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {save.unlockedRanged.map((w) => {
                      const def = WEAPON_DEFS[w];
                      const isPrimary = save.equippedPrimary === w;
                      const isSecondary = save.equippedSecondary === w;
                      return (
                        <div
                          key={w}
                          className={`flex items-center gap-1 px-2 py-1 rounded border text-xs ${
                            isPrimary
                              ? 'bg-amber-950/50 border-amber-400 text-white'
                              : isSecondary
                                ? 'bg-slate-800/80 border-sky-400/70 text-slate-100'
                                : 'bg-[#111926] border-slate-700 text-slate-300'
                          }`}
                        >
                          <span className="font-display font-bold" style={{ color: def.accentColor }}>
                            {def.code}
                          </span>
                          <span>{def.shortName}</span>
                          {def.chargeTime && (
                            <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-950/90 border border-amber-400/70 text-amber-200">
                              蓄力
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEquipPrimary(w)}
                            className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              isPrimary ? 'bg-amber-500 text-black' : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                            }`}
                          >
                            主
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEquipSecondary(w)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              isSecondary ? 'bg-sky-500 text-black' : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                            }`}
                          >
                            副
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Swords className="w-3.5 h-3.5 text-cyan-400" />
                    近战配装
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {save.unlockedMelee.map((m) => {
                      const def = MELEE_WEAPON_DEFS[m];
                      const active = save.equippedMelee === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleEquipMelee(m)}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-950/60 border-cyan-400 text-white'
                              : 'bg-[#111926] border-slate-700 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="font-display font-bold" style={{ color: def.accentColor }}>
                            {def.code}
                          </span>
                          <span>{def.shortName}</span>
                          {active && <Check className="w-3 h-3 text-cyan-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Material-Only Gun & Melee Upgrade Rack (Tier + Base Attack + Attack Speed) */}
              <section
                data-testid="forge-weapon-upgrade-section"
                className="p-3.5 bg-[#0a1018] border border-amber-500/35 rounded-md space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-amber-300 m-0 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    武器强化
                  </h3>
                </div>

                {/* Standard & Crafted Melee Upgrade Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {save.unlockedMelee
                    .filter((m) => !isBossSpecialMelee(m) && !isSuperMelee(m) && !isUltimateMelee(m))
                    .map((m) => {
                      const def = MELEE_WEAPON_DEFS[m];
                      const lv = getMeleeLevel(save, m);
                      const cost = getMeleeUpgradeCost(m, lv);
                      const canUp = !!cost && canAffordRecipe(save, cost.cells, cost.materials);
                      const atkLv = getMeleeStatLevel(save, m, 'attack');
                      const spdLv = getMeleeStatLevel(save, m, 'speed');
                      const atkCost = getMeleeStatUpgradeCost(m, 'attack', atkLv);
                      const spdCost = getMeleeStatUpgradeCost(m, 'speed', spdLv);
                      const canAtk = !!atkCost && canAffordRecipe(save, atkCost.cells, atkCost.materials);
                      const canSpd = !!spdCost && canAffordRecipe(save, spdCost.cells, spdCost.materials);
                      const stageLabel =
                        lv === 1
                          ? 'Lv.1 无刀光'
                          : lv === 2
                            ? 'Lv.2 刀光 · 伤+32%'
                            : 'Lv.3 剑气 · 伤+72%';
                      return (
                        <div
                          key={`up-melee-${m}`}
                          className={`p-3 rounded border flex flex-col justify-between gap-2 ${
                            lv >= 2
                              ? 'bg-[#0e1c29] border-cyan-500/55'
                              : 'bg-[#0f1622] border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="inline-block w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: def.accentColor }}
                                />
                                <span
                                  className="font-display font-bold text-xs"
                                  style={{ color: lv >= 2 ? def.accentColor : '#94a3b8' }}
                                >
                                  [{def.code}]
                                </span>
                                <span className="text-xs font-bold text-white">{def.name}</span>
                                <span className="text-[10px] text-slate-400">近战</span>
                              </div>
                              <p className="text-[11px] text-slate-300/90 mt-0.5 mb-0">
                                {stageLabel}
                              </p>
                            </div>
                            <span
                              className={`font-mono-num text-xs font-bold shrink-0 ${
                                lv === 3
                                  ? 'text-cyan-300'
                                  : lv === 2
                                    ? 'text-sky-300'
                                    : 'text-slate-400'
                              }`}
                            >
                              {lv === 3 ? 'LV.3 MAX' : `LV.${lv}`}
                            </span>
                          </div>

                          {/* Tier Upgrade Row */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                            {cost ? (
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                                <span className={save.cells >= cost.cells ? 'text-cyan-300 font-bold' : 'text-red-400'}>
                                  ◈{formatCellCount(cost.cells)}
                                </span>
                                {COST_MATERIAL_ORDER.map((k) => {
                                  const req = cost.materials[k] ?? 0;
                                  if (!req) return null;
                                  return (
                                    <span
                                      key={k}
                                      className={
                                        (save.materials[k] ?? 0) >= req
                                          ? k === 'boss_core'
                                            ? 'text-amber-300 font-bold'
                                            : 'text-slate-200'
                                          : 'text-red-400 font-bold'
                                      }
                                    >
                                      {MATERIAL_META[k].short}×{req}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold text-emerald-400">已满级</span>
                            )}

                            <button
                              type="button"
                              data-testid={`upgrade-melee-${m}`}
                              disabled={!canUp}
                              onClick={() => handleUpgradeMelee(m)}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors shrink-0 ${
                                canUp
                                  ? 'bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {cost ? '升阶' : 'MAX'}
                            </button>
                          </div>

                          {/* Per-Weapon Attack Power & Blade-Wave Count Upgrades */}
                          <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-800/70">
                            <button
                              type="button"
                              data-testid={`upgrade-melee-atk-${m}`}
                              disabled={!canAtk}
                              onClick={() => handleUpgradeMeleeStat(m, 'attack')}
                              className={`flex flex-col items-start px-2 py-1 rounded border text-left transition-colors ${
                                canAtk
                                  ? 'bg-[#121f2e] hover:bg-[#192b40] border-amber-500/45 text-white cursor-pointer'
                                  : 'bg-[#0b111b] border-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="w-full flex items-center justify-between text-[10px] font-bold">
                                <span className={canAtk ? 'text-amber-300' : 'text-slate-400'}>
                                  基础攻击力
                                </span>
                                <span className="font-mono-num">
                                  Lv.{atkLv}/{MAX_WEAPON_STAT_LEVEL}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono-num text-slate-300/90 mt-0.5 flex flex-wrap items-center gap-x-1 w-full">
                                {atkCost ? (
                                  <>
                                    <span>◈{formatCellCount(atkCost.cells)}</span>
                                    {COST_MATERIAL_ORDER.filter(
                                      (k) => (atkCost.materials[k] ?? 0) > 0
                                    ).map((k) => (
                                      <span
                                        key={k}
                                        className={
                                          k === 'boss_core'
                                            ? (save.materials.boss_core ?? 0) >=
                                              (atkCost.materials.boss_core ?? 0)
                                              ? 'text-amber-300 font-bold'
                                              : 'text-red-400 font-bold'
                                            : undefined
                                        }
                                      >
                                        {MATERIAL_META[k].short}×{atkCost.materials[k]}
                                      </span>
                                    ))}
                                  </>
                                ) : (
                                  <span>MAX (+{atkLv * 15}%)</span>
                                )}
                              </div>
                            </button>

                            <button
                              type="button"
                              data-testid={`upgrade-melee-spd-${m}`}
                              disabled={!canSpd}
                              onClick={() => handleUpgradeMeleeStat(m, 'speed')}
                              className={`flex flex-col items-start px-2 py-1 rounded border text-left transition-colors ${
                                canSpd
                                  ? 'bg-[#121f2e] hover:bg-[#192b40] border-sky-500/45 text-white cursor-pointer'
                                  : 'bg-[#0b111b] border-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="w-full flex items-center justify-between text-[10px] font-bold">
                                <span className={canSpd ? 'text-sky-300' : 'text-slate-400'}>
                                  刀光数量
                                </span>
                                <span className="font-mono-num">
                                  Lv.{spdLv}/{MAX_WEAPON_STAT_LEVEL}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono-num text-slate-300/90 mt-0.5 flex flex-wrap items-center gap-x-1 w-full">
                                {spdCost ? (
                                  <>
                                    <span>◈{formatCellCount(spdCost.cells)}</span>
                                    {COST_MATERIAL_ORDER.filter(
                                      (k) => (spdCost.materials[k] ?? 0) > 0
                                    ).map((k) => (
                                      <span
                                        key={k}
                                        className={
                                          k === 'boss_core'
                                            ? (save.materials.boss_core ?? 0) >=
                                              (spdCost.materials.boss_core ?? 0)
                                              ? 'text-amber-300 font-bold'
                                              : 'text-red-400 font-bold'
                                            : undefined
                                        }
                                      >
                                        {MATERIAL_META[k].short}×{spdCost.materials[k]}
                                      </span>
                                    ))}
                                  </>
                                ) : (
                                  <span>MAX (+{spdLv}道刀光)</span>
                                )}
                              </div>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Standard & Crafted Ranged Gun Upgrade Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                  {Array.from(
                    new Set<WeaponType>([...ALL_BASE_SUPPLY_WEAPONS, ...save.unlockedRanged])
                  )
                    .filter((w) => !isBossSpecialRanged(w) && !isSuperRanged(w) && !isUltimateRanged(w))
                    .map((w) => {
                      const def = WEAPON_DEFS[w];
                      const lv = getWeaponLevel(save, w);
                      const cost = getWeaponUpgradeCost(w, lv);
                      const canUp = !!cost && canAffordRecipe(save, cost.cells, cost.materials);
                      const atkLv = getWeaponStatLevel(save, w, 'attack');
                      const spdLv = getWeaponStatLevel(save, w, 'speed');
                      const atkCost = getWeaponStatUpgradeCost(w, 'attack', atkLv);
                      const spdCost = getWeaponStatUpgradeCost(w, 'speed', spdLv);
                      const canAtk = !!atkCost && canAffordRecipe(save, atkCost.cells, atkCost.materials);
                      const canSpd = !!spdCost && canAffordRecipe(save, spdCost.cells, spdCost.materials);
                      const isSupply = w !== 'rifle' && !def.synthesized;
                      return (
                        <div
                          key={`up-gun-${w}`}
                          className={`p-2.5 rounded border flex flex-col justify-between gap-2 ${
                            lv >= 2
                              ? 'bg-[#131d2c] border-amber-500/45'
                              : 'bg-[#0e1521] border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className="font-display font-extrabold text-xs"
                                  style={{ color: def.accentColor }}
                                >
                                  [{def.code}]
                                </span>
                                <span className="text-xs font-bold text-white truncate">
                                  {def.shortName}
                                </span>
                                {(() => {
                                  const tag = getAncientCategoryTag(w);
                                  return tag ? (
                                    <span
                                      className={`text-[10px] font-semibold px-1 py-0.2 rounded border shrink-0 ${tag.cls}`}
                                    >
                                      {tag.label}
                                    </span>
                                  ) : null;
                                })()}
                                {def.chargeTime && (
                                  <span className="text-[10px] font-bold px-1 py-0.2 rounded border shrink-0 bg-amber-950/85 border-amber-400/75 text-amber-200">
                                    蓄力
                                  </span>
                                )}
                                {isSupply && (
                                  <span className="text-[10px] text-amber-300/90 shrink-0">补给</span>
                                )}
                              </div>
                              <span
                                className={`font-mono-num text-[11px] font-bold shrink-0 ${
                                  lv === 3
                                    ? 'text-cyan-300'
                                    : lv === 2
                                      ? 'text-amber-300'
                                      : 'text-slate-400'
                                }`}
                              >
                                {lv === 3 ? 'MAX' : `LV.${lv}`}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300/85 mt-1 mb-0 truncate">
                              {def.levelDescriptions[lv - 1]}
                            </p>
                          </div>

                          {/* Tier Upgrade Row */}
                          <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-800/80">
                            {cost ? (
                              <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono-num">
                                <span className={save.cells >= cost.cells ? 'text-cyan-300 font-bold' : 'text-red-400'}>
                                  ◈{formatCellCount(cost.cells)}
                                </span>
                                {COST_MATERIAL_ORDER.map((k) => {
                                  const req = cost.materials[k] ?? 0;
                                  if (!req) return null;
                                  return (
                                    <span
                                      key={k}
                                      className={
                                        (save.materials[k] ?? 0) >= req
                                          ? k === 'boss_core'
                                            ? 'text-amber-300 font-bold'
                                            : 'text-slate-200'
                                          : 'text-red-400 font-bold'
                                      }
                                    >
                                      {MATERIAL_META[k].short}×{req}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold text-emerald-400">已满级</span>
                            )}

                            <button
                              type="button"
                              data-testid={`upgrade-weapon-${w}`}
                              disabled={!canUp}
                              onClick={() => handleUpgradeRanged(w)}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors shrink-0 ${
                                canUp
                                  ? 'bg-amber-600 hover:bg-amber-500 text-white cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {cost ? '升阶' : 'MAX'}
                            </button>
                          </div>

                          {/* Per-Weapon Attack Power & Attack Speed Controls */}
                          <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-slate-800/70">
                            <button
                              type="button"
                              data-testid={`upgrade-weapon-atk-${w}`}
                              disabled={!canAtk}
                              onClick={() => handleUpgradeRangedStat(w, 'attack')}
                              className={`px-1.5 py-1 rounded border text-left transition-colors ${
                                canAtk
                                  ? 'bg-[#121f2e] hover:bg-[#192b40] border-amber-500/45 text-white cursor-pointer'
                                  : 'bg-[#0a1018] border-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-bold">
                                <span className={canAtk ? 'text-amber-300' : 'text-slate-400'}>攻</span>
                                <span className="font-mono-num">
                                  {atkLv}/{MAX_WEAPON_STAT_LEVEL}
                                </span>
                              </div>
                              <div className="text-[9px] font-mono-num text-slate-300/90 flex flex-wrap items-center gap-x-1">
                                {atkCost ? (
                                  <>
                                    <span>◈{formatCellCount(atkCost.cells)}</span>
                                    {COST_MATERIAL_ORDER.filter(
                                      (k) => (atkCost.materials[k] ?? 0) > 0
                                    ).map((k) => (
                                      <span
                                        key={k}
                                        className={
                                          k === 'boss_core'
                                            ? (save.materials.boss_core ?? 0) >=
                                              (atkCost.materials.boss_core ?? 0)
                                              ? 'text-amber-300 font-bold'
                                              : 'text-red-400 font-bold'
                                            : undefined
                                        }
                                      >
                                        {MATERIAL_META[k].short}×{atkCost.materials[k]}
                                      </span>
                                    ))}
                                  </>
                                ) : (
                                  <span>+{atkLv * 14}%</span>
                                )}
                              </div>
                            </button>

                            <button
                              type="button"
                              data-testid={`upgrade-weapon-spd-${w}`}
                              disabled={!canSpd}
                              onClick={() => handleUpgradeRangedStat(w, 'speed')}
                              className={`px-1.5 py-1 rounded border text-left transition-colors ${
                                canSpd
                                  ? 'bg-[#121f2e] hover:bg-[#192b40] border-sky-500/45 text-white cursor-pointer'
                                  : 'bg-[#0a1018] border-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-bold">
                                <span className={canSpd ? 'text-sky-300' : 'text-slate-400'}>速</span>
                                <span className="font-mono-num">
                                  {spdLv}/{MAX_WEAPON_STAT_LEVEL}
                                </span>
                              </div>
                              <div className="text-[9px] font-mono-num text-slate-300/90 flex flex-wrap items-center gap-x-1">
                                {spdCost ? (
                                  <>
                                    <span>◈{formatCellCount(spdCost.cells)}</span>
                                    {COST_MATERIAL_ORDER.filter(
                                      (k) => (spdCost.materials[k] ?? 0) > 0
                                    ).map((k) => (
                                      <span
                                        key={k}
                                        className={
                                          k === 'boss_core'
                                            ? (save.materials.boss_core ?? 0) >=
                                              (spdCost.materials.boss_core ?? 0)
                                              ? 'text-amber-300 font-bold'
                                              : 'text-red-400 font-bold'
                                            : undefined
                                        }
                                      >
                                        {MATERIAL_META[k].short}×{spdCost.materials[k]}
                                      </span>
                                    ))}
                                  </>
                                ) : (
                                  <span>+{Math.round((1 / 0.91 ** spdLv - 1) * 100)}%</span>
                                )}
                              </div>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* 10-Stage Boss Special Weapons Vault (Massive Cell Costs: Tens of Thousands) */}
              <section
                data-testid="forge-boss-weapons-section"
                className="p-3.5 bg-[#120d1b] border border-fuchsia-500/45 rounded-md space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-amber-300 m-0 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-400" />
                    BOSS 武器
                  </h3>
                  <span className="text-[11px] font-mono-num text-fuchsia-300">
                    {save.defeatedBossStages?.length ?? 0}/{STAGE_IDS.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {STAGE_IDS.map((stageId) => {
                    const reward = BOSS_WEAPON_REWARDS[stageId];
                    const isMelee = reward.kind === 'melee';
                    const unlocked = isMelee
                      ? save.unlockedMelee.includes(reward.weapon as MeleeWeaponType)
                      : save.unlockedRanged.includes(reward.weapon as WeaponType);
                    const equipped = isMelee
                      ? save.equippedMelee === reward.weapon
                      : save.equippedPrimary === reward.weapon ||
                        save.equippedSecondary === reward.weapon;

                    const lv = isMelee
                      ? getMeleeLevel(save, reward.weapon as MeleeWeaponType)
                      : getWeaponLevel(save, reward.weapon as WeaponType);
                    const tierCost = isMelee
                      ? getMeleeUpgradeCost(reward.weapon as MeleeWeaponType, lv)
                      : getWeaponUpgradeCost(reward.weapon as WeaponType, lv);
                    const canTier =
                      unlocked && !!tierCost && canAffordRecipe(save, tierCost.cells, tierCost.materials);

                    const atkLv = isMelee
                      ? getMeleeStatLevel(save, reward.weapon as MeleeWeaponType, 'attack')
                      : getWeaponStatLevel(save, reward.weapon as WeaponType, 'attack');
                    const spdLv = isMelee
                      ? getMeleeStatLevel(save, reward.weapon as MeleeWeaponType, 'speed')
                      : getWeaponStatLevel(save, reward.weapon as WeaponType, 'speed');
                    const atkCost = isMelee
                      ? getMeleeStatUpgradeCost(reward.weapon as MeleeWeaponType, 'attack', atkLv)
                      : getWeaponStatUpgradeCost(reward.weapon as WeaponType, 'attack', atkLv);
                    const spdCost = isMelee
                      ? getMeleeStatUpgradeCost(reward.weapon as MeleeWeaponType, 'speed', spdLv)
                      : getWeaponStatUpgradeCost(reward.weapon as WeaponType, 'speed', spdLv);
                    const canAtk =
                      unlocked && !!atkCost && canAffordRecipe(save, atkCost.cells, atkCost.materials);
                    const canSpd =
                      unlocked && !!spdCost && canAffordRecipe(save, spdCost.cells, spdCost.materials);

                    return (
                      <div
                        key={`boss-w-${stageId}`}
                        data-testid={`boss-weapon-card-${stageId}`}
                        className={`p-3 rounded border flex flex-col justify-between gap-2 ${
                          unlocked
                            ? 'bg-[#1a1328] border-amber-400/55'
                            : 'bg-[#0d0a14] border-slate-800/90 opacity-90'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                                  STAGE {stageId}
                                </span>
                                <span
                                  className="font-display font-extrabold text-xs"
                                  style={{ color: reward.accentColor }}
                                >
                                  [{reward.code}]
                                </span>
                                <span className="text-xs font-bold text-white">{reward.name}</span>
                                {!isMelee &&
                                  (() => {
                                    const tag = getAncientCategoryTag(reward.weapon as WeaponType);
                                    const isCharge = Boolean(WEAPON_DEFS[reward.weapon as WeaponType]?.chargeTime);
                                    return (
                                      <>
                                        {tag && (
                                          <span
                                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${tag.cls}`}
                                          >
                                            {tag.label}
                                          </span>
                                        )}
                                        {isCharge && (
                                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded border shrink-0 bg-amber-950/85 border-amber-400/75 text-amber-200">
                                            蓄力
                                          </span>
                                        )}
                                      </>
                                    );
                                  })()}
                              </div>
                              <p className="text-[11px] text-slate-300/90 mt-1 mb-0 leading-snug">
                                {reward.trait}
                              </p>
                            </div>

                            {unlocked ? (
                              <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                                {lv === 3 ? 'MAX' : `LV.${lv}`}
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 shrink-0">
                                <Lock className="w-3 h-3" />
                                未解锁
                              </span>
                            )}
                          </div>
                        </div>

                        {!unlocked ? (
                          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                            <span>击败「{reward.bossName}」解锁</span>
                            <span className="font-mono-num text-fuchsia-300/80">
                              ◈{formatCellCount(tierCost?.cells ?? 15000)}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                            {/* Equip + Tier Upgrade Row */}
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1">
                                {isMelee ? (
                                  <button
                                    type="button"
                                    onClick={() => handleEquipMelee(reward.weapon as MeleeWeaponType)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                      equipped
                                        ? 'bg-cyan-500 text-black'
                                        : 'bg-slate-700 hover:bg-slate-600 text-white'
                                    }`}
                                  >
                                    {equipped ? '已装备近战' : '装备近战'}
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleEquipPrimary(reward.weapon as WeaponType)}
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                        save.equippedPrimary === reward.weapon
                                          ? 'bg-amber-500 text-black'
                                          : 'bg-slate-700 hover:bg-slate-600 text-white'
                                      }`}
                                    >
                                      主武器
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleEquipSecondary(reward.weapon as WeaponType)}
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                        save.equippedSecondary === reward.weapon
                                          ? 'bg-sky-500 text-black'
                                          : 'bg-slate-700 hover:bg-slate-600 text-white'
                                      }`}
                                    >
                                      副武器
                                    </button>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {tierCost && (
                                  <span
                                    className={`text-[10px] font-mono-num ${
                                      save.cells >= tierCost.cells ? 'text-cyan-300 font-bold' : 'text-red-400'
                                    }`}
                                  >
                                    ◈{formatCellCount(tierCost.cells)}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  data-testid={
                                    isMelee
                                      ? `upgrade-melee-${reward.weapon}`
                                      : `upgrade-weapon-${reward.weapon}`
                                  }
                                  disabled={!canTier}
                                  onClick={() =>
                                    isMelee
                                      ? handleUpgradeMelee(reward.weapon as MeleeWeaponType)
                                      : handleUpgradeRanged(reward.weapon as WeaponType)
                                  }
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                                    canTier
                                      ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white cursor-pointer'
                                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {tierCost ? '升阶' : 'MAX'}
                                </button>
                              </div>
                            </div>

                            {/* Boss Weapon Massive-Cell Attack & Speed Upgrades */}
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                data-testid={
                                  isMelee
                                    ? `upgrade-melee-atk-${reward.weapon}`
                                    : `upgrade-weapon-atk-${reward.weapon}`
                                }
                                disabled={!canAtk}
                                onClick={() =>
                                  isMelee
                                    ? handleUpgradeMeleeStat(reward.weapon as MeleeWeaponType, 'attack')
                                    : handleUpgradeRangedStat(reward.weapon as WeaponType, 'attack')
                                }
                                className={`px-2 py-1 rounded border text-left transition-colors ${
                                  canAtk
                                    ? 'bg-[#26183b] hover:bg-[#332050] border-amber-400/55 text-white cursor-pointer'
                                    : 'bg-[#0e0a17] border-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-bold">
                                  <span className={canAtk ? 'text-amber-300' : 'text-slate-400'}>
                                    基础攻击力
                                  </span>
                                  <span className="font-mono-num">
                                    Lv.{atkLv}/{MAX_WEAPON_STAT_LEVEL}
                                  </span>
                                </div>
                                <div className="text-[9px] font-mono-num text-slate-300/90 truncate">
                                  {atkCost
                                    ? `◈${formatCellCount(atkCost.cells)} ` +
                                      (['alloy', 'plasma', 'xeno', 'quantum'] as MaterialType[])
                                        .filter((k) => (atkCost.materials[k] ?? 0) > 0)
                                        .map((k) => `${MATERIAL_META[k].short}×${atkCost.materials[k]}`)
                                        .join(' ')
                                    : 'MAX'}
                                </div>
                              </button>

                              <button
                                type="button"
                                data-testid={
                                  isMelee
                                    ? `upgrade-melee-spd-${reward.weapon}`
                                    : `upgrade-weapon-spd-${reward.weapon}`
                                }
                                disabled={!canSpd}
                                onClick={() =>
                                  isMelee
                                    ? handleUpgradeMeleeStat(reward.weapon as MeleeWeaponType, 'speed')
                                    : handleUpgradeRangedStat(reward.weapon as WeaponType, 'speed')
                                }
                                className={`px-2 py-1 rounded border text-left transition-colors ${
                                  canSpd
                                    ? 'bg-[#26183b] hover:bg-[#332050] border-sky-400/55 text-white cursor-pointer'
                                    : 'bg-[#0e0a17] border-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-bold">
                                  <span className={canSpd ? 'text-sky-300' : 'text-slate-400'}>
                                    {isMelee ? '刀光数量' : '攻击速度'}
                                  </span>
                                  <span className="font-mono-num">
                                    Lv.{spdLv}/{MAX_WEAPON_STAT_LEVEL}
                                  </span>
                                </div>
                                <div className="text-[9px] font-mono-num text-slate-300/90 truncate">
                                  {spdCost
                                    ? `◈${formatCellCount(spdCost.cells)} ` +
                                      (['alloy', 'plasma', 'xeno', 'quantum'] as MaterialType[])
                                        .filter((k) => (spdCost.materials[k] ?? 0) > 0)
                                        .map((k) => `${MATERIAL_META[k].short}×${spdCost.materials[k]}`)
                                        .join(' ')
                                    : isMelee
                                      ? `MAX (+${spdLv}道刀光)`
                                      : 'MAX'}
                                </div>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Super & Ultimate Evolution Synthesis Forge Sections */}
              {(
                [
                  {
                    sectionKey: 'super',
                    testId: 'forge-super-weapons-section',
                    title: '超级武器',
                    subtitle: '满级合成武器 ×2 + 星核 + 8k 细胞',
                    recipes: SUPER_SYNTHESIS_RECIPES,
                    containerCls: 'bg-[#0b1724] border-sky-400/50',
                    titleCls: 'text-sky-300',
                    badgeText: (isMelee: boolean) => (isMelee ? '超级近战' : '超级远程'),
                    craftBtnCls: 'bg-sky-600 hover:bg-sky-500 text-white',
                    upgradeBtnCls: 'bg-sky-600 hover:bg-sky-500 text-white',
                  },
                  {
                    sectionKey: 'ultimate',
                    testId: 'forge-ultimate-weapons-section',
                    title: '终极武器',
                    subtitle: 'BOSS 武器 ×2 + 星核 + 3万 细胞',
                    recipes: ULTIMATE_SYNTHESIS_RECIPES,
                    containerCls: 'bg-[#1a0f1d] border-amber-400/60',
                    titleCls: 'text-amber-300',
                    badgeText: (isMelee: boolean) => (isMelee ? '终极近战' : '终极远程'),
                    craftBtnCls: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold',
                    upgradeBtnCls: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold',
                  },
                ] as const
              ).map((sec) => {
                const unlockedCount = sec.recipes.filter((r) =>
                  r.kind === 'ranged'
                    ? save.unlockedRanged.includes(r.resultWeapon as WeaponType)
                    : save.unlockedMelee.includes(r.resultWeapon as MeleeWeaponType)
                ).length;

                return (
                  <section
                    key={sec.sectionKey}
                    data-testid={sec.testId}
                    className={`p-3.5 border rounded-md space-y-3 ${sec.containerCls}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className={`text-sm font-bold m-0 flex items-center gap-1.5 ${sec.titleCls}`}>
                          <Sparkles className="w-4 h-4 shrink-0" />
                          {sec.title}
                        </h3>
                        <p className="text-[11px] text-slate-300/80 mt-0.5 mb-0">{sec.subtitle}</p>
                      </div>
                      <span className="text-[11px] font-mono-num text-amber-200">
                        已铸造 {unlockedCount}/{sec.recipes.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {sec.recipes.map((recipe: SynthesisRecipe) => {
                        const isMelee = recipe.kind === 'melee';
                        const unlocked = isMelee
                          ? save.unlockedMelee.includes(recipe.resultWeapon as MeleeWeaponType)
                          : save.unlockedRanged.includes(recipe.resultWeapon as WeaponType);
                        const equipped = isMelee
                          ? save.equippedMelee === recipe.resultWeapon
                          : save.equippedPrimary === recipe.resultWeapon ||
                            save.equippedSecondary === recipe.resultWeapon;
                        const canCraft = canCraftAdvancedRecipe(save, recipe);

                        const lv = isMelee
                          ? getMeleeLevel(save, recipe.resultWeapon as MeleeWeaponType)
                          : getWeaponLevel(save, recipe.resultWeapon as WeaponType);
                        const tierCost = isMelee
                          ? getMeleeUpgradeCost(recipe.resultWeapon as MeleeWeaponType, lv)
                          : getWeaponUpgradeCost(recipe.resultWeapon as WeaponType, lv);
                        const canTier =
                          unlocked &&
                          !!tierCost &&
                          canAffordRecipe(save, tierCost.cells, tierCost.materials);

                        const atkLv = isMelee
                          ? getMeleeStatLevel(save, recipe.resultWeapon as MeleeWeaponType, 'attack')
                          : getWeaponStatLevel(save, recipe.resultWeapon as WeaponType, 'attack');
                        const spdLv = isMelee
                          ? getMeleeStatLevel(save, recipe.resultWeapon as MeleeWeaponType, 'speed')
                          : getWeaponStatLevel(save, recipe.resultWeapon as WeaponType, 'speed');
                        const atkCost = isMelee
                          ? getMeleeStatUpgradeCost(recipe.resultWeapon as MeleeWeaponType, 'attack', atkLv)
                          : getWeaponStatUpgradeCost(recipe.resultWeapon as WeaponType, 'attack', atkLv);
                        const spdCost = isMelee
                          ? getMeleeStatUpgradeCost(recipe.resultWeapon as MeleeWeaponType, 'speed', spdLv)
                          : getWeaponStatUpgradeCost(recipe.resultWeapon as WeaponType, 'speed', spdLv);
                        const canAtk =
                          unlocked &&
                          !!atkCost &&
                          canAffordRecipe(save, atkCost.cells, atkCost.materials);
                        const canSpd =
                          unlocked &&
                          !!spdCost &&
                          canAffordRecipe(save, spdCost.cells, spdCost.materials);

                        return (
                          <div
                            key={recipe.id}
                            data-testid={`advanced-recipe-${recipe.id}`}
                            className={`p-3 rounded border flex flex-col justify-between gap-2 ${
                              unlocked
                                ? sec.sectionKey === 'ultimate'
                                  ? 'bg-[#25152b] border-amber-400/70'
                                  : 'bg-[#102436] border-sky-400/65'
                                : 'bg-[#0b111b]/95 border-slate-800'
                            }`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700"
                                      style={{ color: recipe.accentColor }}
                                    >
                                      {sec.badgeText(isMelee)}
                                    </span>
                                    <span className="text-xs font-bold text-white">{recipe.name}</span>
                                    {!isMelee &&
                                      (() => {
                                        const tag = getAncientCategoryTag(recipe.resultWeapon as WeaponType);
                                        const isCharge = Boolean(
                                          WEAPON_DEFS[recipe.resultWeapon as WeaponType]?.chargeTime
                                        );
                                        return (
                                          <>
                                            {tag && (
                                              <span
                                                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${tag.cls}`}
                                              >
                                                {tag.label}
                                              </span>
                                            )}
                                            {isCharge && (
                                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded border shrink-0 bg-amber-950/85 border-amber-400/75 text-amber-200">
                                                蓄力
                                              </span>
                                            )}
                                          </>
                                        );
                                      })()}
                                  </div>
                                  <p className="text-[11px] text-slate-300/90 mt-1 mb-0 leading-snug">
                                    {recipe.description}
                                  </p>
                                </div>
                                {unlocked ? (
                                  <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                                    {lv === 3 ? 'MAX' : `LV.${lv}`}
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 shrink-0">
                                    <Lock className="w-3 h-3" />
                                    未铸造
                                  </span>
                                )}
                              </div>

                              {/* Prerequisite weapon status checklist */}
                              {!unlocked && (
                                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                                  {(recipe.requiredMaxWeapons ?? []).map((reqW) => {
                                    const reqUnlocked = isMelee
                                      ? save.unlockedMelee.includes(reqW as MeleeWeaponType)
                                      : save.unlockedRanged.includes(reqW as WeaponType);
                                    const reqLv = isMelee
                                      ? getMeleeLevel(save, reqW as MeleeWeaponType)
                                      : getWeaponLevel(save, reqW as WeaponType);
                                    const met = reqUnlocked && reqLv >= 3;
                                    const label = isMelee
                                      ? MELEE_WEAPON_DEFS[reqW as MeleeWeaponType]?.shortName ?? reqW
                                      : WEAPON_DEFS[reqW as WeaponType]?.shortName ?? reqW;
                                    return (
                                      <span
                                        key={reqW}
                                        className={`px-1.5 py-0.5 rounded border font-mono-num ${
                                          met
                                            ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                                            : 'bg-slate-900/90 border-red-500/45 text-red-300'
                                        }`}
                                      >
                                        {label} {reqUnlocked ? `LV.${reqLv}/3` : '未解锁'} {met ? '✓' : '✗'}
                                      </span>
                                    );
                                  })}
                                  {(recipe.requiredUnlockedWeapons ?? []).map((reqW) => {
                                    const met = isMelee
                                      ? save.unlockedMelee.includes(reqW as MeleeWeaponType)
                                      : save.unlockedRanged.includes(reqW as WeaponType);
                                    const label = isMelee
                                      ? MELEE_WEAPON_DEFS[reqW as MeleeWeaponType]?.shortName ?? reqW
                                      : WEAPON_DEFS[reqW as WeaponType]?.shortName ?? reqW;
                                    return (
                                      <span
                                        key={reqW}
                                        className={`px-1.5 py-0.5 rounded border font-mono-num ${
                                          met
                                            ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                                            : 'bg-slate-900/90 border-red-500/45 text-red-300'
                                        }`}
                                      >
                                        {label} {met ? '已解锁 ✓' : '需击败BOSS ✗'}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {!unlocked ? (
                              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
                                  <span
                                    className={
                                      save.cells >= recipe.cellCost
                                        ? 'text-cyan-300 font-bold'
                                        : 'text-red-400'
                                    }
                                  >
                                    ◈{formatCellCount(recipe.cellCost)}
                                  </span>
                                  {ALL_MATERIAL_TYPES.map((k) => {
                                    const req = recipe.materials[k] ?? 0;
                                    if (!req) return null;
                                    const ok = (save.materials[k] ?? 0) >= req;
                                    return (
                                      <span key={k} className={ok ? 'text-slate-200' : 'text-red-400'}>
                                        {MATERIAL_META[k].short}×{req}
                                      </span>
                                    );
                                  })}
                                </div>

                                <button
                                  type="button"
                                  data-testid={`craft-${recipe.id}`}
                                  disabled={!canCraft}
                                  onClick={() => handleCraftWeapon(recipe.id)}
                                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors shrink-0 ${
                                    canCraft
                                      ? `${sec.craftBtnCls} cursor-pointer`
                                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3" />
                                  合成
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1">
                                    {isMelee ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleEquipMelee(recipe.resultWeapon as MeleeWeaponType)
                                        }
                                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                          equipped
                                            ? 'bg-cyan-500 text-black'
                                            : 'bg-slate-700 hover:bg-slate-600 text-white'
                                        }`}
                                      >
                                        {equipped ? '已装备近战' : '装备近战'}
                                      </button>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleEquipPrimary(recipe.resultWeapon as WeaponType)
                                          }
                                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                            save.equippedPrimary === recipe.resultWeapon
                                              ? 'bg-amber-500 text-black'
                                              : 'bg-slate-700 hover:bg-slate-600 text-white'
                                          }`}
                                        >
                                          主武器
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleEquipSecondary(recipe.resultWeapon as WeaponType)
                                          }
                                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                            save.equippedSecondary === recipe.resultWeapon
                                              ? 'bg-sky-500 text-black'
                                              : 'bg-slate-700 hover:bg-slate-600 text-white'
                                          }`}
                                        >
                                          副武器
                                        </button>
                                      </>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    {tierCost && (
                                      <span
                                        className={`text-[10px] font-mono-num ${
                                          save.cells >= tierCost.cells
                                            ? 'text-cyan-300 font-bold'
                                            : 'text-red-400'
                                        }`}
                                      >
                                        ◈{formatCellCount(tierCost.cells)}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      data-testid={
                                        isMelee
                                          ? `upgrade-melee-${recipe.resultWeapon}`
                                          : `upgrade-weapon-${recipe.resultWeapon}`
                                      }
                                      disabled={!canTier}
                                      onClick={() =>
                                        isMelee
                                          ? handleUpgradeMelee(recipe.resultWeapon as MeleeWeaponType)
                                          : handleUpgradeRanged(recipe.resultWeapon as WeaponType)
                                      }
                                      className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                                        canTier
                                          ? `${sec.upgradeBtnCls} cursor-pointer`
                                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                      }`}
                                    >
                                      {tierCost ? '升阶' : 'MAX'}
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    disabled={!canAtk}
                                    onClick={() =>
                                      isMelee
                                        ? handleUpgradeMeleeStat(
                                            recipe.resultWeapon as MeleeWeaponType,
                                            'attack'
                                          )
                                        : handleUpgradeRangedStat(
                                            recipe.resultWeapon as WeaponType,
                                            'attack'
                                          )
                                    }
                                    className={`px-2 py-1 rounded border text-left transition-colors ${
                                      canAtk
                                        ? 'bg-[#1a2234] hover:bg-[#23314a] border-amber-400/55 text-white cursor-pointer'
                                        : 'bg-[#0c1018] border-slate-800 text-slate-500 cursor-not-allowed'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-[10px] font-bold">
                                      <span className={canAtk ? 'text-amber-300' : 'text-slate-400'}>
                                        基础攻击力
                                      </span>
                                      <span className="font-mono-num">
                                        Lv.{atkLv}/{MAX_WEAPON_STAT_LEVEL}
                                      </span>
                                    </div>
                                    <div className="text-[9px] font-mono-num text-slate-300/90 flex flex-wrap items-center gap-x-1 mt-0.5">
                                      {atkCost ? (
                                        <>
                                          <span>◈{formatCellCount(atkCost.cells)}</span>
                                          {COST_MATERIAL_ORDER.filter(
                                            (k) => (atkCost.materials[k] ?? 0) > 0
                                          ).map((k) => (
                                            <span
                                              key={k}
                                              className={
                                                k === 'boss_core'
                                                  ? (save.materials.boss_core ?? 0) >=
                                                    (atkCost.materials.boss_core ?? 0)
                                                    ? 'text-amber-300 font-bold'
                                                    : 'text-red-400 font-bold'
                                                  : undefined
                                              }
                                            >
                                              {MATERIAL_META[k].short}×{atkCost.materials[k]}
                                            </span>
                                          ))}
                                        </>
                                      ) : (
                                        <span>MAX</span>
                                      )}
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={!canSpd}
                                    onClick={() =>
                                      isMelee
                                        ? handleUpgradeMeleeStat(
                                            recipe.resultWeapon as MeleeWeaponType,
                                            'speed'
                                          )
                                        : handleUpgradeRangedStat(
                                            recipe.resultWeapon as WeaponType,
                                            'speed'
                                          )
                                    }
                                    className={`px-2 py-1 rounded border text-left transition-colors ${
                                      canSpd
                                        ? 'bg-[#1a2234] hover:bg-[#23314a] border-sky-400/55 text-white cursor-pointer'
                                        : 'bg-[#0c1018] border-slate-800 text-slate-500 cursor-not-allowed'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-[10px] font-bold">
                                      <span className={canSpd ? 'text-sky-300' : 'text-slate-400'}>
                                        {isMelee ? '刀光数量' : '攻击速度'}
                                      </span>
                                      <span className="font-mono-num">
                                        Lv.{spdLv}/{MAX_WEAPON_STAT_LEVEL}
                                      </span>
                                    </div>
                                    <div className="text-[9px] font-mono-num text-slate-300/90 flex flex-wrap items-center gap-x-1 mt-0.5">
                                      {spdCost ? (
                                        <>
                                          <span>◈{formatCellCount(spdCost.cells)}</span>
                                          {COST_MATERIAL_ORDER.filter(
                                            (k) => (spdCost.materials[k] ?? 0) > 0
                                          ).map((k) => (
                                            <span
                                              key={k}
                                              className={
                                                k === 'boss_core'
                                                  ? (save.materials.boss_core ?? 0) >=
                                                    (spdCost.materials.boss_core ?? 0)
                                                    ? 'text-amber-300 font-bold'
                                                    : 'text-red-400 font-bold'
                                                  : undefined
                                              }
                                            >
                                              {MATERIAL_META[k].short}×{spdCost.materials[k]}
                                            </span>
                                          ))}
                                        </>
                                      ) : (
                                        <span>{isMelee ? `MAX (+${spdLv}道刀光)` : 'MAX'}</span>
                                      )}
                                    </div>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {/* Synthesis Blueprints Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SYNTHESIS_RECIPES.map((recipe) => {
                  const unlocked =
                    recipe.kind === 'ranged'
                      ? save.unlockedRanged.includes(recipe.resultWeapon as WeaponType)
                      : save.unlockedMelee.includes(recipe.resultWeapon as MeleeWeaponType);
                  const equipped =
                    recipe.kind === 'ranged'
                      ? save.equippedPrimary === recipe.resultWeapon ||
                        save.equippedSecondary === recipe.resultWeapon
                      : save.equippedMelee === recipe.resultWeapon;
                  const affordable = canAffordRecipe(save, recipe.cellCost, recipe.materials);

                  return (
                    <div
                      key={recipe.id}
                      className={`flex flex-col justify-between p-4 rounded-md border ${
                        unlocked
                          ? 'bg-[#111c29] border-slate-700/90'
                          : 'bg-[#0b111b] border-slate-800/90'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className="text-xs font-bold uppercase tracking-wider"
                                style={{ color: recipe.accentColor }}
                              >
                                {recipe.kind === 'melee' ? '近战兵器' : '合成远程'}
                              </span>
                              {recipe.kind === 'ranged' &&
                                (() => {
                                  const tag = getAncientCategoryTag(recipe.resultWeapon as WeaponType);
                                  return tag ? (
                                    <span
                                      className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${tag.cls}`}
                                    >
                                      {tag.label}
                                    </span>
                                  ) : null;
                                })()}
                              <span className="text-[11px] text-slate-400">
                                {recipe.formulaLabel}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-white mt-0.5 mb-1">
                              {recipe.name}
                            </h3>
                          </div>
                          {unlocked && (
                            <span className="text-[11px] font-semibold text-emerald-400 shrink-0">
                              {equipped ? '已装备' : '已解锁'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300/85 leading-relaxed m-0">
                          {recipe.description}
                        </p>
                      </div>

                      <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        {unlocked ? (
                          <span className="text-xs text-slate-400">已解锁</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                            <span
                              className={
                                save.cells >= recipe.cellCost ? 'text-cyan-300 font-bold' : 'text-red-400'
                              }
                            >
                              ◈ {recipe.cellCost}
                            </span>
                            {(['alloy', 'plasma', 'xeno', 'quantum'] as MaterialType[]).map((k) => {
                              const req = recipe.materials[k] ?? 0;
                              if (!req) return null;
                              const ok = save.materials[k] >= req;
                              return (
                                <span
                                  key={k}
                                  className={ok ? 'text-slate-200' : 'text-red-400'}
                                >
                                  {MATERIAL_META[k].short}×{req}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() =>
                              recipe.kind === 'ranged'
                                ? handleEquipPrimary(recipe.resultWeapon as WeaponType)
                                : handleEquipMelee(recipe.resultWeapon as MeleeWeaponType)
                            }
                            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                              equipped
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-amber-600 hover:bg-amber-500 text-white'
                            }`}
                          >
                            {equipped ? '出战中' : '装备'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!affordable}
                            onClick={() => handleCraftWeapon(recipe.id)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                              affordable
                                ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer'
                                : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            合成
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'mobility' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span className="font-mono-num text-sky-300 font-semibold">
                  跳跃：{save.mobility.doubleJump === 0 ? '单段' : save.mobility.doubleJump === 1 ? '二段' : '三段'} · 钩爪：
                  {save.mobility.grappleHook === 0 ? '未解锁' : `Lv.${save.mobility.grappleHook}`}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {MOBILITY_UPGRADES.map((mob) => {
                  const lv = save.mobility[mob.id];
                  const isMax = lv >= mob.maxLevel;
                  const cost = getMobilityUpgradeCost(mob, lv);
                  const mats = getMobilityUpgradeMaterials(mob, lv);
                  const canBuy = !isMax && canAffordRecipe(save, cost, mats);
                  const nextTierDesc = !isMax ? mob.tierDescriptions[lv] : mob.tierDescriptions[mob.maxLevel - 1];

                  return (
                    <div
                      key={mob.id}
                      className={`flex flex-col justify-between p-3 rounded-md border ${
                        lv > 0
                          ? 'bg-[#0e1b29] border-sky-500/50'
                          : 'bg-[#0b111b] border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <h3 className="text-sm font-bold text-white m-0">{mob.name}</h3>
                            <span className="text-[11px] font-semibold" style={{ color: mob.accentColor }}>
                              {mob.tag}
                            </span>
                          </div>
                          <span className="font-mono-num text-xs font-bold text-sky-300">
                            Lv.{lv}/{mob.maxLevel}
                          </span>
                        </div>

                        <p className="text-xs text-slate-200/90 mt-1.5 mb-2 leading-snug">
                          {nextTierDesc}
                        </p>

                        <div className="flex gap-1.5">
                          {Array.from({ length: mob.maxLevel }).map((_, i) => (
                            <div
                              key={i}
                              className="h-1.5 flex-1 rounded-sm"
                              style={{
                                backgroundColor: i < lv ? mob.accentColor : '#1e293b',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        {isMax ? (
                          <span className="font-mono-num text-xs font-bold text-emerald-400">
                            已达最高阶
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                            <span
                              className={
                                save.cells >= cost ? 'text-cyan-300 font-bold' : 'text-red-400'
                              }
                            >
                              ◈ {cost}
                            </span>
                            {(['alloy', 'plasma', 'xeno', 'quantum'] as MaterialType[]).map((k) => {
                              const req = mats[k] ?? 0;
                              if (!req) return null;
                              return (
                                <span
                                  key={k}
                                  className={save.materials[k] >= req ? 'text-slate-200' : 'text-red-400'}
                                >
                                  {MATERIAL_META[k].short}×{req}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        <button
                          type="button"
                          data-testid={`mobility-${mob.id}`}
                          disabled={!canBuy}
                          onClick={() => handleBuyMobility(mob.id)}
                          className={`px-3 py-1 rounded text-xs font-semibold transition-colors shrink-0 ${
                            canBuy
                              ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'MAX' : lv === 0 ? '解锁' : '升级'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'relics' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span className="font-mono-num text-emerald-300 font-semibold">
                  槽位 {save.equippedRelics.length}/{MAX_EQUIPPED_RELICS}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(Object.keys(RELIC_DEFS) as RelicId[]).map((id) => {
                const def = RELIC_DEFS[id];
                const unlocked = save.unlockedRelics.includes(id);
                const equipped = save.equippedRelics.includes(id);
                const affordable = canAffordRecipe(save, def.cellCost, def.materials);

                return (
                  <div
                    key={id}
                    className={`flex flex-col justify-between p-4 rounded-md border ${
                      equipped
                        ? 'bg-[#12212c] border-cyan-400/80'
                        : unlocked
                          ? 'bg-[#111c29] border-slate-700'
                          : 'bg-[#0b111b] border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Shield className="w-4 h-4 shrink-0" style={{ color: def.accentColor }} />
                          <h3 className="text-base font-bold text-white m-0">{def.name}</h3>
                        </div>
                        <span
                          className="text-xs font-semibold"
                          style={{ color: def.accentColor }}
                        >
                          {def.shortTag}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300/85 mt-2 mb-0 leading-relaxed">
                        {def.description}
                      </p>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      {unlocked ? (
                        <span className="text-xs text-emerald-400 font-medium">
                          {equipped ? '已装备' : '未装备'}
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                          <span
                            className={
                              save.cells >= def.cellCost ? 'text-cyan-300 font-bold' : 'text-red-400'
                            }
                          >
                            ◈ {def.cellCost}
                          </span>
                          {(['alloy', 'plasma', 'xeno', 'quantum'] as MaterialType[]).map((k) => {
                            const req = def.materials[k] ?? 0;
                            if (!req) return null;
                            return (
                              <span
                                key={k}
                                className={save.materials[k] >= req ? 'text-slate-200' : 'text-red-400'}
                              >
                                {MATERIAL_META[k].short}×{req}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={!unlocked && !affordable}
                        onClick={() => handleCraftOrToggleRelic(id)}
                        className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                          equipped
                            ? 'bg-slate-700 hover:bg-slate-600 text-slate-100 cursor-pointer'
                            : unlocked
                              ? 'bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer'
                              : affordable
                                ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? '卸下' : unlocked ? '装备' : '合成'}
                      </button>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {PERMANENT_UPGRADES.map((up) => {
                const lv = save.upgrades[up.id];
                const isMax = lv >= up.maxLevel;
                const cost = getPermanentUpgradeCost(up, lv);
                const mats = getPermanentUpgradeMaterials(up, lv);
                const canBuy = !isMax && canAffordRecipe(save, cost, mats);

                return (
                  <div
                    key={up.id}
                    className="flex flex-col justify-between p-4 bg-[#0b111b] border border-slate-800 rounded-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-white m-0">{up.name}</h3>
                        <span className="font-mono-num text-sm font-bold text-amber-300">
                          Lv.{lv}/{up.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300/85 mt-1.5 mb-3">{up.effectPerLevel}</p>

                      {/* Level Progress Segments */}
                      <div className="flex gap-1.5">
                        {Array.from({ length: up.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-2 flex-1 rounded-sm ${
                              i < lv ? 'bg-amber-400' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      {isMax ? (
                        <span className="font-mono-num text-xs font-bold text-emerald-400">
                          已达最高阶
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                          <span
                            className={
                              save.cells >= cost ? 'text-cyan-300 font-bold' : 'text-red-400'
                            }
                          >
                            ◈ {cost}
                          </span>
                          {(['alloy', 'plasma', 'xeno', 'quantum'] as MaterialType[]).map((k) => {
                            const req = mats[k] ?? 0;
                            if (!req) return null;
                            return (
                              <span
                                key={k}
                                className={save.materials[k] >= req ? 'text-slate-200' : 'text-red-400'}
                              >
                                {MATERIAL_META[k].short}×{req}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      <button
                        type="button"
                        data-testid={`upgrade-${up.id}`}
                        disabled={!canBuy}
                        onClick={() => handleBuyUpgrade(up.id)}
                        className={`px-3.5 py-1.5 rounded text-xs font-semibold transition-colors shrink-0 ${
                          canBuy
                            ? 'bg-amber-600 hover:bg-amber-500 text-white cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAX' : '升级'}
                      </button>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <footer className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#131d2c] border-t border-slate-800">
          <span className="text-xs text-slate-400">
            {DIFFICULTY_LABELS[save.difficultyTier]} · 第 {save.runCount + 1} 轮
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              返回
            </button>
            <button
              type="button"
              data-testid="forge-start-run"
              onClick={onStartRun}
              className="flex items-center gap-2 px-5 py-2 rounded text-sm font-semibold bg-[#dc2626] hover:bg-[#ef4444] text-white cursor-pointer"
            >
              <Play className="w-4 h-4" />
              开始任务
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
