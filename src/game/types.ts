export type GameMode = 'solo' | 'local2p' | 'online2p';
export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type StageTheme =
  | 'jungle'
  | 'base'
  | 'waterfall'
  | 'snow'
  | 'energy'
  | 'alien'
  | 'abyss'
  | 'volcano'
  | 'orbital'
  | 'void';
export type BossKind =
  | 'gorgon_wall'
  | 'shadow_core'
  | 'waterfall_behemoth'
  | 'snow_crawler'
  | 'titan_mech'
  | 'alien_heart'
  | 'leviathan_sub'
  | 'magma_wyrm'
  | 'orbital_dreadnought'
  | 'red_falcon_emperor';

export type MiniBossKind =
  | 'jungle_gunship'
  | 'prism_sentinel'
  | 'cataract_crab'
  | 'glacial_mammoth'
  | 'forge_warden'
  | 'xeno_ravager'
  | 'abyssal_kraken'
  | 'obsidian_knight'
  | 'orbital_interceptor'
  | 'void_arbiter';

export type BaseWeaponType = 'rifle' | 'machine' | 'spread' | 'laser' | 'fire' | 'homing';
export type SynthesizedWeaponType =
  | 'inferno_spread'
  | 'prism_laser'
  | 'storm_vulcan'
  | 'nova_homing'
  | 'cryo_shatter'
  | 'plasma_rail'
  | 'magma_gatling'
  | 'void_seeker';
export type BossRangedWeaponType =
  | 'gorgon_cannon'
  | 'phantom_railgun'
  | 'frostbite_howitzer'
  | 'crimson_hive'
  | 'leviathan_torpedo'
  | 'aegis_star_cannon';
export type SuperRangedWeaponType =
  | 'chrono_prism_orb'
  | 'supernova_ricochet'
  | 'tempest_boomerang'
  | 'singularity_mortar';
export type UltimateRangedWeaponType =
  | 'omega_cataclysm'
  | 'zero_point_leviathan'
  | 'hivemind_oblivion';
export type WeaponType =
  | BaseWeaponType
  | SynthesizedWeaponType
  | BossRangedWeaponType
  | SuperRangedWeaponType
  | UltimateRangedWeaponType;

export type BossMeleeWeaponType =
  | 'abyss_reaper'
  | 'titan_breaker'
  | 'wyrm_inferno_blade'
  | 'falcon_god_scythe';
export type SuperMeleeWeaponType = 'eclipse_glaive' | 'hyperion_chainblade';
export type UltimateMeleeWeaponType = 'abyssal_dragon_blade' | 'celestial_reaper';
export type MeleeWeaponType =
  | 'vibro_blade'
  | 'plasma_katana'
  | 'war_hammer'
  | 'chainsaw'
  | 'fusion_greatsword'
  | 'twin_arc_blades'
  | 'cryo_halberd'
  | 'quantum_whip'
  | BossMeleeWeaponType
  | SuperMeleeWeaponType
  | UltimateMeleeWeaponType;

export type WeaponStatKind = 'attack' | 'speed';

export type MaterialType = 'alloy' | 'plasma' | 'xeno' | 'quantum' | 'boss_core';

export interface MaterialBag {
  alloy: number;
  plasma: number;
  xeno: number;
  quantum: number;
  boss_core: number;
}

export type RelicId =
  | 'nano_plating'
  | 'parry_capacitor'
  | 'berserk_injector'
  | 'cell_harvester'
  | 'overclock_mag'
  | 'phase_thruster'
  | 'weakpoint_lens'
  | 'vampiric_core'
  | 'frost_amp'
  | 'chain_dynamo'
  | 'boss_slayer'
  | 'aegis_reactor';

export type PermanentUpgradeId =
  | 'vitality'
  | 'firepower'
  | 'bladeMastery'
  | 'salvage'
  | 'swiftness'
  | 'critGene'
  | 'armorPlate'
  | 'tacticalGenius';

export type MobilityUpgradeId = 'jumpPower' | 'doubleJump' | 'grappleHook' | 'airThruster';

export type TacticalItemKind =
  | 'item_orbital'
  | 'item_emp'
  | 'item_cluster'
  | 'item_cryo_bomb';

export type ScrollKind = 'scroll_brutality' | 'scroll_tactics' | 'scroll_survival';

export type MeleeSlashDir = 'forward' | 'up' | 'down';

export type PickupKind =
  | WeaponType
  | MeleeWeaponType
  | TacticalItemKind
  | ScrollKind
  | 'rapid'
  | 'barrier'
  | 'upgrade_core'
  | 'cell_orb'
  | 'mat_alloy'
  | 'mat_plasma'
  | 'mat_xeno'
  | 'mat_quantum'
  | 'mat_boss_core'
  | 'medkit'
  | 'ammo_crate';

export type PlayerSlot = 1 | 2;

export type AimDir = 'R' | 'L' | 'U' | 'UR' | 'UL' | 'DR' | 'DL' | 'D';

export interface WeaponSlot {
  type: WeaponType;
  level: 1 | 2 | 3;
  xp: number;
  xpToNext: number;
  ammo: number;
  maxAmmo: number;
  isSupplyDrop?: boolean;
}

export interface RunLoadout {
  primaryWeapon: WeaponType;
  secondaryWeapon: WeaponType;
  meleeWeapon: MeleeWeaponType;
  weaponLevels: Record<WeaponType, 1 | 2 | 3>;
  meleeLevels: Record<MeleeWeaponType, 1 | 2 | 3>;
  weaponAttackMults: Record<WeaponType, number>;
  weaponSpeedMults: Record<WeaponType, number>; // cooldown multiplier (<1 is faster)
  meleeAttackMults: Record<MeleeWeaponType, number>;
  meleeSpeedMults: Record<MeleeWeaponType, number>; // kept at 1.0 (legacy compat)
  meleeWaveBonus: Record<MeleeWeaponType, number>; // +1 crescent blade wave per level (0..5)
  relics: RelicId[];
  difficultyTier: number; // 0BC .. 3BC
  runNumber: number;
  bonusMaxHp: number;
  bonusLives: number;
  rangedDamageMult: number;
  meleeDamageMult: number;
  meleeRangeBonus: number;
  salvageMult: number;
  // Expanded Genetic Enhancements
  attackSpeedMult: number; // <1 is faster (from swiftness gene)
  critChance: number; // 0..0.35 (from critGene)
  bonusInvulnDuration: number; // seconds (from armorPlate)
  respawnBarrierDuration: number; // seconds (from armorPlate max)
  abilityCooldownMult: number; // <1 is faster dodge/grapple (from tacticalGenius)
  weaknessDamageBonus: number; // extra Boss weakness mult (from tacticalGenius)
  // Mobility & Physical Upgrades
  jumpVelocityMult: number;
  moveSpeedMult: number;
  maxAirJumps: number; // 0 = single jump, 1 = double jump, 2 = triple jump
  grappleLevel: number; // 0 = locked, 1 = standard grapple, 2 = overclocked arc grapple
  airDodgeUnlocked: boolean;
  mobilitySurgeUnlocked: boolean;
  infiniteLives?: boolean;
  stageId?: StageId;
  hardMode?: boolean;
}

export interface MetaSaveData {
  runCount: number;
  clears: number;
  difficultyTier: number;
  cells: number;
  materials: MaterialBag;
  defeatedBossStages: StageId[];
  unlockedRanged: WeaponType[];
  unlockedMelee: MeleeWeaponType[];
  unlockedRelics: RelicId[];
  equippedPrimary: WeaponType;
  equippedSecondary: WeaponType;
  equippedMelee: MeleeWeaponType;
  equippedRelics: RelicId[];
  weaponLevels: Partial<Record<WeaponType, 1 | 2 | 3>>;
  meleeLevels: Partial<Record<MeleeWeaponType, 1 | 2 | 3>>;
  weaponAttackLevels: Partial<Record<WeaponType, number>>;
  weaponSpeedLevels: Partial<Record<WeaponType, number>>;
  meleeAttackLevels: Partial<Record<MeleeWeaponType, number>>;
  meleeSpeedLevels: Partial<Record<MeleeWeaponType, number>>;
  upgrades: {
    vitality: number;
    firepower: number;
    bladeMastery: number;
    salvage: number;
    swiftness: number;
    critGene: number;
    armorPlate: number;
    tacticalGenius: number;
  };
  mobility: {
    jumpPower: number;
    doubleJump: number;
    grappleHook: number;
    airThruster: number;
  };
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  jumpJustPressed: boolean;
  shoot: boolean;
  shootJustPressed: boolean;
  swapJustPressed: boolean;
  melee: boolean;
  meleeJustPressed: boolean;
  dodgeJustPressed: boolean;
  grappleJustPressed: boolean;
  useItemJustPressed: boolean;
}

export const EMPTY_INPUT: PlayerInput = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  jumpJustPressed: false,
  shoot: false,
  shootJustPressed: false,
  swapJustPressed: false,
  melee: false,
  meleeJustPressed: false,
  dodgeJustPressed: false,
  grappleJustPressed: false,
  useItemJustPressed: false,
};

export interface GrappleState {
  active: boolean;
  anchorX: number;
  anchorY: number;
  targetEnemyId: number | null;
  timer: number;
  cooldown: number;
}

export interface PlayerState {
  slot: PlayerSlot;
  name: string;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  aimDir: AimDir;
  grounded: boolean;
  prone: boolean;
  jumping: boolean;
  airJumpsLeft: number;
  doubleJumpAnimTimer: number;
  spinAngle: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dropThroughTimer: number;
  hp: number;
  maxHp: number;
  lives: number;
  score: number;
  invulnTimer: number;
  respawnTimer: number;
  dead: boolean;
  weapons: [WeaponSlot, WeaponSlot];
  activeWeaponIndex: 0 | 1;
  supplyEffects: WeaponType[];
  meleeWeapon: MeleeWeaponType;
  meleeLevel: 1 | 2 | 3;
  meleeDir: MeleeSlashDir;
  meleeCooldown: number;
  meleeActiveTimer: number;
  meleeComboStep: 0 | 1 | 2;
  meleeComboResetTimer: number;
  parryCooldown?: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDir: 1 | -1;
  perfectDodgeTimer: number;
  grapple: GrappleState;
  tacticalItem: TacticalItemKind | null;
  scrolls: {
    brutality: number;
    tactics: number;
    survival: number;
  };
  chillTimer: number;
  surgeTimer: number;
  parryCount: number;
  berserkTimer: number;
  fireCooldown: number;
  rapidTimer: number;
  barrierTimer: number;
  recoilTimer: number;
  hitFlashTimer: number;
  scaleX: number;
  scaleY: number;
  strideDistance: number;
  bandanaPhase: number;
  killStreakCount?: number;
  shotCount?: number;
  aegisRechargeTimer?: number;
  // Hard Mode melee overheat & tactical disarm / dry-fire feedback
  meleeHeat?: number;
  meleeOverheatTimer?: number;
  meleeHeatCoolDelay?: number;
  lastUsedWeaponKind?: 'ranged' | 'melee';
  disarmedSlot?: 'primary' | 'secondary' | 'melee' | null;
  disarmSourceEnemyId?: number | null;
  disarmManualSwitched?: boolean;
  dryFireFeedbackTimer?: number;
  // Charge-to-fire weapon state & avoidable Boss/Mini-Boss special skill debuffs
  weaponChargeTimer?: number;
  weaponChargeMax?: number;
  weaponCharging?: boolean;
  gravityLockTimer?: number;
  itemSealTimer?: number;
  weaponJamTimer?: number;
  burnMarkTimer?: number;
  // Single-shot & Charge miss-compensation ("专注校准") state
  focusMissStacks?: number;
  focusAmmoWhiffCount?: number;
  focusChargeBonus?: number;
}

export interface MeleeSlashArc {
  id: number;
  slot: PlayerSlot;
  weapon: MeleeWeaponType;
  level: 1 | 2 | 3;
  hasGlow: boolean;
  waveCount?: number;
  dir: MeleeSlashDir;
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  comboStep: 0 | 1 | 2;
  age: number;
  maxAge: number;
  color: string;
}

export interface OrbitalBeamVfx {
  id: number;
  x: number;
  width: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface LightningArc {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface ShockwaveRing {
  id: number;
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  age: number;
  maxAge: number;
}

export type EnemyArchetype =
  | 'runner'
  | 'sniper'
  | 'turret'
  | 'shield_trooper'
  | 'hover_drone'
  | 'berserker_mech'
  | 'mortar_bomber'
  | 'assassin_ninja'
  | 'cryo_trooper'
  | 'laser_sentinel'
  | 'bomber_jet'
  | 'jungle_stalker'
  | 'cyber_spider'
  | 'hydro_serpent'
  | 'frost_yeti'
  | 'pyro_juggernaut'
  | 'xeno_spitter'
  | 'alien_broodmother'
  | 'abyss_diver'
  | 'magma_golem'
  | 'orbital_valkyrie'
  | 'void_archon'
  | 'treasure_scout'
  | 'disarm_blade'
  | 'falcon_capsule'
  | 'wall_pod';

export interface EnemyState {
  id: number;
  archetype: EnemyArchetype;
  elite: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  aimAngle: number;
  state:
    | 'idle'
    | 'patrol'
    | 'guard'
    | 'reposition'
    | 'windup'
    | 'attack'
    | 'recover'
    | 'stunned'
    | 'ko';
  stateTimer: number;
  fireCooldown: number;
  windupTimer: number;
  stunTimer: number;
  shieldBroken: boolean;
  hitFlashTimer: number;
  koTimer: number;
  activated: boolean;
  dropPickup?: PickupKind;
  baseY: number;
  phase: number;
  // Auxiliary telemetry for laser_sentinel beam, assassin stealth, and tactical guard/recover
  beamTargetX?: number;
  beamTargetY?: number;
  stealthAlpha?: number;
  tacticTimer?: number;
  guardFlashTimer?: number;
  spawnedCount?: number;
  chillTimer?: number;
  isMiniBoss?: boolean;
  miniBossKind?: MiniBossKind;
  miniBossName?: string;
  miniBossActionIndex?: number;
  miniBossEnraged?: boolean;
  miniBossTelegraphKind?: 'slam' | 'dash' | 'barrage' | 'beam' | 'blink';
  miniBossTelegraphX?: number;
  miniBossTelegraphY?: number;
  baseX?: number;
  // Fleeing Treasure Scout & Mini-Boss stage-scaled hit-count bullet shield fields
  isTreasureScout?: boolean;
  shieldHitsLeft?: number;
  shieldHitsMax?: number;
  shieldFlashTimer?: number;
  fleeTimer?: number;
  fleeMaxTimer?: number;
  escaped?: boolean;
  // Hard Mode stage damage immunity, ammo carrier drops, and disarmer duelist AI
  damageImmunity?: 'none' | 'melee' | 'ranged';
  dropsAmmo?: boolean;
  disarmCooldown?: number;
  disarmSubState?: 'stalk' | 'evade' | 'telegraph' | 'lunge' | 'combo' | 'hunt_dash';
  disarmPriorityActive?: boolean;
  // Mini-Boss invulnerable special skills (2 unique per Mini-Boss)
  specialSkill?: SpecialSkillRuntime | null;
  specialSkillCooldown?: number;
  specialSkillIndex?: number;
}

export interface Projectile {
  id: number;
  owner: 'p1' | 'p2' | 'enemy';
  weapon:
    | WeaponType
    | 'melee_wave'
    | 'parry_bolt'
    | 'enemy_orb'
    | 'enemy_mortar'
    | 'enemy_shuriken'
    | 'enemy_cryo'
    | 'enemy_bomb'
    | 'enemy_acid'
    | 'enemy_mine'
    | 'enemy_water'
    | 'enemy_flame'
    | 'enemy_void'
    | 'boss_slash'
    | 'boss_beam'
    | 'boss_homing';
  level: 1 | 2 | 3;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierce: number;
  age: number;
  maxAge: number;
  baseX: number;
  baseY: number;
  angle: number;
  hitIds: number[];
  parryable?: boolean;
  explosiveRadius?: number;
  chainLightning?: boolean;
  leavesFireZone?: boolean;
  leavesCryoZone?: boolean;
  freezesTarget?: boolean;
  sourceMelee?: MeleeWeaponType;
  customColor?: string;
  // Advanced Super & Ultimate projectile mechanics
  bouncesLeft?: number;
  boomerang?: boolean;
  returning?: boolean;
  boomerangReturnTime?: number;
  vortexPull?: number;
  pulseTimer?: number;
  helixPhase?: number;
  helixAmp?: number;
  subSpawnTimer?: number;
  orbitalStrike?: boolean;
  shatterCount?: number;
  // Precision single-shot & Charge-to-fire miss-recovery mechanics
  chargeRatio?: number;
  missAoERadius?: number;
  missAoEDamageRatio?: number;
  proximityFuseRadius?: number;
  precisionAssistCone?: number;
  precisionTurnRate?: number;
  grazeRadius?: number;
  grazeDamageRatio?: number;
  grazedIds?: number[];
  trackFocusMiss?: boolean;
  hitBoss?: boolean;
  closestTargetDist?: number;
}

export interface HazardZone {
  id: number;
  kind: 'fire' | 'cryo';
  x: number;
  y: number;
  width: number;
  age: number;
  maxAge: number;
  tickTimer: number;
}

export type SpecialSkillCategory =
  | 'aoe_zone'
  | 'homing'
  | 'danmaku_beam'
  | 'life_drain'
  | 'hit_heal'
  | 'reflect'
  | 'debuff'
  | 'restrict'
  | 'item_corrupt';

export interface SpecialSkillRuntime {
  id: string;
  name: string;
  category: SpecialSkillCategory;
  counterHint: string;
  accentColor: string;
  phase: 'telegraph' | 'active';
  timer: number;
  duration: number;
  tickTimer: number;
  pulseCount: number;
  healCapLeft?: number;
  reflectCooldown?: number;
  anchorX: number;
  anchorY: number;
  targetX: number;
  targetY: number;
  sourceKind: 'boss' | 'miniboss';
  sourceId?: number;
}

export interface SpecialSkillZone {
  id: number;
  kind:
    | 'pillar'
    | 'ring'
    | 'beam_sweep'
    | 'tether'
    | 'debuff_wave'
    | 'restrict_field'
    | 'cursed_orb';
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  width: number;
  height: number;
  radius: number;
  maxRadius?: number;
  angle?: number;
  sweepSpeed?: number;
  maxRange?: number;
  tickTimer?: number;
  color: string;
  label?: string;
  debuffKind?: 'slow' | 'gravity_lock' | 'item_seal' | 'weapon_jam' | 'burn_mark';
  telegraph: boolean;
  active: boolean;
  age: number;
  maxAge: number;
  sourceBoss?: boolean;
  sourceEnemyId?: number;
  broken?: boolean;
}

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  value?: number;
  collected: boolean;
}

export type PlatformStyle =
  | 'jungle_earth'
  | 'steel_deck'
  | 'bridge_anchor'
  | 'fortress_floor'
  | 'cliff_rock'
  | 'base_metal'
  | 'waterfall_rock'
  | 'snow_ice'
  | 'energy_grate'
  | 'alien_bio'
  | 'abyss_hull'
  | 'volcano_basalt'
  | 'orbital_deck'
  | 'void_monolith';

export type PlatformSurface =
  | 'normal'
  | 'ice'
  | 'conveyor_left'
  | 'conveyor_right'
  | 'bounce'
  | 'crumble'
  | 'updraft'
  | 'speed_pad'
  | 'hazard_deck'
  | 'low_gravity'
  | 'phase_deck';

export interface Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style: PlatformStyle;
  oneWay: boolean;
  solidWaterBelow?: boolean;
  surface?: PlatformSurface;
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  baseX?: number;
  baseY?: number;
  prevX?: number;
  prevY?: number;
  // Interactive surface runtime state (crumble / phase_deck / hazard_deck)
  crumbleState?: 'intact' | 'shaking' | 'collapsed';
  crumbleTimer?: number;
  phasePeriod?: number;
  phaseOffset?: number;
  phaseSolid?: boolean;
  phaseWarning?: boolean;
  hazardActive?: boolean;
  hazardWarning?: boolean;
}

export interface StageVentHazard {
  id: string;
  kind: 'flame_jet' | 'laser_gate' | 'acid_geyser' | 'ice_spike';
  x: number;
  y: number;
  width: number;
  height: number;
  period: number;
  activeDuration: number;
  phaseOffset: number;
  active: boolean;
  telegraph: boolean;
}

export interface BridgeSegment {
  id: string;
  bridgeIndex: number;
  segmentIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  state: 'intact' | 'warning' | 'destroyed';
  timer: number;
}

export interface BossTurret {
  id: string;
  offsetX: number;
  offsetY: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  windupTimer: number;
  aimAngle: number;
  hitFlashTimer: number;
  destroyed: boolean;
}

export interface BossLaserState {
  state: 'idle' | 'telegraph' | 'firing';
  timer: number;
  y: number;
  sweepDir: 1 | -1;
}

export type BossAppendageKind =
  | 'piston_fist'
  | 'magnetic_claw'
  | 'hydro_tentacle'
  | 'plow_thruster'
  | 'mech_limb'
  | 'bio_tendril'
  | 'hydro_vortex'
  | 'dragon_tail'
  | 'wing_thruster'
  | 'scythe_arm';

export interface BossAppendage {
  id: string;
  kind: BossAppendageKind;
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  elbowX?: number;
  elbowY?: number;
  angle: number;
  radius: number;
  phase: 'idle' | 'telegraph' | 'active' | 'recover';
  progress: number;
  parryable?: boolean;
  pogoable?: boolean;
  staggerTimer?: number;
  forceVx?: number;
  forceVy?: number;
  forceRadius?: number;
  color: string;
  label?: string;
}

export interface BossState {
  kind: BossKind;
  name: string;
  subtitle: string;
  active: boolean;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  coreOffsetX: number;
  coreOffsetY: number;
  coreHp: number;
  coreMaxHp: number;
  phase: 1 | 2 | 3;
  turrets: BossTurret[];
  coreFireTimer: number;
  coreWindupTimer: number;
  coreHitFlashTimer: number;
  laser: BossLaserState;
  spiralTimer: number;
  spiralAngle: number;
  armorState: 'open' | 'shielded' | 'vulnerable';
  armorTimer: number;
  shieldHitsLeft?: number;
  shieldHitsMax?: number;
  shieldFlashTimer?: number;
  repulseState: 'idle' | 'windup' | 'burst';
  repulseTimer: number;
  moveTimer: number;
  animPhase: number;
  actionState: string;
  actionTimer: number;
  actionCooldown: number;
  actionTargetX?: number;
  actionTargetY?: number;
  recoil: number;
  gateOpen: number;
  afterimageX?: number;
  afterimageY?: number;
  afterimageAlpha?: number;
  segments?: Array<{ x: number; y: number }>;
  appendages?: BossAppendage[];
  thrusterIntensity?: number;
  facing?: -1 | 1;
  dashTrail?: Array<{ x: number; y: number; alpha: number }>;
  defeated: boolean;
  explosionTimer: number;
  hardMode?: boolean;
  weaknessImmune?: boolean;
  // Boss invulnerable special skills (3 unique per Stage Boss)
  specialSkill?: SpecialSkillRuntime | null;
  specialSkillCooldown?: number;
  specialSkillIndex?: number;
}

export interface Checkpoint {
  id: string;
  index: number;
  x: number;
  y: number;
  label: string;
  activated: boolean;
}

export type GameEventType =
  | 'shoot'
  | 'melee_slash'
  | 'parry'
  | 'pogo_bounce'
  | 'dodge'
  | 'perfect_dodge'
  | 'double_jump'
  | 'grapple_fire'
  | 'grapple_latch'
  | 'tactical_item'
  | 'scroll_pickup'
  | 'shield_shatter'
  | 'hit'
  | 'shield_deflect'
  | 'enemy_ko'
  | 'explosion'
  | 'bridge_warn'
  | 'bridge_boom'
  | 'checkpoint'
  | 'pickup'
  | 'cell_pickup'
  | 'levelup'
  | 'weapon_swap'
  | 'jump'
  | 'land'
  | 'player_hurt'
  | 'boss_wake'
  | 'boss_phase'
  | 'boss_laser'
  | 'boss_shield_break'
  | 'boss_repulse'
  | 'boss_defeat'
  | 'victory'
  | 'gameover';

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  weapon?: WeaponType;
  meleeWeapon?: MeleeWeaponType;
  level?: number;
  slot?: PlayerSlot;
  label?: string;
  heavy?: boolean;
}

export interface RunLoot {
  cells: number;
  materials: MaterialBag;
}

export interface GameSnapshot {
  tick: number;
  time: number;
  mode: GameMode;
  stageId: StageId;
  stageName: string;
  stageShortName: string;
  stageTheme: StageTheme;
  bossLockCameraX: number;
  status: 'playing' | 'victory' | 'gameover';
  zoneIndex: 1 | 2 | 3 | 4;
  zoneName: string;
  cameraX: number;
  worldWidth: number;
  hitstopTimer: number;
  shakeTrauma: number;
  difficultyTier: number;
  runNumber: number;
  players: [PlayerState, PlayerState];
  enemies: EnemyState[];
  projectiles: Projectile[];
  slashes: MeleeSlashArc[];
  lightningArcs: LightningArc[];
  shockwaves: ShockwaveRing[];
  orbitalBeams: OrbitalBeamVfx[];
  hazards: HazardZone[];
  vents: StageVentHazard[];
  checkpoints: Checkpoint[];
  activeCheckpointIndex: number;
  pickups: PickupEntity[];
  bridges: BridgeSegment[];
  boss: BossState;
  events: GameEvent[];
  totalKills: number;
  runLoot: RunLoot;
  infiniteLives: boolean;
  usedInfiniteLives: boolean;
  hardMode?: boolean;
  specialSkillZones?: SpecialSkillZone[];
}
