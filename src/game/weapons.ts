import type {
  AimDir,
  MeleeWeaponType,
  PickupKind,
  PlayerState,
  Projectile,
  ScrollKind,
  StageId,
  TacticalItemKind,
  WeaponSlot,
  WeaponType,
} from './types';

export interface WeaponDefinition {
  type: WeaponType;
  code: string;
  name: string;
  shortName: string;
  role: string;
  synthesized?: boolean;
  bossSpecial?: boolean;
  superWeapon?: boolean;
  ultimateWeapon?: boolean;
  bossStage?: StageId;
  weaponCategory?: 'firearm' | 'bow' | 'crossbow' | 'thrown' | 'flying_sword' | 'artifact';
  // Optional Charge-to-Fire mode: hold shoot to charge up to chargeTime, release for massive piercing burst
  chargeTime?: number;
  chargeDamageMult?: number;
  chargeSpeedMult?: number;
  chargePierceBonus?: number;
  accentColor: string;
  glowColor: string;
  fireRates: [number, number, number];
  damages: [number, number, number];
  speeds: [number, number, number];
  projectilesPerShot: [number, number, number];
  pierce: [number, number, number];
  radius: [number, number, number];
  levelDescriptions: [string, string, string];
}

export interface MeleeWeaponDefinition {
  type: MeleeWeaponType;
  code: string;
  name: string;
  shortName: string;
  role: string;
  synthesized?: boolean;
  bossSpecial?: boolean;
  superWeapon?: boolean;
  ultimateWeapon?: boolean;
  bossStage?: StageId;
  accentColor: string;
  glowSecondaryColor: string;
  damage: number;
  comboFinisherMult: number;
  range: number;
  cooldown: number;
  activeDuration: number;
  stunDuration: number;
  breaksShield: boolean;
  parryRadiusBonus: number;
  launchesWave: boolean;
  chainLightning?: boolean;
  bonusCellChance: number;
}

export const MELEE_WEAPON_DEFS: Record<MeleeWeaponType, MeleeWeaponDefinition> = {
  vibro_blade: {
    type: 'vibro_blade',
    code: 'VB',
    name: '高频战术刀',
    shortName: '战术刀',
    role: '高速三连斩 · 精准弹反',
    accentColor: '#38bdf8',
    glowSecondaryColor: '#bae6fd',
    damage: 24,
    comboFinisherMult: 1.65,
    range: 70,
    cooldown: 0.29,
    activeDuration: 0.14,
    stunDuration: 0.32,
    breaksShield: false,
    parryRadiusBonus: 18,
    launchesWave: false,
    bonusCellChance: 0.25,
  },
  plasma_katana: {
    type: 'plasma_katana',
    code: 'PK',
    name: '等离子斩舰刀',
    shortName: '斩舰刀',
    role: '长距剑气 · 贯穿破盾',
    accentColor: '#22d3ee',
    glowSecondaryColor: '#a5f3fc',
    damage: 44,
    comboFinisherMult: 1.72,
    range: 98,
    cooldown: 0.34,
    activeDuration: 0.16,
    stunDuration: 0.48,
    breaksShield: true,
    parryRadiusBonus: 22,
    launchesWave: true,
    bonusCellChance: 0.35,
  },
  war_hammer: {
    type: 'war_hammer',
    code: 'WH',
    name: '重型震地战锤',
    shortName: '震地锤',
    role: '重击碎盾 · 范围震眩',
    accentColor: '#f59e0b',
    glowSecondaryColor: '#fef08a',
    damage: 76,
    comboFinisherMult: 1.85,
    range: 92,
    cooldown: 0.54,
    activeDuration: 0.19,
    stunDuration: 1.15,
    breaksShield: true,
    parryRadiusBonus: 14,
    launchesWave: false,
    bonusCellChance: 0.4,
  },
  chainsaw: {
    type: 'chainsaw',
    code: 'CC',
    name: '链锯电浆刃',
    shortName: '电浆链锯',
    role: '高频撕裂 · 细胞收割',
    accentColor: '#ef4444',
    glowSecondaryColor: '#fb923c',
    damage: 29,
    comboFinisherMult: 1.5,
    range: 78,
    cooldown: 0.19,
    activeDuration: 0.13,
    stunDuration: 0.28,
    breaksShield: true,
    parryRadiusBonus: 12,
    launchesWave: false,
    bonusCellChance: 0.78,
  },
  fusion_greatsword: {
    type: 'fusion_greatsword',
    code: 'EX',
    name: '聚变斩舰大剑',
    shortName: '聚变大剑',
    role: '合成神兵 · 爆裂剑气破盾',
    synthesized: true,
    accentColor: '#fb7185',
    glowSecondaryColor: '#f97316',
    damage: 108,
    comboFinisherMult: 1.95,
    range: 124,
    cooldown: 0.38,
    activeDuration: 0.2,
    stunDuration: 0.95,
    breaksShield: true,
    parryRadiusBonus: 34,
    launchesWave: true,
    bonusCellChance: 0.65,
  },
  twin_arc_blades: {
    type: 'twin_arc_blades',
    code: 'EX',
    name: '双生电弧光刃',
    shortName: '双生电弧刃',
    role: '合成神兵 · 极速雷暴弹反',
    synthesized: true,
    accentColor: '#a855f7',
    glowSecondaryColor: '#38bdf8',
    damage: 64,
    comboFinisherMult: 1.8,
    range: 98,
    cooldown: 0.18,
    activeDuration: 0.15,
    stunDuration: 0.6,
    breaksShield: true,
    parryRadiusBonus: 32,
    launchesWave: true,
    chainLightning: true,
    bonusCellChance: 0.6,
  },
  cryo_halberd: {
    type: 'cryo_halberd',
    code: 'CH',
    name: '冰魄裂空战戟',
    shortName: '冰魄战戟',
    role: '合成神兵 · 超长破盾冰矛',
    synthesized: true,
    accentColor: '#67e8f9',
    glowSecondaryColor: '#0284c7',
    damage: 112,
    comboFinisherMult: 1.95,
    range: 158,
    cooldown: 0.34,
    activeDuration: 0.21,
    stunDuration: 1.15,
    breaksShield: true,
    parryRadiusBonus: 34,
    launchesWave: true,
    bonusCellChance: 0.65,
  },
  quantum_whip: {
    type: 'quantum_whip',
    code: 'QW',
    name: '量子星链光鞭',
    shortName: '量子光鞭',
    role: '合成神兵 · 超宽连雷光鞭',
    synthesized: true,
    accentColor: '#e879f9',
    glowSecondaryColor: '#a855f7',
    damage: 74,
    comboFinisherMult: 1.85,
    range: 148,
    cooldown: 0.21,
    activeDuration: 0.17,
    stunDuration: 0.72,
    breaksShield: true,
    parryRadiusBonus: 44,
    launchesWave: true,
    chainLightning: true,
    bonusCellChance: 0.7,
  },
  // === BOSS-UNLOCKED SPECIAL MELEE WEAPONS (Strictly > Synthesized Melee!) ===
  abyss_reaper: {
    type: 'abyss_reaper',
    code: 'B3',
    name: '深渊铁腕镰刃',
    shortName: '深渊镰刃',
    role: '3关BOSS特武 · 苍翠潮汐双月斩',
    bossSpecial: true,
    bossStage: 3,
    accentColor: '#14b8a6',
    glowSecondaryColor: '#5eead4',
    damage: 118,
    comboFinisherMult: 1.95,
    range: 132,
    cooldown: 0.26,
    activeDuration: 0.18,
    stunDuration: 0.85,
    breaksShield: true,
    parryRadiusBonus: 38,
    launchesWave: true,
    bonusCellChance: 0.8,
  },
  titan_breaker: {
    type: 'titan_breaker',
    code: 'B5',
    name: '泰坦裂空巨刃',
    shortName: '泰坦巨刃',
    role: '5关BOSS特武 · 熔核震地裂空斩',
    bossSpecial: true,
    bossStage: 5,
    accentColor: '#fbbf24',
    glowSecondaryColor: '#fb7185',
    damage: 162,
    comboFinisherMult: 2.1,
    range: 138,
    cooldown: 0.34,
    activeDuration: 0.21,
    stunDuration: 1.3,
    breaksShield: true,
    parryRadiusBonus: 36,
    launchesWave: true,
    bonusCellChance: 0.85,
  },
  wyrm_inferno_blade: {
    type: 'wyrm_inferno_blade',
    code: 'B8',
    name: '熔岩龙炎斩刃',
    shortName: '龙炎斩刃',
    role: '8关BOSS特武 · 炽炎龙息焚地斩',
    bossSpecial: true,
    bossStage: 8,
    accentColor: '#ff5500',
    glowSecondaryColor: '#fde047',
    damage: 174,
    comboFinisherMult: 2.15,
    range: 144,
    cooldown: 0.32,
    activeDuration: 0.2,
    stunDuration: 1.15,
    breaksShield: true,
    parryRadiusBonus: 40,
    launchesWave: true,
    bonusCellChance: 0.9,
  },
  falcon_god_scythe: {
    type: 'falcon_god_scythe',
    code: 'B10',
    name: '红隼真神虚空镰',
    shortName: '真神虚空镰',
    role: '10关终极BOSS特武 · 三重星镰链雷斩',
    bossSpecial: true,
    bossStage: 10,
    accentColor: '#f43f5e',
    glowSecondaryColor: '#fef08a',
    damage: 178,
    comboFinisherMult: 2.25,
    range: 156,
    cooldown: 0.28,
    activeDuration: 0.22,
    stunDuration: 1.35,
    breaksShield: true,
    parryRadiusBonus: 46,
    launchesWave: true,
    chainLightning: true,
    bonusCellChance: 1.0,
  },
  // === SUPER MELEE WEAPONS (Strictly > Boss Melee!) ===
  eclipse_glaive: {
    type: 'eclipse_glaive',
    code: 'SM1',
    name: '蚀日双相裂界刃',
    shortName: '蚀日裂界刃',
    role: '超级近战 · 冰火双极交叉剑气',
    superWeapon: true,
    accentColor: '#e11d48',
    glowSecondaryColor: '#38bdf8',
    damage: 235,
    comboFinisherMult: 2.25,
    range: 164,
    cooldown: 0.29,
    activeDuration: 0.21,
    stunDuration: 1.25,
    breaksShield: true,
    parryRadiusBonus: 48,
    launchesWave: true,
    bonusCellChance: 1.0,
  },
  hyperion_chainblade: {
    type: 'hyperion_chainblade',
    code: 'SM2',
    name: '海伯利安量子雷链',
    shortName: '量子雷链',
    role: '超级近战 · 超宽雷链清屏弧刃',
    superWeapon: true,
    accentColor: '#d946ef',
    glowSecondaryColor: '#67e8f9',
    damage: 168,
    comboFinisherMult: 2.15,
    range: 162,
    cooldown: 0.2,
    activeDuration: 0.18,
    stunDuration: 0.95,
    breaksShield: true,
    parryRadiusBonus: 52,
    launchesWave: true,
    chainLightning: true,
    bonusCellChance: 1.0,
  },
  // === ULTIMATE MELEE WEAPONS (Apex Tier > Super Melee!) ===
  abyssal_dragon_blade: {
    type: 'abyssal_dragon_blade',
    code: 'UM1',
    name: '沧溟焚天龙皇刃',
    shortName: '沧溟龙皇刃',
    role: '终极近战 · 沧溟炎龙潮汐裂空斩',
    ultimateWeapon: true,
    accentColor: '#0d9488',
    glowSecondaryColor: '#2dd4bf',
    damage: 315,
    comboFinisherMult: 2.35,
    range: 174,
    cooldown: 0.28,
    activeDuration: 0.22,
    stunDuration: 1.45,
    breaksShield: true,
    parryRadiusBonus: 54,
    launchesWave: true,
    bonusCellChance: 1.0,
  },
  celestial_reaper: {
    type: 'celestial_reaper',
    code: 'UM2',
    name: '苍穹虚空终焉镰',
    shortName: '虚空终焉镰',
    role: '终极近战 · 三重星陨十字天雷镰',
    ultimateWeapon: true,
    accentColor: '#eab308',
    glowSecondaryColor: '#f43f5e',
    damage: 312,
    comboFinisherMult: 2.4,
    range: 180,
    cooldown: 0.26,
    activeDuration: 0.22,
    stunDuration: 1.5,
    breaksShield: true,
    parryRadiusBonus: 58,
    launchesWave: true,
    chainLightning: true,
    bonusCellChance: 1.0,
  },
};

export const WEAPON_DEFS: Record<WeaponType, WeaponDefinition> = {
  rifle: {
    type: 'rifle',
    code: 'R',
    name: '脉冲突击步枪',
    shortName: '突击步枪',
    role: '均衡点射',
    accentColor: '#f59e0b',
    glowColor: '#fde68a',
    fireRates: [0.22, 0.17, 0.14],
    damages: [18, 34, 42],
    speeds: [780, 880, 980],
    projectilesPerShot: [1, 1, 2],
    pierce: [1, 2, 2],
    radius: [5.5, 6.2, 7],
    levelDescriptions: ['标准高伤单点弹', '穿甲高能点射', '双联穿甲精准点射'],
  },
  machine: {
    type: 'machine',
    code: 'M',
    name: '重型连发机枪',
    shortName: '重机枪',
    role: '高频单发压制',
    accentColor: '#fb923c',
    glowColor: '#fed7aa',
    fireRates: [0.11, 0.088, 0.072],
    damages: [13, 28, 44],
    speeds: [840, 940, 1040],
    projectilesPerShot: [1, 1, 1],
    pierce: [1, 1, 2],
    radius: [5.5, 6.2, 7],
    levelDescriptions: ['单管高速连射', '重型穿甲速射', '超频高伤单发倾泻'],
  },
  spread: {
    type: 'spread',
    code: 'S',
    name: '广域散弹炮',
    shortName: '散弹枪',
    role: '扇形近战清屏',
    accentColor: '#ef4444',
    glowColor: '#fca5a5',
    fireRates: [0.34, 0.27, 0.22],
    damages: [13, 22, 34],
    speeds: [680, 740, 820],
    projectilesPerShot: [3, 4, 5],
    pierce: [1, 1, 1],
    radius: [6.8, 7.6, 8.5],
    levelDescriptions: ['3向重型散弹', '4向宽域重散弹', '5向等离子重暴'],
  },
  laser: {
    type: 'laser',
    code: 'L',
    name: '穿透轨道激光',
    shortName: '激光炮',
    role: '单束直线重穿',
    accentColor: '#38bdf8',
    glowColor: '#bae6fd',
    fireRates: [0.4, 0.31, 0.24],
    damages: [30, 56, 152],
    speeds: [1120, 1260, 1400],
    projectilesPerShot: [1, 1, 1],
    pierce: [5, 7, 10],
    radius: [7.5, 9.2, 10.8],
    levelDescriptions: ['高能贯穿单束', '重型破盾射线', '聚变高伤单轨炮'],
  },
  fire: {
    type: 'fire',
    code: 'F',
    name: '螺旋烈焰弹',
    shortName: '火焰弹',
    role: '螺旋爆燃重球',
    accentColor: '#f97316',
    glowColor: '#fde047',
    fireRates: [0.32, 0.24, 0.19],
    damages: [20, 44, 62],
    speeds: [540, 610, 690],
    projectilesPerShot: [1, 1, 2],
    pierce: [2, 3, 3],
    radius: [9.5, 11, 12],
    levelDescriptions: ['炽焰重火球', '高爆熔岩单球', '双螺旋太阳重火'],
  },
  homing: {
    type: 'homing',
    code: 'H',
    name: '智能追踪导弹',
    shortName: '追踪弹',
    role: '精准锁敌导弹',
    accentColor: '#22c55e',
    glowColor: '#bbf7d0',
    fireRates: [0.38, 0.29, 0.24],
    damages: [22, 46, 72],
    speeds: [520, 600, 680],
    projectilesPerShot: [1, 1, 2],
    pierce: [1, 1, 1],
    radius: [7.5, 8.2, 9],
    levelDescriptions: ['单发重型锁敌弹', '高爆斩首导弹', '双联精准重导弹'],
  },
  // === SYNTHESIZED WEAPONS (Tier 2: Lv.3 Effective DPS 1145..1459) ===
  inferno_spread: {
    type: 'inferno_spread',
    code: 'SF',
    name: '炼狱散射炮',
    shortName: '炼狱散射',
    role: '合成神兵 · 重型爆燃扇面',
    synthesized: true,
    accentColor: '#f97316',
    glowColor: '#fef08a',
    fireRates: [0.3, 0.25, 0.21],
    damages: [28, 42, 54],
    speeds: [720, 790, 860],
    projectilesPerShot: [3, 4, 5],
    pierce: [1, 2, 2],
    radius: [8, 9, 10],
    levelDescriptions: ['3向重型爆燃弹', '4向穿透熔岩弹', '5向高伤炼狱扇暴'],
  },
  prism_laser: {
    type: 'prism_laser',
    code: 'LH',
    name: '棱镜追踪激光',
    shortName: '棱镜激光',
    role: '合成神兵 · 精锐锁敌重光',
    synthesized: true,
    accentColor: '#38bdf8',
    glowColor: '#e0f2fe',
    fireRates: [0.32, 0.26, 0.22],
    damages: [76, 118, 146],
    speeds: [1100, 1220, 1340],
    projectilesPerShot: [1, 1, 2],
    pierce: [6, 8, 12],
    radius: [8, 9.5, 10.5],
    levelDescriptions: ['单束重型追踪光', '破盾高能折返激光', '双轨棱镜重歼炮'],
  },
  storm_vulcan: {
    type: 'storm_vulcan',
    code: 'ML',
    name: '雷暴电弧机枪',
    shortName: '雷暴机枪',
    role: '合成神兵 · 链式高压电弧',
    synthesized: true,
    accentColor: '#60a5fa',
    glowColor: '#dbeafe',
    fireRates: [0.11, 0.09, 0.075],
    damages: [30, 46, 52],
    speeds: [960, 1060, 1160],
    projectilesPerShot: [1, 1, 2],
    pierce: [2, 2, 3],
    radius: [6, 6.8, 7.5],
    levelDescriptions: ['单管高压链雷弹', '超频电弧重击弹', '双联电磁链雷压制'],
  },
  nova_homing: {
    type: 'nova_homing',
    code: 'HF',
    name: '星爆追踪蜂群',
    shortName: '星爆蜂群',
    role: '合成神兵 · 重装星爆追弹',
    synthesized: true,
    accentColor: '#22c55e',
    glowColor: '#dcfce7',
    fireRates: [0.32, 0.27, 0.22],
    damages: [54, 64, 126],
    speeds: [590, 660, 750],
    projectilesPerShot: [1, 2, 2],
    pierce: [1, 1, 1],
    radius: [8.5, 9.2, 10],
    levelDescriptions: ['单发重装星爆弹', '双联高爆追踪弹', '双联灭世星爆重弹'],
  },
  cryo_shatter: {
    type: 'cryo_shatter',
    code: 'SL',
    name: '寒霜暴雨梨花针',
    shortName: '暴雨梨花针',
    role: '合成暗器 · 错速穿透冰针',
    synthesized: true,
    weaponCategory: 'thrown',
    accentColor: '#22d3ee',
    glowColor: '#e0f2fe',
    fireRates: [0.36, 0.29, 0.23],
    damages: [30, 42, 54],
    speeds: [890, 970, 1060],
    projectilesPerShot: [3, 4, 5],
    pierce: [3, 4, 5],
    radius: [7, 8, 9],
    levelDescriptions: ['3枚穿透寒冰银针', '4向错速冻裂针雨', '5向高伤绝寒梨花针'],
  },
  plasma_rail: {
    type: 'plasma_rail',
    code: 'RL',
    name: '神臂穿云强弓',
    shortName: '神臂穿云弓',
    role: '合成蓄力古弓 · 满弦穿云·空枪震爆',
    synthesized: true,
    weaponCategory: 'bow',
    chargeTime: 0.48,
    chargeDamageMult: 2.4,
    chargeSpeedMult: 1.28,
    chargePierceBonus: 4,
    accentColor: '#10b981',
    glowColor: '#a7f3d0',
    fireRates: [0.22, 0.2, 0.18],
    damages: [148, 225, 385],
    speeds: [1460, 1620, 1780],
    projectilesPerShot: [1, 1, 1],
    pierce: [8, 11, 15],
    radius: [8, 9, 10.5],
    levelDescriptions: ['蓄力穿云重箭·空枪震爆', '满弦翠玉长矢·近炸破盾', '神臂满弓一矢裂空震爆'],
  },
  magma_gatling: {
    type: 'magma_gatling',
    code: 'MF',
    name: '赤焰诸葛连弩',
    shortName: '诸葛连弩',
    role: '合成机弩 · 高伤连射火箭',
    synthesized: true,
    weaponCategory: 'crossbow',
    accentColor: '#fb7185',
    glowColor: '#fecdd3',
    fireRates: [0.105, 0.086, 0.074],
    damages: [32, 48, 54],
    speeds: [900, 1000, 1100],
    projectilesPerShot: [1, 1, 2],
    pierce: [1, 2, 2],
    radius: [6.5, 7.2, 8],
    levelDescriptions: ['单矢疾射赤焰弩箭', '高伤爆燃灼地火箭', '双矢连珠炎狱机弩'],
  },
  void_seeker: {
    type: 'void_seeker',
    code: 'SH',
    name: '玄影雷光手里剑',
    shortName: '玄影手里剑',
    role: '合成暗器 · 旋飞追踪雷镖',
    synthesized: true,
    weaponCategory: 'thrown',
    accentColor: '#c084fc',
    glowColor: '#f3e8ff',
    fireRates: [0.32, 0.26, 0.22],
    damages: [38, 66, 90],
    speeds: [690, 770, 850],
    projectilesPerShot: [2, 2, 3],
    pierce: [2, 3, 3],
    radius: [7.5, 8.5, 9.5],
    levelDescriptions: ['双枚自旋追踪手里剑', '双联高伤紫雷飞镖', '三星追魂重雷手里剑'],
  },
  // === BOSS-UNLOCKED SPECIAL RANGED WEAPONS (Tier 3: Lv.3 Effective DPS 2000..2581) ===
  gorgon_cannon: {
    type: 'gorgon_cannon',
    code: 'B1',
    name: '戈尔贡攻城重炮',
    shortName: '戈尔贡重炮',
    role: '1关BOSS特武 · 破盾爆炎重炮',
    bossSpecial: true,
    bossStage: 1,
    weaponCategory: 'firearm',
    accentColor: '#ea580c',
    glowColor: '#fde047',
    fireRates: [0.42, 0.35, 0.29],
    damages: [176, 265, 290],
    speeds: [780, 860, 960],
    projectilesPerShot: [1, 1, 2],
    pierce: [2, 3, 4],
    radius: [11, 12.5, 14],
    levelDescriptions: ['单发重型炎核炮弹', '破盾攻城烈焰重炮', '双联戈尔贡重炮齐射'],
  },
  phantom_railgun: {
    type: 'phantom_railgun',
    code: 'B2',
    name: '落日穿心神弓',
    shortName: '落日神弓',
    role: '2关BOSS蓄力古弓 · 贯星雷箭·空枪震爆',
    bossSpecial: true,
    bossStage: 2,
    weaponCategory: 'bow',
    chargeTime: 0.56,
    chargeDamageMult: 2.45,
    chargeSpeedMult: 1.25,
    chargePierceBonus: 6,
    accentColor: '#818cf8',
    glowColor: '#e0e7ff',
    fireRates: [0.24, 0.21, 0.18],
    damages: [295, 440, 690],
    speeds: [1540, 1700, 1860],
    projectilesPerShot: [1, 1, 1],
    pierce: [12, 14, 18],
    radius: [8.5, 10, 11.5],
    levelDescriptions: ['蓄力穿心星箭·空枪震爆', '满弦紫雷重矢·近炸雷爆', '落日一箭贯星裂空震爆'],
  },
  frostbite_howitzer: {
    type: 'frostbite_howitzer',
    code: 'B4',
    name: '极霜冰魄榴弹炮',
    shortName: '极霜榴弹炮',
    role: '4关BOSS特武 · 冰冻霜爆重榴弹',
    bossSpecial: true,
    bossStage: 4,
    weaponCategory: 'firearm',
    accentColor: '#06b6d4',
    glowColor: '#cffafe',
    fireRates: [0.38, 0.32, 0.26],
    damages: [165, 172, 280],
    speeds: [700, 780, 860],
    projectilesPerShot: [1, 2, 2],
    pierce: [2, 3, 3],
    radius: [10, 11, 12],
    levelDescriptions: ['单发重型霜爆榴弹', '双发极寒冰晶重弹', '双联绝对零度重炮'],
  },
  crimson_hive: {
    type: 'crimson_hive',
    code: 'B6',
    name: '红隼母皇湮灭炮',
    shortName: '母皇湮灭炮',
    role: '6关BOSS特武 · 高爆异形追踪群',
    bossSpecial: true,
    bossStage: 6,
    weaponCategory: 'firearm',
    accentColor: '#e879f9',
    glowColor: '#a3e635',
    fireRates: [0.3, 0.25, 0.21],
    damages: [86, 148, 170],
    speeds: [670, 760, 850],
    projectilesPerShot: [2, 2, 3],
    pierce: [2, 2, 3],
    radius: [9, 10, 11],
    levelDescriptions: ['双枚高爆异形追雷', '双联母皇重电浆弹', '三联红隼终焉追雷'],
  },
  leviathan_torpedo: {
    type: 'leviathan_torpedo',
    code: 'B7',
    name: '青冥御剑飞剑匣',
    shortName: '青冥飞剑',
    role: '7关BOSS飞剑 · 游龙御剑爆气',
    bossSpecial: true,
    bossStage: 7,
    weaponCategory: 'flying_sword',
    accentColor: '#0ea5e9',
    glowColor: '#7dd3fc',
    fireRates: [0.35, 0.29, 0.24],
    damages: [182, 180, 292],
    speeds: [690, 780, 870],
    projectilesPerShot: [1, 2, 2],
    pierce: [3, 4, 5],
    radius: [10, 11, 12],
    levelDescriptions: ['单柄游龙御空重剑', '双剑青冥震爆锁敌', '双龙出海高伤剑阵'],
  },
  aegis_star_cannon: {
    type: 'aegis_star_cannon',
    code: 'B9',
    name: '破军三弓床弩',
    shortName: '破军床弩',
    role: '9关BOSS蓄力巨弩 · 重矛贯雷·空枪震爆',
    bossSpecial: true,
    bossStage: 9,
    weaponCategory: 'crossbow',
    chargeTime: 0.64,
    chargeDamageMult: 2.55,
    chargeSpeedMult: 1.22,
    chargePierceBonus: 8,
    accentColor: '#6366f1',
    glowColor: '#c7d2fe',
    fireRates: [0.26, 0.22, 0.19],
    damages: [340, 520, 840],
    speeds: [1660, 1840, 2020],
    projectilesPerShot: [1, 1, 1],
    pierce: [14, 18, 24],
    radius: [9.5, 10.5, 12],
    levelDescriptions: ['绞弦攻城重矛·空枪震爆', '满弦雷鸣巨矛·近炸清场', '破军三弓一矢天雷震爆'],
  },
  // === SUPER WEAPONS (Tier 4: Lv.3 Effective DPS 3435..3633) ===
  chrono_prism_orb: {
    type: 'chrono_prism_orb',
    code: 'S1',
    name: '太极八卦玄冰镜',
    shortName: '八卦玄冰镜',
    role: '超级蓄力法宝 · 玄冰镜阵·空枪霜爆',
    superWeapon: true,
    weaponCategory: 'artifact',
    chargeTime: 0.58,
    chargeDamageMult: 2.5,
    chargeSpeedMult: 1.18,
    chargePierceBonus: 6,
    accentColor: '#38bdf8',
    glowColor: '#e0f2fe',
    fireRates: [0.28, 0.24, 0.2],
    damages: [520, 740, 1080],
    speeds: [470, 510, 550],
    projectilesPerShot: [1, 1, 1],
    pierce: [10, 14, 18],
    radius: [12, 13.5, 15],
    levelDescriptions: ['蓄力八卦玄冰镜·空枪霜爆', '满气法镜冰针·近炸寒潮', '八门聚气玄冰镇天霜爆'],
  },
  supernova_ricochet: {
    type: 'supernova_ricochet',
    code: 'S2',
    name: '哪吒烈焰风火轮',
    shortName: '烈焰风火轮',
    role: '超级神兵 · 弹跳重轮溅火箭',
    superWeapon: true,
    weaponCategory: 'artifact',
    accentColor: '#fb923c',
    glowColor: '#fef08a',
    fireRates: [0.34, 0.28, 0.23],
    damages: [350, 325, 395],
    speeds: [760, 820, 890],
    projectilesPerShot: [1, 2, 2],
    pierce: [4, 5, 6],
    radius: [10.5, 11.5, 12.5],
    levelDescriptions: ['单轮重击弹跳风火轮', '双轮裂焰弹射火镖', '哪吒双轮三跳焚天阵'],
  },
  tempest_boomerang: {
    type: 'tempest_boomerang',
    code: 'S3',
    name: '乾坤雷霆日月轮',
    shortName: '乾坤雷霆轮',
    role: '超级暗器 · 悬停落雷回旋轮',
    superWeapon: true,
    weaponCategory: 'thrown',
    accentColor: '#a78bfa',
    glowColor: '#ddd6fe',
    fireRates: [0.32, 0.26, 0.22],
    damages: [340, 460, 385],
    speeds: [920, 990, 1060],
    projectilesPerShot: [1, 1, 2],
    pierce: [10, 14, 18],
    radius: [11, 12, 13],
    levelDescriptions: ['单轮回旋日月乾坤圈', '高伤悬停紫霄落雷轮', '双轮乾坤雷霆贯穿斩'],
  },
  singularity_mortar: {
    type: 'singularity_mortar',
    code: 'S4',
    name: '黑洞引力聚爆炮',
    shortName: '黑洞聚爆炮',
    role: '超级武器 · 单发奇点坍缩炮',
    superWeapon: true,
    weaponCategory: 'firearm',
    accentColor: '#34d399',
    glowColor: '#a7f3d0',
    fireRates: [0.44, 0.36, 0.3],
    damages: [530, 700, 1090],
    speeds: [620, 680, 740],
    projectilesPerShot: [1, 1, 1],
    pierce: [6, 8, 12],
    radius: [12.5, 14, 15.5],
    levelDescriptions: ['单发重引力奇点弹', '强磁牵引裂变重炮', '深渊黑洞单发灭星炮'],
  },
  // === ULTIMATE WEAPONS (Tier 5 Apex: Lv.3 Effective DPS 5048..5117) ===
  omega_cataclysm: {
    type: 'omega_cataclysm',
    code: 'U1',
    name: '轩辕射日天弓',
    shortName: '轩辕射日弓',
    role: '终极蓄力神弓 · 一矢天罚·空枪裂爆',
    ultimateWeapon: true,
    weaponCategory: 'bow',
    chargeTime: 0.68,
    chargeDamageMult: 2.65,
    chargeSpeedMult: 1.24,
    chargePierceBonus: 10,
    accentColor: '#f59e0b',
    glowColor: '#fef08a',
    fireRates: [0.26, 0.22, 0.19],
    damages: [790, 1140, 1680],
    speeds: [1520, 1660, 1800],
    projectilesPerShot: [1, 1, 1],
    pierce: [14, 18, 24],
    radius: [10.5, 12, 13.5],
    levelDescriptions: ['蓄力轩辕金箭·空枪落天罚', '满弦射日贯空·近炸裂爆', '轩辕神弓一矢灭世天罚'],
  },
  zero_point_leviathan: {
    type: 'zero_point_leviathan',
    code: 'U2',
    name: '绝对零度利维坦',
    shortName: '零度利维坦',
    role: '终极武器 · 双螺旋重冰爆鱼雷',
    ultimateWeapon: true,
    weaponCategory: 'firearm',
    accentColor: '#06b6d4',
    glowColor: '#ecfeff',
    fireRates: [0.32, 0.26, 0.21],
    damages: [520, 480, 530],
    speeds: [780, 860, 940],
    projectilesPerShot: [1, 2, 2],
    pierce: [6, 8, 12],
    radius: [11, 12, 13],
    levelDescriptions: ['单发绝对零度重鱼雷', '双螺旋冰爆裂变鱼雷', '双联深海零度灭世重雷'],
  },
  hivemind_oblivion: {
    type: 'hivemind_oblivion',
    code: 'U3',
    name: '诛仙万剑归宗匣',
    shortName: '诛仙万剑匣',
    role: '终极剑阵 · 重型主剑御追踪子剑',
    ultimateWeapon: true,
    weaponCategory: 'flying_sword',
    accentColor: '#d946ef',
    glowColor: '#f5d0fe',
    fireRates: [0.36, 0.29, 0.24],
    damages: [580, 760, 610],
    speeds: [960, 1080, 1200],
    projectilesPerShot: [1, 1, 2],
    pierce: [14, 18, 24],
    radius: [10.5, 11.5, 12.5],
    levelDescriptions: ['诛仙主剑御空生子剑', '帝皇紫霄重剑镇场', '双柄诛仙主剑万剑归宗'],
  },
};

/**
 * Computes effective single-target DPS at a given weapon level (0..2),
 * accounting for Charge-to-Fire cycle time & charge multiplier so charge and instant arms stay balanced.
 */
export function getWeaponEffectiveDps(w: WeaponType, lvIdx: 0 | 1 | 2 = 2): number {
  const d = WEAPON_DEFS[w];
  if (d.chargeTime && d.chargeTime > 0) {
    const mult = d.chargeDamageMult ?? 2.4;
    return (d.damages[lvIdx] * d.projectilesPerShot[lvIdx] * mult) / (d.fireRates[lvIdx] + d.chargeTime);
  }
  return (d.damages[lvIdx] * d.projectilesPerShot[lvIdx]) / d.fireRates[lvIdx];
}

export interface TacticalItemDef {
  id: TacticalItemKind;
  code: string;
  name: string;
  shortName: string;
  description: string;
  color: string;
  bg: string;
}

export const TACTICAL_ITEM_DEFS: Record<TacticalItemKind, TacticalItemDef> = {
  item_orbital: {
    id: 'item_orbital',
    code: '天基',
    name: '轨道离子炮信标',
    shortName: '轨道炮',
    description: '一次性：召唤 3 道战术离子光柱压制前方、击晕敌军并破除护盾',
    color: '#38bdf8',
    bg: '#082f49',
  },
  item_emp: {
    id: 'item_emp',
    code: 'EMP',
    name: 'EMP 电磁脉冲雷',
    shortName: 'EMP雷',
    description: '一次性：清空全屏敌弹、连锁麻痹敌军并直接击破 Boss 护盾',
    color: '#c084fc',
    bg: '#3b0764',
  },
  item_cluster: {
    id: 'item_cluster',
    code: '火箭',
    name: '便携集束火箭巢',
    shortName: '集束火箭',
    description: '一次性：立即齐射 6 枚战术追踪火箭骚扰并压制空中/掩体目标',
    color: '#f97316',
    bg: '#7c2d12',
  },
  item_cryo_bomb: {
    id: 'item_cryo_bomb',
    code: '冰爆',
    name: '液氮冰封炸弹',
    shortName: '冰封弹',
    description: '一次性：大范围冰冻敌军 2.6 秒、扑灭地面火焰并造成战术霜伤',
    color: '#67e8f9',
    bg: '#164e63',
  },
};

export const PICKUP_META: Record<
  PickupKind,
  { code: string; label: string; color: string; bg: string }
> = {
  rifle: { code: 'R', label: '突击步枪', color: '#f59e0b', bg: '#78350f' },
  machine: { code: 'M', label: '重机枪', color: '#fb923c', bg: '#7c2d12' },
  spread: { code: 'S', label: '散弹枪', color: '#ef4444', bg: '#7f1d1d' },
  laser: { code: 'L', label: '激光炮', color: '#38bdf8', bg: '#0c4a6e' },
  fire: { code: 'F', label: '火焰弹', color: '#f97316', bg: '#7c2d12' },
  homing: { code: 'H', label: '追踪弹', color: '#22c55e', bg: '#14532d' },
  inferno_spread: { code: 'SF', label: '炼狱散射炮', color: '#f97316', bg: '#7c2d12' },
  prism_laser: { code: 'LH', label: '棱镜激光', color: '#38bdf8', bg: '#0c4a6e' },
  storm_vulcan: { code: 'ML', label: '雷暴机枪', color: '#60a5fa', bg: '#1e3a8a' },
  nova_homing: { code: 'HF', label: '星爆蜂群', color: '#22c55e', bg: '#14532d' },
  cryo_shatter: { code: 'SL', label: '暴雨梨花针', color: '#22d3ee', bg: '#083344' },
  plasma_rail: { code: 'RL', label: '神臂穿云弓', color: '#10b981', bg: '#064e3b' },
  magma_gatling: { code: 'MF', label: '诸葛连弩', color: '#fb7185', bg: '#881337' },
  void_seeker: { code: 'SH', label: '玄影手里剑', color: '#c084fc', bg: '#4c1d95' },
  gorgon_cannon: { code: 'B1', label: '戈尔贡攻城重炮', color: '#ea580c', bg: '#7c2d12' },
  phantom_railgun: { code: 'B2', label: '落日穿心神弓', color: '#818cf8', bg: '#1e1b4b' },
  frostbite_howitzer: { code: 'B4', label: '极霜冰魄榴弹炮', color: '#06b6d4', bg: '#083344' },
  crimson_hive: { code: 'B6', label: '红隼母皇湮灭炮', color: '#e879f9', bg: '#4a044e' },
  leviathan_torpedo: { code: 'B7', label: '青冥御剑飞剑匣', color: '#0ea5e9', bg: '#0c4a6e' },
  aegis_star_cannon: { code: 'B9', label: '破军三弓床弩', color: '#6366f1', bg: '#1e1b4b' },
  chrono_prism_orb: { code: 'S1', label: '太极八卦玄冰镜', color: '#38bdf8', bg: '#082f49' },
  supernova_ricochet: { code: 'S2', label: '哪吒烈焰风火轮', color: '#fb923c', bg: '#7c2d12' },
  tempest_boomerang: { code: 'S3', label: '乾坤雷霆日月轮', color: '#a78bfa', bg: '#3b0764' },
  singularity_mortar: { code: 'S4', label: '黑洞引力聚爆炮', color: '#34d399', bg: '#064e3b' },
  omega_cataclysm: { code: 'U1', label: '轩辕射日天弓', color: '#f59e0b', bg: '#78350f' },
  zero_point_leviathan: { code: 'U2', label: '绝对零度利维坦', color: '#06b6d4', bg: '#083344' },
  hivemind_oblivion: { code: 'U3', label: '诛仙万剑归宗匣', color: '#d946ef', bg: '#4a044e' },
  vibro_blade: { code: 'VB', label: '战术刀', color: '#38bdf8', bg: '#0f172a' },
  plasma_katana: { code: 'PK', label: '斩舰刀', color: '#22d3ee', bg: '#083344' },
  war_hammer: { code: 'WH', label: '震地锤', color: '#f59e0b', bg: '#451a03' },
  chainsaw: { code: 'CC', label: '电浆链锯', color: '#ef4444', bg: '#450a0a' },
  fusion_greatsword: { code: 'EX', label: '聚变大剑', color: '#fb7185', bg: '#4c0519' },
  twin_arc_blades: { code: 'EX', label: '双生电弧刃', color: '#a855f7', bg: '#3b0764' },
  cryo_halberd: { code: 'CH', label: '冰魄战戟', color: '#22d3ee', bg: '#083344' },
  quantum_whip: { code: 'QW', label: '量子光鞭', color: '#e879f9', bg: '#4a044e' },
  abyss_reaper: { code: 'B3', label: '深渊铁腕镰刃', color: '#14b8a6', bg: '#042f2e' },
  titan_breaker: { code: 'B5', label: '泰坦裂空巨刃', color: '#fbbf24', bg: '#451a03' },
  wyrm_inferno_blade: { code: 'B8', label: '熔岩龙炎斩刃', color: '#ff5500', bg: '#7c2d12' },
  falcon_god_scythe: { code: 'B10', label: '红隼真神虚空镰', color: '#f43f5e', bg: '#4c0519' },
  eclipse_glaive: { code: 'SM1', label: '蚀日双相裂界刃', color: '#f43f5e', bg: '#4c0519' },
  hyperion_chainblade: { code: 'SM2', label: '海伯利安量子雷链', color: '#e879f9', bg: '#4a044e' },
  abyssal_dragon_blade: { code: 'UM1', label: '沧溟焚天龙皇刃', color: '#fb7185', bg: '#7c2d12' },
  celestial_reaper: { code: 'UM2', label: '苍穹虚空终焉镰', color: '#facc15', bg: '#451a03' },
  item_orbital: { code: '天基', label: '一次性·轨道离子炮', color: '#38bdf8', bg: '#082f49' },
  item_emp: { code: 'EMP', label: '一次性·EMP震荡雷', color: '#c084fc', bg: '#3b0764' },
  item_cluster: { code: '火箭', label: '一次性·集束火箭巢', color: '#f97316', bg: '#7c2d12' },
  item_cryo_bomb: { code: '冰爆', label: '一次性·液氮冰封弹', color: '#67e8f9', bg: '#164e63' },
  scroll_brutality: { code: '暴', label: '暴虐卷轴(近战+18%)', color: '#f43f5e', bg: '#881337' },
  scroll_tactics: { code: '战', label: '战术卷轴(远程+16%)', color: '#c084fc', bg: '#581c87' },
  scroll_survival: { code: '生', label: '生存卷轴(+1生命上限)', color: '#4ade80', bg: '#14532d' },
  rapid: { code: '⚡', label: '极速连射', color: '#eab308', bg: '#713f12' },
  barrier: { code: 'B', label: '能量护盾', color: '#38bdf8', bg: '#1e3a8a' },
  upgrade_core: { code: '★', label: '武器核心', color: '#fbbf24', bg: '#78350f' },
  cell_orb: { code: '◈', label: '能量细胞', color: '#22d3ee', bg: '#083344' },
  mat_alloy: { code: '合', label: '高密度合金', color: '#cbd5e1', bg: '#334155' },
  mat_plasma: { code: '晶', label: '等离子晶核', color: '#38bdf8', bg: '#0c4a6e' },
  mat_xeno: { code: '核', label: '异形生物核', color: '#f43f5e', bg: '#881337' },
  mat_quantum: { code: '量', label: '量子火控芯', color: '#c084fc', bg: '#581c87' },
  mat_boss_core: { code: '星', label: '领主星核', color: '#fbbf24', bg: '#78350f' },
  medkit: { code: '+', label: '战地急救包', color: '#4ade80', bg: '#14532d' },
  ammo_crate: { code: '弹', label: '弹药补给', color: '#4ade80', bg: '#14532d' },
};

export const WEAPON_BASE_AMMO: Record<WeaponType, number> = {
  rifle: 72,
  machine: 120,
  spread: 46,
  laser: 42,
  fire: 56,
  homing: 48,
  inferno_spread: 54,
  prism_laser: 48,
  storm_vulcan: 96,
  nova_homing: 56,
  cryo_shatter: 54,
  plasma_rail: 46,
  magma_gatling: 108,
  void_seeker: 58,
  gorgon_cannon: 46,
  phantom_railgun: 44,
  frostbite_howitzer: 50,
  crimson_hive: 60,
  leviathan_torpedo: 52,
  aegis_star_cannon: 56,
  chrono_prism_orb: 50,
  supernova_ricochet: 54,
  tempest_boomerang: 58,
  singularity_mortar: 48,
  omega_cataclysm: 50,
  zero_point_leviathan: 54,
  hivemind_oblivion: 64,
};

export function getWeaponBaseAmmo(type: WeaponType, hardMode = false): number {
  const base = WEAPON_BASE_AMMO[type] ?? 60;
  return hardMode ? Math.round(base * 1.25) : base;
}

export function refillOneWeaponAmmo(
  player: PlayerState,
  ratio = 0.6
): { refilledSlot: 0 | 1 | null; amount: number; label: string } {
  const activeIdx = player.activeWeaponIndex;
  const otherIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activeSlot = player.weapons[activeIdx];
  const otherSlot = player.weapons[otherIdx];

  const pickIdx: 0 | 1 | null =
    activeSlot.ammo < activeSlot.maxAmmo
      ? activeIdx
      : otherSlot.ammo < otherSlot.maxAmmo
        ? otherIdx
        : null;

  if (pickIdx === null) {
    return { refilledSlot: null, amount: 0, label: '弹药已满' };
  }

  const slot = player.weapons[pickIdx];
  const restore = Math.max(10, Math.round(slot.maxAmmo * ratio));
  const before = slot.ammo;
  slot.ammo = Math.min(slot.maxAmmo, slot.ammo + restore);
  const gained = slot.ammo - before;
  const def = WEAPON_DEFS[slot.type];
  return {
    refilledSlot: pickIdx,
    amount: gained,
    label: `${def.shortName} 弹药 +${gained}`,
  };
}

export const WEAPON_XP_THRESHOLDS: Record<1 | 2 | 3, number> = {
  1: 120,
  2: 240,
  3: 240,
};

export function createWeaponSlot(
  type: WeaponType,
  level: 1 | 2 | 3 = 1,
  isSupplyDrop = false,
  hardMode = false
): WeaponSlot {
  const maxAmmo = getWeaponBaseAmmo(type, hardMode);
  return {
    type,
    level,
    xp: 0,
    xpToNext: WEAPON_XP_THRESHOLDS[level],
    ammo: maxAmmo,
    maxAmmo,
    isSupplyDrop,
  };
}

export function isMeleePickup(kind: PickupKind): kind is MeleeWeaponType {
  return kind in MELEE_WEAPON_DEFS;
}

export function isRangedWeaponPickup(kind: PickupKind): kind is WeaponType {
  return kind in WEAPON_DEFS;
}

export function isTacticalItemPickup(kind: PickupKind): kind is TacticalItemKind {
  return kind in TACTICAL_ITEM_DEFS;
}

export function isScrollPickup(kind: PickupKind): kind is ScrollKind {
  return kind === 'scroll_brutality' || kind === 'scroll_tactics' || kind === 'scroll_survival';
}

export function getAimVector(aimDir: AimDir): { dx: number; dy: number; angle: number } {
  const diag = Math.SQRT1_2;
  switch (aimDir) {
    case 'R':
      return { dx: 1, dy: 0, angle: 0 };
    case 'L':
      return { dx: -1, dy: 0, angle: Math.PI };
    case 'U':
      return { dx: 0, dy: -1, angle: -Math.PI / 2 };
    case 'D':
      return { dx: 0, dy: 1, angle: Math.PI / 2 };
    case 'UR':
      return { dx: diag, dy: -diag, angle: -Math.PI / 4 };
    case 'UL':
      return { dx: -diag, dy: -diag, angle: (-3 * Math.PI) / 4 };
    case 'DR':
      return { dx: diag, dy: diag, angle: Math.PI / 4 };
    case 'DL':
      return { dx: -diag, dy: diag, angle: (3 * Math.PI) / 4 };
  }
}

export function grantWeaponXp(_slot: WeaponSlot, _amount: number): boolean {
  // Normal weapons can ONLY be upgraded outside the run using collected materials in the Forge.
  return false;
}

export function applyWeaponPickup(
  player: PlayerState,
  kind: PickupKind,
  weaponLevels?: Partial<Record<WeaponType, 1 | 2 | 3>>,
  meleeLevels?: Partial<Record<MeleeWeaponType, 1 | 2 | 3>>
): { leveledUp: boolean; label: string } {
  if (kind === 'rapid') {
    player.rapidTimer = Math.min(24, player.rapidTimer + 14);
    return { leveledUp: false, label: '极速连射 +14s' };
  }
  if (kind === 'barrier') {
    player.barrierTimer = Math.min(20, player.barrierTimer + 12);
    return { leveledUp: false, label: '无敌护盾 +12s' };
  }
  if (kind === 'medkit') {
    const healed = Math.min(player.maxHp - player.hp, 2);
    player.hp = Math.min(player.maxHp, player.hp + 2);
    return { leveledUp: false, label: healed > 0 ? `急救包 +${healed} HP` : '生命已满 +300分' };
  }
  if (kind === 'upgrade_core') {
    player.rapidTimer = Math.min(24, player.rapidTimer + 8);
    player.score += 600;
    return { leveledUp: false, label: '武器核心 · 极速过载 +8s（收集素材回工坊升级）' };
  }

  if (isMeleePickup(kind)) {
    const forgeMeleeLv = meleeLevels?.[kind] ?? 1;
    player.meleeWeapon = kind;
    player.meleeLevel = forgeMeleeLv;
    return {
      leveledUp: false,
      label: `换装近战 · ${MELEE_WEAPON_DEFS[kind].shortName} LV.${forgeMeleeLv}`,
    };
  }

  if (!isRangedWeaponPickup(kind)) {
    return { leveledUp: false, label: PICKUP_META[kind].label };
  }

  // Supply Gun Augmentation System:
  // NEVER replaces the player's equipped primary or secondary weapon!
  // Instead attaches the supply gun's signature effect onto the player's shared augmentation rack
  // so BOTH primary and secondary weapons inherit & stack its special firing effect!
  const forgeLv: 1 | 2 | 3 = weaponLevels?.[kind] ?? 1;
  if (!Array.isArray(player.supplyEffects)) {
    player.supplyEffects = [];
  }
  const alreadyAttached = player.supplyEffects.includes(kind);
  if (alreadyAttached) {
    player.rapidTimer = Math.min(24, player.rapidTimer + 6);
    player.score += 500;
    return {
      leveledUp: false,
      label: `补给过载 · [${WEAPON_DEFS[kind].code}]${WEAPON_DEFS[kind].shortName}增幅强化 (+6s连射)`,
    };
  }

  player.supplyEffects.push(kind);
  if (player.supplyEffects.length > 3) {
    player.supplyEffects.shift();
  }
  const effectSummary: Partial<Record<WeaponType, string>> = {
    spread: '附加扇形散射弹',
    machine: '射速提升+双联高速弹',
    laser: '全弹穿透+附带激光束',
    fire: '全弹爆炎溅射+火海',
    homing: '附加追踪微导弹',
    rifle: '火力与弹速增幅',
  };
  const desc = effectSummary[kind] ?? '附加特化战术弹药';
  return {
    leveledUp: false,
    label: `补给附加 [${WEAPON_DEFS[kind].code}]${WEAPON_DEFS[kind].shortName} LV.${forgeLv} · ${desc}（主/副武器共享）`,
  };
}

/**
 * Augments any primary or secondary weapon volley with the player's attached supply weapon effects.
 */
function applySupplyEffectsToVolley(
  player: PlayerState,
  baseShots: Projectile[],
  muzzleX: number,
  muzzleY: number,
  angle: number,
  baseDamage: number,
  baseSpeed: number,
  owner: 'p1' | 'p2',
  allocId: () => number
): Projectile[] {
  const effects = player.supplyEffects ?? [];
  if (effects.length === 0) return baseShots;

  const extras: Projectile[] = [];
  const primarySlot = player.weapons[player.activeWeaponIndex];

  for (const eff of effects) {
    if (eff === 'rifle') {
      for (const s of baseShots) {
        s.damage = Math.round(s.damage * 1.18);
        s.vx *= 1.12;
        s.vy *= 1.12;
      }
    } else if (eff === 'spread') {
      // Flanking spread bolts inheriting the active weapon's identity & power!
      const sideDmg = Math.max(8, Math.round(baseDamage * 0.65));
      for (const off of [-0.18, 0.18]) {
        const a = angle + off;
        extras.push({
          id: allocId(),
          owner,
          weapon: 'spread',
          level: primarySlot.level,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(a) * Math.max(660, baseSpeed * 0.94),
          vy: Math.sin(a) * Math.max(660, baseSpeed * 0.94),
          radius: 7,
          damage: sideDmg,
          pierce: 1,
          age: 0,
          maxAge: 1.0,
          baseX: muzzleX,
          baseY: muzzleY,
          angle: a,
          hitIds: [],
          customColor: '#f87171',
        });
      }
    } else if (eff === 'machine') {
      // Bonus rapid high-velocity twin tracer alongside main shot
      const perpX = -Math.sin(angle) * 6;
      const perpY = Math.cos(angle) * 6;
      const tracerDmg = Math.max(8, Math.round(baseDamage * 0.55));
      extras.push({
        id: allocId(),
        owner,
        weapon: 'machine',
        level: primarySlot.level,
        x: muzzleX + perpX,
        y: muzzleY + perpY,
        vx: Math.cos(angle) * Math.max(820, baseSpeed * 1.1),
        vy: Math.sin(angle) * Math.max(820, baseSpeed * 1.1),
        radius: 5,
        damage: tracerDmg,
        pierce: 1,
        age: 0,
        maxAge: 1.15,
        baseX: muzzleX + perpX,
        baseY: muzzleY + perpY,
        angle,
        hitIds: [],
        customColor: '#fde047',
      });
    } else if (eff === 'laser') {
      // Grants +3 pierce to every shot + fires an extra piercing laser lance
      for (const s of baseShots) {
        s.pierce = Math.max(s.pierce + 3, 4);
      }
      extras.push({
        id: allocId(),
        owner,
        weapon: 'laser',
        level: primarySlot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * 1080,
        vy: Math.sin(angle) * 1080,
        radius: 8,
        damage: Math.max(12, Math.round(baseDamage * 0.72)),
        pierce: 5,
        age: 0,
        maxAge: 0.95,
        baseX: muzzleX,
        baseY: muzzleY,
        angle,
        hitIds: [],
        customColor: '#38bdf8',
      });
    } else if (eff === 'fire') {
      // Imbues all fired shots with incendiary splash + ground fire zones
      for (const s of baseShots) {
        s.explosiveRadius = Math.max(s.explosiveRadius ?? 0, 48);
        s.leavesFireZone = true;
      }
    } else if (eff === 'homing') {
      // Auxiliary homing micro-missile fired alongside every primary/secondary volley
      const launchAngle = angle + (player.facing >= 0 ? -0.26 : 0.26);
      extras.push({
        id: allocId(),
        owner,
        weapon: 'homing',
        level: primarySlot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(launchAngle) * 520,
        vy: Math.sin(launchAngle) * 520,
        radius: 7,
        damage: Math.max(12, Math.round(baseDamage * 0.75)),
        pierce: 1,
        age: 0,
        maxAge: 1.75,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: launchAngle,
        hitIds: [],
        customColor: '#4ade80',
      });
    } else {
      // Any synthesized or boss ranged pickup grants explosive + chain-lightning boost
      for (const s of baseShots) {
        s.explosiveRadius = Math.max(s.explosiveRadius ?? 0, 52);
        s.chainLightning = true;
      }
    }
  }

  return extras.length > 0 ? [...baseShots, ...extras] : baseShots;
}

export function spawnWeaponProjectiles(
  player: PlayerState,
  muzzleX: number,
  muzzleY: number,
  allocId: () => number,
  damageMult = 1,
  chargeRatio?: number
): Projectile[] {
  const slot = player.weapons[player.activeWeaponIndex];
  const def = WEAPON_DEFS[slot.type];
  const lvIdx = (slot.level - 1) as 0 | 1 | 2;
  const { angle } = getAimVector(player.aimDir);
  const isChargeWeapon = Boolean(def.chargeTime && def.chargeTime > 0);
  const clampedCharge =
    isChargeWeapon && typeof chargeRatio === 'number'
      ? Math.max(0, Math.min(1, chargeRatio))
      : isChargeWeapon
        ? 1
        : 0;
  // Smooth quadratic-like charge curve: snap-shot = 0.42x, full charge = chargeDamageMult (2.4x..2.65x)
  const chargeDmgScale = isChargeWeapon
    ? 0.42 + ((def.chargeDamageMult ?? 2.4) - 0.42) * (0.35 * clampedCharge + 0.65 * clampedCharge * clampedCharge)
    : 1;
  const speed = Math.round(
    def.speeds[lvIdx] * (isChargeWeapon ? 0.88 + clampedCharge * ((def.chargeSpeedMult ?? 1.25) - 0.88) : 1)
  );
  const damage = Math.round(def.damages[lvIdx] * damageMult * chargeDmgScale);
  const count = def.projectilesPerShot[lvIdx];
  const pierce =
    def.pierce[lvIdx] + (isChargeWeapon ? Math.round(clampedCharge * (def.chargePierceBonus ?? 4)) : 0);
  const radius =
    def.radius[lvIdx] * (isChargeWeapon ? 0.9 + clampedCharge * 0.28 : 1);
  const owner = player.slot === 1 ? 'p1' : 'p2';
  const result: Projectile[] = [];

  const focusStacks = Math.min(3, player.focusMissStacks ?? 0);
  const isHeavyExplosive =
    slot.type === 'gorgon_cannon' ||
    slot.type === 'frostbite_howitzer' ||
    slot.type === 'singularity_mortar' ||
    slot.type === 'fire';
  const isKineticPrecision =
    slot.type === 'rifle' ||
    slot.type === 'machine' ||
    slot.type === 'laser' ||
    slot.type === 'storm_vulcan' ||
    slot.type === 'magma_gatling';
  const isSingleFocusEligible = isChargeWeapon || count === 1;

  const finalize = (shots: Projectile[]) => {
    for (const s of shots) {
      if (isSingleFocusEligible && focusStacks > 0) {
        s.radius = Number((s.radius * (1 + focusStacks * 0.09)).toFixed(2));
      }
      if (isChargeWeapon) {
        s.chargeRatio = clampedCharge;
        s.precisionAssistCone = 0.35 + focusStacks * 0.05;
        s.precisionTurnRate = 3.6;
        s.trackFocusMiss = true;
        if (clampedCharge >= 0.35) {
          s.missAoERadius = Math.round(108 + clampedCharge * 54);
          s.missAoEDamageRatio = Number((0.62 + clampedCharge * 0.16).toFixed(2));
          s.proximityFuseRadius = Math.round(68 + clampedCharge * 28);
          s.grazeRadius = Math.round(38 + clampedCharge * 20);
          s.grazeDamageRatio = 0.54;
        } else {
          s.missAoERadius = 82;
          s.missAoEDamageRatio = 0.52;
          s.grazeRadius = 34;
          s.grazeDamageRatio = 0.45;
        }
      } else if (isHeavyExplosive) {
        s.precisionAssistCone = 0.34 + focusStacks * 0.05;
        s.precisionTurnRate = 3.0;
        s.proximityFuseRadius = slot.type === 'singularity_mortar' ? 68 : 54;
        s.missAoERadius = slot.type === 'singularity_mortar' ? 128 : 88;
        s.missAoEDamageRatio = 0.64;
        if (count === 1) s.trackFocusMiss = true;
      } else if (isKineticPrecision) {
        s.precisionAssistCone = 0.33 + focusStacks * 0.05;
        s.precisionTurnRate = 2.9;
        s.grazeRadius = slot.type === 'laser' ? 44 : 34;
        s.grazeDamageRatio = 0.5;
        if (count === 1) s.trackFocusMiss = true;
      }
    }
    return applySupplyEffectsToVolley(
      player,
      shots,
      muzzleX,
      muzzleY,
      angle,
      damage,
      speed,
      owner,
      allocId
    );
  };

  // === BESPOKE SUPER WEAPON PROJECTILE PATTERNS ===
  if (slot.type === 'chrono_prism_orb') {
    // Slow-gliding orbital cryo-prism rings that periodically pulse orthogonal frost blades & shatter
    const offsets = count === 2 ? [-0.14, 0.14] : [0];
    for (const off of offsets) {
      const a = angle + off;
      result.push({
        id: allocId(),
        owner,
        weapon: 'chrono_prism_orb',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.55,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        pulseTimer: 0.14,
        freezesTarget: true,
        shatterCount: 4,
        customColor: '#38bdf8',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'supernova_ricochet') {
    // Bouncing high-energy Nezha Wind-Fire Wheels that ricochet off surfaces and burst flaming bolts!
    const fan = count === 1 ? [0] : count === 2 ? [-0.14, 0.12] : [-0.2, 0, 0.18];
    for (const off of fan) {
      const a = angle + off;
      result.push({
        id: allocId(),
        owner,
        weapon: 'supernova_ricochet',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 75,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.85,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        bouncesLeft: 3,
        explosiveRadius: 68,
        leavesFireZone: true,
        customColor: '#fb923c',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'tempest_boomerang') {
    // Returning Qiankun Thunder Chakrams: soar forward, hover-zap, then slice back to player!
    const offsets = count === 1 ? [0] : [-0.18, 0.18];
    for (let i = 0; i < count; i++) {
      const a = angle + (offsets[i % offsets.length] ?? 0);
      result.push({
        id: allocId(),
        owner,
        weapon: 'tempest_boomerang',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.75,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        boomerang: true,
        returning: false,
        boomerangReturnTime: 0.44,
        chainLightning: true,
        customColor: '#a78bfa',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'singularity_mortar') {
    // Gravitational vortex cores pulling nearby foes inward before imploding into rail-needles!
    const offsets = count === 2 ? [-0.11, 0.11] : [0];
    for (const off of offsets) {
      const a = angle + off;
      result.push({
        id: allocId(),
        owner,
        weapon: 'singularity_mortar',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.45,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        vortexPull: 190,
        explosiveRadius: 88,
        shatterCount: 4,
        customColor: '#34d399',
      });
    }
    return finalize(result);
  }

  // === BESPOKE ULTIMATE WEAPON PROJECTILE PATTERNS ===
  if (slot.type === 'omega_cataclysm') {
    // Orbital target-painter lances that call down surgical ion sky-strikes on impact!
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const offset = (i - half) * 14;
      const a = angle + (i - half) * 0.035;
      result.push({
        id: allocId(),
        owner,
        weapon: 'omega_cataclysm',
        level: slot.level,
        x: muzzleX + perpX * offset,
        y: muzzleY + perpY * offset,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.05,
        baseX: muzzleX + perpX * offset,
        baseY: muzzleY + perpY * offset,
        angle: a,
        hitIds: [],
        orbitalStrike: true,
        explosiveRadius: 82,
        chainLightning: true,
        customColor: '#f59e0b',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'zero_point_leviathan') {
    // Double-helix weaving cryo-torpedoes that freeze & burst into homing ice lances!
    for (let i = 0; i < count; i++) {
      const phase = (i * Math.PI * 2) / Math.max(2, count);
      const fanOff = count >= 3 ? (i - (count - 1) / 2) * 0.08 : 0;
      const a = angle + fanOff;
      result.push({
        id: allocId(),
        owner,
        weapon: 'zero_point_leviathan',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.75,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        helixPhase: phase,
        helixAmp: 18 + (i % 2) * 6,
        freezesTarget: true,
        explosiveRadius: 84,
        shatterCount: 3,
        customColor: '#06b6d4',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'hivemind_oblivion') {
    // Phased void-carrier pods that pierce armor while spawning homing micro-needles mid-flight!
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const a = angle + (i - half) * 0.1;
      result.push({
        id: allocId(),
        owner,
        weapon: 'hivemind_oblivion',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.45,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        subSpawnTimer: 0.14 + i * 0.05,
        chainLightning: true,
        explosiveRadius: 70,
        customColor: '#d946ef',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'spread' || slot.type === 'inferno_spread' || slot.type === 'cryo_shatter') {
    const spreadStep =
      slot.type === 'cryo_shatter'
        ? slot.level === 1
          ? 0.13
          : slot.level === 2
            ? 0.115
            : 0.1
        : slot.level === 1
          ? 0.16
          : slot.level === 2
            ? 0.14
            : 0.12;
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const a = angle + (i - half) * spreadStep;
      // 暴雨梨花针: staggered needle velocity cascade (outer needles trail slightly behind center)
      const needleSpeed =
        slot.type === 'cryo_shatter'
          ? speed * (1.06 - Math.abs(i - half) * 0.045)
          : speed;
      result.push({
        id: allocId(),
        owner,
        weapon: slot.type,
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * needleSpeed,
        vy: Math.sin(a) * needleSpeed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: slot.type === 'cryo_shatter' ? 1.24 : 1.05,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        explosiveRadius:
          slot.type === 'inferno_spread' ? 54 : slot.type === 'cryo_shatter' ? 56 : undefined,
        freezesTarget: slot.type === 'cryo_shatter',
        customColor: slot.type === 'cryo_shatter' ? '#22d3ee' : undefined,
      });
    }
    return finalize(result);
  }

  if (slot.type === 'gorgon_cannon') {
    const fan = count === 1 ? [0] : count === 2 ? [-0.1, 0.1] : [-0.16, 0, 0.16];
    for (const offset of fan) {
      const a = angle + offset;
      result.push({
        id: allocId(),
        owner,
        weapon: 'gorgon_cannon',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.5,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        explosiveRadius: 96,
        leavesFireZone: true,
        customColor: '#ea580c',
      });
    }
    return finalize(result);
  }

  if (slot.type === 'frostbite_howitzer') {
    const spreadStep = 0.14;
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const a = angle + (i - half) * spreadStep;
      result.push({
        id: allocId(),
        owner,
        weapon: 'frostbite_howitzer',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: 1.35,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        explosiveRadius: 86,
        freezesTarget: true,
        customColor: '#06b6d4',
      });
    }
    return finalize(result);
  }

  if (
    slot.type === 'homing' ||
    slot.type === 'nova_homing' ||
    slot.type === 'void_seeker' ||
    slot.type === 'crimson_hive' ||
    slot.type === 'leviathan_torpedo'
  ) {
    const fan =
      count === 1
        ? [0]
        : count === 2
          ? [-0.24, 0.24]
          : count === 3
            ? [-0.32, 0, 0.32]
            : count === 4
              ? [-0.42, -0.14, 0.14, 0.42]
              : [-0.48, -0.24, 0, 0.24, 0.48];
    for (const offset of fan) {
      const a = angle + offset;
      result.push({
        id: allocId(),
        owner,
        weapon: slot.type,
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius,
        damage,
        pierce,
        age: 0,
        maxAge: slot.type === 'crimson_hive' || slot.type === 'leviathan_torpedo' ? 2.2 : 1.85,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: a,
        hitIds: [],
        explosiveRadius:
          slot.type === 'nova_homing'
            ? 76
            : slot.type === 'crimson_hive'
              ? 72
              : slot.type === 'leviathan_torpedo'
                ? 96
                : undefined,
        chainLightning: slot.type === 'crimson_hive' || slot.type === 'void_seeker',
        customColor:
          slot.type === 'crimson_hive'
            ? '#e879f9'
            : slot.type === 'void_seeker'
              ? '#c084fc'
              : slot.type === 'leviathan_torpedo'
                ? '#0ea5e9'
                : undefined,
      });
    }
    return finalize(result);
  }

  if (slot.type === 'fire') {
    const phases = count === 1 ? [0] : [0, Math.PI];
    for (const p of phases) {
      result.push({
        id: allocId(),
        owner,
        weapon: 'fire',
        level: slot.level,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
        damage,
        pierce,
        age: p === 0 ? 0 : 0.001,
        maxAge: 1.45,
        baseX: muzzleX,
        baseY: muzzleY,
        angle: angle + (p === 0 ? 0 : 0.0001),
        hitIds: p === 0 ? [] : [-999],
      });
    }
    return finalize(result);
  }

  // Rifle, Machine Gun, Laser, Prism Laser, Storm Vulcan, Plasma Rail, Magma Gatling, Phantom Railgun, Aegis Star Cannon
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  const spacing =
    slot.type === 'laser' ||
    slot.type === 'prism_laser' ||
    slot.type === 'plasma_rail' ||
    slot.type === 'phantom_railgun' ||
    slot.type === 'aegis_star_cannon'
      ? 12
      : 7;
  const half = (count - 1) / 2;

  for (let i = 0; i < count; i++) {
    const offset = (i - half) * spacing;
    const slightFan =
      (slot.type === 'rifle' ||
        slot.type === 'prism_laser' ||
        slot.type === 'plasma_rail' ||
        slot.type === 'aegis_star_cannon') &&
      count === 3
        ? (i - 1) * 0.06
        : slot.type === 'magma_gatling'
          ? (i - half) * 0.045
          : 0;
    const a = angle + slightFan;
    result.push({
      id: allocId(),
      owner,
      weapon: slot.type,
      level: slot.level,
      x: muzzleX + perpX * offset,
      y: muzzleY + perpY * offset,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius,
      damage,
      pierce,
      age: 0,
      maxAge:
        slot.type === 'laser' ||
        slot.type === 'prism_laser' ||
        slot.type === 'plasma_rail' ||
        slot.type === 'phantom_railgun' ||
        slot.type === 'aegis_star_cannon'
          ? 0.98
          : 1.25,
      baseX: muzzleX + perpX * offset,
      baseY: muzzleY + perpY * offset,
      angle: a,
      hitIds: [],
      explosiveRadius:
        slot.type === 'aegis_star_cannon'
          ? 68
          : slot.type === 'magma_gatling'
            ? 42
            : undefined,
      leavesFireZone: slot.type === 'magma_gatling' && slot.level >= 2,
      chainLightning:
        slot.type === 'storm_vulcan' ||
        slot.type === 'phantom_railgun' ||
        slot.type === 'aegis_star_cannon',
      customColor:
        slot.type === 'phantom_railgun'
          ? '#818cf8'
          : slot.type === 'plasma_rail'
            ? '#10b981'
            : slot.type === 'magma_gatling'
              ? '#fb7185'
              : slot.type === 'aegis_star_cannon'
                ? '#6366f1'
                : undefined,
    });
  }

  return finalize(result);
}
