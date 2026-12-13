import type {
  GameSnapshot,
  MaterialBag,
  MaterialType,
  MeleeWeaponType,
  MetaSaveData,
  PermanentUpgradeId,
  RelicId,
  RunLoadout,
  StageId,
  WeaponStatKind,
  WeaponType,
} from './types';
import { getStageEnemyDifficulty } from './stages';

export const META_STORAGE_KEY = 'contra_deadcells_meta_v1';
export const MAX_EQUIPPED_RELICS = 4;

export interface MaterialMeta {
  id: MaterialType;
  name: string;
  short: string;
  color: string;
}

export const MATERIAL_META: Record<MaterialType, MaterialMeta> = {
  alloy: { id: 'alloy', name: '高密度合金', short: '合金', color: '#94a3b8' },
  plasma: { id: 'plasma', name: '等离子晶核', short: '晶核', color: '#38bdf8' },
  xeno: { id: 'xeno', name: '异形生物核', short: '生物核', color: '#f43f5e' },
  quantum: { id: 'quantum', name: '量子火控芯', short: '量子芯', color: '#a855f7' },
  boss_core: { id: 'boss_core', name: '领主星核', short: '星核', color: '#fbbf24' },
};

export const ALL_MATERIAL_TYPES: MaterialType[] = [
  'alloy',
  'plasma',
  'xeno',
  'quantum',
  'boss_core',
];

export interface SynthesisRecipe {
  id: string;
  kind: 'ranged' | 'melee';
  tier?: 'standard' | 'super' | 'ultimate';
  resultWeapon: WeaponType | MeleeWeaponType;
  name: string;
  formulaLabel: string;
  description: string;
  cellCost: number;
  materials: Partial<MaterialBag>;
  requiredMaxWeapons?: Array<WeaponType | MeleeWeaponType>;
  requiredUnlockedWeapons?: Array<WeaponType | MeleeWeaponType>;
  accentColor: string;
}

export const SYNTHESIS_RECIPES: SynthesisRecipe[] = [
  // Base Unlockable Melee Weapons
  {
    id: 'craft_plasma_katana',
    kind: 'melee',
    resultWeapon: 'plasma_katana',
    name: '等离子斩舰刀',
    formulaLabel: '战术刀 + 合金×3 + 晶核×2',
    description: '超长拔刀斩 · 穿透等离子剑气',
    cellCost: 75,
    materials: { alloy: 3, plasma: 2 },
    accentColor: '#38bdf8',
  },
  {
    id: 'craft_war_hammer',
    kind: 'melee',
    resultWeapon: 'war_hammer',
    name: '重型震地战锤',
    formulaLabel: '合金×5 + 晶核×1',
    description: '重击震地波 · 强力破盾眩晕',
    cellCost: 85,
    materials: { alloy: 5, plasma: 1 },
    accentColor: '#f59e0b',
  },
  {
    id: 'craft_chainsaw',
    kind: 'melee',
    resultWeapon: 'chainsaw',
    name: '链锯电浆刃',
    formulaLabel: '合金×3 + 生物核×2',
    description: '高频多段撕裂 · 额外掉落细胞',
    cellCost: 105,
    materials: { alloy: 3, xeno: 2 },
    accentColor: '#ef4444',
  },
  // Synthesized Super-Ranged Weapons
  {
    id: 'synth_inferno_spread',
    kind: 'ranged',
    resultWeapon: 'inferno_spread',
    name: '炼狱散射炮 [SF]',
    formulaLabel: '散弹(S) + 火焰(F)',
    description: '5~7发扇形炎弹 · 命中二次爆燃',
    cellCost: 150,
    materials: { alloy: 5, plasma: 4 },
    accentColor: '#f97316',
  },
  {
    id: 'synth_prism_laser',
    kind: 'ranged',
    resultWeapon: 'prism_laser',
    name: '棱镜追踪激光 [LH]',
    formulaLabel: '激光(L) + 追踪(H)',
    description: '穿盾折返激光 · 锁敌直击弱点',
    cellCost: 180,
    materials: { plasma: 5, quantum: 3 },
    accentColor: '#38bdf8',
  },
  {
    id: 'synth_storm_vulcan',
    kind: 'ranged',
    resultWeapon: 'storm_vulcan',
    name: '雷暴电弧机枪 [ML]',
    formulaLabel: '重机枪(M) + 激光(L)',
    description: '连发穿甲弹 · 命中触发连锁闪电',
    cellCost: 165,
    materials: { alloy: 5, plasma: 3, quantum: 3 },
    accentColor: '#60a5fa',
  },
  {
    id: 'synth_nova_homing',
    kind: 'ranged',
    resultWeapon: 'nova_homing',
    name: '星爆追踪蜂群 [HF]',
    formulaLabel: '追踪(H) + 火焰(F)',
    description: '齐射追踪导弹 · 大范围连锁爆破',
    cellCost: 210,
    materials: { alloy: 3, xeno: 5, quantum: 3 },
    accentColor: '#22c55e',
  },
  {
    id: 'synth_cryo_shatter',
    kind: 'ranged',
    resultWeapon: 'cryo_shatter',
    name: '寒霜暴雨梨花针 [SL]',
    formulaLabel: '散弹(S) + 激光(L)',
    description: '唐门机关银针暴雨 · 贯穿急冻+冰花爆裂',
    cellCost: 195,
    materials: { alloy: 4, plasma: 5, quantum: 2 },
    accentColor: '#22d3ee',
  },
  {
    id: 'synth_plasma_rail',
    kind: 'ranged',
    resultWeapon: 'plasma_rail',
    name: '神臂穿云强弓 [RL]',
    formulaLabel: '步枪(R) + 激光(L)',
    description: '宋代神臂重弓 · 极速翠玉重箭十层破甲',
    cellCost: 225,
    materials: { alloy: 5, plasma: 5, quantum: 4 },
    accentColor: '#10b981',
  },
  {
    id: 'synth_magma_gatling',
    kind: 'ranged',
    resultWeapon: 'magma_gatling',
    name: '赤焰诸葛连弩 [MF]',
    formulaLabel: '重机枪(M) + 火焰(F)',
    description: '三国机关连弩 · 极速赤焰箭雨焚地',
    cellCost: 235,
    materials: { alloy: 6, plasma: 4, xeno: 4 },
    accentColor: '#fb7185',
  },
  {
    id: 'synth_void_seeker',
    kind: 'ranged',
    resultWeapon: 'void_seeker',
    name: '玄影雷光手里剑 [SH]',
    formulaLabel: '散弹(S) + 追踪(H)',
    description: '自旋十字雷镖 · 弧线追魂锁敌链雷',
    cellCost: 250,
    materials: { plasma: 5, xeno: 4, quantum: 5 },
    accentColor: '#c084fc',
  },
  // Synthesized Super-Melee Weapons
  {
    id: 'synth_fusion_greatsword',
    kind: 'melee',
    resultWeapon: 'fusion_greatsword',
    name: '聚变斩舰大剑 [EX]',
    formulaLabel: '斩舰刀 + 震地锤 + 生物核',
    description: '巨幅烈焰剑气 · 破盾冲击 + 宽域弹反',
    cellCost: 260,
    materials: { alloy: 6, plasma: 4, xeno: 5 },
    accentColor: '#fb7185',
  },
  {
    id: 'synth_twin_arc_blades',
    kind: 'melee',
    resultWeapon: 'twin_arc_blades',
    name: '双生电弧光刃 [EX]',
    formulaLabel: '战术刀 + 链锯刃 + 量子芯',
    description: '极速连斩链雷 · 弹反充能护盾',
    cellCost: 270,
    materials: { alloy: 4, plasma: 6, quantum: 5 },
    accentColor: '#a855f7',
  },
  {
    id: 'synth_cryo_halberd',
    kind: 'melee',
    resultWeapon: 'cryo_halberd',
    name: '冰魄裂空战戟 [CH]',
    formulaLabel: '斩舰刀 + 震地锤 + 晶核',
    description: '超长冰寒刺劈 · 减速破盾 + 冰矛剑气',
    cellCost: 255,
    materials: { alloy: 5, plasma: 6, quantum: 3 },
    accentColor: '#22d3ee',
  },
  {
    id: 'synth_quantum_whip',
    kind: 'melee',
    resultWeapon: 'quantum_whip',
    name: '量子星链光鞭 [QW]',
    formulaLabel: '链锯刃 + 战术刀 + 量子芯',
    description: '超宽域清弹光鞭 · 附带星链闪电',
    cellCost: 285,
    materials: { alloy: 4, plasma: 5, xeno: 4, quantum: 5 },
    accentColor: '#e879f9',
  },
];

// === SUPER WEAPON RECIPES (Requires 2 Lv.3 MAX Synthesized Weapons + Boss/Mini-Boss 星核 + 8,000 Cells) ===
export const SUPER_SYNTHESIS_RECIPES: SynthesisRecipe[] = [
  {
    id: 'super_chrono_prism_orb',
    kind: 'ranged',
    tier: 'super',
    resultWeapon: 'chrono_prism_orb',
    name: '太极八卦玄冰镜 [S1]',
    formulaLabel: '满级棱镜激光 + 暴雨梨花针 + 星核',
    description: '缓行旋转八卦冰镜，周期正交激射寒冰银针并碎冰裂解',
    cellCost: 8000,
    materials: { boss_core: 4, plasma: 8, quantum: 6 },
    requiredMaxWeapons: ['prism_laser', 'cryo_shatter'],
    accentColor: '#38bdf8',
  },
  {
    id: 'super_supernova_ricochet',
    kind: 'ranged',
    tier: 'super',
    resultWeapon: 'supernova_ricochet',
    name: '哪吒烈焰风火轮 [S2]',
    formulaLabel: '满级炼狱散射 + 诸葛连弩 + 星核',
    description: '炽焰风火轮 3 次弹跳，每次落地溅射三枚火镖并焚地',
    cellCost: 8000,
    materials: { boss_core: 4, alloy: 8, xeno: 6 },
    requiredMaxWeapons: ['inferno_spread', 'magma_gatling'],
    accentColor: '#fb923c',
  },
  {
    id: 'super_tempest_boomerang',
    kind: 'ranged',
    tier: 'super',
    resultWeapon: 'tempest_boomerang',
    name: '乾坤雷霆日月轮 [S3]',
    formulaLabel: '满级雷暴机枪 + 玄影手里剑 + 星核',
    description: '双联日月乾坤圈，悬停落雷后折返回旋双段贯穿',
    cellCost: 8000,
    materials: { boss_core: 4, plasma: 6, quantum: 8 },
    requiredMaxWeapons: ['storm_vulcan', 'void_seeker'],
    accentColor: '#a78bfa',
  },
  {
    id: 'super_singularity_mortar',
    kind: 'ranged',
    tier: 'super',
    resultWeapon: 'singularity_mortar',
    name: '黑洞引力聚爆炮 [S4]',
    formulaLabel: '满级星爆蜂群 + 神臂穿云弓 + 星核',
    description: '奇点核心聚怪牵引，坍缩炸裂穿甲追踪磁轨针',
    cellCost: 8000,
    materials: { boss_core: 4, alloy: 6, xeno: 6, quantum: 6 },
    requiredMaxWeapons: ['nova_homing', 'plasma_rail'],
    accentColor: '#34d399',
  },
  {
    id: 'super_eclipse_glaive',
    kind: 'melee',
    tier: 'super',
    resultWeapon: 'eclipse_glaive',
    name: '蚀日双相裂界刃 [SM1]',
    formulaLabel: '满级聚变大剑 + 冰魄战戟 + 星核',
    description: '冰火双螺旋交叉刀光 · 热冲击大范围碎盾爆破',
    cellCost: 8000,
    materials: { boss_core: 4, alloy: 8, plasma: 8 },
    requiredMaxWeapons: ['fusion_greatsword', 'cryo_halberd'],
    accentColor: '#f43f5e',
  },
  {
    id: 'super_hyperion_chainblade',
    kind: 'melee',
    tier: 'super',
    resultWeapon: 'hyperion_chainblade',
    name: '海伯利安量子雷链 [SM2]',
    formulaLabel: '满级双生电弧刃 + 量子光鞭 + 星核',
    description: '超宽域清弹链刃 · 多目标高压雷链 + 星弧剑气',
    cellCost: 8000,
    materials: { boss_core: 4, plasma: 6, xeno: 6, quantum: 8 },
    requiredMaxWeapons: ['twin_arc_blades', 'quantum_whip'],
    accentColor: '#e879f9',
  },
];

// === ULTIMATE WEAPON RECIPES (Requires 2 Boss Weapons + Boss/Mini-Boss 星核 + 30,000 Cells) ===
export const ULTIMATE_SYNTHESIS_RECIPES: SynthesisRecipe[] = [
  {
    id: 'ult_omega_cataclysm',
    kind: 'ranged',
    tier: 'ultimate',
    resultWeapon: 'omega_cataclysm',
    name: '轩辕射日天弓 [U1]',
    formulaLabel: '戈尔贡重炮[B1] + 破军床弩[B9] + 星核',
    description: '射日金箭贯穿敌阵，命中引动九霄天罚金柱并链雷爆裂',
    cellCost: 30000,
    materials: { boss_core: 8, alloy: 12, plasma: 10, quantum: 10 },
    requiredUnlockedWeapons: ['gorgon_cannon', 'aegis_star_cannon'],
    accentColor: '#f59e0b',
  },
  {
    id: 'ult_zero_point_leviathan',
    kind: 'ranged',
    tier: 'ultimate',
    resultWeapon: 'zero_point_leviathan',
    name: '绝对零度利维坦 [U2]',
    formulaLabel: '极霜榴弹[B4] + 青冥飞剑[B7] + 星核',
    description: '双螺旋零度鱼雷 · 极寒冰爆分裂追踪穿透冰枪',
    cellCost: 30000,
    materials: { boss_core: 8, alloy: 10, plasma: 12, xeno: 8 },
    requiredUnlockedWeapons: ['frostbite_howitzer', 'leviathan_torpedo'],
    accentColor: '#06b6d4',
  },
  {
    id: 'ult_hivemind_oblivion',
    kind: 'ranged',
    tier: 'ultimate',
    resultWeapon: 'hivemind_oblivion',
    name: '诛仙万剑归宗匣 [U3]',
    formulaLabel: '落日神弓[B2] + 母皇湮灭[B6] + 星核',
    description: '紫金主飞剑穿盾贯空，沿途自动御出追踪子飞剑与紫霄链雷',
    cellCost: 30000,
    materials: { boss_core: 8, plasma: 10, xeno: 12, quantum: 10 },
    requiredUnlockedWeapons: ['phantom_railgun', 'crimson_hive'],
    accentColor: '#d946ef',
  },
  {
    id: 'ult_abyssal_dragon_blade',
    kind: 'melee',
    tier: 'ultimate',
    resultWeapon: 'abyssal_dragon_blade',
    name: '沧溟焚天龙皇刃 [UM1]',
    formulaLabel: '深渊镰刃[B3] + 龙炎斩刃[B8] + 星核',
    description: '牵引敌阵释放沧溟炎龙波 · 高额碎盾爆破',
    cellCost: 30000,
    materials: { boss_core: 8, alloy: 12, xeno: 10, quantum: 8 },
    requiredUnlockedWeapons: ['abyss_reaper', 'wyrm_inferno_blade'],
    accentColor: '#fb7185',
  },
  {
    id: 'ult_celestial_reaper',
    kind: 'melee',
    tier: 'ultimate',
    resultWeapon: 'celestial_reaper',
    name: '苍穹虚空终焉镰 [UM2]',
    formulaLabel: '泰坦巨刃[B5] + 真神虚空镰[B10] + 星核',
    description: '三重星陨月轮 + 连锁天雷 · 超大弹反与震眩破盾',
    cellCost: 30000,
    materials: { boss_core: 8, alloy: 10, plasma: 10, xeno: 10, quantum: 10 },
    requiredUnlockedWeapons: ['titan_breaker', 'falcon_god_scythe'],
    accentColor: '#facc15',
  },
];

export interface RelicDefinition {
  id: RelicId;
  name: string;
  shortTag: string;
  description: string;
  cellCost: number;
  materials: Partial<MaterialBag>;
  accentColor: string;
}

export const RELIC_DEFS: Record<RelicId, RelicDefinition> = {
  nano_plating: {
    id: 'nano_plating',
    name: '纳米复合装甲',
    shortTag: '+2生命上限',
    description: '生命上限 +2，复活或换区获得 6 秒护盾',
    cellCost: 95,
    materials: { alloy: 4, plasma: 1 },
    accentColor: '#38bdf8',
  },
  parry_capacitor: {
    id: 'parry_capacitor',
    name: '弹反超载电容',
    shortTag: '弹反回血增伤',
    description: '弹反伤害 ×2.5，每 2 次弹反回血 +1',
    cellCost: 120,
    materials: { plasma: 4, quantum: 1 },
    accentColor: '#22d3ee',
  },
  berserk_injector: {
    id: 'berserk_injector',
    name: '狂战肾上腺素',
    shortTag: '近战触发狂暴',
    description: '近战击杀触发 5 秒狂暴（射速+38%、移速+18%）',
    cellCost: 115,
    materials: { alloy: 3, xeno: 3 },
    accentColor: '#ef4444',
  },
  cell_harvester: {
    id: 'cell_harvester',
    name: '细胞磁力增幅器',
    shortTag: '掉落+50%吸附',
    description: '细胞与材料掉落 +50%，大幅扩大磁吸范围',
    cellCost: 90,
    materials: { plasma: 3, quantum: 2 },
    accentColor: '#fbbf24',
  },
  overclock_mag: {
    id: 'overclock_mag',
    name: '热能过载弹匣',
    shortTag: '远程伤害+25%',
    description: '远程伤害 +25%、射速 +15%',
    cellCost: 165,
    materials: { plasma: 3, quantum: 4 },
    accentColor: '#f97316',
  },
  phase_thruster: {
    id: 'phase_thruster',
    name: '相位翻滚推进器',
    shortTag: '闪避减CD+雷爆',
    description: '翻滚冷却减半（0.38s），原地留下电浆爆雷',
    cellCost: 135,
    materials: { plasma: 3, xeno: 3 },
    accentColor: '#a855f7',
  },
  weakpoint_lens: {
    id: 'weakpoint_lens',
    name: '弱点剖析目镜',
    shortTag: 'BOSS弱点×1.75',
    description: 'BOSS 弱点倍率升至 ×1.75，缩短翻滚/钩爪冷却',
    cellCost: 160,
    materials: { plasma: 4, quantum: 3 },
    accentColor: '#facc15',
  },
  vampiric_core: {
    id: 'vampiric_core',
    name: '噬魂再生核心',
    shortTag: '10连杀回血',
    description: '每击杀 10 名敌人回复 1 点生命',
    cellCost: 175,
    materials: { alloy: 3, xeno: 5 },
    accentColor: '#f43f5e',
  },
  frost_amp: {
    id: 'frost_amp',
    name: '极寒低温模块',
    shortTag: '命中减速35%',
    description: '攻击命中施加 2.2 秒冰冻减速（-35%）',
    cellCost: 150,
    materials: { plasma: 5, alloy: 2 },
    accentColor: '#22d3ee',
  },
  chain_dynamo: {
    id: 'chain_dynamo',
    name: '雷霆连锁线圈',
    shortTag: '4射/近战链雷',
    description: '每第 4 枪或近战命中释放连锁闪电',
    cellCost: 185,
    materials: { plasma: 4, quantum: 4 },
    accentColor: '#60a5fa',
  },
  boss_slayer: {
    id: 'boss_slayer',
    name: '巨兽猎杀协议',
    shortTag: '对BOSS伤+22%',
    description: '对 BOSS 本体及炮塔伤害 +22%',
    cellCost: 210,
    materials: { alloy: 4, xeno: 4, quantum: 3 },
    accentColor: '#fb923c',
  },
  aegis_reactor: {
    id: 'aegis_reactor',
    name: '圣盾充能反应堆',
    shortTag: '18s周期护盾',
    description: '连续 18 秒无伤自动获得 3.5 秒护盾',
    cellCost: 195,
    materials: { alloy: 5, plasma: 4, quantum: 2 },
    accentColor: '#34d399',
  },
};

export interface PermanentUpgradeDef {
  id: PermanentUpgradeId;
  name: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  materialTiers: Partial<MaterialBag>[];
  effectPerLevel: string;
}

export const PERMANENT_UPGRADES: PermanentUpgradeDef[] = [
  {
    id: 'vitality',
    name: '生命外壳',
    maxLevel: 5,
    baseCost: 55,
    costStep: 50,
    materialTiers: [
      { alloy: 1 },
      { alloy: 2, plasma: 1 },
      { alloy: 3, xeno: 1 },
      { alloy: 4, xeno: 2 },
      { alloy: 5, xeno: 3, quantum: 1 },
    ],
    effectPerLevel: '每级生命 +1 · Lv.3/满级各 +1 复活',
  },
  {
    id: 'firepower',
    name: '弹道超频',
    maxLevel: 5,
    baseCost: 65,
    costStep: 55,
    materialTiers: [
      { plasma: 1 },
      { alloy: 1, plasma: 2 },
      { plasma: 3, quantum: 1 },
      { plasma: 4, quantum: 2 },
      { plasma: 5, quantum: 3 },
    ],
    effectPerLevel: '每级远程伤害 +15%',
  },
  {
    id: 'bladeMastery',
    name: '刀刃共振',
    maxLevel: 5,
    baseCost: 55,
    costStep: 50,
    materialTiers: [
      { alloy: 1 },
      { alloy: 2, xeno: 1 },
      { alloy: 3, xeno: 2 },
      { alloy: 4, xeno: 3 },
      { alloy: 5, xeno: 4, quantum: 1 },
    ],
    effectPerLevel: '每级近战伤害 +22% · 扩大劈砍范围',
  },
  {
    id: 'salvage',
    name: '战地搜刮',
    maxLevel: 4,
    baseCost: 45,
    costStep: 45,
    materialTiers: [
      { alloy: 1 },
      { alloy: 2, plasma: 1 },
      { alloy: 3, plasma: 2, quantum: 1 },
      { alloy: 4, plasma: 3, quantum: 2 },
    ],
    effectPerLevel: '每级细胞获取 +25% · 提升掉率',
  },
  {
    id: 'swiftness',
    name: '神经反射',
    maxLevel: 5,
    baseCost: 60,
    costStep: 50,
    materialTiers: [
      { plasma: 1 },
      { alloy: 1, plasma: 2 },
      { plasma: 3, xeno: 1 },
      { plasma: 4, xeno: 2 },
      { plasma: 5, quantum: 2 },
    ],
    effectPerLevel: '每级移速 +5% · 全攻速 +6%',
  },
  {
    id: 'critGene',
    name: '猎杀基因',
    maxLevel: 5,
    baseCost: 70,
    costStep: 60,
    materialTiers: [
      { xeno: 1 },
      { alloy: 1, xeno: 2 },
      { xeno: 3, quantum: 1 },
      { xeno: 4, quantum: 2 },
      { xeno: 5, quantum: 3 },
    ],
    effectPerLevel: '每级暴击率 +7%（1.6× 暴击伤害）',
  },
  {
    id: 'armorPlate',
    name: '硬化甲壳',
    maxLevel: 4,
    baseCost: 65,
    costStep: 55,
    materialTiers: [
      { alloy: 2 },
      { alloy: 3, plasma: 1 },
      { alloy: 4, xeno: 2 },
      { alloy: 5, xeno: 3, quantum: 2 },
    ],
    effectPerLevel: '每级受击无敌 +0.25s · 满级复活带 3s 护盾',
  },
  {
    id: 'tacticalGenius',
    name: '战术直觉',
    maxLevel: 4,
    baseCost: 75,
    costStep: 65,
    materialTiers: [
      { quantum: 1 },
      { plasma: 2, quantum: 1 },
      { plasma: 3, quantum: 2 },
      { alloy: 3, plasma: 4, quantum: 3 },
    ],
    effectPerLevel: '每级翻滚/钩爪冷却 -8% · BOSS 弱点伤 +8%',
  },
];

export interface MobilityUpgradeDef {
  id: 'jumpPower' | 'doubleJump' | 'grappleHook' | 'airThruster';
  name: string;
  tag: string;
  maxLevel: number;
  costs: number[];
  materialCosts: Partial<MaterialBag>[];
  tierDescriptions: string[];
  accentColor: string;
}

export const MOBILITY_UPGRADES: MobilityUpgradeDef[] = [
  {
    id: 'doubleJump',
    name: '喷射多段跳',
    tag: '制空跃迁',
    maxLevel: 2,
    costs: [60, 145],
    materialCosts: [{ alloy: 2 }, { alloy: 4, plasma: 3 }],
    tierDescriptions: ['Lv.1 解锁二段跳', 'Lv.2 升级三段跳'],
    accentColor: '#38bdf8',
  },
  {
    id: 'grappleHook',
    name: '战术钩爪 [E]',
    tag: '飞檐抓敌',
    maxLevel: 2,
    costs: [70, 160],
    materialCosts: [{ alloy: 2, plasma: 1 }, { alloy: 4, quantum: 2 }],
    tierDescriptions: [
      'Lv.1 按 E 锚定高台或勾向敌人并重置滞空跳',
      'Lv.2 冷却减半、射程提升，勾中破盾雷击眩晕',
    ],
    accentColor: '#f59e0b',
  },
  {
    id: 'jumpPower',
    name: '下肢液压',
    tag: '纵跃增强',
    maxLevel: 3,
    costs: [45, 95, 155],
    materialCosts: [{ alloy: 1 }, { alloy: 2, plasma: 1 }, { alloy: 4, xeno: 2 }],
    tierDescriptions: [
      'Lv.1 跳跃 +11% · 移速 +6%',
      'Lv.2 跳跃 +22% · 移速 +12%',
      'Lv.3 跳跃 +33% · 移速 +18%',
    ],
    accentColor: '#4ade80',
  },
  {
    id: 'airThruster',
    name: '空中翻滚',
    tag: '无敌机动',
    maxLevel: 2,
    costs: [65, 140],
    materialCosts: [{ plasma: 2 }, { plasma: 3, quantum: 2 }],
    tierDescriptions: [
      'Lv.1 支持半空翻滚并缩短冷却',
      'Lv.2 空中翻滚/钩爪落地获得 2.2s 疾速暴击',
    ],
    accentColor: '#c084fc',
  },
];

export function getPermanentUpgradeCost(
  def: PermanentUpgradeDef,
  currentLevel: number
): number {
  return def.baseCost + currentLevel * def.costStep;
}

export function getPermanentUpgradeMaterials(
  def: PermanentUpgradeDef,
  currentLevel: number
): Partial<MaterialBag> {
  return def.materialTiers[currentLevel] ?? def.materialTiers[def.materialTiers.length - 1] ?? {};
}

export function getMobilityUpgradeCost(
  def: MobilityUpgradeDef,
  currentLevel: number
): number {
  return def.costs[currentLevel] ?? def.costs[def.costs.length - 1];
}

export function getMobilityUpgradeMaterials(
  def: MobilityUpgradeDef,
  currentLevel: number
): Partial<MaterialBag> {
  return (
    def.materialCosts[currentLevel] ?? def.materialCosts[def.materialCosts.length - 1] ?? {}
  );
}

export const MAX_WEAPON_STAT_LEVEL = 5;

export interface BossWeaponReward {
  stageId: StageId;
  bossName: string;
  kind: 'ranged' | 'melee';
  weapon: WeaponType | MeleeWeaponType;
  name: string;
  code: string;
  trait: string;
  accentColor: string;
}

export const BOSS_WEAPON_REWARDS: Record<StageId, BossWeaponReward> = {
  1: {
    stageId: 1,
    bossName: '第1关 · 戈尔贡防卫墙',
    kind: 'ranged',
    weapon: 'gorgon_cannon',
    name: '戈尔贡攻城重炮',
    code: 'B1',
    trait: '破盾重型爆炎炮弹 · 大范围灼烧爆破',
    accentColor: '#ea580c',
  },
  2: {
    stageId: 2,
    bossName: '第2关 · 异形防卫核',
    kind: 'ranged',
    weapon: 'phantom_railgun',
    name: '落日穿心神弓',
    code: 'B2',
    trait: '上古神弓双发星箭 · 穿透护盾并触发紫雷链电',
    accentColor: '#818cf8',
  },
  3: {
    stageId: 3,
    bossName: '第3关 · 瀑布铁腕巨魔',
    kind: 'melee',
    weapon: 'abyss_reaper',
    name: '深渊铁腕镰刃',
    code: 'B3',
    trait: '超宽苍翠潮汐镰斩 · 破盾弹反与双月浪刃',
    accentColor: '#14b8a6',
  },
  4: {
    stageId: 4,
    bossName: '第4关 · 极地装甲雪车',
    kind: 'ranged',
    weapon: 'frostbite_howitzer',
    name: '极霜冰魄榴弹炮',
    code: 'B4',
    trait: '多发霜爆榴弹 · 范围急冻眩晕敌军',
    accentColor: '#06b6d4',
  },
  5: {
    stageId: 5,
    bossName: '第5关 · 泰坦重装机甲',
    kind: 'melee',
    weapon: 'titan_breaker',
    name: '泰坦裂空巨刃',
    code: 'B5',
    trait: '熔核光束重斩 · 金红裂空刀光与震地冲击',
    accentColor: '#fbbf24',
  },
  6: {
    stageId: 6,
    bossName: '第6关 · 红隼异形母皇心核',
    kind: 'ranged',
    weapon: 'crimson_hive',
    name: '红隼母皇湮灭炮',
    code: 'B6',
    trait: '多联异形电浆追踪虫群 · 爆破链雷清屏',
    accentColor: '#e879f9',
  },
  7: {
    stageId: 7,
    bossName: '第7关 · 利维坦深海潜艇母舰',
    kind: 'ranged',
    weapon: 'leviathan_torpedo',
    name: '青冥御剑飞剑匣',
    code: 'B7',
    trait: '多柄青冥飞剑游龙锁敌 · 贯穿并触发沧浪剑气爆',
    accentColor: '#0ea5e9',
  },
  8: {
    stageId: 8,
    bossName: '第8关 · 炼狱熔岩巨龙',
    kind: 'melee',
    weapon: 'wyrm_inferno_blade',
    name: '熔岩龙炎斩刃',
    code: 'B8',
    trait: '炽炎龙息刀光 · 斩击释放焚地火海波',
    accentColor: '#ff5500',
  },
  9: {
    stageId: 9,
    bossName: '第9关 · 宙斯盾轨道母舰',
    kind: 'ranged',
    weapon: 'aegis_star_cannon',
    name: '破军三弓床弩',
    code: 'B9',
    trait: '攻城三弓巨弩重矛箭 · 超强穿甲与天雷爆破',
    accentColor: '#6366f1',
  },
  10: {
    stageId: 10,
    bossName: '第10关 · 红隼异星真神',
    kind: 'melee',
    weapon: 'falcon_god_scythe',
    name: '红隼真神虚空镰',
    code: 'B10',
    trait: '终极三重星镰斩 · 链雷破盾与宽域弹反',
    accentColor: '#f43f5e',
  },
};

export const ALL_BASE_SUPPLY_WEAPONS: WeaponType[] = [
  'rifle',
  'machine',
  'spread',
  'laser',
  'fire',
  'homing',
];

export const ALL_BOSS_RANGED_WEAPONS: WeaponType[] = [
  'gorgon_cannon',
  'phantom_railgun',
  'frostbite_howitzer',
  'crimson_hive',
  'leviathan_torpedo',
  'aegis_star_cannon',
];

export const ALL_BOSS_MELEE_WEAPONS: MeleeWeaponType[] = [
  'abyss_reaper',
  'titan_breaker',
  'wyrm_inferno_blade',
  'falcon_god_scythe',
];

export const ALL_SUPER_RANGED_WEAPONS: WeaponType[] = [
  'chrono_prism_orb',
  'supernova_ricochet',
  'tempest_boomerang',
  'singularity_mortar',
];

export const ALL_ULTIMATE_RANGED_WEAPONS: WeaponType[] = [
  'omega_cataclysm',
  'zero_point_leviathan',
  'hivemind_oblivion',
];

export const ALL_SUPER_MELEE_WEAPONS: MeleeWeaponType[] = [
  'eclipse_glaive',
  'hyperion_chainblade',
];

export const ALL_ULTIMATE_MELEE_WEAPONS: MeleeWeaponType[] = [
  'abyssal_dragon_blade',
  'celestial_reaper',
];

export const ALL_WEAPON_TYPES: WeaponType[] = [
  'rifle',
  'machine',
  'spread',
  'laser',
  'fire',
  'homing',
  'inferno_spread',
  'prism_laser',
  'storm_vulcan',
  'nova_homing',
  'cryo_shatter',
  'plasma_rail',
  'magma_gatling',
  'void_seeker',
  'gorgon_cannon',
  'phantom_railgun',
  'frostbite_howitzer',
  'crimson_hive',
  'leviathan_torpedo',
  'aegis_star_cannon',
  ...ALL_SUPER_RANGED_WEAPONS,
  ...ALL_ULTIMATE_RANGED_WEAPONS,
];

export const ALL_MELEE_TYPES: MeleeWeaponType[] = [
  'vibro_blade',
  'plasma_katana',
  'war_hammer',
  'chainsaw',
  'fusion_greatsword',
  'twin_arc_blades',
  'cryo_halberd',
  'quantum_whip',
  'abyss_reaper',
  'titan_breaker',
  'wyrm_inferno_blade',
  'falcon_god_scythe',
  ...ALL_SUPER_MELEE_WEAPONS,
  ...ALL_ULTIMATE_MELEE_WEAPONS,
];

const SYNTH_RANGED_SET = new Set<WeaponType>([
  'inferno_spread',
  'prism_laser',
  'storm_vulcan',
  'nova_homing',
  'cryo_shatter',
  'plasma_rail',
  'magma_gatling',
  'void_seeker',
]);

const BOSS_RANGED_SET = new Set<WeaponType>(ALL_BOSS_RANGED_WEAPONS);
const SUPER_RANGED_SET = new Set<WeaponType>(ALL_SUPER_RANGED_WEAPONS);
const ULTIMATE_RANGED_SET = new Set<WeaponType>(ALL_ULTIMATE_RANGED_WEAPONS);
const SYNTH_MELEE_SET = new Set<MeleeWeaponType>([
  'fusion_greatsword',
  'twin_arc_blades',
  'cryo_halberd',
  'quantum_whip',
]);
const BOSS_MELEE_SET = new Set<MeleeWeaponType>(ALL_BOSS_MELEE_WEAPONS);
const SUPER_MELEE_SET = new Set<MeleeWeaponType>(ALL_SUPER_MELEE_WEAPONS);
const ULTIMATE_MELEE_SET = new Set<MeleeWeaponType>(ALL_ULTIMATE_MELEE_WEAPONS);

export function isBossSpecialRanged(weapon: WeaponType): boolean {
  return BOSS_RANGED_SET.has(weapon);
}

export function isBossSpecialMelee(melee: MeleeWeaponType): boolean {
  return BOSS_MELEE_SET.has(melee);
}

export function isSuperRanged(weapon: WeaponType): boolean {
  return SUPER_RANGED_SET.has(weapon);
}

export function isUltimateRanged(weapon: WeaponType): boolean {
  return ULTIMATE_RANGED_SET.has(weapon);
}

export function isSuperMelee(melee: MeleeWeaponType): boolean {
  return SUPER_MELEE_SET.has(melee);
}

export function isUltimateMelee(melee: MeleeWeaponType): boolean {
  return ULTIMATE_MELEE_SET.has(melee);
}

export function formatCellCount(cells: number): string {
  if (cells >= 10000) {
    const wan = cells / 10000;
    return `${Number.isInteger(wan) ? wan.toFixed(0) : wan.toFixed(1)}万`;
  }
  return String(cells);
}

export function getWeaponLevel(save: MetaSaveData, weapon: WeaponType): 1 | 2 | 3 {
  const lv = save.weaponLevels?.[weapon];
  return lv === 3 ? 3 : lv === 2 ? 2 : 1;
}

export function getMeleeLevel(save: MetaSaveData, melee: MeleeWeaponType): 1 | 2 | 3 {
  const lv = save.meleeLevels?.[melee];
  return lv === 3 ? 3 : lv === 2 ? 2 : 1;
}

export function getWeaponStatLevel(
  save: MetaSaveData,
  weapon: WeaponType,
  stat: WeaponStatKind
): number {
  const map = stat === 'attack' ? save.weaponAttackLevels : save.weaponSpeedLevels;
  return Math.max(0, Math.min(MAX_WEAPON_STAT_LEVEL, map?.[weapon] ?? 0));
}

export function getMeleeStatLevel(
  save: MetaSaveData,
  melee: MeleeWeaponType,
  stat: WeaponStatKind
): number {
  const map = stat === 'attack' ? save.meleeAttackLevels : save.meleeSpeedLevels;
  return Math.max(0, Math.min(MAX_WEAPON_STAT_LEVEL, map?.[melee] ?? 0));
}

export function getWeaponUpgradeCost(
  weapon: WeaponType,
  currentLevel: 1 | 2 | 3
): { cells: number; materials: Partial<MaterialBag> } | null {
  if (currentLevel >= 3) return null;
  if (ULTIMATE_RANGED_SET.has(weapon)) {
    return currentLevel === 1
      ? { cells: 24000, materials: { boss_core: 12, alloy: 8, plasma: 8, quantum: 6 } }
      : { cells: 52000, materials: { boss_core: 20, alloy: 12, plasma: 12, xeno: 8, quantum: 8 } };
  }
  if (SUPER_RANGED_SET.has(weapon)) {
    return currentLevel === 1
      ? { cells: 9500, materials: { boss_core: 6, alloy: 5, plasma: 5, quantum: 3 } }
      : { cells: 20000, materials: { boss_core: 10, alloy: 8, plasma: 8, xeno: 5, quantum: 5 } };
  }
  if (BOSS_RANGED_SET.has(weapon)) {
    return currentLevel === 1
      ? { cells: 15000, materials: { alloy: 6, plasma: 5, xeno: 3, quantum: 3 } }
      : { cells: 38000, materials: { alloy: 10, plasma: 8, xeno: 6, quantum: 6 } };
  }
  const isSynth = SYNTH_RANGED_SET.has(weapon);
  if (currentLevel === 1) {
    if (weapon === 'rifle') {
      return { cells: 45, materials: { alloy: 2, plasma: 1 } };
    }
    if (isSynth) {
      return { cells: 110, materials: { alloy: 3, plasma: 2, quantum: 1 } };
    }
    if (weapon === 'laser' || weapon === 'homing') {
      return { cells: 65, materials: { alloy: 2, plasma: 2 } };
    }
    return { cells: 55, materials: { alloy: 2, plasma: 1 } };
  }
  // Lv.2 -> Lv.3 MAX
  if (weapon === 'rifle') {
    return { cells: 105, materials: { alloy: 3, plasma: 2, quantum: 1 } };
  }
  if (isSynth) {
    return { cells: 210, materials: { alloy: 5, plasma: 4, xeno: 2, quantum: 2 } };
  }
  if (weapon === 'laser' || weapon === 'homing') {
    return { cells: 145, materials: { alloy: 3, plasma: 3, quantum: 2 } };
  }
  return { cells: 125, materials: { alloy: 4, plasma: 2, xeno: 1 } };
}

export function getMeleeUpgradeCost(
  melee: MeleeWeaponType,
  currentLevel: 1 | 2 | 3
): { cells: number; materials: Partial<MaterialBag> } | null {
  if (currentLevel >= 3) return null;
  if (ULTIMATE_MELEE_SET.has(melee)) {
    return currentLevel === 1
      ? { cells: 24000, materials: { boss_core: 12, alloy: 8, plasma: 6, xeno: 8 } }
      : { cells: 52000, materials: { boss_core: 20, alloy: 12, plasma: 10, xeno: 12, quantum: 6 } };
  }
  if (SUPER_MELEE_SET.has(melee)) {
    return currentLevel === 1
      ? { cells: 9500, materials: { boss_core: 6, alloy: 5, plasma: 4, xeno: 4 } }
      : { cells: 20000, materials: { boss_core: 10, alloy: 8, plasma: 6, xeno: 6, quantum: 4 } };
  }
  if (BOSS_MELEE_SET.has(melee)) {
    return currentLevel === 1
      ? { cells: 15000, materials: { alloy: 6, plasma: 4, xeno: 4, quantum: 2 } }
      : { cells: 38000, materials: { alloy: 10, plasma: 8, xeno: 8, quantum: 5 } };
  }
  const isSynth = SYNTH_MELEE_SET.has(melee);
  if (currentLevel === 1) {
    // Lv.1 (无刀光) -> Lv.2 (觉醒刀光)
    if (melee === 'vibro_blade') {
      return { cells: 50, materials: { alloy: 2, plasma: 1 } };
    }
    if (isSynth) {
      return { cells: 120, materials: { alloy: 3, plasma: 2, xeno: 2 } };
    }
    return { cells: 75, materials: { alloy: 3, plasma: 1, xeno: 1 } };
  }
  // Lv.2 (觉醒刀光) -> Lv.3 MAX (极光剑气)
  if (melee === 'vibro_blade') {
    return { cells: 115, materials: { alloy: 3, plasma: 2, xeno: 1 } };
  }
  if (isSynth) {
    return { cells: 220, materials: { alloy: 5, plasma: 4, xeno: 3, quantum: 2 } };
  }
  return { cells: 155, materials: { alloy: 4, plasma: 3, xeno: 2 } };
}

const BOSS_STAT_CELL_COSTS = [10000, 18000, 28000, 40000, 55000];
const SUPER_STAT_CELL_COSTS = [6000, 11000, 17000, 25000, 36000];
const ULTIMATE_STAT_CELL_COSTS = [16000, 26000, 38000, 54000, 72000];
export const SUPER_STAT_BOSS_CORE_COSTS = [6, 10, 14, 18, 24] as const;
export const ULTIMATE_STAT_BOSS_CORE_COSTS = [12, 20, 28, 38, 50] as const;

export function getWeaponStatUpgradeCost(
  weapon: WeaponType,
  stat: WeaponStatKind,
  currentLevel: number
): { cells: number; materials: Partial<MaterialBag> } | null {
  if (currentLevel >= MAX_WEAPON_STAT_LEVEL) return null;
  if (ULTIMATE_RANGED_SET.has(weapon)) {
    const cells = ULTIMATE_STAT_CELL_COSTS[currentLevel] ?? 72000;
    const bossCore = ULTIMATE_STAT_BOSS_CORE_COSTS[currentLevel] ?? 50;
    const materials: Partial<MaterialBag> =
      stat === 'attack'
        ? { boss_core: bossCore, alloy: 4 + currentLevel, xeno: 3 + currentLevel }
        : { boss_core: bossCore, plasma: 4 + currentLevel, quantum: 3 + currentLevel };
    return { cells, materials };
  }
  if (SUPER_RANGED_SET.has(weapon)) {
    const cells = SUPER_STAT_CELL_COSTS[currentLevel] ?? 36000;
    const bossCore = SUPER_STAT_BOSS_CORE_COSTS[currentLevel] ?? 24;
    const materials: Partial<MaterialBag> =
      stat === 'attack'
        ? { boss_core: bossCore, alloy: 3 + currentLevel, xeno: 2 + currentLevel }
        : { boss_core: bossCore, plasma: 3 + currentLevel, quantum: 2 + currentLevel };
    return { cells, materials };
  }
  if (BOSS_RANGED_SET.has(weapon)) {
    const cells = BOSS_STAT_CELL_COSTS[currentLevel] ?? 55000;
    const materials: Partial<MaterialBag> =
      stat === 'attack'
        ? { alloy: 3 + currentLevel, xeno: 2 + currentLevel, quantum: 1 + currentLevel }
        : { plasma: 3 + currentLevel, quantum: 2 + currentLevel };
    return { cells, materials };
  }
  const isSynth = SYNTH_RANGED_SET.has(weapon);
  const cells = (isSynth ? 55 : 30) + currentLevel * (isSynth ? 40 : 28);
  const materials: Partial<MaterialBag> =
    stat === 'attack'
      ? currentLevel >= 3
        ? { alloy: 2 + currentLevel - 2, xeno: 1 + currentLevel - 2 }
        : { alloy: 1 + currentLevel }
      : currentLevel >= 3
        ? { plasma: 2 + currentLevel - 2, quantum: 1 + currentLevel - 2 }
        : { plasma: 1 + currentLevel };
  return { cells, materials };
}

export function getMeleeStatUpgradeCost(
  melee: MeleeWeaponType,
  stat: WeaponStatKind,
  currentLevel: number
): { cells: number; materials: Partial<MaterialBag> } | null {
  if (currentLevel >= MAX_WEAPON_STAT_LEVEL) return null;
  if (ULTIMATE_MELEE_SET.has(melee)) {
    const cells = ULTIMATE_STAT_CELL_COSTS[currentLevel] ?? 72000;
    const bossCore = ULTIMATE_STAT_BOSS_CORE_COSTS[currentLevel] ?? 50;
    const materials: Partial<MaterialBag> =
      stat === 'attack'
        ? { boss_core: bossCore, alloy: 4 + currentLevel, xeno: 3 + currentLevel }
        : { boss_core: bossCore, plasma: 4 + currentLevel, quantum: 3 + currentLevel };
    return { cells, materials };
  }
  if (SUPER_MELEE_SET.has(melee)) {
    const cells = SUPER_STAT_CELL_COSTS[currentLevel] ?? 36000;
    const bossCore = SUPER_STAT_BOSS_CORE_COSTS[currentLevel] ?? 24;
    const materials: Partial<MaterialBag> =
      stat === 'attack'
        ? { boss_core: bossCore, alloy: 3 + currentLevel, xeno: 2 + currentLevel }
        : { boss_core: bossCore, plasma: 3 + currentLevel, quantum: 2 + currentLevel };
    return { cells, materials };
  }
  if (BOSS_MELEE_SET.has(melee)) {
    const cells = BOSS_STAT_CELL_COSTS[currentLevel] ?? 55000;
    const materials: Partial<MaterialBag> =
      stat === 'attack'
        ? { alloy: 3 + currentLevel, xeno: 2 + currentLevel }
        : { plasma: 3 + currentLevel, quantum: 2 + currentLevel };
    return { cells, materials };
  }
  const isSynth = SYNTH_MELEE_SET.has(melee);
  const cells = (isSynth ? 55 : 30) + currentLevel * (isSynth ? 40 : 26);
  const materials: Partial<MaterialBag> =
    stat === 'attack'
      ? currentLevel >= 3
        ? { alloy: 2 + currentLevel - 2, xeno: 1 + currentLevel - 2 }
        : { alloy: 1 + currentLevel }
      : currentLevel >= 3
        ? { plasma: 2 + currentLevel - 2, quantum: 1 + currentLevel - 2 }
        : { plasma: 1 + currentLevel };
  return { cells, materials };
}

function deductMaterials(bag: MaterialBag, cost: Partial<MaterialBag>): MaterialBag {
  return {
    alloy: bag.alloy - (cost.alloy ?? 0),
    plasma: bag.plasma - (cost.plasma ?? 0),
    xeno: bag.xeno - (cost.xeno ?? 0),
    quantum: bag.quantum - (cost.quantum ?? 0),
    boss_core: (bag.boss_core ?? 0) - (cost.boss_core ?? 0),
  };
}

export function upgradeRangedWeapon(
  save: MetaSaveData,
  weapon: WeaponType
): MetaSaveData | null {
  if (
    (BOSS_RANGED_SET.has(weapon) ||
      SUPER_RANGED_SET.has(weapon) ||
      ULTIMATE_RANGED_SET.has(weapon)) &&
    !save.unlockedRanged.includes(weapon)
  ) {
    return null;
  }
  const curLv = getWeaponLevel(save, weapon);
  const cost = getWeaponUpgradeCost(weapon, curLv);
  if (!cost) return null;
  if (!canAffordRecipe(save, cost.cells, cost.materials)) return null;

  return {
    ...save,
    cells: save.cells - cost.cells,
    materials: deductMaterials(save.materials, cost.materials),
    weaponLevels: {
      ...(save.weaponLevels ?? {}),
      [weapon]: (curLv + 1) as 1 | 2 | 3,
    },
  };
}

export function upgradeMeleeWeapon(
  save: MetaSaveData,
  melee: MeleeWeaponType
): MetaSaveData | null {
  if (!save.unlockedMelee.includes(melee)) return null;
  const curLv = getMeleeLevel(save, melee);
  const cost = getMeleeUpgradeCost(melee, curLv);
  if (!cost) return null;
  if (!canAffordRecipe(save, cost.cells, cost.materials)) return null;

  return {
    ...save,
    cells: save.cells - cost.cells,
    materials: deductMaterials(save.materials, cost.materials),
    meleeLevels: {
      ...(save.meleeLevels ?? {}),
      [melee]: (curLv + 1) as 1 | 2 | 3,
    },
  };
}

export function upgradeRangedWeaponStat(
  save: MetaSaveData,
  weapon: WeaponType,
  stat: WeaponStatKind
): MetaSaveData | null {
  if (
    (BOSS_RANGED_SET.has(weapon) ||
      SUPER_RANGED_SET.has(weapon) ||
      ULTIMATE_RANGED_SET.has(weapon)) &&
    !save.unlockedRanged.includes(weapon)
  ) {
    return null;
  }
  const curLv = getWeaponStatLevel(save, weapon, stat);
  const cost = getWeaponStatUpgradeCost(weapon, stat, curLv);
  if (!cost) return null;
  if (!canAffordRecipe(save, cost.cells, cost.materials)) return null;

  return {
    ...save,
    cells: save.cells - cost.cells,
    materials: deductMaterials(save.materials, cost.materials),
    weaponAttackLevels:
      stat === 'attack'
        ? { ...(save.weaponAttackLevels ?? {}), [weapon]: curLv + 1 }
        : { ...(save.weaponAttackLevels ?? {}) },
    weaponSpeedLevels:
      stat === 'speed'
        ? { ...(save.weaponSpeedLevels ?? {}), [weapon]: curLv + 1 }
        : { ...(save.weaponSpeedLevels ?? {}) },
  };
}

export function upgradeMeleeWeaponStat(
  save: MetaSaveData,
  melee: MeleeWeaponType,
  stat: WeaponStatKind
): MetaSaveData | null {
  if (!save.unlockedMelee.includes(melee)) return null;
  const curLv = getMeleeStatLevel(save, melee, stat);
  const cost = getMeleeStatUpgradeCost(melee, stat, curLv);
  if (!cost) return null;
  if (!canAffordRecipe(save, cost.cells, cost.materials)) return null;

  return {
    ...save,
    cells: save.cells - cost.cells,
    materials: deductMaterials(save.materials, cost.materials),
    meleeAttackLevels:
      stat === 'attack'
        ? { ...(save.meleeAttackLevels ?? {}), [melee]: curLv + 1 }
        : { ...(save.meleeAttackLevels ?? {}) },
    meleeSpeedLevels:
      stat === 'speed'
        ? { ...(save.meleeSpeedLevels ?? {}), [melee]: curLv + 1 }
        : { ...(save.meleeSpeedLevels ?? {}) },
  };
}

export function createDefaultMetaSave(): MetaSaveData {
  return {
    runCount: 0,
    clears: 0,
    difficultyTier: 0,
    cells: 35,
    materials: {
      alloy: 1,
      plasma: 0,
      xeno: 0,
      quantum: 0,
      boss_core: 0,
    },
    defeatedBossStages: [],
    unlockedRanged: ['rifle'],
    unlockedMelee: ['vibro_blade'],
    unlockedRelics: [],
    equippedPrimary: 'rifle',
    equippedSecondary: 'rifle',
    equippedMelee: 'vibro_blade',
    equippedRelics: [],
    weaponLevels: {},
    meleeLevels: {},
    weaponAttackLevels: {},
    weaponSpeedLevels: {},
    meleeAttackLevels: {},
    meleeSpeedLevels: {},
    upgrades: {
      vitality: 0,
      firepower: 0,
      bladeMastery: 0,
      salvage: 0,
      swiftness: 0,
      critGene: 0,
      armorPlate: 0,
      tacticalGenius: 0,
    },
    mobility: {
      jumpPower: 0,
      doubleJump: 0,
      grappleHook: 0,
      airThruster: 0,
    },
  };
}

export function loadMetaSave(): MetaSaveData {
  const defaults = createDefaultMetaSave();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<MetaSaveData>;
    return {
      ...defaults,
      ...parsed,
      materials: { ...defaults.materials, ...(parsed.materials || {}) },
      upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) },
      mobility: { ...defaults.mobility, ...(parsed.mobility || {}) },
      weaponLevels: { ...(parsed.weaponLevels || {}) },
      meleeLevels: { ...(parsed.meleeLevels || {}) },
      weaponAttackLevels: { ...(parsed.weaponAttackLevels || {}) },
      weaponSpeedLevels: { ...(parsed.weaponSpeedLevels || {}) },
      meleeAttackLevels: { ...(parsed.meleeAttackLevels || {}) },
      meleeSpeedLevels: { ...(parsed.meleeSpeedLevels || {}) },
      defeatedBossStages: Array.isArray(parsed.defeatedBossStages)
        ? parsed.defeatedBossStages
        : defaults.defeatedBossStages,
      unlockedRanged: Array.isArray(parsed.unlockedRanged)
        ? parsed.unlockedRanged
        : defaults.unlockedRanged,
      unlockedMelee: Array.isArray(parsed.unlockedMelee)
        ? parsed.unlockedMelee
        : defaults.unlockedMelee,
      unlockedRelics: Array.isArray(parsed.unlockedRelics)
        ? parsed.unlockedRelics
        : defaults.unlockedRelics,
      equippedRelics: Array.isArray(parsed.equippedRelics)
        ? parsed.equippedRelics.slice(0, MAX_EQUIPPED_RELICS)
        : defaults.equippedRelics,
    };
  } catch {
    return defaults;
  }
}

export function saveMetaSave(data: MetaSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function canAffordRecipe(
  save: MetaSaveData,
  cellCost: number,
  materials: Partial<MaterialBag>
): boolean {
  if (save.cells < cellCost) return false;
  for (const key of ALL_MATERIAL_TYPES) {
    const req = materials[key] ?? 0;
    if ((save.materials[key] ?? 0) < req) return false;
  }
  return true;
}

export function meetsWeaponPrerequisites(
  save: MetaSaveData,
  recipe: SynthesisRecipe
): boolean {
  if (recipe.requiredMaxWeapons && recipe.requiredMaxWeapons.length > 0) {
    for (const w of recipe.requiredMaxWeapons) {
      if (recipe.kind === 'ranged') {
        const rw = w as WeaponType;
        if (!save.unlockedRanged.includes(rw) || getWeaponLevel(save, rw) < 3) {
          return false;
        }
      } else {
        const mw = w as MeleeWeaponType;
        if (!save.unlockedMelee.includes(mw) || getMeleeLevel(save, mw) < 3) {
          return false;
        }
      }
    }
  }
  if (recipe.requiredUnlockedWeapons && recipe.requiredUnlockedWeapons.length > 0) {
    for (const w of recipe.requiredUnlockedWeapons) {
      if (recipe.kind === 'ranged') {
        if (!save.unlockedRanged.includes(w as WeaponType)) return false;
      } else {
        if (!save.unlockedMelee.includes(w as MeleeWeaponType)) return false;
      }
    }
  }
  return true;
}

export function canCraftAdvancedRecipe(
  save: MetaSaveData,
  recipe: SynthesisRecipe
): boolean {
  const alreadyUnlocked =
    recipe.kind === 'ranged'
      ? save.unlockedRanged.includes(recipe.resultWeapon as WeaponType)
      : save.unlockedMelee.includes(recipe.resultWeapon as MeleeWeaponType);
  if (alreadyUnlocked) return false;
  return (
    meetsWeaponPrerequisites(save, recipe) &&
    canAffordRecipe(save, recipe.cellCost, recipe.materials)
  );
}

export function craftSynthesisRecipe(
  save: MetaSaveData,
  recipeId: string
): MetaSaveData | null {
  const recipe =
    SYNTHESIS_RECIPES.find((r) => r.id === recipeId) ??
    SUPER_SYNTHESIS_RECIPES.find((r) => r.id === recipeId) ??
    ULTIMATE_SYNTHESIS_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return null;
  if (!meetsWeaponPrerequisites(save, recipe)) return null;
  if (!canAffordRecipe(save, recipe.cellCost, recipe.materials)) return null;

  const next: MetaSaveData = {
    ...save,
    cells: save.cells - recipe.cellCost,
    materials: deductMaterials(save.materials, recipe.materials),
    unlockedRanged: [...save.unlockedRanged],
    unlockedMelee: [...save.unlockedMelee],
  };

  if (recipe.kind === 'ranged') {
    const w = recipe.resultWeapon as WeaponType;
    if (!next.unlockedRanged.includes(w)) next.unlockedRanged.push(w);
    next.equippedPrimary = w;
  } else {
    const m = recipe.resultWeapon as MeleeWeaponType;
    if (!next.unlockedMelee.includes(m)) next.unlockedMelee.push(m);
    next.equippedMelee = m;
  }
  return next;
}

export function craftRelic(save: MetaSaveData, relicId: RelicId): MetaSaveData | null {
  const def = RELIC_DEFS[relicId];
  if (!def || save.unlockedRelics.includes(relicId)) return null;
  if (!canAffordRecipe(save, def.cellCost, def.materials)) return null;

  const unlockedRelics = [...save.unlockedRelics, relicId];
  const equippedRelics =
    save.equippedRelics.length < MAX_EQUIPPED_RELICS
      ? [...save.equippedRelics, relicId]
      : [...save.equippedRelics];

  return {
    ...save,
    cells: save.cells - def.cellCost,
    materials: deductMaterials(save.materials, def.materials),
    unlockedRelics,
    equippedRelics,
  };
}

export function buyPermanentUpgrade(
  save: MetaSaveData,
  upgradeId: PermanentUpgradeDef['id']
): MetaSaveData | null {
  const def = PERMANENT_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return null;
  const curLv = save.upgrades[upgradeId];
  if (curLv >= def.maxLevel) return null;
  const cost = getPermanentUpgradeCost(def, curLv);
  const mats = getPermanentUpgradeMaterials(def, curLv);
  if (!canAffordRecipe(save, cost, mats)) return null;

  return {
    ...save,
    cells: save.cells - cost,
    materials: deductMaterials(save.materials, mats),
    upgrades: {
      ...save.upgrades,
      [upgradeId]: curLv + 1,
    },
  };
}

export function buyMobilityUpgrade(
  save: MetaSaveData,
  upgradeId: MobilityUpgradeDef['id']
): MetaSaveData | null {
  const def = MOBILITY_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return null;
  const curLv = save.mobility[upgradeId];
  if (curLv >= def.maxLevel) return null;
  const cost = getMobilityUpgradeCost(def, curLv);
  const mats = getMobilityUpgradeMaterials(def, curLv);
  if (!canAffordRecipe(save, cost, mats)) return null;

  return {
    ...save,
    cells: save.cells - cost,
    materials: deductMaterials(save.materials, mats),
    mobility: {
      ...save.mobility,
      [upgradeId]: curLv + 1,
    },
  };
}

export function bankRunLoot(save: MetaSaveData, snapshot: GameSnapshot): MetaSaveData {
  const won = snapshot.status === 'victory';
  const stageId = snapshot.stageId ?? 1;
  const stageCellMult = getStageEnemyDifficulty(stageId).cellDropMult;
  const bonusCells = won ? Math.round((55 + save.difficultyTier * 20) * stageCellMult) : 0;
  const bonusXeno = won ? 1 : 0;
  const bonusQuantum = won ? 1 : 0;
  const bonusBossCore = won ? 2 : 0;

  const unlockedRanged = [...save.unlockedRanged];
  const unlockedMelee = [...save.unlockedMelee];
  const defeatedBossStages = Array.isArray(save.defeatedBossStages)
    ? [...save.defeatedBossStages]
    : [];

  if (won) {
    if (!defeatedBossStages.includes(stageId)) {
      defeatedBossStages.push(stageId);
    }
    const reward = BOSS_WEAPON_REWARDS[stageId];
    if (reward) {
      if (reward.kind === 'ranged') {
        const w = reward.weapon as WeaponType;
        if (!unlockedRanged.includes(w)) unlockedRanged.push(w);
      } else {
        const m = reward.weapon as MeleeWeaponType;
        if (!unlockedMelee.includes(m)) unlockedMelee.push(m);
      }
    }
  }

  return {
    ...save,
    runCount: save.runCount + 1,
    clears: save.clears + (won ? 1 : 0),
    difficultyTier: won ? Math.min(3, save.difficultyTier + 1) : save.difficultyTier,
    cells: save.cells + snapshot.runLoot.cells + bonusCells,
    defeatedBossStages,
    unlockedRanged,
    unlockedMelee,
    materials: {
      alloy: save.materials.alloy + snapshot.runLoot.materials.alloy,
      plasma: save.materials.plasma + snapshot.runLoot.materials.plasma,
      xeno: save.materials.xeno + snapshot.runLoot.materials.xeno + bonusXeno,
      quantum: save.materials.quantum + snapshot.runLoot.materials.quantum + bonusQuantum,
      boss_core:
        (save.materials.boss_core ?? 0) +
        (snapshot.runLoot.materials.boss_core ?? 0) +
        bonusBossCore,
    },
  };
}

export function buildRunLoadout(
  save: MetaSaveData,
  infiniteLives = false,
  stageId: StageId = 1,
  hardMode = false
): RunLoadout {
  const mob = save.mobility ?? { jumpPower: 0, doubleJump: 0, grappleHook: 0, airThruster: 0 };
  const weaponLevels = {} as Record<WeaponType, 1 | 2 | 3>;
  const weaponAttackMults = {} as Record<WeaponType, number>;
  const weaponSpeedMults = {} as Record<WeaponType, number>;
  for (const w of ALL_WEAPON_TYPES) {
    weaponLevels[w] = getWeaponLevel(save, w);
    const atkLv = getWeaponStatLevel(save, w, 'attack');
    const spdLv = getWeaponStatLevel(save, w, 'speed');
    weaponAttackMults[w] = Number((1 + atkLv * 0.14).toFixed(3));
    weaponSpeedMults[w] = Number((0.91 ** spdLv).toFixed(3));
  }
  const meleeLevels = {} as Record<MeleeWeaponType, 1 | 2 | 3>;
  const meleeAttackMults = {} as Record<MeleeWeaponType, number>;
  const meleeSpeedMults = {} as Record<MeleeWeaponType, number>;
  const meleeWaveBonus = {} as Record<MeleeWeaponType, number>;
  for (const m of ALL_MELEE_TYPES) {
    meleeLevels[m] = getMeleeLevel(save, m);
    const atkLv = getMeleeStatLevel(save, m, 'attack');
    const waveLv = getMeleeStatLevel(save, m, 'speed');
    meleeAttackMults[m] = Number((1 + atkLv * 0.15).toFixed(3));
    meleeSpeedMults[m] = 1;
    meleeWaveBonus[m] = waveLv;
  }
  const up = save.upgrades;
  const swiftLv = up.swiftness ?? 0;
  const critLv = up.critGene ?? 0;
  const armorLv = up.armorPlate ?? 0;
  const tacticalLv = up.tacticalGenius ?? 0;
  return {
    primaryWeapon: save.equippedPrimary,
    secondaryWeapon: save.equippedSecondary,
    meleeWeapon: save.equippedMelee,
    weaponLevels,
    meleeLevels,
    weaponAttackMults,
    weaponSpeedMults,
    meleeAttackMults,
    meleeSpeedMults,
    meleeWaveBonus,
    relics: save.equippedRelics.slice(0, MAX_EQUIPPED_RELICS),
    difficultyTier: save.difficultyTier,
    runNumber: save.runCount + 1,
    bonusMaxHp: up.vitality,
    bonusLives: (up.vitality >= 3 ? 1 : 0) + (up.vitality >= 5 ? 1 : 0),
    rangedDamageMult: Number((1.15 ** up.firepower).toFixed(3)),
    meleeDamageMult: Number((1.22 ** up.bladeMastery).toFixed(3)),
    meleeRangeBonus: up.bladeMastery * 5,
    salvageMult: 1 + up.salvage * 0.25,
    attackSpeedMult: Number((0.94 ** swiftLv).toFixed(3)),
    critChance: Number((critLv * 0.07).toFixed(3)),
    bonusInvulnDuration: Number((armorLv * 0.25).toFixed(2)),
    respawnBarrierDuration: armorLv >= 4 ? 3 : 0,
    abilityCooldownMult: Number((0.92 ** tacticalLv).toFixed(3)),
    weaknessDamageBonus: Number((tacticalLv * 0.08).toFixed(2)),
    jumpVelocityMult: 1 + mob.jumpPower * 0.065,
    moveSpeedMult: Number((1 + mob.jumpPower * 0.06 + swiftLv * 0.05).toFixed(3)),
    maxAirJumps: mob.doubleJump,
    grappleLevel: mob.grappleHook,
    airDodgeUnlocked: mob.airThruster >= 1,
    mobilitySurgeUnlocked: mob.airThruster >= 2,
    infiniteLives,
    stageId,
    hardMode,
  };
}

export const ALL_RELIC_IDS: RelicId[] = Object.keys(RELIC_DEFS) as RelicId[];

export function createFullArsenalSave(
  baseSave: MetaSaveData,
  prevSandbox?: MetaSaveData | null
): MetaSaveData {
  const weaponLevels: Partial<Record<WeaponType, 1 | 2 | 3>> = {};
  const weaponAttackLevels: Partial<Record<WeaponType, number>> = {};
  const weaponSpeedLevels: Partial<Record<WeaponType, number>> = {};
  for (const w of ALL_WEAPON_TYPES) {
    weaponLevels[w] = 3;
    weaponAttackLevels[w] = MAX_WEAPON_STAT_LEVEL;
    weaponSpeedLevels[w] = MAX_WEAPON_STAT_LEVEL;
  }

  const meleeLevels: Partial<Record<MeleeWeaponType, 1 | 2 | 3>> = {};
  const meleeAttackLevels: Partial<Record<MeleeWeaponType, number>> = {};
  const meleeSpeedLevels: Partial<Record<MeleeWeaponType, number>> = {};
  for (const m of ALL_MELEE_TYPES) {
    meleeLevels[m] = 3;
    meleeAttackLevels[m] = MAX_WEAPON_STAT_LEVEL;
    meleeSpeedLevels[m] = MAX_WEAPON_STAT_LEVEL;
  }

  const maxUpgrades = { ...baseSave.upgrades };
  for (const def of PERMANENT_UPGRADES) {
    maxUpgrades[def.id] = def.maxLevel;
  }

  const maxMobility = { ...baseSave.mobility };
  for (const def of MOBILITY_UPGRADES) {
    maxMobility[def.id] = def.maxLevel;
  }

  const loadoutSource = prevSandbox ?? baseSave;
  const equippedPrimary = ALL_WEAPON_TYPES.includes(loadoutSource.equippedPrimary)
    ? loadoutSource.equippedPrimary
    : 'rifle';
  const equippedSecondary = ALL_WEAPON_TYPES.includes(loadoutSource.equippedSecondary)
    ? loadoutSource.equippedSecondary
    : 'spread';
  const equippedMelee = ALL_MELEE_TYPES.includes(loadoutSource.equippedMelee)
    ? loadoutSource.equippedMelee
    : 'vibro_blade';
  const equippedRelics = Array.isArray(loadoutSource.equippedRelics)
    ? loadoutSource.equippedRelics
        .filter((id): id is RelicId => ALL_RELIC_IDS.includes(id))
        .slice(0, MAX_EQUIPPED_RELICS)
    : [];

  return {
    runCount: Math.max(baseSave.runCount, prevSandbox?.runCount ?? 0),
    clears: Math.max(baseSave.clears, prevSandbox?.clears ?? 0, 3),
    difficultyTier: Math.max(0, Math.min(3, loadoutSource.difficultyTier ?? 0)),
    cells: Math.max(baseSave.cells, prevSandbox?.cells ?? 0, 999999),
    materials: {
      alloy: Math.max(baseSave.materials.alloy ?? 0, prevSandbox?.materials?.alloy ?? 0, 999),
      plasma: Math.max(baseSave.materials.plasma ?? 0, prevSandbox?.materials?.plasma ?? 0, 999),
      xeno: Math.max(baseSave.materials.xeno ?? 0, prevSandbox?.materials?.xeno ?? 0, 999),
      quantum: Math.max(baseSave.materials.quantum ?? 0, prevSandbox?.materials?.quantum ?? 0, 999),
      boss_core: Math.max(
        baseSave.materials.boss_core ?? 0,
        prevSandbox?.materials?.boss_core ?? 0,
        999
      ),
    },
    defeatedBossStages: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    unlockedRanged: [...ALL_WEAPON_TYPES],
    unlockedMelee: [...ALL_MELEE_TYPES],
    unlockedRelics: [...ALL_RELIC_IDS],
    equippedPrimary,
    equippedSecondary,
    equippedMelee,
    equippedRelics,
    weaponLevels,
    meleeLevels,
    weaponAttackLevels,
    weaponSpeedLevels,
    meleeAttackLevels,
    meleeSpeedLevels,
    upgrades: maxUpgrades,
    mobility: maxMobility,
  };
}

