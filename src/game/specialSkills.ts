import type {
  BossKind,
  MiniBossKind,
  PlayerState,
  Projectile,
  SpecialSkillCategory,
  SpecialSkillRuntime,
  SpecialSkillZone,
} from './types';

export interface SpecialSkillDef {
  id: string;
  name: string;
  category: SpecialSkillCategory;
  counterHint: string;
  accentColor: string;
  telegraphDuration: number;
  activeDuration: number;
  cooldown: number;
  pattern:
    | 'pillars_gap'
    | 'reflect_mirror'
    | 'reflect_tri'
    | 'reflect_homing'
    | 'reflect_shock'
    | 'restrict_gravity'
    | 'restrict_emp'
    | 'restrict_abyss'
    | 'beam_cross'
    | 'beam_sweep'
    | 'beam_imperial'
    | 'beam_fan'
    | 'beam_wheel'
    | 'siphon_tether'
    | 'debuff_jam'
    | 'debuff_frost'
    | 'debuff_burn'
    | 'debuff_ink'
    | 'hit_heal_water'
    | 'hit_heal_flesh'
    | 'hit_heal_quantum'
    | 'hit_heal_shell'
    | 'cursed_crates'
    | 'cursed_spores'
    | 'cursed_hack'
    | 'danmaku_blizzard'
    | 'danmaku_star'
    | 'danmaku_slag'
    | 'homing_spores'
    | 'homing_torpedo'
    | 'homing_icicle'
    | 'homing_missiles';
}

// === 10 STAGE BOSSES × 3 UNIQUE SPECIAL SKILLS = 30 DISTINCT BOSS SPECIALS ===
export const BOSS_SPECIAL_SKILLS: Record<BossKind, [SpecialSkillDef, SpecialSkillDef, SpecialSkillDef]> = {
  gorgon_wall: [
    {
      id: 'gw_carpet_pillars',
      name: '铁幕天火轰炸',
      category: 'aoe_zone',
      counterHint: '站位空隙躲避',
      accentColor: '#f97316',
      telegraphDuration: 0.9,
      activeDuration: 2.6,
      cooldown: 9.5,
      pattern: 'pillars_gap',
    },
    {
      id: 'gw_iron_reflect',
      name: '重装镜面反甲',
      category: 'reflect',
      counterHint: '停火或闪避反弹',
      accentColor: '#fbbf24',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 10.5,
      pattern: 'reflect_mirror',
    },
    {
      id: 'gw_grav_shackle',
      name: '重力封锁力场',
      category: 'restrict',
      counterHint: '逃离红圈防禁跃',
      accentColor: '#ef4444',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 10.0,
      pattern: 'restrict_gravity',
    },
  ],
  shadow_core: [
    {
      id: 'sc_phantom_cross',
      name: '幻影十字光栅',
      category: 'danmaku_beam',
      counterHint: '随光束跳跃翻滚',
      accentColor: '#a855f7',
      telegraphDuration: 0.9,
      activeDuration: 3.1,
      cooldown: 9.5,
      pattern: 'beam_cross',
    },
    {
      id: 'sc_soul_siphon',
      name: '幽能虹吸锁链',
      category: 'life_drain',
      counterHint: '疾跑拉远扯断链',
      accentColor: '#e879f9',
      telegraphDuration: 0.85,
      activeDuration: 3.0,
      cooldown: 10.5,
      pattern: 'siphon_tether',
    },
    {
      id: 'sc_jam_pulse',
      name: '神经干扰脉冲环',
      category: 'debuff',
      counterHint: '跳跃翻滚穿光环',
      accentColor: '#c084fc',
      telegraphDuration: 0.8,
      activeDuration: 2.6,
      cooldown: 9.8,
      pattern: 'debuff_jam',
    },
  ],
  waterfall_behemoth: [
    {
      id: 'wb_tidal_columns',
      name: '怒涛冲天水柱',
      category: 'aoe_zone',
      counterHint: '走位至安全间隙',
      accentColor: '#06b6d4',
      telegraphDuration: 0.9,
      activeDuration: 2.7,
      cooldown: 9.6,
      pattern: 'pillars_gap',
    },
    {
      id: 'wb_hydro_absorb',
      name: '水幕灵盾吸伤',
      category: 'hit_heal',
      counterHint: '停火防止BOSS回血',
      accentColor: '#38bdf8',
      telegraphDuration: 0.85,
      activeDuration: 2.9,
      cooldown: 11.0,
      pattern: 'hit_heal_water',
    },
    {
      id: 'wb_cursed_crates',
      name: '伪装毒雷空投',
      category: 'item_corrupt',
      counterHint: '切勿触碰红光诱饵',
      accentColor: '#22d3ee',
      telegraphDuration: 0.8,
      activeDuration: 3.2,
      cooldown: 10.2,
      pattern: 'cursed_crates',
    },
  ],
  snow_crawler: [
    {
      id: 'sn_cryo_blizzard',
      name: '绝对零度冰风暴',
      category: 'danmaku_beam',
      counterHint: '穿梭弹幕安全缺口',
      accentColor: '#67e8f9',
      telegraphDuration: 0.88,
      activeDuration: 2.9,
      cooldown: 9.6,
      pattern: 'danmaku_blizzard',
    },
    {
      id: 'sn_frost_shackle',
      name: '寒霜迟滞波动',
      category: 'debuff',
      counterHint: '起跳或翻滚避冰环',
      accentColor: '#38bdf8',
      telegraphDuration: 0.82,
      activeDuration: 2.6,
      cooldown: 9.8,
      pattern: 'debuff_frost',
    },
    {
      id: 'sn_ice_mirror',
      name: '玄冰折射镜壁',
      category: 'reflect',
      counterHint: '停火或躲避折射棱',
      accentColor: '#bae6fd',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 10.5,
      pattern: 'reflect_tri',
    },
  ],
  titan_mech: [
    {
      id: 'tm_orbital_sweep',
      name: '天基扫荡激光',
      category: 'danmaku_beam',
      counterHint: '二段跳/翻滚越过光束',
      accentColor: '#f59e0b',
      telegraphDuration: 0.92,
      activeDuration: 3.0,
      cooldown: 9.5,
      pattern: 'beam_sweep',
    },
    {
      id: 'tm_reactor_leech',
      name: '聚变汲能锁链',
      category: 'life_drain',
      counterHint: '拉远距离扯断吸能链',
      accentColor: '#fb923c',
      telegraphDuration: 0.85,
      activeDuration: 3.0,
      cooldown: 10.5,
      pattern: 'siphon_tether',
    },
    {
      id: 'tm_emp_seal',
      name: '战术封禁力场',
      category: 'restrict',
      counterHint: '撤离电磁圈防封道具',
      accentColor: '#60a5fa',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 10.0,
      pattern: 'restrict_emp',
    },
  ],
  alien_heart: [
    {
      id: 'ah_blood_regen',
      name: '血肉噬伤再生',
      category: 'hit_heal',
      counterHint: '停火避免触发再生',
      accentColor: '#f43f5e',
      telegraphDuration: 0.85,
      activeDuration: 2.9,
      cooldown: 11.0,
      pattern: 'hit_heal_flesh',
    },
    {
      id: 'ah_homing_spores',
      name: '追魂毒孢群',
      category: 'homing',
      counterHint: '绕圈牵引并翻滚躲避',
      accentColor: '#a3e635',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 9.8,
      pattern: 'homing_spores',
    },
    {
      id: 'ah_acid_decoy',
      name: '腐化伪装补给',
      category: 'item_corrupt',
      counterHint: '避开绿雾伪装补给',
      accentColor: '#84cc16',
      telegraphDuration: 0.8,
      activeDuration: 3.2,
      cooldown: 10.2,
      pattern: 'cursed_spores',
    },
  ],
  leviathan_sub: [
    {
      id: 'lv_sonar_torpedoes',
      name: '深渊声呐追雷',
      category: 'homing',
      counterHint: '翻滚穿雷或跳跃绕开',
      accentColor: '#0ea5e9',
      telegraphDuration: 0.88,
      activeDuration: 2.9,
      cooldown: 9.6,
      pattern: 'homing_torpedo',
    },
    {
      id: 'lv_abyss_pressure',
      name: '万米深海重压',
      category: 'restrict',
      counterHint: '迅速移出蓝圈重压区',
      accentColor: '#0284c7',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 10.0,
      pattern: 'restrict_abyss',
    },
    {
      id: 'lv_titanium_reflect',
      name: '深海钛壳反震',
      category: 'reflect',
      counterHint: '停火防止反震冲击',
      accentColor: '#38bdf8',
      telegraphDuration: 0.85,
      activeDuration: 2.8,
      cooldown: 10.6,
      pattern: 'reflect_shock',
    },
  ],
  magma_wyrm: [
    {
      id: 'mw_volcano_eruption',
      name: '地心熔岩柱阵',
      category: 'aoe_zone',
      counterHint: '闪入火柱安全间隙',
      accentColor: '#ea580c',
      telegraphDuration: 0.9,
      activeDuration: 2.7,
      cooldown: 9.4,
      pattern: 'pillars_gap',
    },
    {
      id: 'mw_cinder_mark',
      name: '焚天烙印炎环',
      category: 'debuff',
      counterHint: '跳跃或翻滚避灼烧环',
      accentColor: '#fb923c',
      telegraphDuration: 0.82,
      activeDuration: 2.7,
      cooldown: 9.8,
      pattern: 'debuff_burn',
    },
    {
      id: 'mw_lava_siphon',
      name: '龙息噬血虹吸',
      category: 'life_drain',
      counterHint: '拉远扯断龙息锁链',
      accentColor: '#ef4444',
      telegraphDuration: 0.85,
      activeDuration: 3.0,
      cooldown: 10.6,
      pattern: 'siphon_tether',
    },
  ],
  orbital_dreadnought: [
    {
      id: 'od_star_curtain',
      name: '星轨几何弹幕阵',
      category: 'danmaku_beam',
      counterHint: '观察螺旋空隙穿行',
      accentColor: '#818cf8',
      telegraphDuration: 0.9,
      activeDuration: 3.0,
      cooldown: 9.6,
      pattern: 'danmaku_star',
    },
    {
      id: 'od_aegis_heal',
      name: '量子逆转护盾',
      category: 'hit_heal',
      counterHint: '停火防量子回血',
      accentColor: '#34d399',
      telegraphDuration: 0.85,
      activeDuration: 2.9,
      cooldown: 11.0,
      pattern: 'hit_heal_quantum',
    },
    {
      id: 'od_hacked_supply',
      name: '黑客诱饵补给',
      category: 'item_corrupt',
      counterHint: '避开伪装空投箱',
      accentColor: '#f43f5e',
      telegraphDuration: 0.8,
      activeDuration: 3.2,
      cooldown: 10.2,
      pattern: 'cursed_hack',
    },
  ],
  red_falcon_emperor: [
    {
      id: 'rf_imperial_beams',
      name: '终焉十字灭世光',
      category: 'danmaku_beam',
      counterHint: '贴安全扇区闪避光阵',
      accentColor: '#f43f5e',
      telegraphDuration: 0.95,
      activeDuration: 3.2,
      cooldown: 9.4,
      pattern: 'beam_imperial',
    },
    {
      id: 'rf_void_mirror',
      name: '虚空因果反伤镜',
      category: 'reflect',
      counterHint: '停火或翻滚因果箭',
      accentColor: '#d946ef',
      telegraphDuration: 0.85,
      activeDuration: 2.9,
      cooldown: 10.5,
      pattern: 'reflect_homing',
    },
    {
      id: 'rf_emperor_siphon',
      name: '帝皇虚空吞噬',
      category: 'life_drain',
      counterHint: '拉远断链并躲避追弹',
      accentColor: '#c084fc',
      telegraphDuration: 0.85,
      activeDuration: 3.1,
      cooldown: 10.6,
      pattern: 'siphon_tether',
    },
  ],
};

// === 10 MINI-BOSSES × 2 UNIQUE SPECIAL SKILLS = 20 DISTINCT MINI-BOSS SPECIALS ===
export const MINI_BOSS_SPECIAL_SKILLS: Record<MiniBossKind, [SpecialSkillDef, SpecialSkillDef]> = {
  jungle_gunship: [
    {
      id: 'mb_jg_napalm_grid',
      name: '焦土空袭光柱',
      category: 'aoe_zone',
      counterHint: '躲进空袭缝隙',
      accentColor: '#f97316',
      telegraphDuration: 0.85,
      activeDuration: 2.3,
      cooldown: 9.5,
      pattern: 'pillars_gap',
    },
    {
      id: 'mb_jg_chaff_jam',
      name: '干扰箔条震波',
      category: 'debuff',
      counterHint: '起跳避开干扰环',
      accentColor: '#fbbf24',
      telegraphDuration: 0.8,
      activeDuration: 2.3,
      cooldown: 10.0,
      pattern: 'debuff_jam',
    },
  ],
  prism_sentinel: [
    {
      id: 'mb_ps_prism_mirror',
      name: '棱镜光墙反伤',
      category: 'reflect',
      counterHint: '停火防折射反伤',
      accentColor: '#a855f7',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 10.2,
      pattern: 'reflect_tri',
    },
    {
      id: 'mb_ps_laser_fan',
      name: '折光扇扫光束',
      category: 'danmaku_beam',
      counterHint: '翻滚跃过激光',
      accentColor: '#38bdf8',
      telegraphDuration: 0.85,
      activeDuration: 2.5,
      cooldown: 9.6,
      pattern: 'beam_fan',
    },
  ],
  cataract_crab: [
    {
      id: 'mb_cc_shell_absorb',
      name: '玄甲龟息吸伤',
      category: 'hit_heal',
      counterHint: '停火防巨蟹回血',
      accentColor: '#22d3ee',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 10.6,
      pattern: 'hit_heal_shell',
    },
    {
      id: 'mb_cc_geyser_line',
      name: '断崖激流喷泉',
      category: 'aoe_zone',
      counterHint: '闪入水柱间隙',
      accentColor: '#06b6d4',
      telegraphDuration: 0.85,
      activeDuration: 2.3,
      cooldown: 9.5,
      pattern: 'pillars_gap',
    },
  ],
  glacial_mammoth: [
    {
      id: 'mb_gm_frost_bind',
      name: '极寒冻土禁跃',
      category: 'restrict',
      counterHint: '逃离冰圈防禁跃',
      accentColor: '#67e8f9',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 10.0,
      pattern: 'restrict_gravity',
    },
    {
      id: 'mb_gm_icicle_seek',
      name: '追魂冰棱齐射',
      category: 'homing',
      counterHint: '绕圈翻滚避冰棱',
      accentColor: '#38bdf8',
      telegraphDuration: 0.8,
      activeDuration: 2.4,
      cooldown: 9.6,
      pattern: 'homing_icicle',
    },
  ],
  forge_warden: [
    {
      id: 'mb_fw_furnace_siphon',
      name: '熔炉吸热锁链',
      category: 'life_drain',
      counterHint: '拉远扯断吸热链',
      accentColor: '#fb923c',
      telegraphDuration: 0.82,
      activeDuration: 2.6,
      cooldown: 10.4,
      pattern: 'siphon_tether',
    },
    {
      id: 'mb_fw_slag_curtain',
      name: '铁水风暴弹幕',
      category: 'danmaku_beam',
      counterHint: '走位钻弹幕缺口',
      accentColor: '#ea580c',
      telegraphDuration: 0.84,
      activeDuration: 2.5,
      cooldown: 9.6,
      pattern: 'danmaku_slag',
    },
  ],
  xeno_ravager: [
    {
      id: 'mb_xr_blood_feast',
      name: '嗜血甲壳愈合',
      category: 'hit_heal',
      counterHint: '停火防异形回血',
      accentColor: '#f43f5e',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 10.6,
      pattern: 'hit_heal_flesh',
    },
    {
      id: 'mb_xr_spore_bait',
      name: '异形伪装毒囊',
      category: 'item_corrupt',
      counterHint: '勿触毒囊陷阱',
      accentColor: '#84cc16',
      telegraphDuration: 0.78,
      activeDuration: 2.8,
      cooldown: 10.0,
      pattern: 'cursed_spores',
    },
  ],
  abyssal_kraken: [
    {
      id: 'mb_ak_ink_debuff',
      name: '深渊墨雾干扰环',
      category: 'debuff',
      counterHint: '起跳避开墨雾环',
      accentColor: '#6366f1',
      telegraphDuration: 0.82,
      activeDuration: 2.4,
      cooldown: 9.8,
      pattern: 'debuff_ink',
    },
    {
      id: 'mb_ak_vortex_seek',
      name: '触手水雷追踪群',
      category: 'homing',
      counterHint: '走位牵引避水雷',
      accentColor: '#0ea5e9',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 9.8,
      pattern: 'homing_torpedo',
    },
  ],
  obsidian_knight: [
    {
      id: 'mb_ok_aegis_reflect',
      name: '黑曜剑盾反斩',
      category: 'reflect',
      counterHint: '停火或翻滚剑气',
      accentColor: '#fb7185',
      telegraphDuration: 0.82,
      activeDuration: 2.6,
      cooldown: 10.2,
      pattern: 'reflect_mirror',
    },
    {
      id: 'mb_ok_grav_seal',
      name: '骑士威压禁锢场',
      category: 'restrict',
      counterHint: '撤出红光威压场',
      accentColor: '#f97316',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 10.0,
      pattern: 'restrict_emp',
    },
  ],
  orbital_interceptor: [
    {
      id: 'mb_oi_lock_missiles',
      name: '星轨锁敌导弹阵',
      category: 'homing',
      counterHint: '翻滚甩脱追弹',
      accentColor: '#60a5fa',
      telegraphDuration: 0.82,
      activeDuration: 2.5,
      cooldown: 9.6,
      pattern: 'homing_missiles',
    },
    {
      id: 'mb_oi_fake_crate',
      name: '电磁诱饵陷阱球',
      category: 'item_corrupt',
      counterHint: '切勿触碰红框箱',
      accentColor: '#f43f5e',
      telegraphDuration: 0.78,
      activeDuration: 2.8,
      cooldown: 10.2,
      pattern: 'cursed_hack',
    },
  ],
  void_arbiter: [
    {
      id: 'mb_va_void_siphon',
      name: '虚空虹吸神链',
      category: 'life_drain',
      counterHint: '拉远扯断虚空链',
      accentColor: '#c084fc',
      telegraphDuration: 0.82,
      activeDuration: 2.6,
      cooldown: 10.4,
      pattern: 'siphon_tether',
    },
    {
      id: 'mb_va_judgment_beams',
      name: '虚空裁决光轮',
      category: 'danmaku_beam',
      counterHint: '贴安全缝隙旋转走位',
      accentColor: '#e879f9',
      telegraphDuration: 0.86,
      activeDuration: 2.6,
      cooldown: 9.6,
      pattern: 'beam_wheel',
    },
  ],
};

export function findSpecialSkillDef(id: string): SpecialSkillDef | undefined {
  for (const list of Object.values(BOSS_SPECIAL_SKILLS)) {
    const found = list.find((s) => s.id === id);
    if (found) return found;
  }
  for (const list of Object.values(MINI_BOSS_SPECIAL_SKILLS)) {
    const found = list.find((s) => s.id === id);
    if (found) return found;
  }
  return undefined;
}

export function isSpecialSkillInvulnerable(
  skill: SpecialSkillRuntime | null | undefined
): boolean {
  return Boolean(skill && (skill.phase === 'telegraph' || skill.phase === 'active'));
}

export function createSpecialSkillRuntime(
  def: SpecialSkillDef,
  sourceKind: 'boss' | 'miniboss',
  anchorX: number,
  anchorY: number,
  targetX: number,
  targetY: number,
  maxHp: number,
  sourceId?: number
): SpecialSkillRuntime {
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    counterHint: def.counterHint,
    accentColor: def.accentColor,
    phase: 'telegraph',
    timer: def.telegraphDuration,
    duration: def.telegraphDuration,
    tickTimer: 0.08,
    pulseCount: 0,
    healCapLeft: def.category === 'hit_heal' ? Math.max(80, Math.round(maxHp * 0.14)) : undefined,
    reflectCooldown: 0,
    anchorX,
    anchorY,
    targetX,
    targetY,
    sourceKind,
    sourceId,
  };
}

export interface SpecialSkillExecutionContext {
  dt: number;
  cameraX: number;
  viewWidth: number;
  alivePlayers: PlayerState[];
  target: PlayerState | null;
  allocId: () => number;
  pushProjectile: (p: Projectile) => void;
  pushZone: (z: SpecialSkillZone) => void;
  spawnShockwave: (x: number, y: number, radius: number, color: string, duration: number) => void;
  addShake: (amount: number) => void;
  healOwner: (amount: number) => void;
  damagePlayer: (p: PlayerState, amount: number, fromPit: boolean) => void;
  triggerPerfectDodge: (p: PlayerState, x: number, y: number) => void;
}

function makeSkillProj(
  allocId: () => number,
  weapon: Projectile['weapon'],
  x: number,
  y: number,
  angle: number,
  speed: number,
  radius: number,
  damage: number,
  color: string,
  maxAge = 2.8,
  parryable = true
): Projectile {
  return {
    id: allocId(),
    owner: 'enemy',
    weapon,
    level: 2,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    damage,
    pierce: 1,
    age: 0,
    maxAge,
    baseX: x,
    baseY: y,
    angle,
    hitIds: [],
    parryable,
    customColor: color,
  };
}

/**
 * Advances an active Boss or Mini-Boss Special Skill (telegraph -> active -> done).
 * Returns true if the skill finished this frame and should be cleared.
 */
export function stepSpecialSkillRuntime(
  skill: SpecialSkillRuntime,
  ownerX: number,
  ownerY: number,
  ctx: SpecialSkillExecutionContext
): boolean {
  const def = findSpecialSkillDef(skill.id);
  if (!def) return true;

  skill.anchorX = ownerX;
  skill.anchorY = ownerY;
  if (ctx.target) {
    skill.targetX = ctx.target.x + ctx.target.width / 2;
    skill.targetY = ctx.target.y + ctx.target.height / 2;
  }
  if ((skill.reflectCooldown ?? 0) > 0) {
    skill.reflectCooldown = Math.max(0, (skill.reflectCooldown ?? 0) - ctx.dt);
  }

  skill.timer -= ctx.dt;

  // === TELEGRAPH -> ACTIVE TRANSITION ===
  if (skill.phase === 'telegraph') {
    if (skill.pulseCount === 0) {
      skill.pulseCount = 1;
      spawnInitialTelegraphZones(skill, def, ctx);
    }
    if (skill.timer <= 0) {
      skill.phase = 'active';
      skill.timer = def.activeDuration;
      skill.duration = def.activeDuration;
      skill.tickTimer = 0.05;
      skill.pulseCount = 0;
      ctx.spawnShockwave(ownerX, ownerY, 118, def.accentColor, 0.34);
      ctx.addShake(0.28);
      spawnActiveInitialEffect(skill, def, ctx);
    }
    return false;
  }

  // === ACTIVE PHASE EXECUTION ===
  skill.tickTimer -= ctx.dt;
  if (skill.tickTimer <= 0) {
    skill.pulseCount++;
    emitActiveSkillPulse(skill, def, ctx);
  }

  return skill.timer <= 0;
}

function spawnInitialTelegraphZones(
  skill: SpecialSkillRuntime,
  def: SpecialSkillDef,
  ctx: SpecialSkillExecutionContext
): void {
  const isBoss = skill.sourceKind === 'boss';
  const arenaLeft = ctx.cameraX + 70;
  const arenaRight = ctx.cameraX + ctx.viewWidth - 190;
  const span = Math.max(240, arenaRight - arenaLeft);

  if (def.pattern === 'pillars_gap') {
    // 4-5 vertical warning pillars with guaranteed >= 95px safe gaps between them!
    const count = isBoss ? 4 : 3;
    const step = span / count;
    for (let i = 0; i < count; i++) {
      const px = arenaLeft + i * step + step * 0.38;
      ctx.pushZone({
        id: ctx.allocId(),
        kind: 'pillar',
        x: px,
        y: 0,
        width: 58,
        height: 600,
        radius: 29,
        color: def.accentColor,
        telegraph: true,
        active: false,
        age: 0,
        maxAge: def.telegraphDuration + def.activeDuration * 0.72,
        sourceBoss: isBoss,
        sourceEnemyId: skill.sourceId,
      });
    }
  } else if (
    def.pattern === 'restrict_gravity' ||
    def.pattern === 'restrict_emp' ||
    def.pattern === 'restrict_abyss'
  ) {
    const debuffKind =
      def.pattern === 'restrict_emp' ? 'item_seal' : 'gravity_lock';
    const zoneCount = isBoss ? 2 : 1;
    for (let i = 0; i < zoneCount; i++) {
      const zx =
        i === 0
          ? Math.max(arenaLeft + 40, Math.min(arenaRight - 40, skill.targetX))
          : arenaLeft + span * 0.35;
      ctx.pushZone({
        id: ctx.allocId(),
        kind: 'restrict_field',
        x: zx,
        y: 440,
        width: 170,
        height: 220,
        radius: 86,
        color: def.accentColor,
        label: def.pattern === 'restrict_emp' ? '封禁力场' : '重压禁跃',
        debuffKind,
        telegraph: true,
        active: false,
        age: 0,
        maxAge: def.telegraphDuration + def.activeDuration,
        sourceBoss: isBoss,
        sourceEnemyId: skill.sourceId,
      });
    }
  } else if (
    def.pattern === 'beam_cross' ||
    def.pattern === 'beam_sweep' ||
    def.pattern === 'beam_imperial' ||
    def.pattern === 'beam_fan' ||
    def.pattern === 'beam_wheel'
  ) {
    const beamCount =
      def.pattern === 'beam_imperial'
        ? 3
        : def.pattern === 'beam_cross' || def.pattern === 'beam_wheel'
          ? 2
          : 1;
    for (let i = 0; i < beamCount; i++) {
      const baseAngle =
        def.pattern === 'beam_sweep' || def.pattern === 'beam_fan'
          ? Math.PI - 0.42
          : Math.PI + (i / beamCount) * Math.PI;
      const sweepSpeed =
        def.pattern === 'beam_sweep' || def.pattern === 'beam_fan'
          ? 0.42
          : 0.65;
      ctx.pushZone({
        id: ctx.allocId(),
        kind: 'beam_sweep',
        x: skill.anchorX,
        y: skill.anchorY,
        width: 24,
        height: 780,
        radius: 14,
        angle: baseAngle,
        sweepSpeed,
        color: def.accentColor,
        telegraph: true,
        active: false,
        age: 0,
        maxAge: def.telegraphDuration + def.activeDuration,
        sourceBoss: isBoss,
        sourceEnemyId: skill.sourceId,
      });
    }
  } else if (def.pattern === 'siphon_tether') {
    ctx.pushZone({
      id: ctx.allocId(),
      kind: 'tether',
      x: skill.anchorX,
      y: skill.anchorY,
      targetX: skill.targetX,
      targetY: skill.targetY,
      width: 14,
      height: 14,
      radius: 14,
      maxRange: isBoss ? 290 : 240,
      color: def.accentColor,
      label: '拉远断链',
      telegraph: true,
      active: false,
      age: 0,
      maxAge: def.telegraphDuration + def.activeDuration,
      sourceBoss: isBoss,
      sourceEnemyId: skill.sourceId,
    });
  }
}

function spawnActiveInitialEffect(
  skill: SpecialSkillRuntime,
  def: SpecialSkillDef,
  ctx: SpecialSkillExecutionContext
): void {
  const isBoss = skill.sourceKind === 'boss';
  if (
    def.pattern === 'cursed_crates' ||
    def.pattern === 'cursed_spores' ||
    def.pattern === 'cursed_hack'
  ) {
    // Spawn 3-4 glowing decoy trap orbs spaced cleanly so the player can easily walk/jump around them!
    const count = isBoss ? 4 : 3;
    const arenaLeft = ctx.cameraX + 110;
    const step = Math.max(135, (ctx.viewWidth - 320) / count);
    for (let i = 0; i < count; i++) {
      ctx.pushZone({
        id: ctx.allocId(),
        kind: 'cursed_orb',
        x: arenaLeft + i * step + 40,
        y: 355 + (i % 2) * 75,
        width: 34,
        height: 34,
        radius: 20,
        color: def.accentColor,
        label: def.pattern === 'cursed_spores' ? '毒囊诱饵' : '伪装陷阱',
        debuffKind: def.pattern === 'cursed_hack' ? 'item_seal' : 'weapon_jam',
        telegraph: false,
        active: true,
        age: 0,
        maxAge: def.activeDuration,
        sourceBoss: isBoss,
        sourceEnemyId: skill.sourceId,
      });
    }
  }
}

function emitActiveSkillPulse(
  skill: SpecialSkillRuntime,
  def: SpecialSkillDef,
  ctx: SpecialSkillExecutionContext
): void {
  const ox = skill.anchorX;
  const oy = skill.anchorY;
  const aim = Math.atan2(skill.targetY - oy, skill.targetX - ox);
  const isBoss = skill.sourceKind === 'boss';

  switch (def.pattern) {
    case 'danmaku_blizzard':
    case 'danmaku_star':
    case 'danmaku_slag': {
      // Rhythmic patterned fan/spiral with clear readable gaps (never an unfair wall)
      const rays = def.pattern === 'danmaku_star' ? 7 : 5;
      const spread = 1.45;
      const shift = Math.sin(skill.pulseCount * 1.15) * 0.24;
      const spd = def.pattern === 'danmaku_blizzard' ? 275 : 295;
      const weapon: Projectile['weapon'] =
        def.pattern === 'danmaku_blizzard'
          ? 'enemy_cryo'
          : def.pattern === 'danmaku_slag'
            ? 'enemy_flame'
            : 'enemy_void';
      for (let i = 0; i < rays; i++) {
        // Leave a deliberate safe corridor every wave!
        if (i === (skill.pulseCount % rays)) continue;
        const a = aim - spread / 2 + (i / (rays - 1)) * spread + shift;
        ctx.pushProjectile(makeSkillProj(ctx.allocId, weapon, ox, oy, a, spd, 7.5, 1, def.accentColor, 3.0, true));
      }
      skill.tickTimer = isBoss ? 0.56 : 0.68;
      break;
    }
    case 'homing_spores':
    case 'homing_torpedo':
    case 'homing_icicle':
    case 'homing_missiles': {
      // 2 slow-turning dodgeable homing projectiles per pulse
      const count = isBoss ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.72 + (skill.pulseCount % 2 === 0 ? 0.22 : -0.22);
        const speed = def.pattern === 'homing_spores' ? 215 : 255;
        ctx.pushProjectile(
          makeSkillProj(ctx.allocId, 'boss_homing', ox, oy, aim + offset, speed, 8.5, 1, def.accentColor, 3.2, true)
        );
      }
      skill.tickTimer = isBoss ? 0.72 : 0.85;
      break;
    }
    case 'debuff_jam':
    case 'debuff_frost':
    case 'debuff_burn':
    case 'debuff_ink': {
      const debuffKind =
        def.pattern === 'debuff_frost'
          ? 'slow'
          : def.pattern === 'debuff_burn'
            ? 'burn_mark'
            : 'weapon_jam';
      ctx.pushZone({
        id: ctx.allocId(),
        kind: 'debuff_wave',
        x: ox,
        y: oy,
        width: 24,
        height: 24,
        radius: 26,
        maxRadius: isBoss ? 480 : 380,
        color: def.accentColor,
        debuffKind,
        telegraph: false,
        active: true,
        age: 0,
        maxAge: 1.35,
        sourceBoss: isBoss,
        sourceEnemyId: skill.sourceId,
      });
      skill.tickTimer = 1.15;
      break;
    }
    case 'siphon_tether': {
      // Secondary slow dodgeable dark orb during Boss siphon so player stays mobile while breaking tether
      if (isBoss && skill.pulseCount % 2 === 1) {
        ctx.pushProjectile(
          makeSkillProj(ctx.allocId, 'enemy_void', ox, oy, aim, 250, 8, 1, def.accentColor, 2.5, true)
        );
      }
      skill.tickTimer = 0.85;
      break;
    }
    case 'hit_heal_water':
    case 'hit_heal_flesh':
    case 'hit_heal_quantum':
    case 'hit_heal_shell':
    case 'reflect_mirror':
    case 'reflect_tri':
    case 'reflect_homing':
    case 'reflect_shock': {
      // Gentle rhythmic warning pulse ring around owner so player clearly reads "HOLD FIRE!"
      ctx.spawnShockwave(ox, oy, isBoss ? 98 : 66, def.accentColor, 0.34);
      skill.tickTimer = 0.78;
      break;
    }
    default: {
      skill.tickTimer = 0.7;
      break;
    }
  }
}

/**
 * Handles player hit attempts against an invulnerable Boss/Mini-Boss executing a Special Skill.
 * Always blocks damage (returns true). For `hit_heal`, heals capped HP; for `reflect`, launches
 * dodgeable counter-projectiles toward the attacker!
 */
export function handleSpecialSkillHitReaction(
  skill: SpecialSkillRuntime,
  ownerX: number,
  ownerY: number,
  attacker: PlayerState,
  damageAttempted: number,
  ctx: {
    allocId: () => number;
    pushProjectile: (p: Projectile) => void;
    spawnShockwave: (x: number, y: number, radius: number, color: string, duration: number) => void;
    healOwner: (amount: number) => void;
    emitLabel: (x: number, y: number, label: string) => void;
  }
): void {
  const def = findSpecialSkillDef(skill.id);
  if (!def || skill.phase !== 'active') {
    ctx.emitLabel(ownerX, ownerY - 28, '特殊技无敌 · 躲避!');
    return;
  }

  if (skill.category === 'hit_heal') {
    const cap = skill.healCapLeft ?? 0;
    if (cap > 0) {
      const healAmt = Math.min(cap, Math.max(12, Math.round(damageAttempted * 0.45)));
      skill.healCapLeft = Math.max(0, cap - healAmt);
      ctx.healOwner(healAmt);
      ctx.spawnShockwave(ownerX, ownerY, 64, '#34d399', 0.24);
      ctx.emitLabel(ownerX, ownerY - 32, `受击吸灵 +${healAmt}!`);
    } else {
      ctx.emitLabel(ownerX, ownerY - 28, '吸伤无敌 · 停火!');
    }
    return;
  }

  if (skill.category === 'reflect') {
    if ((skill.reflectCooldown ?? 0) <= 0) {
      skill.reflectCooldown = 0.42;
      const ax = attacker.x + attacker.width / 2;
      const ay = attacker.y + attacker.height / 2;
      const aim = Math.atan2(ay - ownerY, ax - ownerX);
      if (def.pattern === 'reflect_tri') {
        for (const off of [-0.26, 0, 0.26]) {
          ctx.pushProjectile(
            makeSkillProj(ctx.allocId, 'enemy_cryo', ownerX, ownerY, aim + off, 310, 8, 1, def.accentColor, 2.4, true)
          );
        }
      } else if (def.pattern === 'reflect_homing') {
        ctx.pushProjectile(
          makeSkillProj(ctx.allocId, 'boss_homing', ownerX, ownerY, aim, 275, 9, 1, def.accentColor, 2.6, true)
        );
      } else if (def.pattern === 'reflect_shock') {
        for (const off of [-0.18, 0.18]) {
          ctx.pushProjectile(
            makeSkillProj(ctx.allocId, 'boss_slash', ownerX, ownerY, aim + off, 330, 10, 1, def.accentColor, 2.2, true)
          );
        }
      } else {
        ctx.pushProjectile(
          makeSkillProj(ctx.allocId, 'enemy_orb', ownerX, ownerY, aim, 340, 8.5, 1, def.accentColor, 2.4, true)
        );
      }
      ctx.spawnShockwave(ownerX, ownerY, 72, def.accentColor, 0.24);
      ctx.emitLabel(ownerX, ownerY - 32, '镜面反伤 · 闪避!');
    } else {
      ctx.emitLabel(ownerX, ownerY - 28, '反伤无敌 · 停火!');
    }
    return;
  }

  ctx.emitLabel(ownerX, ownerY - 28, '特殊技无敌 · 躲避!');
}
