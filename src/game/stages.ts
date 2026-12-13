import type {
  BossKind,
  BossState,
  BridgeSegment,
  Checkpoint,
  EnemyArchetype,
  MeleeWeaponType,
  MiniBossKind,
  PickupKind,
  Platform,
  StageId,
  StageTheme,
  StageVentHazard,
  WeaponType,
} from './types';
import { applyStageExtension } from './stageExtensions';

export const LOGICAL_HEIGHT = 720;
export const WATER_Y = 668;

export interface StageEnemyDifficulty {
  hpMult: number;
  cadenceMult: number;
  moveSpeedMult: number;
  projectileSpeedMult: number;
  windupMult: number;
  eliteDamage: number;
  cellDropMult: number;
}

const STAGE_ENEMY_HP_CURVE: Record<StageId, number> = {
  // Stage 1 base enemy HP stays reduced by 50% (Boss unchanged);
  // Every subsequent stage increment is increased by +30% (x1.3) for steeper late-stage scaling!
  1: 0.5,
  2: 0.79,
  3: 1.07,
  4: 1.38,
  5: 1.72,
  6: 2.09,
  7: 2.52,
  8: 3.0,
  9: 3.54,
  10: 4.14,
};

const STAGE_CELL_DROP_CURVE: Record<StageId, number> = {
  1: 1.0,
  2: 2.0,
  3: 3.6,
  4: 6.0,
  5: 9.5,
  6: 14.5,
  7: 21.0,
  8: 30.0,
  9: 42.0,
  10: 58.0,
};

export function getStageEnemyDifficulty(stageId: StageId): StageEnemyDifficulty {
  const step = stageId - 1;
  return {
    hpMult: STAGE_ENEMY_HP_CURVE[stageId],
    cadenceMult: Number(Math.max(0.46, 1.15 - step * 0.075).toFixed(3)),
    moveSpeedMult: Number((0.92 + step * 0.06).toFixed(3)),
    projectileSpeedMult: Number((0.92 + step * 0.057).toFixed(3)),
    windupMult: Number(Math.max(0.56, 1.08 - step * 0.055).toFixed(3)),
    eliteDamage: stageId >= 7 ? 2 : 1,
    cellDropMult: STAGE_CELL_DROP_CURVE[stageId],
  };
}

export interface BossWeaknessDef {
  label: string;
  shortLabel: string;
  hint: string;
  accentColor: string;
  rangedWeapons: WeaponType[];
  meleeWeapons: MeleeWeaponType[];
}

export const BOSS_WEAKNESSES: Record<BossKind, BossWeaknessDef> = {
  gorgon_wall: {
    label: '散射 / 爆破系',
    shortLabel: '散射/爆破',
    hint: '散弹(S)、炼狱散射[SF]、攻城重炮[B1]、烈焰风火轮[S2]、轩辕射日弓[U1]',
    accentColor: '#f97316',
    rangedWeapons: ['spread', 'inferno_spread', 'gorgon_cannon', 'supernova_ricochet', 'omega_cataclysm'],
    meleeWeapons: ['war_hammer'],
  },
  shadow_core: {
    label: '追踪 / 暗器系',
    shortLabel: '追踪/暗器',
    hint: '追踪弹(H)、星爆蜂群[HF]、玄影手里剑[SH]、母皇炮[B6]、诛仙万剑匣[U3]',
    accentColor: '#22c55e',
    rangedWeapons: ['homing', 'nova_homing', 'void_seeker', 'crimson_hive', 'singularity_mortar', 'hivemind_oblivion'],
    meleeWeapons: [],
  },
  waterfall_behemoth: {
    label: '雷暴 / 飞轮系',
    shortLabel: '雷暴/飞轮',
    hint: '重机枪(M)、雷暴机枪[ML]、乾坤雷霆轮[S3]、海伯利安雷链[SM2]',
    accentColor: '#60a5fa',
    rangedWeapons: ['machine', 'storm_vulcan', 'tempest_boomerang'],
    meleeWeapons: ['twin_arc_blades', 'quantum_whip', 'hyperion_chainblade'],
  },
  snow_crawler: {
    label: '炽炎 / 火箭系',
    shortLabel: '火焰/连弩',
    hint: '火焰弹(F)、炼狱散射[SF]、诸葛连弩[MF]、烈焰风火轮[S2]、沧溟龙皇刃[UM1]',
    accentColor: '#fb7185',
    rangedWeapons: ['fire', 'inferno_spread', 'magma_gatling', 'supernova_ricochet'],
    meleeWeapons: ['fusion_greatsword', 'wyrm_inferno_blade', 'eclipse_glaive', 'abyssal_dragon_blade'],
  },
  titan_mech: {
    label: '穿甲 / 弓弩系',
    shortLabel: '激光/神弓',
    hint: '激光炮(L)、神臂穿云弓[RL]、落日神弓[B2]、破军床弩[B9]、八卦玄冰镜[S1]、轩辕射日弓[U1]',
    accentColor: '#38bdf8',
    rangedWeapons: [
      'laser',
      'prism_laser',
      'plasma_rail',
      'phantom_railgun',
      'aegis_star_cannon',
      'chrono_prism_orb',
      'omega_cataclysm',
    ],
    meleeWeapons: [],
  },
  alien_heart: {
    label: '近战 / 利刃斩击',
    shortLabel: '近战利刃',
    hint: '任意高阶近战刀刃与超级/终极近战神兵贴脸斩击或剑气',
    accentColor: '#f43f5e',
    rangedWeapons: [],
    meleeWeapons: [
      'vibro_blade',
      'plasma_katana',
      'chainsaw',
      'fusion_greatsword',
      'abyss_reaper',
      'titan_breaker',
      'falcon_god_scythe',
      'eclipse_glaive',
      'hyperion_chainblade',
      'abyssal_dragon_blade',
      'celestial_reaper',
    ],
  },
  leviathan_sub: {
    label: '御剑 / 雷霆系',
    shortLabel: '飞剑/雷霆',
    hint: '雷暴机枪[ML]、青冥飞剑[B7]、乾坤雷霆轮[S3]、零度利维坦[U2]',
    accentColor: '#0ea5e9',
    rangedWeapons: [
      'storm_vulcan',
      'void_seeker',
      'leviathan_torpedo',
      'tempest_boomerang',
      'zero_point_leviathan',
    ],
    meleeWeapons: ['twin_arc_blades', 'quantum_whip', 'hyperion_chainblade', 'abyssal_dragon_blade'],
  },
  magma_wyrm: {
    label: '极寒 / 冰针系',
    shortLabel: '极寒/冰针',
    hint: '暴雨梨花针[SL]、冰魄战戟[CH]、冰魄炮[B4]、八卦玄冰镜[S1]、零度利维坦[U2]',
    accentColor: '#22d3ee',
    rangedWeapons: [
      'cryo_shatter',
      'frostbite_howitzer',
      'laser',
      'prism_laser',
      'chrono_prism_orb',
      'zero_point_leviathan',
    ],
    meleeWeapons: ['cryo_halberd', 'eclipse_glaive'],
  },
  orbital_dreadnought: {
    label: '重弩 / 攻城穿甲',
    shortLabel: '神弓/重炮',
    hint: '神臂穿云弓[RL]、攻城重炮[B1]、黑洞聚爆[S4]、轩辕射日弓[U1]',
    accentColor: '#fbbf24',
    rangedWeapons: [
      'plasma_rail',
      'magma_gatling',
      'nova_homing',
      'gorgon_cannon',
      'singularity_mortar',
      'omega_cataclysm',
    ],
    meleeWeapons: ['titan_breaker', 'celestial_reaper'],
  },
  red_falcon_emperor: {
    label: '玄兵 / 终极神兵',
    shortLabel: '超级/终极神兵',
    hint: '超级玄兵[S1~SM2]、终极神器[U1~UM2]、破军床弩[B9]、虚空镰[B10]',
    accentColor: '#c084fc',
    rangedWeapons: [
      'prism_laser',
      'void_seeker',
      'aegis_star_cannon',
      'chrono_prism_orb',
      'tempest_boomerang',
      'singularity_mortar',
      'omega_cataclysm',
      'zero_point_leviathan',
      'hivemind_oblivion',
    ],
    meleeWeapons: [
      'quantum_whip',
      'fusion_greatsword',
      'falcon_god_scythe',
      'eclipse_glaive',
      'hyperion_chainblade',
      'abyssal_dragon_blade',
      'celestial_reaper',
    ],
  },
};

export function getBossWeakness(kind: BossKind): BossWeaknessDef {
  return BOSS_WEAKNESSES[kind];
}

export function isBossWeaknessWeapon(
  kind: BossKind,
  weapon: WeaponType | MeleeWeaponType | undefined
): boolean {
  if (!weapon) return false;
  const def = BOSS_WEAKNESSES[kind];
  return (
    def.rangedWeapons.includes(weapon as WeaponType) ||
    def.meleeWeapons.includes(weapon as MeleeWeaponType)
  );
}

export interface EnemySpawnSpec {
  x: number;
  y: number;
  archetype: EnemyArchetype;
  elite?: boolean;
  dropPickup?: PickupKind;
  isMiniBoss?: boolean;
  miniBossKind?: MiniBossKind;
  miniBossName?: string;
}

export interface MapPickupSpawn {
  x: number;
  y: number;
  kind: PickupKind;
}

export interface ZoneDef {
  index: 1 | 2 | 3 | 4;
  startX: number;
  name: string;
}

export interface BossTurretSpec {
  id: string;
  offsetX: number;
  offsetY: number;
  fireDelay: number;
}

export interface BossSpec {
  kind: BossKind;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  width: number;
  height: number;
  coreOffsetX: number;
  coreOffsetY: number;
  coreBaseHp: number;
  turretBaseHp: number;
  turrets: BossTurretSpec[];
}

export interface StageConfig {
  id: StageId;
  name: string;
  shortName: string;
  subtitle: string;
  theme: StageTheme;
  accentColor: string;
  worldWidth: number;
  bossLockCameraX: number;
  spawnY: number;
  zones: ZoneDef[];
  platforms: Platform[];
  bridges: BridgeSegment[];
  vents: StageVentHazard[];
  checkpoints?: Checkpoint[];
  enemySpawns: EnemySpawnSpec[];
  mapPickups: MapPickupSpawn[];
  bossSpec: BossSpec;
  extensionCheckpointX?: number;
}

export interface StageMetaSummary {
  id: StageId;
  name: string;
  shortName: string;
  subtitle: string;
  bossName: string;
  theme: StageTheme;
  accentColor: string;
}

function makeBridge(
  bridgeIndex: number,
  startX: number,
  y: number,
  count: number,
  segWidth = 90
): BridgeSegment[] {
  const segs: BridgeSegment[] = [];
  for (let i = 0; i < count; i++) {
    segs.push({
      id: `bridge_${bridgeIndex}_${i}`,
      bridgeIndex,
      segmentIndex: i,
      x: startX + i * segWidth,
      y,
      width: segWidth,
      height: 28,
      state: 'intact',
      timer: 0,
    });
  }
  return segs;
}

function makeVent(
  id: string,
  kind: StageVentHazard['kind'],
  x: number,
  y: number,
  width: number,
  height: number,
  period: number,
  activeDuration: number,
  phaseOffset: number
): StageVentHazard {
  return {
    id,
    kind,
    x,
    y,
    width,
    height,
    period,
    activeDuration,
    phaseOffset,
    active: false,
    telegraph: false,
  };
}

// ============================================================================
// STAGE 1: 热带丛林 (Classic Stage 1 Jungle + Destructible Bridges + Gorgon Wall)
// ============================================================================
function buildStage1(): StageConfig {
  return {
    id: 1,
    name: '第一关 · 热带丛林要塞',
    shortName: '1 丛林',
    subtitle: '悬崖栈道 · 爆破双桥 · 戈尔贡防卫墙',
    theme: 'jungle',
    accentColor: '#22c55e',
    worldWidth: 7400,
    bossLockCameraX: 6120,
    spawnY: 354,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 热带丛林悬崖' },
      { index: 2, startX: 2050, name: '第二区 · 爆破峡谷铁桥' },
      { index: 3, startX: 3920, name: '第三区 · 钢铁要塞外围' },
      { index: 4, startX: 5950, name: '终极防线 · 戈尔贡防卫墙' },
    ],
    platforms: [
      { id: 'p_start_high', x: 0, y: 410, width: 780, height: 28, style: 'jungle_earth', oneWay: true },
      { id: 'p_start_low', x: 0, y: 595, width: 1080, height: 125, style: 'cliff_rock', oneWay: false },
      { id: 'p_z1_top1', x: 520, y: 270, width: 320, height: 24, style: 'jungle_earth', oneWay: true },
      { id: 'p_z1_canopy_secret', x: 870, y: 205, width: 210, height: 22, style: 'steel_deck', oneWay: true },
      { id: 'p_z1_mid1', x: 850, y: 445, width: 420, height: 26, style: 'jungle_earth', oneWay: true },
      { id: 'p_z1_low_island', x: 1180, y: 595, width: 460, height: 125, style: 'cliff_rock', oneWay: false },
      { id: 'p_z1_top2', x: 1080, y: 300, width: 300, height: 24, style: 'jungle_earth', oneWay: true },
      { id: 'p_z1_wf1', x: 1480, y: 425, width: 220, height: 24, style: 'jungle_earth', oneWay: true },
      { id: 'p_z1_wf2', x: 1710, y: 525, width: 260, height: 26, style: 'cliff_rock', oneWay: true },
      { id: 'p_z1_wf_top', x: 1690, y: 310, width: 250, height: 24, style: 'jungle_earth', oneWay: true },
      { id: 'p_z1_end_cliff', x: 1940, y: 410, width: 270, height: 310, style: 'bridge_anchor', oneWay: false },

      { id: 'p_z2_high_beam', x: 2440, y: 235, width: 230, height: 22, style: 'steel_deck', oneWay: true },
      { id: 'p_z2_mid_pier', x: 2750, y: 410, width: 340, height: 310, style: 'bridge_anchor', oneWay: false },
      { id: 'p_z2_mid_overpass', x: 2810, y: 265, width: 230, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z2_safety_a', x: 2410, y: 565, width: 170, height: 22, style: 'steel_deck', oneWay: true },
      { id: 'p_z2_safety_b', x: 3290, y: 565, width: 170, height: 22, style: 'steel_deck', oneWay: true },
      { id: 'p_z2_end_pier', x: 3630, y: 410, width: 340, height: 310, style: 'bridge_anchor', oneWay: false },

      { id: 'p_z3_ground1', x: 3970, y: 575, width: 920, height: 145, style: 'fortress_floor', oneWay: false },
      { id: 'p_z3_deck1', x: 4060, y: 430, width: 360, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_deck2', x: 4480, y: 315, width: 330, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_sky_vault', x: 4720, y: 195, width: 230, height: 22, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_deck3', x: 4580, y: 455, width: 310, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_catwalk1', x: 4950, y: 440, width: 250, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_catwalk_top', x: 5060, y: 295, width: 260, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_ground2', x: 5180, y: 575, width: 980, height: 145, style: 'fortress_floor', oneWay: false },
      { id: 'p_z3_deck4', x: 5360, y: 430, width: 340, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_z3_deck5', x: 5690, y: 320, width: 270, height: 24, style: 'steel_deck', oneWay: true },

      { id: 'p_boss_floor', x: 6050, y: 585, width: 1350, height: 135, style: 'fortress_floor', oneWay: false },
      { id: 'p_boss_left_deck', x: 6220, y: 445, width: 240, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_boss_high_deck', x: 6260, y: 270, width: 220, height: 22, style: 'steel_deck', oneWay: true },
      { id: 'p_boss_mid_deck', x: 6530, y: 365, width: 240, height: 24, style: 'steel_deck', oneWay: true },
      { id: 'p_boss_low_deck', x: 6550, y: 485, width: 210, height: 22, style: 'steel_deck', oneWay: true },
    ],
    bridges: [...makeBridge(1, 2210, 410, 6), ...makeBridge(2, 3090, 410, 6)],
    vents: [],
    enemySpawns: [
      { x: 890, y: 393, archetype: 'runner' },
      { x: 960, y: 543, archetype: 'runner' },
      { x: 790, y: 155, archetype: 'falcon_capsule', dropPickup: 'spread' },
      { x: 960, y: 161, archetype: 'wall_pod', dropPickup: 'mat_plasma' },
      { x: 1030, y: 391, archetype: 'cryo_trooper' },
      { x: 1120, y: 248, archetype: 'jungle_stalker', dropPickup: 'mat_alloy' },
      { x: 1180, y: 248, archetype: 'sniper' },
      { x: 1320, y: 545, archetype: 'turret', dropPickup: 'mat_alloy' },
      { x: 1410, y: 150, archetype: 'falcon_capsule', dropPickup: 'plasma_katana' },
      { x: 1540, y: 375, archetype: 'assassin_ninja', dropPickup: 'cell_orb' },
      { x: 1620, y: 371, archetype: 'mortar_bomber' },
      { x: 1780, y: 258, archetype: 'sniper' },
      { x: 1840, y: 475, archetype: 'wall_pod', dropPickup: 'upgrade_core' },
      { x: 1960, y: 195, archetype: 'laser_sentinel', dropPickup: 'mat_alloy' },
      { x: 2040, y: 352, archetype: 'shield_trooper', elite: true, dropPickup: 'mat_plasma' },

      { x: 2360, y: 358, archetype: 'runner' },
      { x: 2540, y: 191, archetype: 'wall_pod', dropPickup: 'upgrade_core' },
      { x: 2580, y: 120, archetype: 'bomber_jet', dropPickup: 'mat_alloy' },
      { x: 2630, y: 135, archetype: 'falcon_capsule', dropPickup: 'machine' },
      { x: 2740, y: 358, archetype: 'jungle_stalker', elite: true, dropPickup: 'cell_orb' },
      { x: 2860, y: 213, archetype: 'sniper' },
      { x: 2920, y: 344, archetype: 'berserker_mech', elite: true, dropPickup: 'war_hammer' },
      { x: 3010, y: 360, archetype: 'wall_pod', dropPickup: 'rapid' },
      { x: 3240, y: 356, archetype: 'cryo_trooper' },
      { x: 3380, y: 190, archetype: 'laser_sentinel', elite: true, dropPickup: 'mat_plasma' },
      { x: 3510, y: 140, archetype: 'falcon_capsule', dropPickup: 'laser' },
      { x: 3690, y: 360, archetype: 'assassin_ninja', elite: true, dropPickup: 'mat_xeno' },
      { x: 3770, y: 352, archetype: 'shield_trooper' },
      { x: 3860, y: 356, archetype: 'mortar_bomber', dropPickup: 'medkit' },

      { x: 4140, y: 376, archetype: 'cryo_trooper' },
      { x: 4250, y: 525, archetype: 'turret' },
      { x: 4310, y: 376, archetype: 'jungle_stalker', dropPickup: 'mat_xeno' },
      { x: 4380, y: 155, archetype: 'falcon_capsule', dropPickup: 'fire' },
      { x: 4460, y: 125, archetype: 'bomber_jet', elite: true, dropPickup: 'mat_quantum' },
      { x: 4540, y: 263, archetype: 'sniper', elite: true, dropPickup: 'mat_quantum' },
      { x: 4660, y: 405, archetype: 'assassin_ninja', elite: true, dropPickup: 'mat_plasma' },
      { x: 4820, y: 151, archetype: 'wall_pod', dropPickup: 'mat_quantum' },
      { x: 4760, y: 509, archetype: 'berserker_mech', elite: true, dropPickup: 'mat_xeno' },
      { x: 4860, y: 525, archetype: 'wall_pod', dropPickup: 'upgrade_core' },
      { x: 4940, y: 205, archetype: 'laser_sentinel', elite: true, dropPickup: 'mat_plasma' },
      { x: 5140, y: 241, archetype: 'mortar_bomber' },
      { x: 5220, y: 380, archetype: 'jungle_stalker', elite: true, dropPickup: 'mat_plasma' },
      { x: 5260, y: 145, archetype: 'falcon_capsule', dropPickup: 'homing' },
      { x: 5340, y: 525, archetype: 'turret', elite: true, dropPickup: 'chainsaw' },
      { x: 5440, y: 376, archetype: 'cryo_trooper', elite: true, dropPickup: 'mat_xeno' },
      { x: 5540, y: 521, archetype: 'shield_trooper' },
      { x: 5640, y: 509, archetype: 'berserker_mech', elite: true, dropPickup: 'mat_quantum' },
      { x: 5760, y: 125, archetype: 'bomber_jet', dropPickup: 'medkit' },
      { x: 5790, y: 268, archetype: 'sniper' },
      { x: 5860, y: 155, archetype: 'falcon_capsule', dropPickup: 'barrier' },
      { x: 5940, y: 525, archetype: 'wall_pod', dropPickup: 'medkit' },
      { x: 6040, y: 210, archetype: 'laser_sentinel', elite: true, dropPickup: 'mat_xeno' },
    ],
    mapPickups: [
      { x: 430, y: 382, kind: 'item_cluster' },
      { x: 670, y: 242, kind: 'scroll_brutality' },
      { x: 905, y: 177, kind: 'item_orbital' },
      { x: 1265, y: 567, kind: 'scroll_tactics' },
      { x: 1810, y: 282, kind: 'item_cryo_bomb' },
      { x: 2550, y: 207, kind: 'item_emp' },
      { x: 2920, y: 237, kind: 'scroll_survival' },
      { x: 3365, y: 537, kind: 'item_cluster' },
      { x: 3780, y: 382, kind: 'scroll_brutality' },
      { x: 4230, y: 402, kind: 'item_cryo_bomb' },
      { x: 4830, y: 167, kind: 'item_orbital' },
      { x: 4630, y: 287, kind: 'scroll_tactics' },
      { x: 5180, y: 267, kind: 'scroll_survival' },
      { x: 5520, y: 402, kind: 'item_emp' },
      { x: 5810, y: 292, kind: 'scroll_brutality' },
      { x: 6365, y: 242, kind: 'item_emp' },
      { x: 6650, y: 337, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'gorgon_wall',
      name: '戈尔贡防卫墙 MK-II',
      subtitle: '丛林要塞重装壁垒',
      x: 6960,
      y: 165,
      width: 310,
      height: 420,
      coreOffsetX: 56,
      coreOffsetY: 322,
      coreBaseHp: 3100,
      turretBaseHp: 620,
      turrets: [
        { id: 'turret_upper_left', offsetX: 46, offsetY: 118, fireDelay: 1.4 },
        { id: 'turret_upper_right', offsetX: 118, offsetY: 118, fireDelay: 2.1 },
      ],
    },
  };
}

// ============================================================================
// STAGE 2: 基地核心走廊 (Dual-Deck Split Corridors · Vertical Elevators · Cyber Spiders)
// ============================================================================
function buildStage2(): StageConfig {
  return {
    id: 2,
    name: '第二关 · 基地核心走廊',
    shortName: '2 基地',
    subtitle: '双层通风通道 · 升降电梯井 · 量子机械蛛',
    theme: 'base',
    accentColor: '#38bdf8',
    worldWidth: 6640,
    bossLockCameraX: 5360,
    spawnY: 282,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 高空渗透气闸' },
      { index: 2, startX: 1740, name: '第二区 · 双层主机电梯井' },
      { index: 3, startX: 3580, name: '第三区 · 量子激光防火墙' },
      { index: 4, startX: 5200, name: '核心密室 · 双电梯主脑穹顶' },
    ],
    platforms: [
      // Elevated infiltration airlock entry (y: 350 -> splits into upper duct y: 225 & lower server hall y: 565!)
      { id: 's2_airlock', x: 0, y: 350, width: 460, height: 32, style: 'base_metal', oneWay: false },
      { id: 's2_sub_floor1', x: 340, y: 565, width: 760, height: 155, style: 'base_metal', oneWay: false },
      { id: 's2_upper_duct1', x: 540, y: 225, width: 520, height: 22, style: 'steel_deck', oneWay: true },
      { id: 's2_mid_cat1', x: 640, y: 395, width: 300, height: 22, style: 'steel_deck', oneWay: true },

      // Elevator Shaft #1 (vertical security lift connecting lower tunnel to high duct)
      {
        id: 's2_elev_1',
        x: 1160,
        y: 390,
        width: 150,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 145,
        moveSpeed: 1.55,
        movePhase: 0,
      },
      { id: 's2_mid_hub', x: 1370, y: 470, width: 420, height: 250, style: 'base_metal', oneWay: false },
      { id: 's2_hub_vent', x: 1420, y: 245, width: 330, height: 22, style: 'base_metal', oneWay: true },

      // Zone 2: Twin Split Server Corridors (Upper Laser Duct vs Lower Spider Pit)
      { id: 's2_split_low_a', x: 1850, y: 575, width: 680, height: 145, style: 'base_metal', oneWay: false },
      { id: 's2_split_high_a', x: 1880, y: 315, width: 620, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's2_secret_roof', x: 2100, y: 185, width: 220, height: 20, style: 'base_metal', oneWay: true },

      // Elevator Shaft #2 (counter-phased twin vertical lifts!)
      {
        id: 's2_elev_2a',
        x: 2585,
        y: 410,
        width: 135,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 150,
        moveSpeed: 1.7,
        movePhase: 0.4,
      },
      {
        id: 's2_elev_2b',
        x: 2770,
        y: 410,
        width: 135,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 150,
        moveSpeed: 1.7,
        movePhase: 3.5,
      },

      { id: 's2_reactor_deck', x: 2960, y: 455, width: 560, height: 265, style: 'base_metal', oneWay: false },
      { id: 's2_reactor_top', x: 3020, y: 280, width: 420, height: 22, style: 'steel_deck', oneWay: true },

      // Zone 3: Stepped Firewall Security Chambers + Elevator Shaft #3
      { id: 's2_fw_floor1', x: 3580, y: 560, width: 520, height: 160, style: 'base_metal', oneWay: false },
      { id: 's2_fw_mid1', x: 3680, y: 390, width: 320, height: 22, style: 'steel_deck', oneWay: true },
      {
        id: 's2_elev_3',
        x: 4160,
        y: 380,
        width: 150,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 155,
        moveSpeed: 1.85,
        movePhase: 1.2,
      },
      { id: 's2_fw_upper2', x: 4370, y: 295, width: 440, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's2_fw_floor2', x: 4370, y: 535, width: 760, height: 185, style: 'base_metal', oneWay: false },
      { id: 's2_fw_cat2', x: 4860, y: 395, width: 280, height: 22, style: 'steel_deck', oneWay: true },

      // Boss Vault: Unique Dual-Elevator Shadow Core Arena!
      { id: 's2_boss_floor', x: 5200, y: 590, width: 1440, height: 130, style: 'base_metal', oneWay: false },
      {
        id: 's2_boss_elev_l',
        x: 5470,
        y: 390,
        width: 145,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 135,
        moveSpeed: 1.45,
        movePhase: 0,
      },
      { id: 's2_boss_center_bunker', x: 5690, y: 465, width: 200, height: 22, style: 'base_metal', oneWay: true },
      {
        id: 's2_boss_elev_r',
        x: 5955,
        y: 380,
        width: 145,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 145,
        moveSpeed: 1.65,
        movePhase: Math.PI,
      },
    ],
    bridges: [],
    vents: [
      makeVent('s2_lg1', 'laser_gate', 860, 405, 24, 160, 3.8, 1.5, 0.2),
      makeVent('s2_lg2', 'laser_gate', 2080, 335, 24, 240, 3.6, 1.5, 1.1),
      makeVent('s2_lg3', 'laser_gate', 2340, 335, 24, 240, 3.6, 1.5, 2.6),
      makeVent('s2_lg4', 'laser_gate', 3240, 295, 24, 160, 3.5, 1.45, 0.7),
      makeVent('s2_lg5', 'laser_gate', 3820, 405, 24, 155, 3.4, 1.4, 1.9),
      makeVent('s2_lg6', 'laser_gate', 4620, 315, 24, 220, 3.2, 1.4, 0.4),
    ],
    enemySpawns: [
      // Safe opening: nearest enemy >= 720
      { x: 720, y: 525, archetype: 'cyber_spider', dropPickup: 'mat_alloy' },
      { x: 780, y: 173, archetype: 'sniper' },
      { x: 950, y: 519, archetype: 'turret' },
      { x: 960, y: 145, archetype: 'falcon_capsule', dropPickup: 'laser' },
      { x: 1490, y: 430, archetype: 'cyber_spider', elite: true, dropPickup: 'mat_plasma' },
      { x: 1580, y: 193, archetype: 'laser_sentinel', dropPickup: 'cell_orb' },
      { x: 1660, y: 412, archetype: 'shield_trooper' },

      { x: 1990, y: 535, archetype: 'cyber_spider' },
      { x: 2040, y: 263, archetype: 'sniper', elite: true },
      { x: 2220, y: 525, archetype: 'assassin_ninja', dropPickup: 'mat_alloy' },
      { x: 2380, y: 275, archetype: 'cyber_spider', dropPickup: 'mat_plasma' },
      { x: 2480, y: 150, archetype: 'falcon_capsule', dropPickup: 'spread' },
      { x: 2680, y: 180, archetype: 'hover_drone', elite: true },
      { x: 3080, y: 415, archetype: 'cyber_spider', elite: true, dropPickup: 'mat_quantum' },
      { x: 3180, y: 228, archetype: 'turret', dropPickup: 'rapid' },
      { x: 3340, y: 389, archetype: 'berserker_mech', elite: true, dropPickup: 'mat_plasma' },
      { x: 3440, y: 175, archetype: 'laser_sentinel', elite: true },

      { x: 3730, y: 520, archetype: 'cyber_spider' },
      { x: 3860, y: 338, archetype: 'assassin_ninja', elite: true, dropPickup: 'mat_xeno' },
      { x: 3980, y: 502, archetype: 'shield_trooper', elite: true },
      { x: 4220, y: 160, archetype: 'falcon_capsule', dropPickup: 'homing' },
      { x: 4490, y: 255, archetype: 'cyber_spider', elite: true, dropPickup: 'mat_quantum' },
      { x: 4540, y: 489, archetype: 'turret', elite: true },
      { x: 4720, y: 469, archetype: 'berserker_mech', elite: true, dropPickup: 'medkit' },
      { x: 4940, y: 343, archetype: 'sniper', elite: true },
      { x: 5060, y: 185, archetype: 'laser_sentinel', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 690, y: 196, kind: 'scroll_tactics' },
      { x: 1020, y: 536, kind: 'item_emp' },
      { x: 1580, y: 216, kind: 'item_cryo_bomb' },
      { x: 2210, y: 156, kind: 'scroll_brutality' },
      { x: 3250, y: 252, kind: 'item_orbital' },
      { x: 3840, y: 362, kind: 'scroll_survival' },
      { x: 4600, y: 266, kind: 'item_emp' },
      { x: 5790, y: 436, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'shadow_core',
      name: '幽灵中央主脑 · 量子核',
      subtitle: '基地防卫核心主机',
      x: 6200,
      y: 145,
      width: 315,
      height: 440,
      coreOffsetX: 78,
      coreOffsetY: 225,
      coreBaseHp: 3500,
      turretBaseHp: 560,
      turrets: [
        { id: 'sc_node_top', offsetX: 52, offsetY: 92, fireDelay: 1.2 },
        { id: 'sc_node_mid', offsetX: 34, offsetY: 225, fireDelay: 1.85 },
        { id: 'sc_node_low', offsetX: 52, offsetY: 355, fireDelay: 2.35 },
      ],
    },
  };
}

// ============================================================================
// STAGE 3: 怒涛瀑布高崖 (Vertical Zigzag Cliff Ascent · Moving Stone Rafts · Hydro Serpents)
// ============================================================================
function buildStage3(): StageConfig {
  return {
    id: 3,
    name: '第三关 · 怒涛瀑布高崖',
    shortName: '3 瀑布',
    subtitle: '垂直Z字绝壁 · 激流浮石渡筏 · 机械水蛇',
    theme: 'waterfall',
    accentColor: '#0ea5e9',
    worldWidth: 6600,
    bossLockCameraX: 5320,
    spawnY: 525,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 瀑底河滩攀升' },
      { index: 2, startX: 1780, name: '第二区 · 怒涛云端石桥' },
      { index: 3, startX: 3620, name: '第三区 · 激流渡筏险峡' },
      { index: 4, startX: 5180, name: '瀑顶巢穴 · 异形铁腕巨魔' },
    ],
    platforms: [
      // Zone 1: Start LOW at river basin (y: 595) -> Zigzag vertical rock ascent up to y: 225!
      { id: 's3_basin_start', x: 0, y: 595, width: 470, height: 125, style: 'waterfall_rock', oneWay: false, solidWaterBelow: true },
      { id: 's3_zig_1', x: 520, y: 515, width: 260, height: 26, style: 'waterfall_rock', oneWay: true },
      { id: 's3_zig_2', x: 740, y: 420, width: 250, height: 26, style: 'waterfall_rock', oneWay: true },
      { id: 's3_zig_3', x: 550, y: 315, width: 240, height: 24, style: 'waterfall_rock', oneWay: true },
      { id: 's3_zig_4', x: 840, y: 225, width: 320, height: 24, style: 'waterfall_rock', oneWay: true },
      { id: 's3_pool_low1', x: 960, y: 585, width: 340, height: 135, style: 'waterfall_rock', oneWay: false, solidWaterBelow: true },
      { id: 's3_cliff_ledge1', x: 1220, y: 350, width: 320, height: 26, style: 'waterfall_rock', oneWay: true },
      { id: 's3_cliff_pillar1', x: 1560, y: 455, width: 240, height: 265, style: 'waterfall_rock', oneWay: false },

      // Zone 2: High Gorge Rapids + Horizontal Stone Ferry Rafts + Collapsing Canyon Bridge!
      {
        id: 's3_ferry_1',
        x: 1960,
        y: 440,
        width: 170,
        height: 24,
        style: 'cliff_rock',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 120,
        moveSpeed: 1.5,
        movePhase: 0,
      },
      { id: 's3_mid_peak', x: 2260, y: 355, width: 340, height: 26, style: 'waterfall_rock', oneWay: true },
      { id: 's3_mid_island', x: 2300, y: 555, width: 420, height: 165, style: 'waterfall_rock', oneWay: false, solidWaterBelow: true },
      { id: 's3_bridge_anchor_l', x: 2740, y: 415, width: 140, height: 305, style: 'bridge_anchor', oneWay: false },
      // Canyon exploding bridge sits at x: 2880..3312, y: 415 (6 segments * 72 = 432)
      { id: 's3_bridge_anchor_r', x: 3312, y: 415, width: 290, height: 305, style: 'bridge_anchor', oneWay: false },
      { id: 's3_sky_alcove', x: 3020, y: 240, width: 250, height: 22, style: 'waterfall_rock', oneWay: true },

      // Zone 3: Twin-Tier Rapids Crossing with Counter-Moving Ferries & Amphitheater Climb
      {
        id: 's3_ferry_2',
        x: 3760,
        y: 485,
        width: 165,
        height: 24,
        style: 'cliff_rock',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 115,
        moveSpeed: 1.7,
        movePhase: 0.6,
      },
      { id: 's3_rapid_rock1', x: 4055, y: 385, width: 260, height: 26, style: 'waterfall_rock', oneWay: true },
      {
        id: 's3_ferry_3',
        x: 4460,
        y: 315,
        width: 165,
        height: 24,
        style: 'cliff_rock',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 115,
        moveSpeed: 1.85,
        movePhase: Math.PI,
      },
      { id: 's3_rapid_pool', x: 4140, y: 580, width: 480, height: 140, style: 'waterfall_rock', oneWay: false, solidWaterBelow: true },
      { id: 's3_summit_gate', x: 4720, y: 430, width: 460, height: 290, style: 'waterfall_rock', oneWay: false },
      { id: 's3_summit_crown', x: 4840, y: 265, width: 260, height: 22, style: 'waterfall_rock', oneWay: true },

      // Boss Arena: Twin-Gorge Waterfall Summit (tiered left ledges + hovering horizontal stone ferry!)
      { id: 's3_boss_floor', x: 5220, y: 585, width: 1380, height: 135, style: 'waterfall_rock', oneWay: false, solidWaterBelow: true },
      { id: 's3_boss_step_l', x: 5380, y: 455, width: 210, height: 24, style: 'waterfall_rock', oneWay: true },
      { id: 's3_boss_high_l', x: 5470, y: 300, width: 220, height: 24, style: 'waterfall_rock', oneWay: true },
      {
        id: 's3_boss_ferry',
        x: 5840,
        y: 390,
        width: 170,
        height: 24,
        style: 'cliff_rock',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 95,
        moveSpeed: 1.5,
        movePhase: 0,
      },
    ],
    bridges: [...makeBridge(1, 2880, 415, 6)],
    vents: [],
    enemySpawns: [
      // Safe opening >= 690
      { x: 690, y: 463, archetype: 'sniper' },
      { x: 880, y: 368, archetype: 'runner' },
      { x: 1020, y: 173, archetype: 'sniper', dropPickup: 'mat_alloy' },
      { x: 1120, y: 530, archetype: 'hydro_serpent', dropPickup: 'cell_orb' },
      { x: 1340, y: 296, archetype: 'mortar_bomber' },
      { x: 1460, y: 150, archetype: 'falcon_capsule', dropPickup: 'spread' },
      { x: 1650, y: 405, archetype: 'assassin_ninja', dropPickup: 'mat_plasma' },

      { x: 2040, y: 540, archetype: 'hydro_serpent', elite: true, dropPickup: 'mat_plasma' },
      { x: 2380, y: 303, archetype: 'sniper', elite: true },
      { x: 2480, y: 500, archetype: 'hydro_serpent' },
      { x: 2660, y: 120, archetype: 'bomber_jet', dropPickup: 'mat_alloy' },
      { x: 3020, y: 365, archetype: 'runner' },
      { x: 3120, y: 188, archetype: 'sniper', dropPickup: 'upgrade_core' },
      { x: 3250, y: 535, archetype: 'hydro_serpent', elite: true, dropPickup: 'mat_xeno' },
      { x: 3440, y: 357, archetype: 'shield_trooper' },

      { x: 3820, y: 535, archetype: 'hydro_serpent' },
      { x: 4140, y: 333, archetype: 'mortar_bomber', elite: true, dropPickup: 'mat_quantum' },
      { x: 4320, y: 125, archetype: 'bomber_jet', elite: true, dropPickup: 'mat_plasma' },
      { x: 4440, y: 525, archetype: 'hydro_serpent', elite: true, dropPickup: 'mat_xeno' },
      { x: 4620, y: 155, archetype: 'falcon_capsule', dropPickup: 'fire' },
      { x: 4840, y: 378, archetype: 'assassin_ninja', elite: true },
      { x: 4960, y: 213, archetype: 'sniper', elite: true, dropPickup: 'medkit' },
      { x: 5060, y: 364, archetype: 'berserker_mech', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 660, y: 286, kind: 'scroll_brutality' },
      { x: 1120, y: 556, kind: 'item_cluster' },
      { x: 2410, y: 326, kind: 'item_cryo_bomb' },
      { x: 3145, y: 212, kind: 'scroll_tactics' },
      { x: 4190, y: 356, kind: 'item_emp' },
      { x: 4950, y: 236, kind: 'scroll_survival' },
      { x: 5580, y: 272, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'waterfall_behemoth',
      name: '瀑布铁腕巨魔 · 机械魔像',
      subtitle: '双机械触手异形守卫',
      x: 6160,
      y: 125,
      width: 320,
      height: 460,
      coreOffsetX: 98,
      coreOffsetY: 165,
      coreBaseHp: 3900,
      turretBaseHp: 680,
      turrets: [
        { id: 'wf_arm_left', offsetX: 16, offsetY: 255, fireDelay: 1.3 },
        { id: 'wf_arm_right', offsetX: 52, offsetY: 365, fireDelay: 1.95 },
      ],
    },
  };
}

// ============================================================================
// STAGE 4: 极地雪原要塞 (Slippery Ice-Physics Shelves · Deep Snow Trenches · Frost Yetis)
// ============================================================================
function buildStage4(): StageConfig {
  return {
    id: 4,
    name: '第四关 · 极地雪原要塞',
    shortName: '4 雪原',
    subtitle: '滑行冰川架 · 冻土堑壕地堡 · 极地冰甲巨兽',
    theme: 'snow',
    accentColor: '#7dd3fc',
    worldWidth: 6760,
    bossLockCameraX: 5480,
    spawnY: 465,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 极地前沿营地' },
      { index: 2, startX: 1760, name: '第二区 · 镜面滑行冰川' },
      { index: 3, startX: 3600, name: '第三区 · 冻土雷达堑壕' },
      { index: 4, startX: 5300, name: '冰原演兵场 · 巨爪重装坦克' },
    ],
    platforms: [
      // Safe normal-traction outpost start -> Wide slippery ICE glacier shelves + Overhead bunkers!
      { id: 's4_camp_start', x: 0, y: 535, width: 460, height: 185, style: 'snow_ice', oneWay: false, surface: 'normal' },
      { id: 's4_ice_shelf_1', x: 460, y: 535, width: 720, height: 185, style: 'snow_ice', oneWay: false, surface: 'ice' },
      { id: 's4_bunker_roof_1', x: 640, y: 365, width: 340, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's4_trench_1', x: 1220, y: 600, width: 520, height: 120, style: 'snow_ice', oneWay: false, surface: 'normal' },
      { id: 's4_gantry_1', x: 1280, y: 410, width: 400, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's4_radar_top_1', x: 1410, y: 245, width: 220, height: 22, style: 'steel_deck', oneWay: true },

      // Zone 2: High-Speed Slippery Ice Chasm & Collapsible Ice Bridge
      { id: 's4_ice_ramp_2', x: 1800, y: 495, width: 620, height: 225, style: 'snow_ice', oneWay: false, surface: 'ice' },
      { id: 's4_ice_arch_2', x: 1960, y: 325, width: 320, height: 24, style: 'snow_ice', oneWay: true, surface: 'ice' },
      { id: 's4_bridge_l', x: 2420, y: 495, width: 120, height: 225, style: 'bridge_anchor', oneWay: false },
      // Ice chasm bridge x: 2540..2972 (6 segments * 72 = 432)
      { id: 's4_bridge_r', x: 2972, y: 495, width: 600, height: 225, style: 'snow_ice', oneWay: false, surface: 'ice' },
      { id: 's4_bunker_roof_2', x: 3120, y: 335, width: 320, height: 24, style: 'steel_deck', oneWay: true },

      // Zone 3: Deep Frost Trenches Under Twin Steel Radar Bunkers + Ice Ledges
      { id: 's4_trench_2', x: 3620, y: 600, width: 780, height: 120, style: 'snow_ice', oneWay: false, surface: 'normal' },
      { id: 's4_bunker_3a', x: 3700, y: 425, width: 290, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's4_bunker_3b', x: 4080, y: 360, width: 290, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's4_ice_shelf_3', x: 4460, y: 520, width: 820, height: 200, style: 'snow_ice', oneWay: false, surface: 'ice' },
      { id: 's4_ice_high_3', x: 4680, y: 340, width: 340, height: 24, style: 'snow_ice', oneWay: true, surface: 'ice' },

      // Boss Arena: Open Polar Tundra Trench with Side Ice Ramps + Central High Radar Command Bunker!
      { id: 's4_boss_floor', x: 5340, y: 585, width: 1420, height: 135, style: 'snow_ice', oneWay: false, surface: 'normal' },
      { id: 's4_boss_ice_l', x: 5520, y: 460, width: 230, height: 24, style: 'snow_ice', oneWay: true, surface: 'ice' },
      { id: 's4_boss_command', x: 5810, y: 325, width: 270, height: 24, style: 'steel_deck', oneWay: true },
      { id: 's4_boss_ice_r', x: 6140, y: 460, width: 230, height: 24, style: 'snow_ice', oneWay: true, surface: 'ice' },
    ],
    bridges: [...makeBridge(1, 2540, 495, 6)],
    vents: [
      makeVent('s4_ice1', 'ice_spike', 820, 485, 52, 50, 4.0, 1.5, 0.4),
      makeVent('s4_ice2', 'ice_spike', 1480, 550, 52, 50, 3.8, 1.45, 1.4),
      makeVent('s4_ice3', 'ice_spike', 2140, 445, 52, 50, 3.6, 1.4, 0.9),
      makeVent('s4_ice4', 'ice_spike', 3260, 445, 52, 50, 3.5, 1.4, 2.0),
      makeVent('s4_ice5', 'ice_spike', 3960, 550, 52, 50, 3.4, 1.4, 0.5),
      makeVent('s4_ice6', 'ice_spike', 4820, 470, 52, 50, 3.3, 1.4, 1.6),
    ],
    enemySpawns: [
      // Safe opening >= 740
      { x: 740, y: 481, archetype: 'cryo_trooper' },
      { x: 860, y: 313, archetype: 'sniper' },
      { x: 1020, y: 465, archetype: 'frost_yeti', dropPickup: 'mat_alloy' },
      { x: 1140, y: 150, archetype: 'falcon_capsule', dropPickup: 'fire' },
      { x: 1420, y: 546, archetype: 'cryo_trooper' },
      { x: 1520, y: 356, archetype: 'mortar_bomber', dropPickup: 'cell_orb' },

      { x: 1980, y: 425, archetype: 'frost_yeti', elite: true, dropPickup: 'mat_plasma' },
      { x: 2120, y: 271, archetype: 'cryo_trooper', elite: true },
      { x: 2300, y: 441, archetype: 'shield_trooper' },
      { x: 2680, y: 120, archetype: 'bomber_jet', elite: true, dropPickup: 'mat_plasma' },
      { x: 3160, y: 425, archetype: 'frost_yeti', dropPickup: 'mat_xeno' },
      { x: 3280, y: 283, archetype: 'sniper', elite: true },
      { x: 3440, y: 441, archetype: 'cryo_trooper', elite: true },
      { x: 3520, y: 155, archetype: 'falcon_capsule', dropPickup: 'laser' },

      { x: 3780, y: 546, archetype: 'cryo_trooper', elite: true },
      { x: 3860, y: 371, archetype: 'mortar_bomber' },
      { x: 4140, y: 530, archetype: 'frost_yeti', elite: true, dropPickup: 'mat_quantum' },
      { x: 4220, y: 308, archetype: 'turret', elite: true },
      { x: 4640, y: 450, archetype: 'frost_yeti', elite: true, dropPickup: 'medkit' },
      { x: 4820, y: 286, archetype: 'cryo_trooper', elite: true },
      { x: 4980, y: 120, archetype: 'bomber_jet', elite: true, dropPickup: 'mat_xeno' },
      { x: 5140, y: 454, archetype: 'berserker_mech', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 800, y: 336, kind: 'scroll_survival' },
      { x: 1510, y: 216, kind: 'item_orbital' },
      { x: 2120, y: 296, kind: 'item_cluster' },
      { x: 3260, y: 306, kind: 'scroll_brutality' },
      { x: 4220, y: 332, kind: 'item_emp' },
      { x: 4840, y: 312, kind: 'scroll_tactics' },
      { x: 5945, y: 298, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'snow_crawler',
      name: '冰原巨爪重装坦克 · 寒霜舰',
      subtitle: '机动履带装甲突击战车',
      x: 6320,
      y: 345,
      width: 300,
      height: 240,
      coreOffsetX: 118,
      coreOffsetY: 132,
      coreBaseHp: 4200,
      turretBaseHp: 740,
      turrets: [
        { id: 'sc_main_cannon', offsetX: 88, offsetY: 52, fireDelay: 1.35 },
        { id: 'sc_missile_rack', offsetX: 196, offsetY: 42, fireDelay: 2.05 },
      ],
    },
  };
}

// ============================================================================
// STAGE 5: 高能工厂炉心 (Industrial Conveyor Belts · Moving Foundry Cranes · Pyro Juggernauts)
// ============================================================================
function buildStage5(): StageConfig {
  return {
    id: 5,
    name: '第五关 · 高能工厂炉心',
    shortName: '5 工厂',
    subtitle: '工业传送带 · 移动熔炉吊车 · 喷火重装兵',
    theme: 'energy',
    accentColor: '#f97316',
    worldWidth: 6760,
    bossLockCameraX: 5480,
    spawnY: 365,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 装卸传送带车间' },
      { index: 2, startX: 1800, name: '第二区 · 悬空熔炉吊车井' },
      { index: 3, startX: 3680, name: '第三区 · 高压喷火熔炼廊' },
      { index: 4, startX: 5300, name: '炉心大厅 · 泰坦战神机甲' },
    ],
    platforms: [
      // Safe entry catwalk -> Dual-direction industrial conveyor belts + Overhead moving cranes!
      { id: 's5_foundry_entry', x: 0, y: 435, width: 450, height: 285, style: 'energy_grate', oneWay: false, surface: 'normal' },
      { id: 's5_conv_1', x: 450, y: 520, width: 540, height: 200, style: 'energy_grate', oneWay: false, surface: 'conveyor_right' },
      { id: 's5_upper_grate1', x: 560, y: 325, width: 340, height: 22, style: 'steel_deck', oneWay: true },
      { id: 's5_conv_2', x: 1050, y: 470, width: 520, height: 250, style: 'energy_grate', oneWay: false, surface: 'conveyor_left' },
      { id: 's5_smelter_deck1', x: 1620, y: 540, width: 320, height: 180, style: 'energy_grate', oneWay: false, surface: 'normal' },

      // Zone 2: Molten Pit Crossed by Moving Horizontal & Vertical Overhead Foundry Cranes!
      {
        id: 's5_crane_x1',
        x: 2120,
        y: 445,
        width: 170,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 120,
        moveSpeed: 1.65,
        movePhase: 0,
      },
      {
        id: 's5_crane_y1',
        x: 2450,
        y: 375,
        width: 150,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 130,
        moveSpeed: 1.75,
        movePhase: 0.7,
      },
      { id: 's5_furnace_island', x: 2670, y: 485, width: 440, height: 235, style: 'energy_grate', oneWay: false, surface: 'conveyor_right' },
      { id: 's5_furnace_roof', x: 2740, y: 290, width: 300, height: 22, style: 'steel_deck', oneWay: true },
      // Molten slag bridge x: 3110..3542 (6 segments * 72 = 432)
      { id: 's5_slag_anchor_r', x: 3542, y: 485, width: 340, height: 235, style: 'energy_grate', oneWay: false, surface: 'normal' },

      // Zone 3: Staggered Flame-Jet Smelter Conveyor Gauntlet + Overhead Crane
      { id: 's5_conv_3', x: 3940, y: 545, width: 580, height: 175, style: 'energy_grate', oneWay: false, surface: 'conveyor_left' },
      { id: 's5_gauntlet_high', x: 4040, y: 350, width: 360, height: 22, style: 'steel_deck', oneWay: true },
      {
        id: 's5_crane_x2',
        x: 4690,
        y: 425,
        width: 170,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 115,
        moveSpeed: 1.9,
        movePhase: Math.PI,
      },
      { id: 's5_pre_boss', x: 4940, y: 500, width: 380, height: 220, style: 'energy_grate', oneWay: false, surface: 'normal' },

      // Boss Foundry Hall: Dual Center-Pushing Conveyor Floor + 2 Moving Overhead Foundry Cranes!
      { id: 's5_boss_floor_l', x: 5340, y: 585, width: 640, height: 135, style: 'energy_grate', oneWay: false, surface: 'conveyor_right' },
      { id: 's5_boss_floor_r', x: 5980, y: 585, width: 780, height: 135, style: 'energy_grate', oneWay: false, surface: 'conveyor_left' },
      {
        id: 's5_boss_crane_l',
        x: 5610,
        y: 430,
        width: 165,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 95,
        moveSpeed: 1.5,
        movePhase: 0,
      },
      {
        id: 's5_boss_crane_r',
        x: 6030,
        y: 330,
        width: 165,
        height: 24,
        style: 'steel_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 105,
        moveSpeed: 1.6,
        movePhase: 1.2,
      },
    ],
    bridges: [...makeBridge(1, 3110, 485, 6)],
    vents: [
      makeVent('s5_fj1', 'flame_jet', 680, 395, 42, 125, 3.5, 1.4, 0.3),
      makeVent('s5_fj2', 'flame_jet', 1260, 345, 42, 125, 3.4, 1.35, 1.5),
      makeVent('s5_fj3', 'flame_jet', 1750, 415, 42, 125, 3.3, 1.35, 0.9),
      makeVent('s5_fj4', 'flame_jet', 2860, 360, 42, 125, 3.2, 1.35, 1.9),
      makeVent('s5_fj5', 'flame_jet', 4120, 420, 42, 125, 3.1, 1.3, 0.4),
      makeVent('s5_fj6', 'flame_jet', 4360, 420, 42, 125, 3.1, 1.3, 1.9),
    ],
    enemySpawns: [
      // Safe opening >= 740
      { x: 740, y: 458, archetype: 'pyro_juggernaut', dropPickup: 'mat_alloy' },
      { x: 820, y: 273, archetype: 'sniper' },
      { x: 1180, y: 408, archetype: 'pyro_juggernaut' },
      { x: 1380, y: 416, archetype: 'mortar_bomber', dropPickup: 'mat_plasma' },
      { x: 1520, y: 150, archetype: 'falcon_capsule', dropPickup: 'spread' },
      { x: 1760, y: 478, archetype: 'pyro_juggernaut', elite: true, dropPickup: 'cell_orb' },

      { x: 2240, y: 185, archetype: 'hover_drone', elite: true },
      { x: 2560, y: 195, archetype: 'laser_sentinel', elite: true, dropPickup: 'mat_quantum' },
      { x: 2800, y: 423, archetype: 'pyro_juggernaut', elite: true, dropPickup: 'mat_xeno' },
      { x: 2940, y: 236, archetype: 'mortar_bomber' },
      { x: 3320, y: 120, archetype: 'bomber_jet', elite: true, dropPickup: 'mat_plasma' },
      { x: 3680, y: 419, archetype: 'berserker_mech', elite: true, dropPickup: 'upgrade_core' },
      { x: 3780, y: 155, archetype: 'falcon_capsule', dropPickup: 'homing' },

      { x: 4060, y: 483, archetype: 'pyro_juggernaut', elite: true, dropPickup: 'mat_quantum' },
      { x: 4220, y: 298, archetype: 'turret', elite: true },
      { x: 4400, y: 487, archetype: 'shield_trooper', elite: true },
      { x: 4680, y: 180, archetype: 'laser_sentinel', elite: true, dropPickup: 'mat_xeno' },
      { x: 5040, y: 438, archetype: 'pyro_juggernaut', elite: true, dropPickup: 'medkit' },
      { x: 5180, y: 434, archetype: 'berserker_mech', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 720, y: 296, kind: 'item_cryo_bomb' },
      { x: 1740, y: 512, kind: 'scroll_brutality' },
      { x: 2880, y: 262, kind: 'item_emp' },
      { x: 3690, y: 456, kind: 'scroll_tactics' },
      { x: 4210, y: 322, kind: 'item_orbital' },
      { x: 5080, y: 472, kind: 'scroll_survival' },
      { x: 5680, y: 402, kind: 'item_cluster' },
    ],
    bossSpec: {
      kind: 'titan_mech',
      name: '高能泰坦战神机甲 · 阿瑞斯',
      subtitle: '重装跃迁光刃机甲领主',
      x: 6320,
      y: 235,
      width: 260,
      height: 350,
      coreOffsetX: 112,
      coreOffsetY: 145,
      coreBaseHp: 4600,
      turretBaseHp: 780,
      turrets: [
        { id: 'tm_pod_left', offsetX: 52, offsetY: 72, fireDelay: 1.25 },
        { id: 'tm_pod_right', offsetX: 184, offsetY: 72, fireDelay: 1.9 },
      ],
    },
  };
}

// ============================================================================
// STAGE 6: 异形巢穴终极核心 (Bouncy Bio-Membrane Pads · Floating Spore Islands · Xenos & Broodmothers)
// ============================================================================
function buildStage6(): StageConfig {
  return {
    id: 6,
    name: '第六关 · 异形巢穴终极核心',
    shortName: '6 异形巢',
    subtitle: '弹跳生物膜 · 浮空孢子岛 · 酸液异形与母虫',
    theme: 'alien',
    accentColor: '#e879f9',
    worldWidth: 6960,
    bossLockCameraX: 5680,
    spawnY: 495,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 异星弹跳菌毯' },
      { index: 2, startX: 1820, name: '第二区 · 浮空母虫孢子腔' },
      { index: 3, startX: 3740, name: '第三区 · 酸液肋骨回廊' },
      { index: 4, startX: 5500, name: '终极核心 · 红隼异形母皇心核' },
    ],
    platforms: [
      // Safe bio-airlock start -> Organic BOUNCE bio-pads + Floating vertical spore islands + Arched rib-cage decks!
      { id: 's6_airlock', x: 0, y: 565, width: 450, height: 155, style: 'alien_bio', oneWay: false, surface: 'normal' },
      { id: 's6_bounce_1', x: 510, y: 575, width: 150, height: 28, style: 'alien_bio', oneWay: false, surface: 'bounce' },
      { id: 's6_rib_high_1', x: 700, y: 310, width: 460, height: 24, style: 'alien_bio', oneWay: true },
      { id: 's6_hive_floor_1', x: 740, y: 560, width: 640, height: 160, style: 'alien_bio', oneWay: false },
      { id: 's6_bounce_2', x: 1430, y: 570, width: 145, height: 28, style: 'alien_bio', oneWay: false, surface: 'bounce' },
      { id: 's6_canopy_rib_1', x: 1560, y: 335, width: 320, height: 24, style: 'alien_bio', oneWay: true },

      // Zone 2: Floating Living Spore Islands (vertical drifting bio-platforms) + Broodmother Chambers!
      {
        id: 's6_spore_float_1',
        x: 1960,
        y: 430,
        width: 175,
        height: 26,
        style: 'alien_bio',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 120,
        moveSpeed: 1.4,
        movePhase: 0,
      },
      { id: 's6_chamber_floor_2', x: 2210, y: 555, width: 640, height: 165, style: 'alien_bio', oneWay: false },
      { id: 's6_chamber_rib_2', x: 2340, y: 350, width: 380, height: 24, style: 'alien_bio', oneWay: true },
      { id: 's6_bounce_3', x: 2910, y: 565, width: 150, height: 28, style: 'alien_bio', oneWay: false, surface: 'bounce' },
      {
        id: 's6_spore_float_2',
        x: 3140,
        y: 355,
        width: 175,
        height: 26,
        style: 'alien_bio',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 125,
        moveSpeed: 1.65,
        movePhase: 2.2,
      },
      { id: 's6_chamber_mid_2', x: 3390, y: 480, width: 420, height: 240, style: 'alien_bio', oneWay: false },

      // Zone 3: Undulating Acid Rib-Cage Gauntlet with Twin Bounce Pads
      { id: 's6_acid_basin', x: 3880, y: 575, width: 720, height: 145, style: 'alien_bio', oneWay: false },
      { id: 's6_bounce_4', x: 3960, y: 550, width: 135, height: 26, style: 'alien_bio', oneWay: true, surface: 'bounce' },
      { id: 's6_rib_arch_3a', x: 4120, y: 295, width: 340, height: 24, style: 'alien_bio', oneWay: true },
      { id: 's6_bounce_5', x: 4650, y: 565, width: 150, height: 28, style: 'alien_bio', oneWay: false, surface: 'bounce' },
      {
        id: 's6_spore_float_3',
        x: 4860,
        y: 385,
        width: 165,
        height: 26,
        style: 'alien_bio',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 115,
        moveSpeed: 1.8,
        movePhase: 1.0,
      },
      { id: 's6_sanctum_gate', x: 5080, y: 525, width: 420, height: 195, style: 'alien_bio', oneWay: false },

      // Boss Sanctum: Organic Rib-Cage Alien Heart Chamber flanked by Twin Bio-Bounce Launch Pads!
      { id: 's6_boss_floor', x: 5520, y: 585, width: 1440, height: 135, style: 'alien_bio', oneWay: false },
      { id: 's6_boss_bounce_l', x: 5730, y: 560, width: 140, height: 26, style: 'alien_bio', oneWay: true, surface: 'bounce' },
      { id: 's6_boss_rib_mid', x: 5930, y: 375, width: 250, height: 24, style: 'alien_bio', oneWay: true },
      { id: 's6_boss_bounce_r', x: 6230, y: 560, width: 140, height: 26, style: 'alien_bio', oneWay: true, surface: 'bounce' },
      { id: 's6_boss_rib_top', x: 5800, y: 225, width: 210, height: 22, style: 'alien_bio', oneWay: true },
    ],
    bridges: [],
    vents: [
      makeVent('s6_ac1', 'acid_geyser', 960, 445, 46, 115, 3.4, 1.35, 0.2),
      makeVent('s6_ac2', 'acid_geyser', 2440, 440, 46, 115, 3.3, 1.35, 1.2),
      makeVent('s6_ac3', 'acid_geyser', 2690, 440, 46, 115, 3.3, 1.35, 2.5),
      makeVent('s6_ac4', 'acid_geyser', 4220, 460, 46, 115, 3.1, 1.3, 0.6),
      makeVent('s6_ac5', 'acid_geyser', 4460, 460, 46, 115, 3.1, 1.3, 2.0),
    ],
    enemySpawns: [
      // Safe opening >= 820
      { x: 820, y: 518, archetype: 'xeno_spitter', dropPickup: 'mat_xeno' },
      { x: 960, y: 268, archetype: 'xeno_spitter' },
      { x: 1120, y: 175, archetype: 'alien_broodmother', dropPickup: 'mat_quantum' },
      { x: 1220, y: 518, archetype: 'xeno_spitter', elite: true, dropPickup: 'cell_orb' },
      { x: 1480, y: 145, archetype: 'falcon_capsule', dropPickup: 'laser' },
      { x: 1680, y: 285, archetype: 'assassin_ninja', elite: true },

      { x: 2140, y: 170, archetype: 'alien_broodmother', elite: true, dropPickup: 'mat_xeno' },
      { x: 2360, y: 513, archetype: 'xeno_spitter' },
      { x: 2520, y: 308, archetype: 'xeno_spitter', elite: true, dropPickup: 'mat_plasma' },
      { x: 2740, y: 499, archetype: 'berserker_mech', elite: true },
      { x: 3180, y: 155, archetype: 'alien_broodmother', dropPickup: 'mat_quantum' },
      { x: 3520, y: 438, archetype: 'xeno_spitter', elite: true },
      { x: 3640, y: 150, archetype: 'falcon_capsule', dropPickup: 'spread' },

      { x: 4120, y: 533, archetype: 'xeno_spitter', elite: true, dropPickup: 'mat_xeno' },
      { x: 4280, y: 253, archetype: 'assassin_ninja', elite: true },
      { x: 4420, y: 165, archetype: 'alien_broodmother', elite: true, dropPickup: 'medkit' },
      { x: 4540, y: 509, archetype: 'berserker_mech', elite: true, dropPickup: 'mat_quantum' },
      { x: 4920, y: 185, archetype: 'laser_sentinel', elite: true, dropPickup: 'barrier' },
      { x: 5240, y: 483, archetype: 'xeno_spitter', elite: true, dropPickup: 'mat_xeno' },
    ],
    mapPickups: [
      { x: 920, y: 282, kind: 'scroll_brutality' },
      { x: 1710, y: 306, kind: 'item_emp' },
      { x: 2530, y: 322, kind: 'scroll_tactics' },
      { x: 3560, y: 452, kind: 'item_cryo_bomb' },
      { x: 4280, y: 266, kind: 'scroll_survival' },
      { x: 5260, y: 496, kind: 'item_orbital' },
      { x: 5905, y: 198, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'alien_heart',
      name: '红隼异形母皇心核 · 终极体',
      subtitle: '生化血肉母巢终极心脏',
      x: 6520,
      y: 120,
      width: 320,
      height: 465,
      coreOffsetX: 118,
      coreOffsetY: 235,
      coreBaseHp: 5200,
      turretBaseHp: 640,
      turrets: [
        { id: 'ah_tendril_ul', offsetX: 38, offsetY: 110, fireDelay: 1.15 },
        { id: 'ah_tendril_ll', offsetX: 32, offsetY: 360, fireDelay: 1.7 },
        { id: 'ah_tendril_ur', offsetX: 165, offsetY: 90, fireDelay: 2.2 },
        { id: 'ah_tendril_lr', offsetX: 170, offsetY: 385, fireDelay: 2.65 },
      ],
    },
  };
}

// ============================================================================
// STAGE 7: 传说水下八关 · 利维坦深海基地 (High Deck Entry · Bubble Bounce Geysers · Submersible Ferries · Abyss Divers)
// ============================================================================
function buildStage7(): StageConfig {
  return {
    id: 7,
    name: '第七关 · 传说水下八关 · 深海基地',
    shortName: '7 深海',
    subtitle: '深渊核潜艇甲板 · 气泡弹射流 · 深潜猎手与利维坦',
    theme: 'abyss',
    accentColor: '#0ea5e9',
    worldWidth: 6820,
    bossLockCameraX: 5540,
    spawnY: 310,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 水下八关外甲板' },
      { index: 2, startX: 1760, name: '第二区 · 深渊气泡潜流壕' },
      { index: 3, startX: 3620, name: '第三区 · 鱼雷压载舱道' },
      { index: 4, startX: 5380, name: '深海决战 · 利维坦战略核潜艇' },
    ],
    platforms: [
      // Elevated Sub Conning Deck Entry (spawnY = 310)
      { id: 's7_deck_start', x: 0, y: 375, width: 490, height: 345, style: 'abyss_hull', oneWay: false, surface: 'normal' },
      { id: 's7_deck_drop_1', x: 560, y: 485, width: 420, height: 235, style: 'abyss_hull', oneWay: false },
      { id: 's7_catwalk_1', x: 640, y: 315, width: 300, height: 22, style: 'abyss_hull', oneWay: true },
      { id: 's7_bubble_pad_1', x: 1030, y: 560, width: 145, height: 28, style: 'abyss_hull', oneWay: false, surface: 'bounce' },
      { id: 's7_sonar_deck', x: 1210, y: 340, width: 420, height: 24, style: 'abyss_hull', oneWay: true },
      { id: 's7_trench_floor_1', x: 1240, y: 545, width: 480, height: 175, style: 'abyss_hull', oneWay: false },

      // Zone 2: Horizontal Diving-Bell Shuttle Ferries & Bubble Launch Columns
      { id: 's7_cp1_dock', x: 1760, y: 505, width: 320, height: 215, style: 'abyss_hull', oneWay: false, surface: 'normal' },
      {
        id: 's7_sub_ferry_1',
        x: 2220,
        y: 450,
        width: 185,
        height: 24,
        style: 'abyss_hull',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 125,
        moveSpeed: 1.55,
        movePhase: 0,
      },
      { id: 's7_trench_mid', x: 2540, y: 545, width: 480, height: 175, style: 'abyss_hull', oneWay: false },
      { id: 's7_bubble_pad_2', x: 2640, y: 520, width: 130, height: 26, style: 'abyss_hull', oneWay: true, surface: 'bounce' },
      { id: 's7_upper_bulkhead', x: 2780, y: 295, width: 360, height: 24, style: 'abyss_hull', oneWay: true },
      {
        id: 's7_sub_ferry_2',
        x: 3240,
        y: 420,
        width: 180,
        height: 24,
        style: 'abyss_hull',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 105,
        moveSpeed: 1.7,
        movePhase: 1.4,
      },

      // Zone 3: Pressurized Torpedo Tubes + Airlock Bridge
      { id: 's7_cp2_dock', x: 3560, y: 510, width: 380, height: 210, style: 'abyss_hull', oneWay: false, surface: 'normal' },
      { id: 's7_tube_upper', x: 3720, y: 315, width: 320, height: 24, style: 'abyss_hull', oneWay: true },
      // Pressurized bridge spans 3940..4260
      { id: 's7_silo_floor', x: 4260, y: 545, width: 520, height: 175, style: 'abyss_hull', oneWay: false },
      { id: 's7_silo_catwalk', x: 4380, y: 360, width: 320, height: 24, style: 'abyss_hull', oneWay: true },
      { id: 's7_bubble_pad_3', x: 4840, y: 560, width: 145, height: 28, style: 'abyss_hull', oneWay: false, surface: 'bounce' },
      { id: 's7_pre_boss_pier', x: 5060, y: 515, width: 440, height: 205, style: 'abyss_hull', oneWay: false, surface: 'normal' },

      // Boss Arena: Submerged Naval Pier facing Leviathan Dreadnought Sub!
      { id: 's7_boss_pier', x: 5520, y: 575, width: 1300, height: 145, style: 'abyss_hull', oneWay: false },
      { id: 's7_boss_buoy_l', x: 5680, y: 420, width: 210, height: 24, style: 'abyss_hull', oneWay: true },
      { id: 's7_boss_buoy_m', x: 5980, y: 315, width: 220, height: 24, style: 'abyss_hull', oneWay: true },
      { id: 's7_boss_bounce', x: 5890, y: 550, width: 135, height: 26, style: 'abyss_hull', oneWay: true, surface: 'bounce' },
    ],
    bridges: makeBridge(1, 3940, 510, 4),
    vents: [
      makeVent('s7_lg1', 'laser_gate', 1420, 395, 32, 150, 3.2, 1.25, 0.3),
      makeVent('s7_lg2', 'laser_gate', 2740, 395, 32, 150, 3.1, 1.25, 1.4),
      makeVent('s7_lg3', 'laser_gate', 4520, 395, 32, 150, 3.0, 1.25, 0.8),
    ],
    enemySpawns: [
      { x: 1240, y: 465, archetype: 'abyss_diver', dropPickup: 'mat_alloy' },
      { x: 1330, y: 288, archetype: 'sniper' },
      { x: 1410, y: 290, archetype: 'abyss_diver', elite: true, dropPickup: 'mat_plasma' },
      { x: 1510, y: 495, archetype: 'hydro_serpent' },
      { x: 1620, y: 155, archetype: 'falcon_capsule', dropPickup: 'homing' },

      { x: 2020, y: 455, archetype: 'abyss_diver' },
      { x: 2380, y: 260, archetype: 'hover_drone', elite: true, dropPickup: 'mat_quantum' },
      { x: 2680, y: 495, archetype: 'hydro_serpent', elite: true },
      { x: 2920, y: 245, archetype: 'abyss_diver', dropPickup: 'cell_orb' },
      { x: 3320, y: 165, archetype: 'laser_sentinel', elite: true, dropPickup: 'mat_xeno' },

      { x: 3760, y: 265, archetype: 'abyss_diver', elite: true },
      { x: 4060, y: 150, archetype: 'falcon_capsule', dropPickup: 'spread' },
      { x: 4420, y: 485, archetype: 'shield_trooper', elite: true, dropPickup: 'mat_plasma' },
      { x: 4620, y: 310, archetype: 'abyss_diver', elite: true, dropPickup: 'medkit' },
      { x: 5220, y: 460, archetype: 'abyss_diver', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 780, y: 286, kind: 'item_emp' },
      { x: 1420, y: 312, kind: 'scroll_tactics' },
      { x: 2960, y: 268, kind: 'scroll_survival' },
      { x: 3860, y: 288, kind: 'item_cryo_bomb' },
      { x: 4540, y: 332, kind: 'scroll_brutality' },
      { x: 5260, y: 486, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'leviathan_sub',
      name: '利维坦深海战略核潜艇 · 克拉肯',
      subtitle: '深渊潜航伏击鱼雷巨舰',
      x: 6260,
      y: 235,
      width: 340,
      height: 290,
      coreOffsetX: 112,
      coreOffsetY: 145,
      coreBaseHp: 5600,
      turretBaseHp: 720,
      turrets: [
        { id: 'ls_bow_silo', offsetX: 34, offsetY: 110, fireDelay: 1.2 },
        { id: 'ls_dorsal_tower', offsetX: 162, offsetY: 42, fireDelay: 1.85 },
        { id: 'ls_keel_pod', offsetX: 82, offsetY: 236, fireDelay: 2.35 },
      ],
    },
  };
}

// ============================================================================
// STAGE 8: 地心熔岩巨龙巢穴 (Low Obsidian Shore · Collapsing Basalt Bridges · Lava Rafts · Magma Golems)
// ============================================================================
function buildStage8(): StageConfig {
  return {
    id: 8,
    name: '第八关 · 地心熔岩巨龙巢穴',
    shortName: '8 熔岩',
    subtitle: '熔岩断桥 · 火山浮筏 · 熔岩魔像与机械火龙',
    theme: 'volcano',
    accentColor: '#ff5500',
    worldWidth: 6940,
    bossLockCameraX: 5660,
    spawnY: 515,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 黑曜石熔岩岸' },
      { index: 2, startX: 1840, name: '第二区 · 沸腾岩浆浮筏道' },
      { index: 3, startX: 3720, name: '第三区 · 龙骨炼狱锻崖' },
      { index: 4, startX: 5500, name: '熔岩巨口 · 地心机械熔岩巨龙' },
    ],
    platforms: [
      // Low volcanic obsidian shore (spawnY = 515)
      { id: 's8_shore_start', x: 0, y: 580, width: 470, height: 140, style: 'volcano_basalt', oneWay: false, surface: 'normal' },
      // Collapsing basalt bridge 1: 470..790
      { id: 's8_basalt_1', x: 790, y: 560, width: 520, height: 160, style: 'volcano_basalt', oneWay: false },
      { id: 's8_basalt_ledge_1', x: 890, y: 380, width: 320, height: 24, style: 'volcano_basalt', oneWay: true },
      { id: 's8_ore_belt_1', x: 1360, y: 515, width: 380, height: 28, style: 'volcano_basalt', oneWay: false, surface: 'conveyor_right' },

      // Zone 2: Lava Lake Horizontal Rafts & High Obsidian Spires
      { id: 's8_cp1_spire', x: 1800, y: 510, width: 340, height: 210, style: 'volcano_basalt', oneWay: false, surface: 'normal' },
      {
        id: 's8_lava_raft_1',
        x: 2290,
        y: 530,
        width: 190,
        height: 26,
        style: 'volcano_basalt',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 135,
        moveSpeed: 1.65,
        movePhase: 0,
      },
      { id: 's8_spire_mid', x: 2630, y: 455, width: 440, height: 265, style: 'volcano_basalt', oneWay: false },
      { id: 's8_spire_high', x: 2740, y: 275, width: 260, height: 24, style: 'volcano_basalt', oneWay: true },
      {
        id: 's8_lava_raft_2',
        x: 3210,
        y: 485,
        width: 185,
        height: 26,
        style: 'volcano_basalt',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 130,
        moveSpeed: 1.85,
        movePhase: 2.1,
      },

      // Zone 3: Slag Conveyors + Collapsing Basalt Bridge 2
      { id: 's8_cp2_caldera', x: 3560, y: 520, width: 420, height: 200, style: 'volcano_basalt', oneWay: false, surface: 'normal' },
      { id: 's8_ore_belt_2', x: 4040, y: 455, width: 360, height: 28, style: 'volcano_basalt', oneWay: false, surface: 'conveyor_left' },
      // Collapsing basalt bridge 2: 4440..4760
      { id: 's8_caldera_ridge', x: 4760, y: 515, width: 420, height: 205, style: 'volcano_basalt', oneWay: false },
      { id: 's8_caldera_upper', x: 4850, y: 320, width: 280, height: 24, style: 'volcano_basalt', oneWay: true },
      { id: 's8_pre_boss_shelf', x: 5230, y: 525, width: 390, height: 195, style: 'volcano_basalt', oneWay: false, surface: 'normal' },

      // Boss Arena: Volcanic Caldera Floor + Elevated Basalt Crags to dodge Wyrm Dive Swoops!
      { id: 's8_boss_floor', x: 5640, y: 585, width: 1300, height: 135, style: 'volcano_basalt', oneWay: false },
      { id: 's8_boss_crag_l', x: 5760, y: 430, width: 220, height: 24, style: 'volcano_basalt', oneWay: true },
      { id: 's8_boss_crag_m', x: 6080, y: 310, width: 240, height: 24, style: 'volcano_basalt', oneWay: true },
      { id: 's8_boss_crag_r', x: 6360, y: 435, width: 210, height: 24, style: 'volcano_basalt', oneWay: true },
    ],
    bridges: [
      ...makeBridge(1, 470, 560, 4),
      ...makeBridge(2, 4440, 515, 4),
    ],
    vents: [
      makeVent('s8_fv1', 'flame_jet', 1050, 435, 44, 125, 3.0, 1.35, 0.2),
      makeVent('s8_fv2', 'flame_jet', 2840, 330, 44, 125, 2.9, 1.3, 1.1),
      makeVent('s8_fv3', 'flame_jet', 3760, 395, 44, 125, 2.8, 1.3, 0.5),
      makeVent('s8_fv4', 'flame_jet', 4960, 390, 44, 125, 2.8, 1.3, 1.7),
    ],
    enemySpawns: [
      { x: 900, y: 492, archetype: 'magma_golem', dropPickup: 'mat_alloy' },
      { x: 1080, y: 320, archetype: 'pyro_juggernaut' },
      { x: 1480, y: 455, archetype: 'pyro_juggernaut', elite: true, dropPickup: 'mat_plasma' },
      { x: 1620, y: 155, archetype: 'falcon_capsule', dropPickup: 'fire' },

      { x: 1960, y: 442, archetype: 'magma_golem', elite: true, dropPickup: 'mat_xeno' },
      { x: 2420, y: 160, archetype: 'bomber_jet', elite: true },
      { x: 2820, y: 387, archetype: 'magma_golem', dropPickup: 'cell_orb' },
      { x: 2920, y: 215, archetype: 'sniper', elite: true },
      { x: 3320, y: 185, archetype: 'hover_drone', elite: true, dropPickup: 'mat_quantum' },

      { x: 3820, y: 452, archetype: 'magma_golem', elite: true, dropPickup: 'mat_xeno' },
      { x: 4220, y: 395, archetype: 'pyro_juggernaut', elite: true },
      { x: 4580, y: 150, archetype: 'falcon_capsule', dropPickup: 'laser' },
      { x: 4920, y: 447, archetype: 'magma_golem', elite: true, dropPickup: 'medkit' },
      { x: 5360, y: 465, archetype: 'pyro_juggernaut', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 1020, y: 352, kind: 'scroll_brutality' },
      { x: 1960, y: 482, kind: 'item_cryo_bomb' },
      { x: 2860, y: 248, kind: 'scroll_survival' },
      { x: 3820, y: 492, kind: 'item_cluster' },
      { x: 4980, y: 292, kind: 'scroll_tactics' },
      { x: 5400, y: 496, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'magma_wyrm',
      name: '地心熔岩机械巨龙 · 巴哈姆特',
      subtitle: '七节蛇形俯冲炽焰龙王',
      x: 6420,
      y: 235,
      width: 240,
      height: 220,
      coreOffsetX: 78,
      coreOffsetY: 96,
      coreBaseHp: 6200,
      turretBaseHp: 760,
      turrets: [
        { id: 'mw_horn_upper', offsetX: 38, offsetY: 32, fireDelay: 1.15 },
        { id: 'mw_jaw_lower', offsetX: 28, offsetY: 158, fireDelay: 1.75 },
      ],
    },
  };
}

// ============================================================================
// STAGE 9: 太空轨道天基母舰 (Zero-G Launch Deck · Dual Mag-Conveyors · Vertical Lifts · Orbital Valkyries)
// ============================================================================
function buildStage9(): StageConfig {
  return {
    id: 9,
    name: '第九关 · 太空轨道天基母舰',
    shortName: '9 轨道',
    subtitle: '零重力磁轨 · 垂直星舰电梯 · 女武神与天基轨道炮',
    theme: 'orbital',
    accentColor: '#6366f1',
    worldWidth: 7020,
    bossLockCameraX: 5740,
    spawnY: 405,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 星舰弹射甲板' },
      { index: 2, startX: 1860, name: '第二区 · 零重力磁浮通道' },
      { index: 3, startX: 3780, name: '第三区 · 天基主炮反应堆' },
      { index: 4, startX: 5580, name: '舰桥穹顶 · 宙斯盾轨道母舰' },
    ],
    platforms: [
      // Mid-altitude Zero-G Starship Launch Pad (spawnY = 405)
      { id: 's9_launch_pad', x: 0, y: 470, width: 480, height: 250, style: 'orbital_deck', oneWay: false, surface: 'normal' },
      { id: 's9_mag_lane_1', x: 540, y: 470, width: 440, height: 26, style: 'orbital_deck', oneWay: false, surface: 'conveyor_right' },
      { id: 's9_upper_wing_1', x: 660, y: 270, width: 320, height: 22, style: 'orbital_deck', oneWay: true },
      { id: 's9_ice_rail_1', x: 1040, y: 525, width: 460, height: 26, style: 'orbital_deck', oneWay: false, surface: 'ice' },
      {
        id: 's9_zerog_lift_1',
        x: 1560,
        y: 390,
        width: 175,
        height: 24,
        style: 'orbital_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 120,
        moveSpeed: 1.65,
        movePhase: 0,
      },

      // Zone 2: Dual Opposing Mag-Conveyors + Zero-G Vertical Elevator Shafts
      { id: 's9_cp1_bay', x: 1820, y: 495, width: 380, height: 225, style: 'orbital_deck', oneWay: false, surface: 'normal' },
      { id: 's9_mag_lane_2', x: 2260, y: 420, width: 420, height: 26, style: 'orbital_deck', oneWay: false, surface: 'conveyor_left' },
      { id: 's9_low_rail_2', x: 2300, y: 565, width: 460, height: 155, style: 'orbital_deck', oneWay: false, surface: 'ice' },
      {
        id: 's9_zerog_lift_2',
        x: 2840,
        y: 370,
        width: 175,
        height: 24,
        style: 'orbital_deck',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 130,
        moveSpeed: 1.8,
        movePhase: 1.7,
      },
      { id: 's9_deck_mid_2', x: 3090, y: 470, width: 460, height: 250, style: 'orbital_deck', oneWay: false },
      { id: 's9_deck_top_2', x: 3180, y: 255, width: 300, height: 22, style: 'orbital_deck', oneWay: true },

      // Zone 3: Orbital Reactor Core Gauntlet
      { id: 's9_cp2_reactor', x: 3680, y: 500, width: 400, height: 220, style: 'orbital_deck', oneWay: false, surface: 'normal' },
      { id: 's9_mag_lane_3', x: 4140, y: 445, width: 380, height: 26, style: 'orbital_deck', oneWay: false, surface: 'conveyor_right' },
      {
        id: 's9_zerog_shuttle',
        x: 4680,
        y: 380,
        width: 190,
        height: 24,
        style: 'orbital_deck',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 135,
        moveSpeed: 1.9,
        movePhase: 0.6,
      },
      { id: 's9_reactor_high', x: 4720, y: 225, width: 280, height: 22, style: 'orbital_deck', oneWay: true },
      { id: 's9_pre_boss_bridge', x: 5140, y: 505, width: 460, height: 215, style: 'orbital_deck', oneWay: false, surface: 'normal' },

      // Boss Arena: Wide Starship Command Bridge + Twin Elevated Wings for dodging Sky Beams!
      { id: 's9_boss_bridge', x: 5640, y: 580, width: 1380, height: 140, style: 'orbital_deck', oneWay: false },
      { id: 's9_boss_wing_l', x: 5790, y: 415, width: 230, height: 22, style: 'orbital_deck', oneWay: true },
      { id: 's9_boss_wing_m', x: 6120, y: 295, width: 240, height: 22, style: 'orbital_deck', oneWay: true },
      { id: 's9_boss_wing_r', x: 6430, y: 415, width: 220, height: 22, style: 'orbital_deck', oneWay: true },
    ],
    bridges: [],
    vents: [
      makeVent('s9_lg1', 'laser_gate', 1240, 375, 30, 150, 2.9, 1.25, 0.2),
      makeVent('s9_lg2', 'laser_gate', 2500, 415, 30, 150, 2.8, 1.25, 1.3),
      makeVent('s9_lg3', 'laser_gate', 3320, 320, 30, 150, 2.8, 1.25, 0.7),
      makeVent('s9_lg4', 'laser_gate', 4320, 295, 30, 150, 2.7, 1.25, 1.8),
    ],
    enemySpawns: [
      { x: 1180, y: 210, archetype: 'orbital_valkyrie', dropPickup: 'mat_quantum' },
      { x: 1290, y: 420, archetype: 'laser_sentinel' },
      { x: 1260, y: 470, archetype: 'cyber_spider', elite: true, dropPickup: 'mat_plasma' },
      { x: 1460, y: 170, archetype: 'orbital_valkyrie', elite: true },
      { x: 1620, y: 140, archetype: 'falcon_capsule', dropPickup: 'laser' },

      { x: 2040, y: 210, archetype: 'orbital_valkyrie', elite: true, dropPickup: 'mat_quantum' },
      { x: 2480, y: 505, archetype: 'berserker_mech', elite: true },
      { x: 2680, y: 175, archetype: 'laser_sentinel', elite: true, dropPickup: 'cell_orb' },
      { x: 3260, y: 195, archetype: 'orbital_valkyrie', dropPickup: 'mat_xeno' },
      { x: 3440, y: 410, archetype: 'shield_trooper', elite: true },

      { x: 3920, y: 205, archetype: 'orbital_valkyrie', elite: true, dropPickup: 'mat_quantum' },
      { x: 4280, y: 155, archetype: 'falcon_capsule', dropPickup: 'homing' },
      { x: 4460, y: 190, archetype: 'laser_sentinel', elite: true },
      { x: 4840, y: 165, archetype: 'orbital_valkyrie', elite: true, dropPickup: 'medkit' },
      { x: 5340, y: 440, archetype: 'berserker_mech', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 820, y: 242, kind: 'scroll_tactics' },
      { x: 1980, y: 468, kind: 'item_emp' },
      { x: 3320, y: 226, kind: 'scroll_brutality' },
      { x: 3860, y: 472, kind: 'item_orbital' },
      { x: 4860, y: 196, kind: 'scroll_survival' },
      { x: 5380, y: 476, kind: 'item_emp' },
    ],
    bossSpec: {
      kind: 'orbital_dreadnought',
      name: '宙斯盾太空轨道母舰 · 苍穹号',
      subtitle: '量子跃迁天基轨道主炮舰',
      x: 6460,
      y: 205,
      width: 310,
      height: 310,
      coreOffsetX: 132,
      coreOffsetY: 155,
      coreBaseHp: 6800,
      turretBaseHp: 820,
      turrets: [
        { id: 'od_pylon_top', offsetX: 52, offsetY: 52, fireDelay: 1.15 },
        { id: 'od_pylon_bot', offsetX: 52, offsetY: 258, fireDelay: 1.75 },
        { id: 'od_rail_nose', offsetX: 12, offsetY: 155, fireDelay: 2.3 },
      ],
    },
  };
}

// ============================================================================
// STAGE 10: 异次元红隼真神圣殿 (Fractured Astral Monoliths · Dimensional Bounce & Moving Islands · Void Archons)
// ============================================================================
function buildStage10(): StageConfig {
  return {
    id: 10,
    name: '第十关 · 异次元红隼真神圣殿',
    shortName: '10 真神',
    subtitle: '猩红浮空圣碑 · 虚空传送执政官 · 红隼真神终极战',
    theme: 'void',
    accentColor: '#f43f5e',
    worldWidth: 7120,
    bossLockCameraX: 5840,
    spawnY: 455,
    zones: [
      { index: 1, startX: 0, name: '第一区 · 破碎猩红星门' },
      { index: 2, startX: 1900, name: '第二区 · 虚空浮碑回廊' },
      { index: 3, startX: 3860, name: '第三区 · 圣皇禁忌祭坛' },
      { index: 4, startX: 5680, name: '最终圣殿 · 异次元红隼真神' },
    ],
    platforms: [
      // Safe Astral Portal Threshold (spawnY = 455)
      { id: 's10_gate_start', x: 0, y: 520, width: 480, height: 200, style: 'void_monolith', oneWay: false, surface: 'normal' },
      { id: 's10_bounce_1', x: 540, y: 545, width: 145, height: 28, style: 'void_monolith', oneWay: false, surface: 'bounce' },
      { id: 's10_monolith_high_1', x: 730, y: 300, width: 420, height: 24, style: 'void_monolith', oneWay: true },
      { id: 's10_monolith_low_1', x: 780, y: 535, width: 520, height: 185, style: 'void_monolith', oneWay: false },
      {
        id: 's10_float_island_1',
        x: 1440,
        y: 410,
        width: 190,
        height: 26,
        style: 'void_monolith',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 120,
        moveSpeed: 1.75,
        movePhase: 0,
      },

      // Zone 2: Interlocking X & Y Floating Astral Monoliths + Warped Conveyors
      { id: 's10_cp1_shrine', x: 1840, y: 510, width: 380, height: 210, style: 'void_monolith', oneWay: false, surface: 'normal' },
      {
        id: 's10_float_island_2',
        x: 2370,
        y: 440,
        width: 190,
        height: 26,
        style: 'void_monolith',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 135,
        moveSpeed: 1.85,
        movePhase: 0.4,
      },
      { id: 's10_warp_belt_1', x: 2720, y: 515, width: 420, height: 28, style: 'void_monolith', oneWay: false, surface: 'conveyor_right' },
      { id: 's10_astral_arch_2', x: 2820, y: 290, width: 340, height: 24, style: 'void_monolith', oneWay: true },
      { id: 's10_bounce_2', x: 3200, y: 555, width: 145, height: 28, style: 'void_monolith', oneWay: false, surface: 'bounce' },
      {
        id: 's10_float_island_3',
        x: 3440,
        y: 365,
        width: 180,
        height: 26,
        style: 'void_monolith',
        oneWay: true,
        moveAxis: 'y',
        moveAmp: 125,
        moveSpeed: 1.9,
        movePhase: 2.1,
      },

      // Zone 3: Forbidden Emperor Altar Gauntlet
      { id: 's10_cp2_altar', x: 3780, y: 515, width: 420, height: 205, style: 'void_monolith', oneWay: false, surface: 'normal' },
      { id: 's10_altar_upper', x: 3920, y: 315, width: 320, height: 24, style: 'void_monolith', oneWay: true },
      { id: 's10_warp_belt_2', x: 4270, y: 470, width: 380, height: 28, style: 'void_monolith', oneWay: false, surface: 'conveyor_left' },
      {
        id: 's10_float_island_4',
        x: 4800,
        y: 410,
        width: 190,
        height: 26,
        style: 'void_monolith',
        oneWay: true,
        moveAxis: 'x',
        moveAmp: 130,
        moveSpeed: 2.0,
        movePhase: 1.1,
      },
      { id: 's10_pre_boss_sanctum', x: 5240, y: 515, width: 480, height: 205, style: 'void_monolith', oneWay: false, surface: 'normal' },

      // Boss Sanctum: Grand Red Falcon Emperor Astral Dais with Twin Bounce Nodes & 3 Aerial Platforms!
      { id: 's10_boss_dais', x: 5760, y: 585, width: 1360, height: 135, style: 'void_monolith', oneWay: false },
      { id: 's10_boss_bounce_l', x: 5900, y: 560, width: 135, height: 26, style: 'void_monolith', oneWay: true, surface: 'bounce' },
      { id: 's10_boss_plat_l', x: 5980, y: 390, width: 220, height: 24, style: 'void_monolith', oneWay: true },
      { id: 's10_boss_plat_top', x: 6260, y: 245, width: 220, height: 24, style: 'void_monolith', oneWay: true },
      { id: 's10_boss_bounce_r', x: 6420, y: 560, width: 135, height: 26, style: 'void_monolith', oneWay: true, surface: 'bounce' },
    ],
    bridges: [],
    vents: [
      makeVent('s10_v1', 'laser_gate', 1020, 385, 32, 150, 2.8, 1.25, 0.3),
      makeVent('s10_v2', 'acid_geyser', 2920, 400, 46, 115, 3.0, 1.3, 1.2),
      makeVent('s10_v3', 'laser_gate', 4020, 365, 32, 150, 2.7, 1.25, 0.6),
      makeVent('s10_v4', 'flame_jet', 4460, 345, 44, 125, 2.8, 1.3, 1.7),
    ],
    enemySpawns: [
      { x: 1430, y: 235, archetype: 'void_archon', dropPickup: 'mat_quantum' },
      { x: 1460, y: 470, archetype: 'xeno_spitter', elite: true },
      { x: 1580, y: 175, archetype: 'orbital_valkyrie', elite: true, dropPickup: 'mat_xeno' },
      { x: 1620, y: 145, archetype: 'falcon_capsule', dropPickup: 'spread' },

      { x: 2040, y: 240, archetype: 'void_archon', elite: true, dropPickup: 'mat_quantum' },
      { x: 2520, y: 170, archetype: 'alien_broodmother', elite: true, dropPickup: 'mat_xeno' },
      { x: 2940, y: 225, archetype: 'void_archon', dropPickup: 'cell_orb' },
      { x: 3060, y: 447, archetype: 'magma_golem', elite: true },
      { x: 3520, y: 175, archetype: 'orbital_valkyrie', elite: true, dropPickup: 'mat_plasma' },

      { x: 3980, y: 240, archetype: 'void_archon', elite: true, dropPickup: 'mat_quantum' },
      { x: 4380, y: 150, archetype: 'falcon_capsule', dropPickup: 'laser' },
      { x: 4520, y: 402, archetype: 'magma_golem', elite: true, dropPickup: 'mat_xeno' },
      { x: 4920, y: 205, archetype: 'void_archon', elite: true, dropPickup: 'medkit' },
      { x: 5440, y: 235, archetype: 'void_archon', elite: true, dropPickup: 'barrier' },
    ],
    mapPickups: [
      { x: 940, y: 272, kind: 'scroll_brutality' },
      { x: 2020, y: 482, kind: 'item_orbital' },
      { x: 2980, y: 262, kind: 'scroll_tactics' },
      { x: 3980, y: 486, kind: 'item_emp' },
      { x: 4080, y: 286, kind: 'scroll_survival' },
      { x: 5480, y: 486, kind: 'item_orbital' },
    ],
    bossSpec: {
      kind: 'red_falcon_emperor',
      name: '异次元红隼真神 · 猩红圣皇',
      subtitle: '四翼镰刀超新星异界真神',
      x: 6560,
      y: 145,
      width: 310,
      height: 390,
      coreOffsetX: 132,
      coreOffsetY: 195,
      coreBaseHp: 7800,
      turretBaseHp: 880,
      turrets: [
        { id: 'rf_scythe_ul', offsetX: 54, offsetY: 96, fireDelay: 1.05 },
        { id: 'rf_scythe_ll', offsetX: 54, offsetY: 290, fireDelay: 1.6 },
        { id: 'rf_halo_ur', offsetX: 112, offsetY: 56, fireDelay: 2.15 },
        { id: 'rf_halo_lr', offsetX: 112, offsetY: 332, fireDelay: 2.6 },
      ],
    },
  };
}

const STAGE_BUILDERS: Record<StageId, () => StageConfig> = {
  1: buildStage1,
  2: buildStage2,
  3: buildStage3,
  4: buildStage4,
  5: buildStage5,
  6: buildStage6,
  7: buildStage7,
  8: buildStage8,
  9: buildStage9,
  10: buildStage10,
};

export const STAGE_IDS: StageId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const STAGE_SUMMARIES: StageMetaSummary[] = STAGE_IDS.map((id) => {
  const cfg = STAGE_BUILDERS[id]();
  return {
    id: cfg.id,
    name: cfg.name,
    shortName: cfg.shortName,
    subtitle: cfg.subtitle,
    bossName: cfg.bossSpec.name,
    theme: cfg.theme,
    accentColor: cfg.accentColor,
  };
});

function buildStageCheckpoints(cfg: StageConfig): Checkpoint[] {
  const labels = [
    '起点营地',
    '检查点 1 · 前线阵地',
    '检查点 2 · 纵深要塞',
    '检查点 3 · 精英前哨',
    '检查点 4 · BOSS 战前',
  ];
  const result: Checkpoint[] = [];

  const isSafeCheckpointPlat = (p: StageConfig['platforms'][number]) =>
    !p.moveAxis &&
    p.surface !== 'bounce' &&
    p.surface !== 'conveyor_left' &&
    p.surface !== 'conveyor_right' &&
    p.surface !== 'crumble' &&
    p.surface !== 'phase_deck' &&
    p.surface !== 'hazard_deck' &&
    p.width >= 160 &&
    p.y >= 300;

  // CP 0: Safe stage spawn platform
  const startPlat =
    cfg.platforms.find(
      (p) => isSafeCheckpointPlat(p) && 140 >= p.x && 140 <= p.x + p.width && p.y >= cfg.spawnY
    ) ?? cfg.platforms[0];
  result.push({
    id: `cp_${cfg.id}_0`,
    index: 0,
    x: 140,
    y: startPlat ? startPlat.y : cfg.spawnY + 56,
    label: labels[0],
    activated: true,
  });

  // CP 1..4: Zone 2, Zone 3, Extension Mini-Boss Approach, and Pre-Boss Staging
  const targetXs = [
    cfg.zones[1]?.startX ?? Math.round(cfg.worldWidth * 0.24),
    cfg.zones[2]?.startX ?? Math.round(cfg.worldWidth * 0.46),
    cfg.extensionCheckpointX ?? Math.round(cfg.bossLockCameraX - 1850),
    cfg.bossLockCameraX - 180,
  ];

  targetXs.forEach((tx, idx) => {
    const candidates = cfg.platforms.filter(isSafeCheckpointPlat);
    let best = candidates[0] ?? cfg.platforms[0];
    let bestScore = Infinity;
    for (const plat of candidates) {
      const clampedX = Math.max(plat.x + 48, Math.min(plat.x + plat.width - 48, tx));
      const dist = Math.abs(clampedX - tx) + (plat.oneWay ? 90 : 0);
      if (dist < bestScore) {
        bestScore = dist;
        best = plat;
      }
    }
    const safeX = Math.round(
      Math.max(best.x + 48, Math.min(best.x + best.width - 48, tx))
    );
    result.push({
      id: `cp_${cfg.id}_${idx + 1}`,
      index: idx + 1,
      x: safeX,
      y: best.y,
      label: labels[idx + 1],
      activated: false,
    });
  });

  return result;
}

export function getStageConfig(stageId: StageId = 1): StageConfig {
  const builder = STAGE_BUILDERS[stageId] ?? STAGE_BUILDERS[1];
  const cfg = applyStageExtension(builder());
  cfg.platforms = cfg.platforms.map((p) => ({
    ...p,
    baseX: p.x,
    baseY: p.y,
    prevX: p.x,
    prevY: p.y,
    crumbleState: p.surface === 'crumble' ? 'intact' : undefined,
    crumbleTimer: 0,
    phaseSolid: p.surface === 'phase_deck' ? true : undefined,
    phaseWarning: false,
    hazardActive: false,
    hazardWarning: false,
  }));
  cfg.checkpoints = buildStageCheckpoints(cfg);
  return cfg;
}

export function getZoneForStageX(zones: ZoneDef[], x: number): ZoneDef {
  for (let i = zones.length - 1; i >= 0; i--) {
    if (x >= zones[i].startX) return zones[i];
  }
  return zones[0];
}

const BOSS_KIND_TO_STAGE: Record<BossKind, StageId> = {
  gorgon_wall: 1,
  shadow_core: 2,
  waterfall_behemoth: 3,
  snow_crawler: 4,
  titan_mech: 5,
  alien_heart: 6,
  leviathan_sub: 7,
  magma_wyrm: 8,
  orbital_dreadnought: 9,
  red_falcon_emperor: 10,
};

export function getMiniBossShieldHits(
  stageId: StageId,
  difficultyTier = 0,
  hardMode = false
): number {
  const base = 8 + stageId * 3 + difficultyTier * 4;
  return hardMode ? Math.round(base * 1.4) : base;
}

export function getBossShieldHits(
  stageId: StageId,
  difficultyTier = 0,
  hardMode = false
): number {
  const base = 16 + stageId * 5 + difficultyTier * 6;
  return hardMode ? Math.round(base * 1.5) : base;
}

export function getHardModeEnemyShieldHits(
  stageId: StageId,
  elite = false,
  difficultyTier = 0
): number {
  if (elite) {
    return 4 + Math.floor(stageId * 0.7) + difficultyTier * 2;
  }
  return 2 + Math.floor(stageId * 0.5) + difficultyTier;
}

export function getStageHardModeImmunity(stageId: StageId): 'melee' | 'ranged' {
  // Odd stages favor anti-ranged armor squads; even stages favor anti-melee shock squads
  return stageId % 2 === 1 ? 'ranged' : 'melee';
}

export function createBossFromSpec(
  spec: BossSpec,
  isTwoPlayer: boolean,
  difficultyTier = 0,
  stageId?: StageId,
  hardMode = false
): BossState {
  // Reinforced Boss durability (+20% baseline); Hard Mode applies 5x attributes + weakness immunity
  const hardMult = hardMode ? 5 : 1;
  const mult = 1.2 * (isTwoPlayer ? 1.48 : 1) * (1 + difficultyTier * 0.48) * hardMult;
  const coreMaxHp = Math.round(spec.coreBaseHp * mult);
  const turretMaxHp = Math.round(spec.turretBaseHp * mult);
  const resolvedStage = stageId ?? BOSS_KIND_TO_STAGE[spec.kind] ?? 1;
  const shieldHitsMax = getBossShieldHits(resolvedStage, difficultyTier, hardMode);

  return {
    kind: spec.kind,
    name: spec.name,
    subtitle: spec.subtitle,
    active: false,
    x: spec.x,
    y: spec.y,
    baseX: spec.x,
    baseY: spec.y,
    vx: 0,
    vy: 0,
    width: spec.width,
    height: spec.height,
    coreOffsetX: spec.coreOffsetX,
    coreOffsetY: spec.coreOffsetY,
    coreHp: coreMaxHp,
    coreMaxHp,
    phase: 1,
    turrets: spec.turrets.map((t) => ({
      id: t.id,
      offsetX: t.offsetX,
      offsetY: t.offsetY,
      hp: turretMaxHp,
      maxHp: turretMaxHp,
      fireTimer: t.fireDelay,
      windupTimer: 0,
      aimAngle: Math.PI,
      hitFlashTimer: 0,
      destroyed: false,
    })),
    coreFireTimer: hardMode ? 1.45 : 1.9,
    coreWindupTimer: 0,
    coreHitFlashTimer: 0,
    laser: {
      state: 'idle',
      timer: hardMode ? 3.5 : 4.3,
      y: spec.y + spec.coreOffsetY,
      sweepDir: 1,
    },
    spiralTimer: 0,
    spiralAngle: Math.PI,
    armorState: 'open',
    armorTimer: 5.5,
    shieldHitsLeft: shieldHitsMax,
    shieldHitsMax,
    shieldFlashTimer: 0,
    repulseState: 'idle',
    repulseTimer: 3.4,
    moveTimer: 0,
    animPhase: 0,
    actionState: 'idle',
    actionTimer: 0,
    actionCooldown: hardMode ? 1.7 : 2.2,
    recoil: 0,
    gateOpen: 0,
    segments:
      spec.kind === 'magma_wyrm'
        ? Array.from({ length: 7 }, (_, i) => ({
            x: spec.x + spec.coreOffsetX + i * 38,
            y: spec.y + spec.coreOffsetY + Math.sin(i * 0.8) * 18,
          }))
        : undefined,
    defeated: false,
    explosionTimer: 0,
    hardMode,
    weaknessImmune: hardMode,
  };
}
