import type {
  MiniBossKind,
  PickupKind,
  Platform,
  PlatformStyle,
  StageId,
  StageVentHazard,
} from './types';
import type { EnemySpawnSpec, MapPickupSpawn, StageConfig } from './stages';

export const STAGE_EXTENSION_LENGTH = 3800;

export interface MiniBossSpecDef {
  kind: MiniBossKind;
  stageId: StageId;
  name: string;
  subtitle: string;
  accentColor: string;
  width: number;
  height: number;
  baseHp: number;
  flying: boolean;
  dropPickup: PickupKind;
}

export const MINI_BOSS_SPECS: Record<MiniBossKind, MiniBossSpecDef> = {
  jungle_gunship: {
    kind: 'jungle_gunship',
    stageId: 1,
    name: '铁甲武装炮艇 · 毒蛇号',
    subtitle: '低空俯冲扫射 · 散射高射炮 · 地毯式迫击榴弹',
    accentColor: '#84cc16',
    width: 96,
    height: 54,
    baseHp: 1520,
    flying: true,
    dropPickup: 'mat_alloy',
  },
  prism_sentinel: {
    kind: 'prism_sentinel',
    stageId: 2,
    name: '全息棱镜守卫 · 极光核',
    subtitle: '折跃节点瞬移 · 旋转棱镜光束阵 · 锁定穿甲光枪',
    accentColor: '#38bdf8',
    width: 68,
    height: 76,
    baseHp: 1780,
    flying: true,
    dropPickup: 'mat_plasma',
  },
  cataract_crab: {
    kind: 'cataract_crab',
    stageId: 3,
    name: '激流巨蟹机甲 · 断瀑钳',
    subtitle: '悬崖巨跃重踏 · 高压水炮扇袭 · 滚岩冲击波',
    accentColor: '#14b8a6',
    width: 84,
    height: 68,
    baseHp: 2020,
    flying: false,
    dropPickup: 'mat_alloy',
  },
  glacial_mammoth: {
    kind: 'glacial_mammoth',
    stageId: 4,
    name: '极地暴雪巨象 · 寒霜号',
    subtitle: '重甲破冰冲锋 · 极寒震荡波 · 冰锥暴雨轰炸',
    accentColor: '#7dd3fc',
    width: 92,
    height: 78,
    baseHp: 2280,
    flying: false,
    dropPickup: 'mat_plasma',
  },
  forge_warden: {
    kind: 'forge_warden',
    stageId: 5,
    name: '熔炉磁轨督军 · 炼狱巨锤',
    subtitle: '跃空熔核重砸 · 旋转火球环 · 炼狱火海封锁',
    accentColor: '#f97316',
    width: 78,
    height: 82,
    baseHp: 2560,
    flying: false,
    dropPickup: 'mat_plasma',
  },
  xeno_ravager: {
    kind: 'xeno_ravager',
    stageId: 6,
    name: '异形酸液巨蝎 · 噬骨母蝎',
    subtitle: '毒雾扑袭猛冲 · 酸液迫击炮阵 · 追踪毒孢集群',
    accentColor: '#a3e635',
    width: 86,
    height: 64,
    baseHp: 2860,
    flying: false,
    dropPickup: 'mat_xeno',
  },
  abyssal_kraken: {
    kind: 'abyssal_kraken',
    stageId: 7,
    name: '深海高压章鱼 · 克拉肯机甲',
    subtitle: '360°声呐鱼雷螺旋 · 双联高压水刃 · 锁定追踪鱼雷',
    accentColor: '#0ea5e9',
    width: 88,
    height: 76,
    baseHp: 3200,
    flying: true,
    dropPickup: 'mat_xeno',
  },
  obsidian_knight: {
    kind: 'obsidian_knight',
    stageId: 8,
    name: '黑曜熔岩骑士 · 焚天剑卫',
    subtitle: '炎龙瞬斩突进 · 三重炽焰剑气 · 爆炎地裂连击',
    accentColor: '#fb7185',
    width: 72,
    height: 84,
    baseHp: 3580,
    flying: false,
    dropPickup: 'mat_quantum',
  },
  orbital_interceptor: {
    kind: 'orbital_interceptor',
    stageId: 9,
    name: '星轨王牌拦截机 · 苍穹双翼',
    subtitle: '超音速低空掠袭 · 扇形磁轨齐射 · 追踪电浆导弹群',
    accentColor: '#818cf8',
    width: 98,
    height: 48,
    baseHp: 3960,
    flying: true,
    dropPickup: 'mat_quantum',
  },
  void_arbiter: {
    kind: 'void_arbiter',
    stageId: 10,
    name: '虚空裂隙仲裁者 · 猩红判官',
    subtitle: '暗影瞬步背袭 · 双镰虚空斩 · 猩红奇点弹幕风暴',
    accentColor: '#f43f5e',
    width: 74,
    height: 86,
    baseHp: 4480,
    flying: true,
    dropPickup: 'mat_quantum',
  },
};

export const STAGE_MINI_BOSS_KIND: Record<StageId, MiniBossKind> = {
  1: 'jungle_gunship',
  2: 'prism_sentinel',
  3: 'cataract_crab',
  4: 'glacial_mammoth',
  5: 'forge_warden',
  6: 'xeno_ravager',
  7: 'abyssal_kraken',
  8: 'obsidian_knight',
  9: 'orbital_interceptor',
  10: 'void_arbiter',
};

interface ExtensionSectorBundle {
  platforms: Platform[];
  vents: StageVentHazard[];
  enemies: EnemySpawnSpec[];
  pickups: MapPickupSpawn[];
  checkpointX: number;
}

function makeExtVent(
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

function p(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  style: PlatformStyle,
  oneWay: boolean,
  extra: Partial<Platform> = {}
): Platform {
  return {
    id,
    x,
    y,
    width,
    height,
    style,
    oneWay,
    surface: 'normal',
    ...extra,
  };
}

/**
 * Generates a unique, non-homogenized 2000px mid-stage sector for each stage (1-10)
 * featuring stage-specific interactive terrain mechanics + a dedicated Mini-Boss arena.
 */
function buildStageExtensionSector(stageId: StageId, sx: number): ExtensionSectorBundle {
  const mbKind = STAGE_MINI_BOSS_KIND[stageId];
  const mbDef = MINI_BOSS_SPECS[mbKind];

  switch (stageId) {
    case 1: {
      // Stage 1 Jungle: Crumbling ancient stone cliffs + canopy vine updrafts + Jungle Gunship Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s1_ext_entry', sx, 540, 290, 180, 'jungle_earth', false),
          p('s1_ext_crumble1', sx + 350, 490, 155, 26, 'cliff_rock', true, { surface: 'crumble' }),
          p('s1_ext_crumble2', sx + 565, 430, 155, 26, 'cliff_rock', true, { surface: 'crumble' }),
          p('s1_ext_updraft_base', sx + 480, 585, 190, 135, 'jungle_earth', false, { surface: 'updraft' }),
          p('s1_ext_canopy_high', sx + 740, 315, 260, 24, 'jungle_earth', true),
          p('s1_ext_mid_speed', sx + 770, 545, 270, 175, 'bridge_anchor', false, { surface: 'speed_pad' }),
          // Mini-Boss Clearing Arena
          p('s1_ext_mb_arena', sx + 1110, 565, 620, 155, 'fortress_floor', false),
          p('s1_ext_mb_deck_l', sx + 1180, 425, 185, 22, 'steel_deck', true),
          p('s1_ext_mb_deck_r', sx + 1480, 395, 195, 22, 'steel_deck', true),
          p('s1_ext_exit', sx + 1775, 550, 225, 170, 'fortress_floor', false),
        ],
        vents: [
          makeExtVent('s1_ext_v1', 'flame_jet', sx + 960, 430, 38, 115, 3.4, 1.15, 0.5),
        ],
        enemies: [
          { x: sx + 410, y: 438, archetype: 'jungle_stalker' },
          { x: sx + 830, y: 263, archetype: 'sniper', dropPickup: 'spread' },
          { x: sx + 910, y: 493, archetype: 'shield_trooper', dropPickup: 'mat_alloy' },
          { x: sx + 1020, y: 185, archetype: 'falcon_capsule', dropPickup: 'machine' },
          {
            x: sx + 1500,
            y: 250,
            archetype: 'hover_drone',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 860, y: 286, kind: 'scroll_brutality' },
          { x: sx + 1250, y: 396, kind: 'medkit' },
          { x: sx + 1860, y: 520, kind: 'rapid' },
        ],
      };
    }

    case 2: {
      // Stage 2 Cyber Base: Magnetic Speed Strips + Holographic Phase Decks + Prism Sentinel Mini-Boss
      return {
        checkpointX: sx + 130,
        platforms: [
          p('s2_ext_entry', sx, 540, 280, 180, 'base_metal', false),
          p('s2_ext_speed1', sx + 340, 520, 310, 28, 'base_metal', false, { surface: 'speed_pad' }),
          p('s2_ext_phase1', sx + 710, 440, 165, 22, 'steel_deck', true, {
            surface: 'phase_deck',
            phasePeriod: 4.4,
            phaseOffset: 0,
          }),
          p('s2_ext_phase2', sx + 920, 365, 165, 22, 'steel_deck', true, {
            surface: 'phase_deck',
            phasePeriod: 4.4,
            phaseOffset: 2.2,
          }),
          p('s2_ext_safety_low', sx + 720, 585, 360, 135, 'base_metal', false, { surface: 'hazard_deck' }),
          // Mini-Boss Hologram Chamber
          p('s2_ext_mb_arena', sx + 1140, 560, 600, 160, 'base_metal', false),
          p('s2_ext_mb_phase_l', sx + 1210, 395, 170, 22, 'steel_deck', true, {
            surface: 'phase_deck',
            phasePeriod: 4.8,
            phaseOffset: 0.6,
          }),
          p('s2_ext_mb_deck_r', sx + 1495, 395, 180, 22, 'steel_deck', true),
          p('s2_ext_exit', sx + 1785, 550, 215, 170, 'base_metal', false),
        ],
        vents: [
          makeExtVent('s2_ext_v1', 'laser_gate', sx + 540, 370, 30, 150, 3.2, 1.2, 0.2),
          makeExtVent('s2_ext_v2', 'laser_gate', sx + 995, 435, 30, 150, 3.2, 1.2, 1.6),
        ],
        enemies: [
          { x: sx + 480, y: 486, archetype: 'cyber_spider', dropPickup: 'mat_plasma' },
          { x: sx + 850, y: 275, archetype: 'laser_sentinel' },
          { x: sx + 960, y: 170, archetype: 'falcon_capsule', dropPickup: 'laser' },
          {
            x: sx + 1510,
            y: 260,
            archetype: 'laser_sentinel',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 980, y: 335, kind: 'scroll_tactics' },
          { x: sx + 1570, y: 365, kind: 'medkit' },
          { x: sx + 1860, y: 520, kind: 'item_emp' },
        ],
      };
    }

    case 3: {
      // Stage 3 Waterfall: Mist Updraft Geysers + Crumbling Wet Slate + Cataract Crab Walker Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s3_ext_entry', sx, 545, 280, 175, 'waterfall_rock', false),
          p('s3_ext_updraft1', sx + 345, 570, 175, 150, 'waterfall_rock', false, { surface: 'updraft' }),
          p('s3_ext_high_ledge', sx + 520, 335, 230, 24, 'waterfall_rock', true),
          p('s3_ext_crumble1', sx + 810, 385, 155, 24, 'waterfall_rock', true, { surface: 'crumble' }),
          p('s3_ext_updraft2', sx + 840, 585, 195, 135, 'waterfall_rock', false, { surface: 'updraft' }),
          // Mini-Boss Waterfall Basin
          p('s3_ext_mb_arena', sx + 1105, 560, 625, 160, 'waterfall_rock', false),
          p('s3_ext_mb_updraft', sx + 1165, 535, 120, 24, 'waterfall_rock', true, { surface: 'updraft' }),
          p('s3_ext_mb_tier_m', sx + 1350, 385, 210, 24, 'waterfall_rock', true),
          p('s3_ext_exit', sx + 1775, 545, 225, 175, 'waterfall_rock', false),
        ],
        vents: [
          makeExtVent('s3_ext_v1', 'acid_geyser', sx + 680, 455, 44, 115, 3.3, 1.2, 0.7),
        ],
        enemies: [
          { x: sx + 590, y: 287, archetype: 'hydro_serpent', dropPickup: 'mat_alloy' },
          { x: sx + 890, y: 215, archetype: 'hover_drone', elite: true },
          { x: sx + 1010, y: 160, archetype: 'falcon_capsule', dropPickup: 'homing' },
          {
            x: sx + 1520,
            y: 490,
            archetype: 'berserker_mech',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 620, y: 305, kind: 'scroll_survival' },
          { x: sx + 1445, y: 355, kind: 'medkit' },
          { x: sx + 1860, y: 515, kind: 'barrier' },
        ],
      };
    }

    case 4: {
      // Stage 4 Snow Field: Glacial Ice Slides + Speed-Boost Ramps + Crumbling Icicles + Glacial Mammoth Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s4_ext_entry', sx, 540, 285, 180, 'snow_ice', false),
          p('s4_ext_ice_slide', sx + 345, 520, 340, 200, 'snow_ice', false, { surface: 'ice' }),
          p('s4_ext_crumble_ice', sx + 745, 435, 155, 24, 'snow_ice', true, { surface: 'crumble' }),
          p('s4_ext_speed_ramp', sx + 740, 565, 290, 155, 'snow_ice', false, { surface: 'speed_pad' }),
          p('s4_ext_overhang', sx + 945, 325, 190, 24, 'snow_ice', true),
          // Mini-Boss Frozen Crater
          p('s4_ext_mb_arena', sx + 1110, 560, 620, 160, 'snow_ice', false, { surface: 'ice' }),
          p('s4_ext_mb_solid_l', sx + 1150, 415, 180, 24, 'steel_deck', true),
          p('s4_ext_mb_solid_r', sx + 1485, 415, 180, 24, 'steel_deck', true),
          p('s4_ext_exit', sx + 1775, 545, 225, 175, 'snow_ice', false),
        ],
        vents: [
          makeExtVent('s4_ext_v1', 'ice_spike', sx + 480, 405, 44, 115, 3.1, 1.25, 0.3),
          makeExtVent('s4_ext_v2', 'ice_spike', sx + 1380, 445, 44, 115, 3.5, 1.2, 1.4),
        ],
        enemies: [
          { x: sx + 560, y: 465, archetype: 'cryo_trooper', elite: true, dropPickup: 'mat_plasma' },
          { x: sx + 985, y: 257, archetype: 'frost_yeti' },
          { x: sx + 910, y: 165, archetype: 'falcon_capsule', dropPickup: 'fire' },
          {
            x: sx + 1510,
            y: 482,
            archetype: 'frost_yeti',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 1020, y: 295, kind: 'scroll_brutality' },
          { x: sx + 1230, y: 385, kind: 'medkit' },
          { x: sx + 1870, y: 515, kind: 'item_cryo_bomb' },
        ],
      };
    }

    case 5: {
      // Stage 5 Energy Foundry: Periodic Superheated Hazard Decks + Conveyor Forges + Forge Warden Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s5_ext_entry', sx, 540, 280, 180, 'energy_grate', false),
          p('s5_ext_hazard1', sx + 340, 520, 290, 200, 'energy_grate', false, {
            surface: 'hazard_deck',
            phaseOffset: 0,
          }),
          p('s5_ext_safe_top1', sx + 405, 385, 190, 22, 'steel_deck', true),
          p('s5_ext_conv', sx + 690, 480, 320, 28, 'energy_grate', false, { surface: 'conveyor_left' }),
          p('s5_ext_lift', sx + 870, 345, 175, 22, 'steel_deck', true, {
            moveAxis: 'y',
            moveAmp: 75,
            moveSpeed: 1.7,
            movePhase: 0.4,
          }),
          // Mini-Boss Crucible Arena
          p('s5_ext_mb_arena', sx + 1100, 560, 630, 160, 'energy_grate', false),
          p('s5_ext_mb_hazard_mid', sx + 1310, 534, 210, 26, 'energy_grate', true, {
            surface: 'hazard_deck',
            phaseOffset: 1.3,
          }),
          p('s5_ext_mb_cat_l', sx + 1140, 395, 170, 22, 'steel_deck', true),
          p('s5_ext_mb_cat_r', sx + 1510, 395, 170, 22, 'steel_deck', true),
          p('s5_ext_exit', sx + 1775, 545, 225, 175, 'energy_grate', false),
        ],
        vents: [
          makeExtVent('s5_ext_v1', 'flame_jet', sx + 790, 355, 42, 125, 2.9, 1.2, 0.5),
        ],
        enemies: [
          { x: sx + 470, y: 333, archetype: 'pyro_juggernaut', dropPickup: 'mat_plasma' },
          { x: sx + 820, y: 425, archetype: 'mortar_bomber', elite: true },
          { x: sx + 980, y: 170, archetype: 'falcon_capsule', dropPickup: 'spread' },
          {
            x: sx + 1530,
            y: 478,
            archetype: 'pyro_juggernaut',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 495, y: 355, kind: 'scroll_tactics' },
          { x: sx + 1215, y: 365, kind: 'medkit' },
          { x: sx + 1865, y: 515, kind: 'item_cluster' },
        ],
      };
    }

    case 6: {
      // Stage 6 Alien Hive: Bio-Bounce Membranes + Crumbling Chitin Ribs + Bio-Acid Updrafts + Xeno Ravager Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s6_ext_entry', sx, 545, 275, 175, 'alien_bio', false),
          p('s6_ext_bounce1', sx + 340, 560, 145, 26, 'alien_bio', false, { surface: 'bounce' }),
          p('s6_ext_crumble_rib1', sx + 540, 330, 175, 24, 'alien_bio', true, { surface: 'crumble' }),
          p('s6_ext_low_floor', sx + 560, 565, 460, 155, 'alien_bio', false, { surface: 'hazard_deck', phaseOffset: 0.9 }),
          p('s6_ext_crumble_rib2', sx + 790, 385, 175, 24, 'alien_bio', true, { surface: 'crumble' }),
          // Mini-Boss Brood Nest
          p('s6_ext_mb_arena', sx + 1095, 560, 635, 160, 'alien_bio', false),
          p('s6_ext_mb_bounce_l', sx + 1145, 535, 125, 24, 'alien_bio', true, { surface: 'bounce' }),
          p('s6_ext_mb_rib_top', sx + 1320, 355, 230, 24, 'alien_bio', true),
          p('s6_ext_exit', sx + 1775, 545, 225, 175, 'alien_bio', false),
        ],
        vents: [
          makeExtVent('s6_ext_v1', 'acid_geyser', sx + 720, 445, 46, 120, 2.9, 1.25, 0.4),
        ],
        enemies: [
          { x: sx + 610, y: 290, archetype: 'xeno_spitter', elite: true, dropPickup: 'mat_xeno' },
          { x: sx + 870, y: 205, archetype: 'alien_broodmother' },
          { x: sx + 960, y: 155, archetype: 'falcon_capsule', dropPickup: 'laser' },
          {
            x: sx + 1515,
            y: 496,
            archetype: 'xeno_spitter',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 860, y: 355, kind: 'scroll_survival' },
          { x: sx + 1430, y: 325, kind: 'medkit' },
          { x: sx + 1860, y: 515, kind: 'rapid' },
        ],
      };
    }

    case 7: {
      // Stage 7 Abyssal Trench: Thermal Bubble Updrafts + Low-Gravity Buoyancy Hulls + Abyssal Kraken Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s7_ext_entry', sx, 545, 280, 175, 'abyss_hull', false),
          p('s7_ext_lowg1', sx + 345, 520, 260, 200, 'abyss_hull', false, { surface: 'low_gravity' }),
          p('s7_ext_updraft1', sx + 670, 575, 175, 145, 'abyss_hull', false, { surface: 'updraft' }),
          p('s7_ext_high_hull', sx + 660, 320, 240, 24, 'abyss_hull', true),
          p('s7_ext_lowg2', sx + 910, 455, 155, 26, 'abyss_hull', true, { surface: 'low_gravity' }),
          // Mini-Boss Abyssal Pressure Dome
          p('s7_ext_mb_arena', sx + 1110, 565, 620, 155, 'abyss_hull', false, { surface: 'low_gravity' }),
          p('s7_ext_mb_updraft_l', sx + 1150, 540, 115, 24, 'abyss_hull', true, { surface: 'updraft' }),
          p('s7_ext_mb_deck_m', sx + 1340, 370, 220, 24, 'abyss_hull', true),
          p('s7_ext_exit', sx + 1775, 545, 225, 175, 'abyss_hull', false),
        ],
        vents: [
          makeExtVent('s7_ext_v1', 'acid_geyser', sx + 490, 405, 44, 115, 3.0, 1.25, 0.8),
        ],
        enemies: [
          { x: sx + 455, y: 465, archetype: 'abyss_diver', elite: true, dropPickup: 'mat_xeno' },
          { x: sx + 740, y: 270, archetype: 'hydro_serpent', elite: true },
          { x: sx + 995, y: 155, archetype: 'falcon_capsule', dropPickup: 'homing' },
          {
            x: sx + 1500,
            y: 255,
            archetype: 'abyss_diver',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 780, y: 290, kind: 'scroll_tactics' },
          { x: sx + 1445, y: 340, kind: 'medkit' },
          { x: sx + 1865, y: 515, kind: 'item_emp' },
        ],
      };
    }

    case 8: {
      // Stage 8 Volcano: Crumbling Obsidian Slabs + Superheated Magma Decks + Thermal Updrafts + Obsidian Magma Knight Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s8_ext_entry', sx, 545, 275, 175, 'volcano_basalt', false),
          p('s8_ext_crumble1', sx + 340, 485, 155, 24, 'volcano_basalt', true, { surface: 'crumble' }),
          p('s8_ext_hazard1', sx + 545, 545, 270, 175, 'volcano_basalt', false, {
            surface: 'hazard_deck',
            phaseOffset: 0.3,
          }),
          p('s8_ext_updraft1', sx + 875, 575, 165, 145, 'volcano_basalt', false, { surface: 'updraft' }),
          p('s8_ext_high_basalt', sx + 595, 355, 245, 24, 'volcano_basalt', true),
          // Mini-Boss Obsidian Colosseum
          p('s8_ext_mb_arena', sx + 1105, 560, 625, 160, 'volcano_basalt', false),
          p('s8_ext_mb_crumble_l', sx + 1170, 410, 165, 24, 'volcano_basalt', true, { surface: 'crumble' }),
          p('s8_ext_mb_deck_r', sx + 1480, 410, 185, 24, 'volcano_basalt', true),
          p('s8_ext_exit', sx + 1775, 545, 225, 175, 'volcano_basalt', false),
        ],
        vents: [
          makeExtVent('s8_ext_v1', 'flame_jet', sx + 695, 420, 44, 125, 2.7, 1.25, 0.2),
          makeExtVent('s8_ext_v2', 'flame_jet', sx + 1405, 435, 44, 125, 3.3, 1.2, 1.5),
        ],
        enemies: [
          { x: sx + 685, y: 287, archetype: 'magma_golem', dropPickup: 'mat_quantum' },
          { x: sx + 945, y: 215, archetype: 'bomber_jet', elite: true },
          { x: sx + 1015, y: 155, archetype: 'falcon_capsule', dropPickup: 'spread' },
          {
            x: sx + 1515,
            y: 476,
            archetype: 'magma_golem',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 715, y: 325, kind: 'scroll_brutality' },
          { x: sx + 1560, y: 380, kind: 'medkit' },
          { x: sx + 1865, y: 515, kind: 'item_orbital' },
        ],
      };
    }

    case 9: {
      // Stage 9 Orbital Dreadnought: Mag-Boost Runways + Zero-G Low-Gravity Decks + Phase Catwalks + Orbital Interceptor Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s9_ext_entry', sx, 540, 275, 180, 'orbital_deck', false),
          p('s9_ext_speed1', sx + 335, 520, 295, 28, 'orbital_deck', false, { surface: 'speed_pad' }),
          p('s9_ext_lowg1', sx + 690, 470, 200, 26, 'orbital_deck', true, { surface: 'low_gravity' }),
          p('s9_ext_phase1', sx + 895, 345, 175, 22, 'orbital_deck', true, {
            surface: 'phase_deck',
            phasePeriod: 4.5,
            phaseOffset: 0.4,
          }),
          p('s9_ext_low_deck', sx + 710, 585, 340, 135, 'orbital_deck', false, { surface: 'low_gravity' }),
          // Mini-Boss Flight Deck
          p('s9_ext_mb_arena', sx + 1105, 560, 625, 160, 'orbital_deck', false, { surface: 'speed_pad' }),
          p('s9_ext_mb_lowg_l', sx + 1165, 395, 185, 24, 'orbital_deck', true, { surface: 'low_gravity' }),
          p('s9_ext_mb_lowg_r', sx + 1480, 395, 185, 24, 'orbital_deck', true, { surface: 'low_gravity' }),
          p('s9_ext_exit', sx + 1775, 545, 225, 175, 'orbital_deck', false),
        ],
        vents: [
          makeExtVent('s9_ext_v1', 'laser_gate', sx + 560, 370, 32, 150, 2.8, 1.25, 0.5),
        ],
        enemies: [
          { x: sx + 540, y: 245, archetype: 'orbital_valkyrie', elite: true, dropPickup: 'mat_quantum' },
          { x: sx + 825, y: 220, archetype: 'laser_sentinel', elite: true },
          { x: sx + 995, y: 150, archetype: 'falcon_capsule', dropPickup: 'laser' },
          {
            x: sx + 1500,
            y: 230,
            archetype: 'orbital_valkyrie',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 975, y: 315, kind: 'scroll_tactics' },
          { x: sx + 1245, y: 365, kind: 'medkit' },
          { x: sx + 1865, y: 515, kind: 'barrier' },
        ],
      };
    }

    case 10:
    default: {
      // Stage 10 Astral Void: Blinking Astral Phase Monoliths + Low-Gravity Rift + Hazard Sanctuary + Void Arbiter Mini-Boss
      return {
        checkpointX: sx + 120,
        platforms: [
          p('s10_ext_entry', sx, 540, 275, 180, 'void_monolith', false),
          p('s10_ext_lowg1', sx + 340, 505, 210, 26, 'void_monolith', false, { surface: 'low_gravity' }),
          p('s10_ext_phase1', sx + 605, 420, 175, 24, 'void_monolith', true, {
            surface: 'phase_deck',
            phasePeriod: 4.4,
            phaseOffset: 0,
          }),
          p('s10_ext_phase2', sx + 835, 340, 185, 24, 'void_monolith', true, {
            surface: 'phase_deck',
            phasePeriod: 4.4,
            phaseOffset: 2.2,
          }),
          p('s10_ext_safety_hazard', sx + 620, 585, 420, 135, 'void_monolith', false, {
            surface: 'hazard_deck',
            phaseOffset: 0.6,
          }),
          // Mini-Boss Astral Arbitration Dais
          p('s10_ext_mb_arena', sx + 1105, 560, 625, 160, 'void_monolith', false, { surface: 'low_gravity' }),
          p('s10_ext_mb_phase_l', sx + 1165, 390, 175, 24, 'void_monolith', true, {
            surface: 'phase_deck',
            phasePeriod: 4.8,
            phaseOffset: 0.4,
          }),
          p('s10_ext_mb_phase_r', sx + 1495, 390, 175, 24, 'void_monolith', true, {
            surface: 'phase_deck',
            phasePeriod: 4.8,
            phaseOffset: 2.6,
          }),
          p('s10_ext_mb_top', sx + 1320, 255, 195, 22, 'void_monolith', true),
          p('s10_ext_exit', sx + 1775, 545, 225, 175, 'void_monolith', false),
        ],
        vents: [
          makeExtVent('s10_ext_v1', 'laser_gate', sx + 785, 435, 32, 150, 2.7, 1.25, 0.3),
        ],
        enemies: [
          { x: sx + 685, y: 240, archetype: 'void_archon', elite: true, dropPickup: 'mat_quantum' },
          { x: sx + 915, y: 225, archetype: 'orbital_valkyrie', elite: true },
          { x: sx + 995, y: 145, archetype: 'falcon_capsule', dropPickup: 'homing' },
          {
            x: sx + 1505,
            y: 255,
            archetype: 'void_archon',
            elite: true,
            isMiniBoss: true,
            miniBossKind: mbKind,
            miniBossName: mbDef.name,
            dropPickup: mbDef.dropPickup,
          },
        ],
        pickups: [
          { x: sx + 915, y: 310, kind: 'scroll_brutality' },
          { x: sx + 1410, y: 225, kind: 'medkit' },
          { x: sx + 1865, y: 515, kind: 'item_orbital' },
        ],
      };
    }
  }
}

/**
 * Builds a substantial 1,800px post-Mini-Boss transition gauntlet (from gx = sx + 2000 to sx + 3800)
 * tailored to each stage's biome, interactive terrain, and regular enemy squads so players ALWAYS
 * traverse a distinct combat & platforming stretch between defeating the Mini-Boss and entering the Stage Boss.
 */
function buildPostMiniBossGauntlet(stageId: StageId, gx: number): Omit<ExtensionSectorBundle, 'checkpointX'> {
  interface BiomeGauntletSpec {
    style: PlatformStyle;
    highStyle: PlatformStyle;
    surfaceA: Platform['surface'];
    surfaceB: Platform['surface'];
    ventKind: StageVentHazard['kind'];
    mobA: EnemySpawnSpec['archetype'];
    mobB: EnemySpawnSpec['archetype'];
    mobC: EnemySpawnSpec['archetype'];
    airMob: EnemySpawnSpec['archetype'];
    capsuleDrop: PickupKind;
    matDrop: PickupKind;
    tacticalPickup: PickupKind;
    scrollPickup: PickupKind;
  }

  const SPECS: Record<StageId, BiomeGauntletSpec> = {
    1: {
      style: 'jungle_earth',
      highStyle: 'steel_deck',
      surfaceA: 'speed_pad',
      surfaceB: 'crumble',
      ventKind: 'flame_jet',
      mobA: 'jungle_stalker',
      mobB: 'shield_trooper',
      mobC: 'mortar_bomber',
      airMob: 'hover_drone',
      capsuleDrop: 'spread',
      matDrop: 'mat_alloy',
      tacticalPickup: 'rapid',
      scrollPickup: 'scroll_brutality',
    },
    2: {
      style: 'base_metal',
      highStyle: 'steel_deck',
      surfaceA: 'phase_deck',
      surfaceB: 'speed_pad',
      ventKind: 'laser_gate',
      mobA: 'cyber_spider',
      mobB: 'laser_sentinel',
      mobC: 'shield_trooper',
      airMob: 'hover_drone',
      capsuleDrop: 'laser',
      matDrop: 'mat_plasma',
      tacticalPickup: 'item_emp',
      scrollPickup: 'scroll_tactics',
    },
    3: {
      style: 'waterfall_rock',
      highStyle: 'cliff_rock',
      surfaceA: 'updraft',
      surfaceB: 'crumble',
      ventKind: 'acid_geyser',
      mobA: 'hydro_serpent',
      mobB: 'sniper',
      mobC: 'berserker_mech',
      airMob: 'hover_drone',
      capsuleDrop: 'homing',
      matDrop: 'mat_alloy',
      tacticalPickup: 'barrier',
      scrollPickup: 'scroll_survival',
    },
    4: {
      style: 'snow_ice',
      highStyle: 'steel_deck',
      surfaceA: 'ice',
      surfaceB: 'speed_pad',
      ventKind: 'ice_spike',
      mobA: 'cryo_trooper',
      mobB: 'frost_yeti',
      mobC: 'mortar_bomber',
      airMob: 'bomber_jet',
      capsuleDrop: 'fire',
      matDrop: 'mat_plasma',
      tacticalPickup: 'item_cryo_bomb',
      scrollPickup: 'scroll_brutality',
    },
    5: {
      style: 'energy_grate',
      highStyle: 'steel_deck',
      surfaceA: 'conveyor_left',
      surfaceB: 'hazard_deck',
      ventKind: 'flame_jet',
      mobA: 'pyro_juggernaut',
      mobB: 'turret',
      mobC: 'berserker_mech',
      airMob: 'bomber_jet',
      capsuleDrop: 'spread',
      matDrop: 'mat_plasma',
      tacticalPickup: 'item_cluster',
      scrollPickup: 'scroll_tactics',
    },
    6: {
      style: 'alien_bio',
      highStyle: 'alien_bio',
      surfaceA: 'bounce',
      surfaceB: 'crumble',
      ventKind: 'acid_geyser',
      mobA: 'xeno_spitter',
      mobB: 'assassin_ninja',
      mobC: 'alien_broodmother',
      airMob: 'hover_drone',
      capsuleDrop: 'laser',
      matDrop: 'mat_xeno',
      tacticalPickup: 'rapid',
      scrollPickup: 'scroll_survival',
    },
    7: {
      style: 'abyss_hull',
      highStyle: 'abyss_hull',
      surfaceA: 'low_gravity',
      surfaceB: 'updraft',
      ventKind: 'acid_geyser',
      mobA: 'abyss_diver',
      mobB: 'hydro_serpent',
      mobC: 'shield_trooper',
      airMob: 'bomber_jet',
      capsuleDrop: 'homing',
      matDrop: 'mat_xeno',
      tacticalPickup: 'item_emp',
      scrollPickup: 'scroll_tactics',
    },
    8: {
      style: 'volcano_basalt',
      highStyle: 'volcano_basalt',
      surfaceA: 'hazard_deck',
      surfaceB: 'updraft',
      ventKind: 'flame_jet',
      mobA: 'magma_golem',
      mobB: 'pyro_juggernaut',
      mobC: 'mortar_bomber',
      airMob: 'bomber_jet',
      capsuleDrop: 'fire',
      matDrop: 'mat_quantum',
      tacticalPickup: 'item_orbital',
      scrollPickup: 'scroll_brutality',
    },
    9: {
      style: 'orbital_deck',
      highStyle: 'orbital_deck',
      surfaceA: 'speed_pad',
      surfaceB: 'low_gravity',
      ventKind: 'laser_gate',
      mobA: 'orbital_valkyrie',
      mobB: 'laser_sentinel',
      mobC: 'berserker_mech',
      airMob: 'bomber_jet',
      capsuleDrop: 'laser',
      matDrop: 'mat_quantum',
      tacticalPickup: 'barrier',
      scrollPickup: 'scroll_tactics',
    },
    10: {
      style: 'void_monolith',
      highStyle: 'void_monolith',
      surfaceA: 'phase_deck',
      surfaceB: 'low_gravity',
      ventKind: 'laser_gate',
      mobA: 'void_archon',
      mobB: 'orbital_valkyrie',
      mobC: 'assassin_ninja',
      airMob: 'bomber_jet',
      capsuleDrop: 'homing',
      matDrop: 'mat_quantum',
      tacticalPickup: 'item_orbital',
      scrollPickup: 'scroll_brutality',
    },
  };

  const s = SPECS[stageId];
  const pfx = `s${stageId}_postmb`;

  const platforms: Platform[] = [
    // Segment A: Post-Mini-Boss supply terrace & first skirmish bridge
    p(`${pfx}_a1`, gx + 35, 540, 310, 180, s.style, false, {
      surface: s.surfaceA === 'phase_deck' || s.surfaceA === 'hazard_deck' ? 'normal' : s.surfaceA,
    }),
    p(`${pfx}_a_top`, gx + 125, 395, 220, 24, s.highStyle, true, {
      surface: s.surfaceA === 'phase_deck' ? 'phase_deck' : 'normal',
      phasePeriod: s.surfaceA === 'phase_deck' ? 4.6 : undefined,
      phaseOffset: s.surfaceA === 'phase_deck' ? 0.3 : undefined,
    }),
    // Segment B: Interactive gap & vertical dual-lane combat deck
    p(`${pfx}_b_low`, gx + 405, 560, 340, 160, s.style, false, {
      surface: s.surfaceB === 'crumble' ? 'normal' : s.surfaceB,
      phaseOffset: s.surfaceB === 'hazard_deck' ? 0.8 : undefined,
    }),
    p(`${pfx}_b_mid`, gx + 455, 425, 195, 24, s.highStyle, true, {
      surface: s.surfaceB === 'crumble' ? 'crumble' : 'normal',
    }),
    p(`${pfx}_b_lift`, gx + 705, 370, 175, 22, s.highStyle, true, {
      moveAxis: 'y',
      moveAmp: 62,
      moveSpeed: 1.65,
      movePhase: stageId * 0.6,
    }),
    // Segment C: Mid-gauntlet ambush fortress deck
    p(`${pfx}_c_floor`, gx + 805, 545, 420, 175, s.style, false),
    p(`${pfx}_c_high`, gx + 915, 385, 250, 24, s.highStyle, true),
    // Segment D: Final assault ramp & pre-Boss CP4 staging deck
    p(`${pfx}_d_bridge`, gx + 1285, 520, 220, 200, s.style, false, {
      surface: s.surfaceA === 'bounce' || s.surfaceA === 'updraft' ? s.surfaceA : 'speed_pad',
    }),
    p(`${pfx}_d_upper`, gx + 1345, 370, 185, 24, s.highStyle, true),
    p(`${pfx}_staging`, gx + 1555, 545, 245, 175, s.style, false),
  ];

  const vents: StageVentHazard[] = [
    makeExtVent(`${pfx}_v1`, s.ventKind, gx + 600, 440, 40, 120, 3.2, 1.15, 0.4),
    makeExtVent(`${pfx}_v2`, s.ventKind, gx + 1140, 425, 40, 120, 3.4, 1.15, 1.6),
  ];

  const isFlyingMob = (arch: EnemySpawnSpec['archetype']) =>
    arch === 'hover_drone' ||
    arch === 'bomber_jet' ||
    arch === 'laser_sentinel' ||
    arch === 'alien_broodmother' ||
    arch === 'abyss_diver' ||
    arch === 'orbital_valkyrie' ||
    arch === 'void_archon';

  const enemies: EnemySpawnSpec[] = [
    { x: gx + 235, y: isFlyingMob(s.mobA) ? 280 : 485, archetype: s.mobA },
    { x: gx + 530, y: isFlyingMob(s.mobB) ? 265 : 500, archetype: s.mobB, dropPickup: s.matDrop },
    { x: gx + 650, y: 215, archetype: s.airMob },
    { x: gx + 960, y: 332, archetype: 'sniper' },
    { x: gx + 1040, y: isFlyingMob(s.mobC) ? 265 : 485, archetype: s.mobC, elite: true, dropPickup: 'medkit' },
    { x: gx + 1190, y: 165, archetype: 'falcon_capsule', dropPickup: s.capsuleDrop },
    { x: gx + 1390, y: isFlyingMob(s.mobA) ? 255 : 462, archetype: s.mobA, elite: true },
    { x: gx + 1480, y: 235, archetype: s.airMob, elite: stageId >= 5 },
  ];

  const pickups: MapPickupSpawn[] = [
    { x: gx + 220, y: 365, kind: 'medkit' },
    { x: gx + 1030, y: 355, kind: s.scrollPickup },
    { x: gx + 1665, y: 515, kind: s.tacticalPickup },
  ];

  return { platforms, vents, enemies, pickups };
}

/**
 * Infuses stage-specific interactive terrain into early/mid zones (never touching CP0 start or static checkpoints)
 * AND splices each stage's bespoke 3800px Extension (Pre-Mini-Boss + Mini-Boss Arena + Post-Mini-Boss Map & Enemy Gauntlet)
 * before the Stage Boss Arena.
 */
export function applyStageExtension(cfg: StageConfig): StageConfig {
  const shift = STAGE_EXTENSION_LENGTH;

  // Locate the clean split X where the Boss Arena begins
  const bossFloor = cfg.platforms.find((plat) => plat.id.includes('boss'));
  const splitX = bossFloor ? bossFloor.x : cfg.bossLockCameraX - 100;

  // Shift all Boss Arena elements right by +3800px
  const shiftedPlatforms = cfg.platforms.map((plat) =>
    plat.x >= splitX ? { ...plat, x: plat.x + shift } : { ...plat }
  );
  const shiftedBridges = cfg.bridges.map((br) =>
    br.x >= splitX ? { ...br, x: br.x + shift } : { ...br }
  );
  const shiftedVents = cfg.vents.map((v) =>
    v.x >= splitX ? { ...v, x: v.x + shift } : { ...v }
  );
  const shiftedEnemies = cfg.enemySpawns.map((e) =>
    e.x >= splitX ? { ...e, x: e.x + shift } : { ...e }
  );
  const shiftedPickups = cfg.mapPickups.map((pk) =>
    pk.x >= splitX ? { ...pk, x: pk.x + shift } : { ...pk }
  );

  // Sprinkle 1-2 stage-themed interactive surfaces onto non-critical upper/side ledges in Zones 1-2
  for (const plat of shiftedPlatforms) {
    if (plat.x < 500 || plat.x >= splitX || plat.moveAxis || (plat.surface && plat.surface !== 'normal')) {
      continue;
    }
    if (plat.oneWay && plat.width <= 320 && plat.y <= 430) {
      if (cfg.id === 1 && plat.id === 'p_z1_wf1') {
        plat.surface = 'crumble';
      } else if (cfg.id === 2 && plat.id === 's2_mid_cat1') {
        plat.surface = 'speed_pad';
      } else if (cfg.id === 3 && plat.id.includes('rock')) {
        plat.surface = 'crumble';
        break;
      } else if (cfg.id === 5 && plat.id.includes('cat')) {
        plat.surface = 'hazard_deck';
        plat.phaseOffset = 0.8;
        break;
      } else if (cfg.id === 9 && plat.id.includes('deck')) {
        plat.surface = 'low_gravity';
        break;
      } else if (cfg.id === 10 && plat.id === 's10_monolith_high_1') {
        plat.surface = 'low_gravity';
      }
    }
  }

  const ext = buildStageExtensionSector(cfg.id, splitX);
  const postGauntlet = buildPostMiniBossGauntlet(cfg.id, splitX + 2000);

  const zones = cfg.zones.map((z) =>
    z.index === 4 ? { ...z, startX: z.startX + shift } : { ...z }
  );

  return {
    ...cfg,
    worldWidth: cfg.worldWidth + shift,
    bossLockCameraX: cfg.bossLockCameraX + shift,
    zones,
    platforms: [...shiftedPlatforms, ...ext.platforms, ...postGauntlet.platforms],
    bridges: shiftedBridges,
    vents: [...shiftedVents, ...ext.vents, ...postGauntlet.vents],
    enemySpawns: [...shiftedEnemies, ...ext.enemies, ...postGauntlet.enemies],
    mapPickups: [...shiftedPickups, ...ext.pickups, ...postGauntlet.pickups],
    bossSpec: {
      ...cfg.bossSpec,
      x: cfg.bossSpec.x + shift,
    },
    extensionCheckpointX: ext.checkpointX,
  };
}
