import {
  fireBossTurretVolley,
  getPhase3GuardArchetype,
  stepBossUniqueBehavior,
  type BossBehaviorContext,
} from './bossBehaviors';
import { buildRunLoadout, createDefaultMetaSave } from './metaProgression';
import { stepMiniBossBehavior } from './miniBossBehaviors';
import { MINI_BOSS_SPECS, STAGE_MINI_BOSS_KIND } from './stageExtensions';
import {
  createBossFromSpec,
  getHardModeEnemyShieldHits,
  getMiniBossShieldHits,
  getStageConfig,
  getStageEnemyDifficulty,
  getStageHardModeImmunity,
  getZoneForStageX,
  isBossWeaknessWeapon,
  LOGICAL_HEIGHT,
  WATER_Y,
  type EnemySpawnSpec,
  type StageConfig,
} from './stages';
import {
  BOSS_SPECIAL_SKILLS,
  createSpecialSkillRuntime,
  handleSpecialSkillHitReaction,
  isSpecialSkillInvulnerable,
  MINI_BOSS_SPECIAL_SKILLS,
  stepSpecialSkillRuntime,
} from './specialSkills';
import type {
  AimDir,
  BossState,
  BridgeSegment,
  Checkpoint,
  EnemyArchetype,
  EnemyState,
  GameEvent,
  GameMode,
  GameSnapshot,
  HazardZone,
  LightningArc,
  MaterialType,
  MeleeSlashArc,
  MeleeSlashDir,
  MeleeWeaponType,
  MiniBossKind,
  OrbitalBeamVfx,
  PickupEntity,
  PickupKind,
  Platform,
  PlayerInput,
  PlayerSlot,
  PlayerState,
  Projectile,
  RelicId,
  RunLoadout,
  RunLoot,
  ShockwaveRing,
  SpecialSkillZone,
  StageId,
  StageVentHazard,
  WeaponType,
} from './types';
import { EMPTY_INPUT } from './types';
import {
  applyWeaponPickup,
  createWeaponSlot,
  getAimVector,
  isScrollPickup,
  isTacticalItemPickup,
  MELEE_WEAPON_DEFS,
  refillOneWeaponAmmo,
  spawnWeaponProjectiles,
  TACTICAL_ITEM_DEFS,
  WEAPON_DEFS,
} from './weapons';

const GRAVITY = 1680;
const PLAYER_SPEED = 288;
const JUMP_VELOCITY = -740;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.12;
const DROP_THROUGH_TIME = 0.22;
const DODGE_DURATION = 0.22;
const DODGE_SPEED = 565;
const GRAPPLE_PULL_SPEED = 1080;
const PLAYER_WIDTH = 34;
const PLAYER_HEIGHT = 56;
const PLAYER_PRONE_HEIGHT = 28;
const MAX_CONCURRENT_ATTACKERS = 9;

export class GameSimulation {
  public mode: GameMode;
  public loadout: RunLoadout;
  public stage: StageConfig;
  public stageId: StageId;
  public worldWidth: number;
  public bossLockCameraX: number;
  public tick = 0;
  public time = 0;
  public status: 'playing' | 'victory' | 'gameover' = 'playing';
  public cameraX = 0;
  public viewWidth = 1280;
  public hitstopTimer = 0;
  public shakeTrauma = 0;
  public platforms: Platform[];
  public bridges: BridgeSegment[];
  public checkpoints: Checkpoint[];
  public activeCheckpointIndex = 0;
  public vents: StageVentHazard[];
  public players: [PlayerState, PlayerState];
  public enemies: EnemyState[] = [];
  public projectiles: Projectile[] = [];
  public slashes: MeleeSlashArc[] = [];
  public lightningArcs: LightningArc[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public orbitalBeams: OrbitalBeamVfx[] = [];
  public hazards: HazardZone[] = [];
  public specialSkillZones: SpecialSkillZone[] = [];
  public pickups: PickupEntity[] = [];
  public boss: BossState;
  public totalKills = 0;
  public runLoot: RunLoot = {
    cells: 0,
    materials: { alloy: 0, plasma: 0, xeno: 0, quantum: 0, boss_core: 0 },
  };
  public infiniteLives = false;
  public usedInfiniteLives = false;
  public hardMode = false;

  private startingLives = 2;
  private lastZoneIndex: 1 | 2 | 3 | 4 = 1;
  private nextId = 1;
  private pendingEvents: GameEvent[] = [];
  private prevJumpHeld: [boolean, boolean] = [false, false];
  private bossSupportSpawnTimer = 0;
  private bossAmmoDropTimer = 4.2;
  private bossGuardSpawned = false;
  private bossWeaknessCalloutCooldown = 0;
  private enemyBuildSerial = 0;
  private walkableSurfacesCache: Array<{
    x: number;
    y: number;
    width: number;
    oneWay: boolean;
    surface?: Platform['surface'];
    prevY?: number;
  }> = [];
  private walkableSurfacesTick = -1;
  private renderViewCache: GameSnapshot | null = null;

  constructor(
    mode: GameMode = 'solo',
    p1Name = '比尔 P1',
    p2Name = '兰斯 P2',
    loadout?: RunLoadout
  ) {
    this.mode = mode;
    this.loadout = loadout ?? buildRunLoadout(createDefaultMetaSave());
    this.stageId = this.loadout.stageId ?? 1;
    this.stage = getStageConfig(this.stageId);
    this.worldWidth = this.stage.worldWidth;
    this.bossLockCameraX = this.stage.bossLockCameraX;
    this.infiniteLives = Boolean(this.loadout.infiniteLives);
    this.usedInfiniteLives = this.infiniteLives;
    this.hardMode = Boolean(this.loadout.hardMode);
    this.startingLives = 2 + this.loadout.bonusLives;
    this.platforms = this.stage.platforms;
    this.bridges = this.stage.bridges;
    this.checkpoints = (this.stage.checkpoints ?? []).map((cp) => ({ ...cp }));
    this.activeCheckpointIndex = 0;
    this.vents = this.stage.vents;
    const isTwoPlayer = mode !== 'solo';
    this.players = [
      this.createPlayer(1, p1Name, 140, this.stage.spawnY, true),
      this.createPlayer(2, p2Name, 200, this.stage.spawnY, isTwoPlayer),
    ];
    this.boss = createBossFromSpec(
      this.stage.bossSpec,
      isTwoPlayer,
      this.loadout.difficultyTier,
      this.stageId,
      this.hardMode
    );
    this.spawnInitialEnemies();
    this.spawnInitialMapPickups();
  }

  public getBossCorePos(): { x: number; y: number } {
    return {
      x: this.boss.x + this.boss.coreOffsetX,
      y: this.boss.y + this.boss.coreOffsetY,
    };
  }

  public warpToBossArena(): void {
    this.cameraX = this.bossLockCameraX;
    const arenaStartX = this.bossLockCameraX + 160;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.active) continue;
      p.x = arenaStartX + i * 56;
      p.y = 510;
      p.vx = 0;
      p.vy = 0;
      p.invulnTimer = 0;
    }
    if (this.checkpoints.length > 0) {
      for (const cp of this.checkpoints) cp.activated = true;
      this.activeCheckpointIndex = this.checkpoints.length - 1;
    }
    this.boss.active = true;
  }

  public setInfiniteLives(enabled: boolean): void {
    this.infiniteLives = enabled;
    this.loadout.infiniteLives = enabled;
    if (enabled) {
      this.usedInfiniteLives = true;
      for (const p of this.players) {
        if (p.active && p.dead) {
          p.respawnTimer = Math.min(p.respawnTimer > 0 ? p.respawnTimer : 0.4, 0.4);
        }
      }
    }
  }

  public hasRelic(id: RelicId): boolean {
    return this.loadout.relics.includes(id);
  }

  private allocId(): number {
    return this.nextId++;
  }

  private createPlayer(
    slot: PlayerSlot,
    name: string,
    x: number,
    y: number,
    active: boolean
  ): PlayerState {
    const primaryLv = this.loadout.weaponLevels?.[this.loadout.primaryWeapon] ?? 1;
    const secondaryLv = this.loadout.weaponLevels?.[this.loadout.secondaryWeapon] ?? 1;
    const meleeLv = this.loadout.meleeLevels?.[this.loadout.meleeWeapon] ?? 1;
    const relicHp = this.hasRelic('nano_plating') ? 2 : 0;
    // Leaner roguelite base stats (3 HP, 2 Lives) -> dramatic scaling via Forge & Scrolls!
    const maxHp = 3 + this.loadout.bonusMaxHp + relicHp;
    const lives = 2 + this.loadout.bonusLives;

    return {
      slot,
      name,
      active,
      x,
      y,
      vx: 0,
      vy: 0,
      width: PLAYER_WIDTH,
      height: PLAYER_HEIGHT,
      facing: 1,
      aimDir: 'R',
      grounded: false,
      prone: false,
      jumping: false,
      airJumpsLeft: this.loadout.maxAirJumps,
      doubleJumpAnimTimer: 0,
      spinAngle: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      dropThroughTimer: 0,
      hp: maxHp,
      maxHp,
      lives,
      score: 0,
      invulnTimer: 2.0,
      respawnTimer: 0,
      dead: !active,
      weapons: [
        createWeaponSlot(this.loadout.primaryWeapon, primaryLv, false, this.hardMode),
        createWeaponSlot(this.loadout.secondaryWeapon, secondaryLv, false, this.hardMode),
      ],
      activeWeaponIndex: 0,
      supplyEffects: [],
      meleeWeapon: this.loadout.meleeWeapon,
      meleeLevel: meleeLv,
      meleeDir: 'forward',
      meleeCooldown: 0,
      meleeActiveTimer: 0,
      meleeComboStep: 0,
      meleeComboResetTimer: 0,
      parryCooldown: 0,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDir: 1,
      perfectDodgeTimer: 0,
      grapple: {
        active: false,
        anchorX: 0,
        anchorY: 0,
        targetEnemyId: null,
        timer: 0,
        cooldown: 0,
      },
      tacticalItem: null,
      scrolls: {
        brutality: 0,
        tactics: 0,
        survival: 0,
      },
      chillTimer: 0,
      surgeTimer: 0,
      parryCount: 0,
      berserkTimer: 0,
      fireCooldown: 0,
      rapidTimer: 0,
      barrierTimer: this.hasRelic('nano_plating') ? 6 : 0,
      recoilTimer: 0,
      hitFlashTimer: 0,
      scaleX: 1,
      scaleY: 1,
      strideDistance: 0,
      bandanaPhase: slot === 1 ? 0 : 1.7,
      meleeHeat: 0,
      meleeOverheatTimer: 0,
      meleeHeatCoolDelay: 0,
      lastUsedWeaponKind: 'ranged',
      disarmedSlot: null,
      disarmSourceEnemyId: null,
      disarmManualSwitched: false,
      dryFireFeedbackTimer: 0,
    };
  }

  private getSafeStagePlatforms(minX: number, maxX: number): Platform[] {
    return this.platforms
      .filter(
        (p) =>
          p.width >= 150 &&
          p.x >= minX &&
          p.x + p.width <= maxX &&
          p.y >= 180 &&
          p.y <= 610 &&
          p.surface !== 'hazard_deck' &&
          p.surface !== 'crumble'
      )
      .sort((a, b) => a.x - b.x);
  }

  private findPlatformNearestX(targetX: number, minX = 680, maxX = this.bossLockCameraX - 240): Platform | null {
    const safe = this.getSafeStagePlatforms(minX, maxX);
    if (safe.length === 0) return null;
    let best = safe[0];
    let bestDist = Math.abs(best.x + best.width * 0.5 - targetX);
    for (const p of safe) {
      const d = Math.abs(p.x + p.width * 0.5 - targetX);
      if (d < bestDist) {
        best = p;
        bestDist = d;
      }
    }
    return best;
  }

  private spawnHardModeExtraMiniBosses(minX = 0): void {
    if (!this.hardMode) return;
    const allKinds: MiniBossKind[] = [
      'jungle_gunship',
      'prism_sentinel',
      'cataract_crab',
      'glacial_mammoth',
      'forge_warden',
      'xeno_ravager',
      'abyssal_kraken',
      'obsidian_knight',
      'orbital_interceptor',
      'void_arbiter',
    ];
    const baseKind = STAGE_MINI_BOSS_KIND[this.stageId];
    const baseIdx = Math.max(0, allKinds.indexOf(baseKind));
    const kindA = allKinds[(baseIdx + 3) % allKinds.length];
    const kindB = allKinds[(baseIdx + 7) % allKinds.length];
    const targets: Array<{ frac: number; kind: MiniBossKind; prefix: string }> = [
      { frac: 0.31, kind: kindA, prefix: '先锋' },
      { frac: 0.78, kind: kindB, prefix: '镇关' },
    ];
    for (const t of targets) {
      const targetX = Math.round(this.bossLockCameraX * t.frac);
      const plat = this.findPlatformNearestX(targetX, 720, this.bossLockCameraX - 380);
      const sx = plat ? Math.round(plat.x + plat.width * 0.5) : targetX;
      if (sx < minX) continue;
      const spec = MINI_BOSS_SPECS[t.kind];
      const isAerial = t.kind === 'jungle_gunship' || t.kind === 'orbital_interceptor';
      const sy = isAerial
        ? Math.max(150, (plat ? plat.y : 420) - 180)
        : (plat ? plat.y : 520) - spec.height;
      this.enemies.push(
        this.buildEnemy(
          sx,
          sy,
          spec.flying ? 'hover_drone' : 'berserker_mech',
          spec.dropPickup,
          true,
          true,
          t.kind,
          `${t.prefix}·${spec.name}`
        )
      );
    }
  }

  private spawnDisarmBlades(minX = 0): void {
    const fracs = this.hardMode ? [0.24, 0.56, 0.84] : [0.44, 0.76];
    for (const frac of fracs) {
      const targetX = Math.round(this.bossLockCameraX * frac);
      const plat = this.findPlatformNearestX(targetX, 740, this.bossLockCameraX - 240);
      if (!plat) continue;
      const sx = Math.round(plat.x + plat.width * 0.55);
      if (sx < minX) continue;
      const sy = plat.y - 54;
      const e = this.buildEnemy(sx, sy, 'disarm_blade', undefined, this.hardMode, false);
      this.enemies.push(e);
    }
  }

  private spawnInitialEnemies(): void {
    const specs = this.stage.enemySpawns;
    for (const s of specs) {
      this.enemies.push(this.buildEnemyFromSpec(s));
    }
    this.spawnHardModeExtraMiniBosses(0);
    this.spawnDisarmBlades(0);
    this.spawnRandomTreasureScouts();
  }

  /**
   * Spawns 1–2 randomized Fleeing Treasure Scouts on safe walkable platforms in every stage (1..10).
   * Each scout carries a stage-scaled hit-count shield and must be killed before its escape countdown expires!
   */
  private spawnRandomTreasureScouts(): void {
    const candidates = this.platforms.filter(
      (p) =>
        p.width >= 150 &&
        p.x > 650 &&
        p.x + p.width < this.bossLockCameraX - 240 &&
        p.y >= 180 &&
        p.y <= 590 &&
        p.surface !== 'hazard_deck' &&
        p.surface !== 'crumble'
    );
    if (candidates.length === 0) return;

    const midX = (650 + (this.bossLockCameraX - 240)) * 0.5;
    const earlyPool = candidates.filter((p) => p.x < midX);
    const latePool = candidates.filter((p) => p.x >= midX);
    const chosenPlatforms: Platform[] = [];
    if (earlyPool.length > 0) {
      chosenPlatforms.push(earlyPool[Math.floor(Math.random() * earlyPool.length)]);
    }
    if (latePool.length > 0 && (chosenPlatforms.length === 0 || Math.random() < 0.72)) {
      chosenPlatforms.push(latePool[Math.floor(Math.random() * latePool.length)]);
    }
    if (chosenPlatforms.length === 0) {
      chosenPlatforms.push(candidates[Math.floor(Math.random() * candidates.length)]);
    }

    for (const plat of chosenPlatforms) {
      const margin = 44;
      const span = Math.max(10, plat.width - margin * 2);
      const sx = Math.round(plat.x + margin + Math.random() * span);
      const sy = plat.y - 48;
      this.enemies.push(this.buildEnemy(sx, sy, 'treasure_scout', undefined, false, false));
    }
  }

  private buildEnemyFromSpec(s: EnemySpawnSpec): EnemyState {
    return this.buildEnemy(
      s.x,
      s.y,
      s.archetype,
      s.dropPickup,
      Boolean(s.elite),
      Boolean(s.isMiniBoss),
      s.miniBossKind,
      s.miniBossName
    );
  }

  private spawnInitialMapPickups(): void {
    const mapPickups = this.stage.mapPickups;
    for (const mp of mapPickups) {
      this.pickups.push({
        id: this.allocId(),
        kind: mp.kind,
        x: mp.x,
        y: mp.y,
        vx: 0,
        vy: 0,
        age: 0,
        value: -1, // -1 marks static placed map item/scroll so it never times out!
        collected: false,
      });
    }
    // Place sparse tactical stage ammo crates (reduced frequency outside Boss Arena)
    const ammoFracs = [0.36, 0.74];
    for (const frac of ammoFracs) {
      const targetX = Math.round(this.bossLockCameraX * frac);
      const plat = this.findPlatformNearestX(targetX, 520, this.bossLockCameraX - 140);
      if (!plat) continue;
      this.pickups.push({
        id: this.allocId(),
        kind: 'ammo_crate',
        x: Math.round(plat.x + plat.width * 0.42),
        y: plat.y - 18,
        vx: 0,
        vy: 0,
        age: 0,
        value: -1,
        collected: false,
      });
    }
  }

  private buildEnemy(
    x: number,
    y: number,
    archetype: EnemyArchetype,
    dropPickup?: PickupKind,
    elite = false,
    isMiniBoss = false,
    miniBossKind?: MiniBossKind,
    miniBossName?: string
  ): EnemyState {
    const zoneIdx = getZoneForStageX(this.stage.zones, x).index;
    const stageDiff = getStageEnemyDifficulty(this.stageId);
    const zoneScale =
      (zoneIdx === 1 ? 1.0 : zoneIdx === 2 ? 1.28 : zoneIdx === 3 ? 1.54 : 1.72) * stageDiff.hpMult;
    const diffMult = 1 + this.loadout.difficultyTier * 0.45;
    const eliteMult = elite ? 1.82 : 1;
    const config: Record<
      EnemyArchetype,
      { w: number; h: number; hp: number; cd: number }
    > = {
      runner: { w: 32, h: 52, hp: 85, cd: 0.85 },
      sniper: { w: 34, h: 52, hp: 120, cd: 0.94 },
      turret: { w: 46, h: 46, hp: 230, cd: 1.04 },
      shield_trooper: { w: 42, h: 58, hp: 300, cd: 1.28 },
      hover_drone: { w: 48, h: 36, hp: 200, cd: 1.12 },
      berserker_mech: { w: 54, h: 66, hp: 480, cd: 1.18 },
      mortar_bomber: { w: 40, h: 54, hp: 195, cd: 1.55 },
      assassin_ninja: { w: 32, h: 50, hp: 235, cd: 1.12 },
      cryo_trooper: { w: 38, h: 54, hp: 270, cd: 1.24 },
      laser_sentinel: { w: 44, h: 48, hp: 310, cd: 1.72 },
      bomber_jet: { w: 76, h: 32, hp: 330, cd: 0.98 },
      jungle_stalker: { w: 34, h: 52, hp: 230, cd: 1.15 },
      cyber_spider: { w: 46, h: 34, hp: 255, cd: 1.32 },
      hydro_serpent: { w: 48, h: 48, hp: 280, cd: 1.25 },
      frost_yeti: { w: 58, h: 68, hp: 510, cd: 1.48 },
      pyro_juggernaut: { w: 50, h: 60, hp: 440, cd: 1.28 },
      xeno_spitter: { w: 44, h: 40, hp: 295, cd: 1.18 },
      alien_broodmother: { w: 62, h: 58, hp: 540, cd: 1.65 },
      abyss_diver: { w: 42, h: 50, hp: 340, cd: 1.15 },
      magma_golem: { w: 60, h: 68, hp: 620, cd: 1.42 },
      orbital_valkyrie: { w: 44, h: 52, hp: 410, cd: 1.08 },
      void_archon: { w: 48, h: 58, hp: 520, cd: 1.2 },
      treasure_scout: { w: 36, h: 48, hp: 145, cd: 99 },
      disarm_blade: { w: 36, h: 54, hp: 430, cd: 0.74 },
      falcon_capsule: { w: 48, h: 30, hp: 26, cd: 99 },
      wall_pod: { w: 44, h: 44, hp: 58, cd: 99 },
    };

    const mbSpec = isMiniBoss && miniBossKind ? MINI_BOSS_SPECS[miniBossKind] : null;
    const c = config[archetype];
    const isScout = archetype === 'treasure_scout';
    const isCombatEnemy = archetype !== 'falcon_capsule' && archetype !== 'wall_pod';
    const hardHpMult = this.hardMode && isCombatEnemy ? 5 : 1;
    const buildIdx = this.enemyBuildSerial++;

    const scoutShieldHits = isScout
      ? this.hardMode
        ? Math.round((4 + this.stageId * 2) * 1.4)
        : 4 + this.stageId * 2
      : 0;
    const mbShieldHits = mbSpec
      ? getMiniBossShieldHits(this.stageId, this.loadout.difficultyTier, this.hardMode)
      : 0;
    const regularHardShieldHits =
      this.hardMode && isCombatEnemy && !isScout && !mbSpec
        ? getHardModeEnemyShieldHits(this.stageId, elite, this.loadout.difficultyTier)
        : 0;
    const initialShieldHits = isScout
      ? scoutShieldHits
      : mbSpec
        ? mbShieldHits
        : regularHardShieldHits;

    const normalHp = mbSpec
      ? Math.round(mbSpec.baseHp * diffMult * (this.mode !== 'solo' ? 1.35 : 1))
      : isScout
        ? Math.round((130 + this.stageId * 65) * diffMult)
        : !isCombatEnemy
          ? c.hp
          : Math.round(c.hp * zoneScale * diffMult * eliteMult);
    const scaledHp = normalHp * hardHpMult;

    // Hard Mode stage damage immunity buff ('melee' or 'ranged'), preventing aerial/disarm softlocks
    let damageImmunity: 'none' | 'melee' | 'ranged' = 'none';
    if (this.hardMode && isCombatEnemy && !isScout && archetype !== 'disarm_blade') {
      const isAerial =
        archetype === 'hover_drone' ||
        archetype === 'bomber_jet' ||
        archetype === 'orbital_valkyrie' ||
        archetype === 'void_archon' ||
        archetype === 'turret' ||
        miniBossKind === 'jungle_gunship' ||
        miniBossKind === 'orbital_interceptor';
      if (isAerial) {
        damageImmunity = 'melee';
      } else {
        const stageImmunity = getStageHardModeImmunity(this.stageId);
        const opposite: 'melee' | 'ranged' = stageImmunity === 'melee' ? 'ranged' : 'melee';
        damageImmunity = !isMiniBoss && buildIdx % 3 === 2 ? opposite : stageImmunity;
      }
    }

    // Scarce ammo drops during regular stage progression (Mini-Bosses + ~1 in 20 regular enemies)
    const dropsAmmo =
      isCombatEnemy &&
      !isScout &&
      (isMiniBoss || buildIdx % 20 === 8);

    return {
      id: this.allocId(),
      archetype,
      elite: elite || isMiniBoss,
      x,
      y,
      vx: 0,
      vy: 0,
      width: mbSpec ? mbSpec.width : c.w,
      height: mbSpec ? mbSpec.height : c.h,
      hp: scaledHp,
      maxHp: scaledHp,
      facing: isScout ? 1 : -1,
      aimAngle: Math.PI,
      state: 'idle',
      stateTimer: 0,
      fireCooldown: mbSpec
        ? this.hardMode
          ? 0.68
          : 0.82
        : c.cd *
          stageDiff.cadenceMult *
          (this.hardMode ? 0.84 : 1) *
          (0.52 + ((x * 17) % 35) / 100),
      windupTimer: 0,
      stunTimer: 0,
      shieldBroken: false,
      hitFlashTimer: 0,
      koTimer: 0,
      activated: false,
      dropPickup: dropPickup ?? mbSpec?.dropPickup,
      baseX: x,
      baseY: y,
      phase: (x % 31) * 0.2,
      stealthAlpha: 1,
      tacticTimer: 0,
      guardFlashTimer: 0,
      isMiniBoss,
      miniBossKind,
      miniBossName: miniBossName ?? mbSpec?.name,
      miniBossActionIndex: 0,
      miniBossEnraged: false,
      isTreasureScout: isScout || undefined,
      shieldHitsLeft: initialShieldHits > 0 ? initialShieldHits : undefined,
      shieldHitsMax: initialShieldHits > 0 ? initialShieldHits : undefined,
      shieldFlashTimer: initialShieldHits > 0 ? 0 : undefined,
      fleeTimer: isScout ? 14.0 : undefined,
      fleeMaxTimer: isScout ? 14.0 : undefined,
      escaped: isScout ? false : undefined,
      damageImmunity,
      dropsAmmo,
      disarmCooldown: 0,
      disarmSubState: archetype === 'disarm_blade' ? 'stalk' : undefined,
    };
  }

  private isEnemyImmuneTo(e: EnemyState, kind: 'melee' | 'ranged'): boolean {
    return e.damageImmunity === kind;
  }

  private deflectImmuneHit(e: EnemyState, kind: 'melee' | 'ranged', x: number, y: number): void {
    e.guardFlashTimer = 0.22;
    this.emit({
      type: 'shield_deflect',
      x,
      y,
      label: kind === 'melee' ? '近战免疫!' : '远程免疫!',
    });
  }

  /**
   * Absorbs hits on any enemy hit-count bullet shield (Scouts, Mini-Bosses, and all Hard Mode enemies)
   * before HP takes damage. Returns true if the shield absorbed this hit (0 HP damage dealt).
   */
  private absorbEnemyHitShield(e: EnemyState, shieldDamage = 1): boolean {
    if ((e.shieldHitsLeft ?? 0) <= 0) return false;
    const ex = e.x + e.width / 2;
    const ey = e.y + e.height / 2;
    e.shieldHitsLeft = Math.max(0, (e.shieldHitsLeft ?? 0) - Math.max(1, shieldDamage));
    e.shieldFlashTimer = 0.16;
    if (e.shieldHitsLeft === 0) {
      e.shieldBroken = true;
      e.state = 'stunned';
      e.stunTimer = Math.max(e.stunTimer, e.isMiniBoss ? 0.65 : 0.48);
      this.spawnShockwave(ex, ey, e.isMiniBoss ? 112 : 62, e.isMiniBoss ? '#38bdf8' : '#fbbf24', 0.28);
      this.addShake(e.isMiniBoss ? 0.34 : 0.18);
      this.emit({
        type: 'shield_shatter',
        x: ex,
        y: ey,
        label: e.isMiniBoss ? '小BOSS护盾击破!' : '护盾击破!',
        heavy: e.isMiniBoss || e.isTreasureScout,
      });
    } else {
      this.emit({
        type: 'shield_deflect',
        x: ex,
        y: ey,
      });
    }
    return true;
  }

  /**
   * Absorbs hits on a Stage Boss's stage-scaled hit-count bullet shield before core HP takes damage.
   * Shattering the hit-count shield exposes the Boss core (`vulnerable` 1.65x punish window)!
   */
  private absorbBossHitShield(
    shooter: PlayerState,
    x: number,
    y: number,
    shieldDamage = 1
  ): boolean {
    const boss = this.boss;
    if (!boss.active || boss.defeated || (boss.shieldHitsLeft ?? 0) <= 0) return false;
    boss.shieldHitsLeft = Math.max(0, (boss.shieldHitsLeft ?? 0) - Math.max(1, shieldDamage));
    boss.shieldFlashTimer = 0.14;
    if (boss.shieldHitsLeft === 0) {
      this.breakBossShield(shooter, x, y, 'BOSS弹幕护盾击破!');
    } else {
      this.emit({
        type: 'shield_deflect',
        x,
        y,
      });
    }
    return true;
  }

  private emit(ev: GameEvent): void {
    this.pendingEvents.push(ev);
  }

  public addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  public step(rawDt: number, inputs: [PlayerInput, PlayerInput]): GameSnapshot {
    this.advanceSimulation(rawDt, inputs);
    return this.getSnapshot();
  }

  /**
   * High-frequency local frame step: advances simulation identically to `step()`
   * but returns a zero-clone render view instead of deep-cloning every entity
   * on the map at 60Hz. Use `getSnapshot()` when syncing React HUD or networking.
   */
  public stepLocal(rawDt: number, inputs: [PlayerInput, PlayerInput]): GameSnapshot {
    this.advanceSimulation(rawDt, inputs);
    return this.getRenderView();
  }

  private advanceSimulation(rawDt: number, inputs: [PlayerInput, PlayerInput]): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.pendingEvents = [];
    this.tick++;

    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);

    for (const p of this.players) {
      if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
      if (p.recoilTimer > 0) p.recoilTimer = Math.max(0, p.recoilTimer - dt);
      p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 15);
      p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 15);
    }
    for (const e of this.enemies) {
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.guardFlashTimer && e.guardFlashTimer > 0) {
        e.guardFlashTimer = Math.max(0, e.guardFlashTimer - dt);
      }
      if (e.tacticTimer && e.tacticTimer > 0) {
        e.tacticTimer = Math.max(0, e.tacticTimer - dt);
      }
    }
    if (this.boss.coreHitFlashTimer > 0) {
      this.boss.coreHitFlashTimer = Math.max(0, this.boss.coreHitFlashTimer - dt);
    }
    for (const t of this.boss.turrets) {
      if (t.hitFlashTimer > 0) t.hitFlashTimer = Math.max(0, t.hitFlashTimer - dt);
    }

    // Age visual slash arcs, lightning arcs, shockwaves, and orbital beams even during hitstop
    if (this.slashes.length > 0) {
      let expired = false;
      for (const s of this.slashes) {
        s.age += dt;
        if (s.age >= s.maxAge) expired = true;
      }
      if (expired) this.slashes = this.slashes.filter((s) => s.age < s.maxAge);
    }
    if (this.lightningArcs.length > 0) {
      let expired = false;
      for (const arc of this.lightningArcs) {
        arc.age += dt;
        if (arc.age >= arc.maxAge) expired = true;
      }
      if (expired) this.lightningArcs = this.lightningArcs.filter((a) => a.age < a.maxAge);
    }
    if (this.shockwaves.length > 0) {
      let expired = false;
      for (const sw of this.shockwaves) {
        sw.age += dt;
        if (sw.age >= sw.maxAge) expired = true;
      }
      if (expired) this.shockwaves = this.shockwaves.filter((w) => w.age < w.maxAge);
    }
    if (this.orbitalBeams.length > 0) {
      let expired = false;
      for (const ob of this.orbitalBeams) {
        ob.age += dt;
        if (ob.age >= ob.maxAge) expired = true;
      }
      if (expired) this.orbitalBeams = this.orbitalBeams.filter((ob) => ob.age < ob.maxAge);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.status !== 'playing') {
      return;
    }

    this.time += dt;

    // 0. Update Moving & Interactive Platforms (Elevators, Crumble Slabs, Phase Decks, Hazard Decks)
    this.updateMovingPlatforms(dt);
    this.walkableSurfacesTick = -1;

    // 1. Update Players
    for (let i = 0; i < 2; i++) {
      const player = this.players[i];
      if (!player.active) continue;
      this.updatePlayer(player, inputs[i] ?? EMPTY_INPUT, i as 0 | 1, dt);
    }

    // 2. Update Camera, Checkpoints & Zone progression
    this.updateCamera(dt);
    this.updateCheckpoints();

    // 3. Update Destructible Bridges
    this.updateBridges(dt);
    this.walkableSurfacesTick = -1;

    // 4. Update Enemies
    this.updateEnemies(dt);

    // 5. Update Boss (3-Phase Raid Boss)
    this.updateBoss(dt);

    // 6. Update Projectiles & Collisions
    this.updateProjectiles(dt);

    // 7. Update Burning/Cryo Hazard Zones, Boss/Mini-Boss Special Skill Zones & Stage Environmental Vents
    this.updateHazards(dt);
    this.updateSpecialSkillZones(dt);
    this.updateVents(dt);

    // 8. Update Pickups & Cell Magnet
    this.updatePickups(dt);

    // 9. Check Game Over condition
    this.checkOutcome();
  }

  private updatePlayer(
    p: PlayerState,
    input: PlayerInput,
    idx: 0 | 1,
    dt: number
  ): void {
    p.bandanaPhase += dt * (Math.abs(p.vx) > 20 ? 13 : 5);

    if (p.dead) {
      if (this.infiniteLives || p.lives > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          this.respawnPlayer(p);
        }
      }
      this.prevJumpHeld[idx] = input.jump;
      return;
    }

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.meleeCooldown > 0) p.meleeCooldown = Math.max(0, p.meleeCooldown - dt);
    if (p.meleeActiveTimer > 0) p.meleeActiveTimer = Math.max(0, p.meleeActiveTimer - dt);
    if ((p.parryCooldown ?? 0) > 0) p.parryCooldown = Math.max(0, (p.parryCooldown ?? 0) - dt);
    if (p.meleeComboResetTimer > 0) {
      p.meleeComboResetTimer = Math.max(0, p.meleeComboResetTimer - dt);
      if (p.meleeComboResetTimer === 0) p.meleeComboStep = 0;
    }
    if (p.dodgeTimer > 0) p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    if (p.perfectDodgeTimer > 0) p.perfectDodgeTimer = Math.max(0, p.perfectDodgeTimer - dt);
    if (p.doubleJumpAnimTimer > 0) p.doubleJumpAnimTimer = Math.max(0, p.doubleJumpAnimTimer - dt);
    if (p.grapple.cooldown > 0) p.grapple.cooldown = Math.max(0, p.grapple.cooldown - dt);
    if (p.chillTimer > 0) p.chillTimer = Math.max(0, p.chillTimer - dt);
    if (p.surgeTimer > 0) p.surgeTimer = Math.max(0, p.surgeTimer - dt);
    if (p.berserkTimer > 0) p.berserkTimer = Math.max(0, p.berserkTimer - dt);
    if (p.rapidTimer > 0) p.rapidTimer = Math.max(0, p.rapidTimer - dt);
    if (p.barrierTimer > 0) p.barrierTimer = Math.max(0, p.barrierTimer - dt);
    if (p.dropThroughTimer > 0) p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    if (this.bossWeaknessCalloutCooldown > 0) {
      this.bossWeaknessCalloutCooldown = Math.max(0, this.bossWeaknessCalloutCooldown - dt);
    }

    // Aegis Reactor Chip: 18s without taking damage auto-generates a 3.5s barrier!
    if (this.hasRelic('aegis_reactor') && p.barrierTimer <= 0) {
      p.aegisRechargeTimer = (p.aegisRechargeTimer ?? 0) + dt;
      if (p.aegisRechargeTimer >= 18) {
        p.aegisRechargeTimer = 0;
        p.barrierTimer = Math.max(p.barrierTimer, 3.5);
        this.spawnShockwave(p.x + p.width / 2, p.y + p.height / 2, 54, '#34d399', 0.28);
        this.emit({
          type: 'pickup',
          x: p.x + p.width / 2,
          y: p.y,
          slot: p.slot,
          label: '圣盾反应堆充能!',
        });
      }
    }

    if ((p.dryFireFeedbackTimer ?? 0) > 0) {
      p.dryFireFeedbackTimer = Math.max(0, (p.dryFireFeedbackTimer ?? 0) - dt);
    }

    // Hard Mode Melee Overheat & passive cooling
    if (this.hardMode) {
      if ((p.meleeOverheatTimer ?? 0) > 0) {
        p.meleeOverheatTimer = Math.max(0, (p.meleeOverheatTimer ?? 0) - dt);
        p.meleeHeat = Math.round(((p.meleeOverheatTimer ?? 0) / 3.2) * 100);
        if (p.meleeOverheatTimer === 0) {
          p.meleeHeat = 0;
        }
      } else if ((p.meleeHeat ?? 0) > 0) {
        if ((p.meleeHeatCoolDelay ?? 0) > 0) {
          p.meleeHeatCoolDelay = Math.max(0, (p.meleeHeatCoolDelay ?? 0) - dt);
        } else {
          p.meleeHeat = Math.max(0, (p.meleeHeat ?? 0) - 28 * dt);
        }
      }
    }

    // Avoidable Boss/Mini-Boss Special Skill debuff timers
    if ((p.gravityLockTimer ?? 0) > 0) {
      p.gravityLockTimer = Math.max(0, (p.gravityLockTimer ?? 0) - dt);
    }
    if ((p.itemSealTimer ?? 0) > 0) {
      p.itemSealTimer = Math.max(0, (p.itemSealTimer ?? 0) - dt);
    }
    if ((p.weaponJamTimer ?? 0) > 0) {
      p.weaponJamTimer = Math.max(0, (p.weaponJamTimer ?? 0) - dt);
    }
    if ((p.burnMarkTimer ?? 0) > 0) {
      const prevBurn = p.burnMarkTimer ?? 0;
      p.burnMarkTimer = Math.max(0, prevBurn - dt);
      // Cleared cleanly by dodge roll; deals 1 tick only if ignored to expiry
      if (p.burnMarkTimer === 0 && prevBurn > 0 && p.invulnTimer <= 0 && p.barrierTimer <= 0 && p.dodgeTimer <= 0) {
        this.damagePlayer(p, 1, false);
        this.spawnShockwave(p.x + p.width / 2, p.y + p.height / 2, 42, '#fb923c', 0.22);
      }
    }

    // Weapon swap (also cancels active charge & satisfies manual switch condition for lifting Disarm!)
    if (input.swapJustPressed) {
      p.activeWeaponIndex = p.activeWeaponIndex === 0 ? 1 : 0;
      p.fireCooldown = Math.min(p.fireCooldown, 0.05);
      p.weaponCharging = false;
      p.weaponChargeTimer = 0;
      if (p.disarmedSlot) {
        p.disarmManualSwitched = true;
        const sourceAlive =
          p.disarmSourceEnemyId !== null &&
          p.disarmSourceEnemyId !== undefined &&
          p.disarmSourceEnemyId > 0 &&
          this.enemies.some((e) => e.id === p.disarmSourceEnemyId && e.state !== 'ko');
        if (!sourceAlive) {
          p.disarmedSlot = null;
          p.disarmSourceEnemyId = null;
          p.disarmManualSwitched = false;
          this.spawnShockwave(p.x + p.width / 2, p.y + p.height / 2, 56, '#4ade80', 0.25);
          this.emit({
            type: 'pickup',
            x: p.x + p.width / 2,
            y: p.y,
            slot: p.slot,
            label: '缴械已解除!',
          });
        }
      }
      this.emit({
        type: 'weapon_swap',
        x: p.x + p.width / 2,
        y: p.y + p.height / 2,
        slot: p.slot,
        weapon: p.weapons[p.activeWeaponIndex].type,
      });
    }

    // Single-Use Tactical Map Weapon Gadget (Key C / V / 1)
    if (input.useItemJustPressed && p.tacticalItem) {
      if ((p.itemSealTimer ?? 0) > 0) {
        this.emit({
          type: 'shield_deflect',
          x: p.x + p.width / 2,
          y: p.y,
          slot: p.slot,
          label: '道具已封禁!',
        });
      } else {
        this.useTacticalItem(p);
      }
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0 && p.dodgeTimer <= 0 && !p.grapple.active) {
      p.facing = moveDir > 0 ? 1 : -1;
    }

    // === TACTICAL GRAPPLE HOOK (Unlocked via Energy-Cell Mobility Upgrades) ===
    if (
      input.grappleJustPressed &&
      this.loadout.grappleLevel > 0 &&
      p.grapple.cooldown <= 0 &&
      !p.grapple.active
    ) {
      this.tryFireGrapple(p, input);
    }

    const jumpEdge = input.jumpJustPressed || (input.jump && !this.prevJumpHeld[idx]);
    if (jumpEdge) {
      p.jumpBufferTimer = JUMP_BUFFER_TIME;
    }

    // Active Grapple Pull Physics
    if (p.grapple.active) {
      p.grapple.timer -= dt;
      if (p.grapple.targetEnemyId !== null) {
        const te = this.enemies.find((e) => e.id === p.grapple.targetEnemyId && e.state !== 'ko');
        if (te) {
          p.grapple.anchorX = te.x + te.width / 2;
          p.grapple.anchorY = te.y + te.height * 0.45;
        }
      }

      const cx = p.x + p.width / 2;
      const cy = p.y + p.height * 0.45;
      const dx = p.grapple.anchorX - cx;
      const dy = p.grapple.anchorY - cy;
      const dist = Math.hypot(dx, dy);

      if (jumpEdge) {
        // Cancel grapple into high-momentum acrobatic vault!
        p.grapple.active = false;
        p.vy = JUMP_VELOCITY * 0.82 * this.loadout.jumpVelocityMult;
        p.vx = Math.sign(dx || p.facing) * 310;
        p.jumping = true;
        p.jumpBufferTimer = 0;
        p.doubleJumpAnimTimer = 0.34;
        this.spawnShockwave(cx, cy, 46, '#38bdf8', 0.24);
      } else if (dist <= 38 || p.grapple.timer <= 0) {
        p.grapple.active = false;
        p.airJumpsLeft = this.loadout.maxAirJumps;
        if (p.grapple.targetEnemyId !== null) {
          const te = this.enemies.find((e) => e.id === p.grapple.targetEnemyId && e.state !== 'ko');
          if (te) {
            this.resolveGrappleEnemyImpact(p, te);
          }
          p.vy = -340;
          p.vx = -p.facing * 180;
        } else {
          // Crisp upward pop onto the grappled ledge
          p.y = Math.min(p.y, p.grapple.anchorY - p.height + 6);
          p.vy = -270;
          p.vx = Math.sign(dx || p.facing) * 190;
        }
        if (this.loadout.mobilitySurgeUnlocked) {
          p.surgeTimer = Math.max(p.surgeTimer, 2.2);
        }
      } else {
        const speed = this.loadout.grappleLevel >= 2 ? GRAPPLE_PULL_SPEED * 1.16 : GRAPPLE_PULL_SPEED;
        p.vx = (dx / dist) * speed;
        p.vy = (dy / dist) * speed;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.grounded = false;
        p.jumping = true;
        p.facing = dx >= 0 ? 1 : -1;
        this.prevJumpHeld[idx] = input.jump;
        return;
      }
    }

    // Dead Cells-style Tactical Dodge Roll (brief i-frames + burst dash + optional Air Thruster Surge!)
    if (input.dodgeJustPressed && p.dodgeCooldown <= 0 && p.dodgeTimer <= 0) {
      const canAirDodge = p.grounded || p.coyoteTimer > 0 || this.loadout.airDodgeUnlocked;
      if (canAirDodge) {
        if (p.prone) {
          p.y -= PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
          p.height = PLAYER_HEIGHT;
          p.prone = false;
        }
        p.dodgeDir = moveDir !== 0 ? (moveDir > 0 ? 1 : -1) : p.facing;
        p.facing = p.dodgeDir;
        p.dodgeTimer = DODGE_DURATION;
        const baseDodgeCd = (this.loadout.airDodgeUnlocked ? 0.54 : 0.78) * (this.loadout.abilityCooldownMult ?? 1);
        p.dodgeCooldown = this.hasRelic('phase_thruster') ? Math.min(0.34, baseDodgeCd * 0.65) : baseDodgeCd;
        p.invulnTimer = Math.max(p.invulnTimer, DODGE_DURATION + 0.06);
        p.vx = p.dodgeDir * DODGE_SPEED;
        p.vy = !p.grounded && this.loadout.airDodgeUnlocked ? Math.min(p.vy, -80) : Math.min(p.vy, 0);
        p.scaleX = 1.28;
        p.scaleY = 0.74;
        // Dodge roll cleanly extinguishes burn mark debuff & cancels weapon charge
        p.burnMarkTimer = 0;
        p.weaponCharging = false;
        p.weaponChargeTimer = 0;
        if (this.loadout.mobilitySurgeUnlocked) {
          p.surgeTimer = Math.max(p.surgeTimer, 2.2);
        }
        this.emit({ type: 'dodge', x: p.x + p.width / 2, y: p.y + p.height / 2, slot: p.slot });

        if (this.hasRelic('phase_thruster')) {
          this.applyAoEDamage(p.x + p.width / 2, p.y + p.height / 2, 95, 58, p, true, '#a855f7');
        }
      }
    }

    // Prone logic (disabled while dodging)
    const wantsProne = p.grounded && input.down && moveDir === 0 && p.dodgeTimer <= 0;
    if (wantsProne !== p.prone) {
      if (wantsProne) {
        p.y += PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
        p.height = PLAYER_PRONE_HEIGHT;
        p.prone = true;
      } else {
        p.y -= PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
        p.height = PLAYER_HEIGHT;
        p.prone = false;
      }
    }

    // Inspect active ground platform (moving elevator carry + ice + conveyor + crumble + speed_pad + hazard_deck!)
    const groundPlat = p.grounded ? this.getGroundPlatformUnder(p) : null;
    if (groundPlat && groundPlat.moveAxis) {
      const platDx = groundPlat.x - (groundPlat.prevX ?? groundPlat.x);
      const platDy = groundPlat.y - (groundPlat.prevY ?? groundPlat.y);
      p.x += platDx;
      p.y += platDy;
    }
    const groundSurface = groundPlat?.surface ?? 'normal';

    // Interactive Crumble Slab trigger when stepped on
    if (groundPlat && groundSurface === 'crumble' && groundPlat.crumbleState === 'intact') {
      groundPlat.crumbleState = 'shaking';
      groundPlat.crumbleTimer = 0.68;
    }
    // Interactive Superheated / Electrified Hazard Deck periodic pulse damage
    if (groundPlat && groundSurface === 'hazard_deck' && groundPlat.hazardActive) {
      if (p.dodgeTimer > 0) {
        this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
      } else if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
        this.damagePlayer(p, 1, false);
      }
    }

    // Horizontal velocity (with Jump/Speed physical upgrades, Berserk, Surge, Speed Pad, Cryo Chill, & Ice Physics!)
    const speedPadMult = p.grounded && groundSurface === 'speed_pad' ? 1.55 : 1;
    const speedMult =
      this.loadout.moveSpeedMult *
      speedPadMult *
      (p.berserkTimer > 0 ? 1.18 : 1) *
      (p.surgeTimer > 0 ? 1.22 : 1) *
      (p.chillTimer > 0 ? 0.6 : 1);
    if (p.dodgeTimer > 0) {
      p.vx = p.dodgeDir * DODGE_SPEED;
    } else if (p.grounded && groundSurface === 'ice') {
      // Slippery Polar Glacier Physics: glidey momentum + smooth skating deceleration!
      const targetVx = p.prone ? 0 : moveDir * PLAYER_SPEED * speedMult * 1.14;
      if (moveDir === 0 || p.prone) {
        p.vx *= Math.pow(0.24, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
      } else {
        const iceAccel = 620;
        if (p.vx < targetVx) {
          p.vx = Math.min(targetVx, p.vx + iceAccel * dt);
        } else if (p.vx > targetVx) {
          p.vx = Math.max(targetVx, p.vx - iceAccel * dt);
        }
      }
    } else {
      const targetVx = p.prone ? 0 : moveDir * PLAYER_SPEED * speedMult;
      const accel = p.grounded ? 2700 : 1850;
      if (p.vx < targetVx) {
        p.vx = Math.min(targetVx, p.vx + accel * dt);
      } else if (p.vx > targetVx) {
        p.vx = Math.max(targetVx, p.vx - accel * dt);
      }
    }

    // Conveyor belt horizontal drift while standing on foundry belts
    const conveyorDrift =
      p.grounded && p.dodgeTimer <= 0
        ? groundSurface === 'conveyor_right'
          ? 118
          : groundSurface === 'conveyor_left'
            ? -118
            : 0
        : 0;

    if (p.grounded && Math.abs(p.vx) > 10) {
      p.strideDistance += Math.abs(p.vx) * dt;
    }

    p.aimDir = this.computeAimDir(p, input, moveDir);

    // Drop through one-way platform
    if (p.jumpBufferTimer > 0 && p.grounded && input.down) {
      if (this.isStandingOnOneWay(p)) {
        p.dropThroughTimer = DROP_THROUGH_TIME;
        p.jumpBufferTimer = 0;
        p.grounded = false;
        if (p.prone) {
          p.y -= PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
          p.height = PLAYER_HEIGHT;
          p.prone = false;
        }
        p.y += 4;
        p.vy = 110;
      }
    }

    // Execute Ground Jump OR Double/Triple Air Jump! (Blocked briefly if caught inside Gravity Lock field)
    const jumpVel = JUMP_VELOCITY * this.loadout.jumpVelocityMult * (p.chillTimer > 0 ? 0.88 : 1);
    if (p.jumpBufferTimer > 0 && (p.gravityLockTimer ?? 0) > 0) {
      p.jumpBufferTimer = 0;
    } else if (p.jumpBufferTimer > 0 && (p.grounded || p.coyoteTimer > 0)) {
      if (p.prone) {
        p.y -= PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
        p.height = PLAYER_HEIGHT;
        p.prone = false;
      }
      p.vy = jumpVel;
      p.grounded = false;
      p.jumping = true;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.scaleX = 0.84;
      p.scaleY = 1.2;
      this.emit({ type: 'jump', x: p.x + p.width / 2, y: p.y + p.height, slot: p.slot });
    } else if (p.jumpBufferTimer > 0 && !p.grounded && p.coyoteTimer <= 0 && p.airJumpsLeft > 0) {
      p.airJumpsLeft--;
      p.vy = jumpVel * 0.94;
      p.jumping = true;
      p.jumpBufferTimer = 0;
      p.doubleJumpAnimTimer = 0.36;
      p.scaleX = 0.78;
      p.scaleY = 1.25;
      this.spawnShockwave(p.x + p.width / 2, p.y + p.height, 44, '#38bdf8', 0.24);
      this.emit({
        type: 'double_jump',
        x: p.x + p.width / 2,
        y: p.y + p.height,
        slot: p.slot,
      });
    }

    // Variable jump height cut
    if (!input.jump && this.prevJumpHeld[idx] && p.vy < -240) {
      p.vy *= 0.5;
    }
    this.prevJumpHeld[idx] = input.jump;

    // Check interactive field zones above Updraft Vents & Low-Gravity Decks
    let inUpdraft = false;
    let inLowGravity = groundSurface === 'low_gravity';
    const pCenterX = p.x + p.width / 2;
    const pBottomY = p.y + p.height;
    for (const plat of this.platforms) {
      if (pCenterX < plat.x || pCenterX > plat.x + plat.width) continue;
      if (plat.surface === 'updraft' && pBottomY <= plat.y + 8 && pBottomY >= plat.y - 230) {
        inUpdraft = true;
      } else if (plat.surface === 'low_gravity' && pBottomY <= plat.y + 12 && pBottomY >= plat.y - 260) {
        inLowGravity = true;
      }
    }

    // Gravity (lighter during dodge roll, low-gravity deck, or updraft column!)
    if (inUpdraft && p.dodgeTimer <= 0) {
      p.vy = Math.max(-420, p.vy - 1150 * dt);
      p.grounded = false;
      p.jumping = true;
      p.airJumpsLeft = Math.max(p.airJumpsLeft, this.loadout.maxAirJumps);
    } else {
      const gravMult = p.dodgeTimer > 0 ? 0.32 : inLowGravity ? 0.56 : 1;
      p.vy = Math.min(inLowGravity ? 560 : 920, p.vy + GRAVITY * gravMult * dt);
    }

    const prevBottom = p.y + p.height;
    p.x += (p.vx + conveyorDrift) * dt;

    const minX = this.cameraX + 12;
    const bossActsAsWall = this.boss.active && !this.boss.defeated && this.boss.kind === 'gorgon_wall';
    const maxX = Math.min(
      bossActsAsWall ? this.boss.x - p.width - 14 : this.worldWidth - p.width - 20,
      this.cameraX + this.viewWidth - p.width - 12
    );
    p.x = Math.max(minX, Math.min(maxX, p.x));

    p.y += p.vy * dt;
    const wasGrounded = p.grounded;
    p.grounded = false;

    const solidRects = this.getWalkableSurfaces();
    if (p.vy >= 0) {
      for (const s of solidRects) {
        if (s.oneWay && p.dropThroughTimer > 0) continue;
        const overlapX = p.x + p.width - 5 > s.x && p.x + 5 < s.x + s.width;
        if (!overlapX) continue;

        const newBottom = p.y + p.height;
        const topThreshold = Math.max(s.y, s.prevY ?? s.y) + 16;
        if (prevBottom <= topThreshold && newBottom >= s.y - 2) {
          p.y = s.y - p.height;
          if (s.surface === 'bounce') {
            // Alien Bio-Membrane Launch Pad: catapults commando skyward & refreshes air jumps!
            if (p.prone) {
              p.y -= PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
              p.height = PLAYER_HEIGHT;
              p.prone = false;
            }
            p.vy = -820 * Math.max(1, this.loadout.jumpVelocityMult * 0.96);
            p.grounded = false;
            p.jumping = true;
            p.airJumpsLeft = Math.max(1, this.loadout.maxAirJumps);
            p.doubleJumpAnimTimer = 0.32;
            p.scaleX = 0.72;
            p.scaleY = 1.34;
            this.spawnShockwave(p.x + p.width / 2, s.y, 64, '#a3e635', 0.28);
            this.emit({
              type: 'double_jump',
              x: p.x + p.width / 2,
              y: s.y,
              slot: p.slot,
            });
            break;
          }
          if (!wasGrounded && p.vy > 220) {
            p.scaleX = 1.22;
            p.scaleY = 0.78;
            this.emit({ type: 'land', x: p.x + p.width / 2, y: s.y, slot: p.slot });
          }
          p.vy = 0;
          p.grounded = true;
          p.jumping = false;
          p.airJumpsLeft = this.loadout.maxAirJumps;
          p.doubleJumpAnimTimer = 0;
          p.spinAngle = 0;
          p.coyoteTimer = COYOTE_TIME;
          break;
        }
      }
    }

    if (!p.grounded) {
      if (wasGrounded && p.vy >= 0) {
        p.coyoteTimer = COYOTE_TIME;
      }
      if (p.jumping) {
        p.spinAngle += dt * (p.doubleJumpAnimTimer > 0 ? 22 : 14) * p.facing;
      }
    }

    if (p.y > WATER_Y + 34) {
      this.updateCheckpoints();
      this.damagePlayer(p, p.maxHp, true);
      return;
    }

    // === MELEE ATTACK (Forward 3-Hit Combo + Up-Slash + Airborne Down-Slash Pogo!) ===
    const wantsMelee =
      p.meleeWeapon === 'chainsaw' || p.meleeWeapon === 'twin_arc_blades'
        ? input.melee || input.meleeJustPressed
        : input.meleeJustPressed || input.melee;

    if (wantsMelee && p.meleeCooldown <= 0 && p.dodgeTimer <= 0) {
      const meleeDir: MeleeSlashDir = input.up
        ? 'up'
        : input.down && !p.grounded
          ? 'down'
          : 'forward';
      this.performMeleeAttack(p, meleeDir);
    }

    // === RANGED WEAPON FIRE (Supports both Instant-Fire & Charge-to-Fire weapons!) ===
    const activeWeapon = p.weapons[p.activeWeaponIndex];
    const activeDef = WEAPON_DEFS[activeWeapon.type];
    const isChargeWeapon = Boolean(activeDef.chargeTime && activeDef.chargeTime > 0);
    const activeSlotKey = p.activeWeaponIndex === 0 ? 'primary' : 'secondary';
    const isDisarmedNow = p.disarmedSlot === activeSlotKey;

    if (isChargeWeapon) {
      const gunSpdMult = this.loadout.weaponSpeedMults?.[activeWeapon.type] ?? 1;
      const geneSpdMult = this.loadout.attackSpeedMult ?? 1;
      const rapidMult = p.rapidTimer > 0 ? 0.74 : 1;
      const berserkMult = p.berserkTimer > 0 ? 0.78 : 1;
      const jamMult = (p.weaponJamTimer ?? 0) > 0 ? 1.4 : 1;
      const effectiveChargeMax = Math.max(
        0.16,
        (activeDef.chargeTime ?? 0.5) * gunSpdMult * geneSpdMult * rapidMult * berserkMult * jamMult
      );
      p.weaponChargeMax = effectiveChargeMax;

      if ((input.shoot || input.shootJustPressed) && p.dodgeTimer <= 0) {
        if (isDisarmedNow || activeWeapon.ammo <= 0) {
          p.weaponCharging = false;
          p.weaponChargeTimer = 0;
          if (p.fireCooldown <= 0) this.firePlayerWeapon(p, 0);
        } else if (p.fireCooldown <= 0) {
          p.weaponCharging = true;
          const focusChargeRate = 1 + (p.focusChargeBonus ?? 0);
          p.weaponChargeTimer = Math.min(
            effectiveChargeMax,
            (p.weaponChargeTimer ?? 0) + dt * focusChargeRate
          );
        }
      } else if (p.weaponCharging) {
        const ratio = Math.max(0, Math.min(1, (p.weaponChargeTimer ?? 0) / effectiveChargeMax));
        p.weaponCharging = false;
        p.weaponChargeTimer = 0;
        if (p.fireCooldown <= 0 && p.dodgeTimer <= 0) {
          this.firePlayerWeapon(p, ratio);
        }
      } else {
        p.weaponCharging = false;
        p.weaponChargeTimer = 0;
      }
    } else {
      p.weaponCharging = false;
      p.weaponChargeTimer = 0;
      p.weaponChargeMax = 0;
      const isAuto =
        activeWeapon.type === 'machine' ||
        activeWeapon.type === 'spread' ||
        activeWeapon.type === 'fire' ||
        activeWeapon.type === 'inferno_spread' ||
        activeWeapon.type === 'storm_vulcan' ||
        activeWeapon.type === 'magma_gatling';
      const wantsFire = isAuto ? input.shoot : input.shoot || input.shootJustPressed;

      if (wantsFire && p.fireCooldown <= 0 && p.dodgeTimer <= 0) {
        this.firePlayerWeapon(p);
      }
    }
  }

  public tryFireGrapple(p: PlayerState, input?: PlayerInput): boolean {
    const lv2 = this.loadout.grappleLevel >= 2;
    const maxRange = lv2 ? 490 : 400;
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height * 0.42;

    if (p.prone) {
      p.y -= PLAYER_HEIGHT - PLAYER_PRONE_HEIGHT;
      p.height = PLAYER_HEIGHT;
      p.prone = false;
    }

    // Prefer overhead/elevated platforms if holding UP or no closer enemy in front
    const wantsUp = Boolean(input?.up);
    let bestAnchor: { x: number; y: number; enemyId: number | null; score: number } | null = null;

    // 1. Check elevated/forward platforms & bridges
    const surfaces = this.getWalkableSurfaces();
    for (const s of surfaces) {
      // Sample clamped point along platform edge/top
      const clampedX = Math.max(s.x + 14, Math.min(s.x + s.width - 14, cx + p.facing * 120));
      const dx = clampedX - cx;
      const dy = s.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 42 || dist > maxRange) continue;
      // Only latch onto platforms above or ahead (not the floor directly beneath feet)
      if (dy > 20 && Math.abs(dx) < 95) continue;
      const upwardBonus = dy < -25 ? 120 : 0;
      const forwardBonus = dx * p.facing >= -30 ? 80 : -70;
      const score = upwardBonus + forwardBonus - dist * 0.65;
      if (!bestAnchor || score > bestAnchor.score) {
        bestAnchor = { x: clampedX, y: s.y, enemyId: null, score };
      }
    }

    // 2. Check active enemies (if not explicitly aiming strictly upward for ledge climbing)
    if (!wantsUp) {
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height * 0.45;
        const dx = ex - cx;
        const dy = ey - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 55 || dist > maxRange * 0.92) continue;
        if (dx * p.facing < -35) continue;
        const score = 235 - dist * 0.55;
        if (!bestAnchor || score > bestAnchor.score) {
          bestAnchor = { x: ex, y: ey, enemyId: e.id, score };
        }
      }
    }

    if (!bestAnchor) {
      this.emit({ type: 'grapple_fire', x: cx, y: cy, slot: p.slot });
      p.grapple.cooldown = 0.25;
      return false;
    }

    p.grapple = {
      active: true,
      anchorX: bestAnchor.x,
      anchorY: bestAnchor.y,
      targetEnemyId: bestAnchor.enemyId,
      timer: 0.36,
      cooldown: (lv2 ? 0.62 : 1.18) * (this.loadout.abilityCooldownMult ?? 1),
    };
    p.invulnTimer = Math.max(p.invulnTimer, 0.32);
    p.airJumpsLeft = this.loadout.maxAirJumps;
    p.scaleX = 1.24;
    p.scaleY = 0.8;
    this.spawnShockwave(bestAnchor.x, bestAnchor.y, lv2 ? 52 : 34, lv2 ? '#c084fc' : '#38bdf8', 0.22);
    this.emit({ type: 'grapple_fire', x: cx, y: cy, slot: p.slot });
    this.emit({
      type: 'grapple_latch',
      x: bestAnchor.x,
      y: bestAnchor.y,
      slot: p.slot,
      heavy: lv2,
    });
    return true;
  }

  private resolveGrappleEnemyImpact(p: PlayerState, e: EnemyState): void {
    const lv2 = this.loadout.grappleLevel >= 2;
    const dmg = Math.round((lv2 ? 115 : 64) * this.loadout.meleeDamageMult);
    const ex = e.x + e.width / 2;
    const ey = e.y + e.height / 2;

    if (e.archetype === 'shield_trooper' && !e.shieldBroken) {
      e.shieldBroken = true;
      this.emit({ type: 'shield_shatter', x: ex, y: ey, label: '钩爪破盾!', heavy: true });
    }
    e.state = 'stunned';
    e.stunTimer = Math.max(e.stunTimer, lv2 ? 1.35 : 0.75);
    e.hp -= dmg;
    e.hitFlashTimer = 0.12;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
    this.addShake(0.32);
    this.spawnShockwave(ex, ey, lv2 ? 86 : 54, lv2 ? '#c084fc' : '#38bdf8', 0.26);

    if (lv2) {
      this.triggerChainLightning(ex, ey, Math.round(dmg * 0.65), e.id, p);
    }

    if (e.hp <= 0) {
      this.killEnemy(e, p, true);
    } else {
      this.emit({ type: 'hit', x: ex, y: ey });
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    maxAge = 0.28
  ): void {
    this.shockwaves.push({
      id: this.allocId(),
      x,
      y,
      maxRadius,
      color,
      age: 0,
      maxAge,
    });
  }

  public useTacticalItem(p: PlayerState): boolean {
    const item = p.tacticalItem;
    if (!item) return false;
    p.tacticalItem = null; // Strictly single-use consumable!

    const def = TACTICAL_ITEM_DEFS[item];
    const px = p.x + p.width / 2;
    const py = p.y + p.height * 0.45;
    const tacticsScale = this.loadout.rangedDamageMult * 1.16 ** p.scrolls.tactics;

    this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
    this.addShake(0.65);
    this.emit({
      type: 'tactical_item',
      x: px,
      y: py,
      slot: p.slot,
      label: `${def.shortName} 发射!`,
      heavy: true,
    });

    if (item === 'item_orbital') {
      // 3 sky-to-ground tactical ion pillars (control + shield break, nerfed burst damage)
      const dmg = Math.round(115 * tacticsScale);
      for (let i = 0; i < 3; i++) {
        const bx = Math.max(
          this.cameraX + 40,
          Math.min(this.cameraX + this.viewWidth - 40, px + p.facing * (120 + i * 145))
        );
        this.orbitalBeams.push({
          id: this.allocId(),
          x: bx,
          width: 68,
          color: '#38bdf8',
          age: 0,
          maxAge: 0.62,
        });
        this.spawnShockwave(bx, p.y + p.height, 92, '#38bdf8', 0.38);
        this.emit({ type: 'explosion', x: bx, y: p.y + p.height - 20, heavy: true });

        for (const e of this.enemies) {
          if (!e.activated || e.state === 'ko') continue;
          const ex = e.x + e.width / 2;
          if (Math.abs(ex - bx) <= 68 + e.width * 0.5) {
            if (this.tryInterceptMiniBossSpecialSkill(e, p, dmg)) continue;
            if (this.absorbEnemyHitShield(e, 4)) continue;
            if (e.archetype === 'shield_trooper') e.shieldBroken = true;
            e.state = 'stunned';
            e.stunTimer = Math.max(e.stunTimer, 1.1);
            e.hp -= dmg;
            e.hitFlashTimer = 0.14;
            if (e.hp <= 0) this.killEnemy(e, p, false);
          }
        }
        const bCore = this.getBossCorePos();
        if (this.boss.active && !this.boss.defeated && Math.abs(bCore.x - bx) <= 135) {
          if (
            !this.tryInterceptBossSpecialSkill(p, bCore.x, bCore.y, dmg) &&
            !this.absorbBossHitShield(p, bCore.x, bCore.y, 5)
          ) {
            this.breakBossShield(p, bCore.x, bCore.y, '轨道炮破盾!');
            this.damageBossCore(Math.round(dmg * 0.55), p, bCore.x, bCore.y);
          }
        }
      }
    } else if (item === 'item_emp') {
      // Full-screen enemy bullet wipe + tactical stun + heavy shield peel / Boss Aegis break
      this.spawnShockwave(px, py, 390, '#c084fc', 0.42);
      this.projectiles = this.projectiles.filter((b) => b.owner !== 'enemy');
      const empDmg = Math.round(62 * tacticsScale);
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - px, ey - py) <= 420) {
          this.lightningArcs.push({
            id: this.allocId(),
            x1: px,
            y1: py,
            x2: ex,
            y2: ey,
            color: '#c084fc',
            age: 0,
            maxAge: 0.34,
          });
          if (this.tryInterceptMiniBossSpecialSkill(e, p, empDmg)) continue;
          if (this.absorbEnemyHitShield(e, 5)) continue;
          if (e.archetype === 'shield_trooper') e.shieldBroken = true;
          e.state = 'stunned';
          e.stunTimer = Math.max(e.stunTimer, 2.2);
          e.hp -= empDmg;
          e.hitFlashTimer = 0.14;
          if (e.hp <= 0) this.killEnemy(e, p, false);
        }
      }
      if (this.boss.active && !this.boss.defeated) {
        const bCore = this.getBossCorePos();
        this.lightningArcs.push({
          id: this.allocId(),
          x1: px,
          y1: py,
          x2: bCore.x,
          y2: bCore.y,
          color: '#c084fc',
          age: 0,
          maxAge: 0.4,
        });
        if (
          !this.tryInterceptBossSpecialSkill(p, bCore.x, bCore.y, empDmg) &&
          !this.absorbBossHitShield(p, bCore.x, bCore.y, 6)
        ) {
          this.breakBossShield(p, bCore.x, bCore.y, 'EMP 击碎护盾!');
          this.damageBossCore(Math.round(empDmg * 0.55), p, bCore.x, bCore.y);
        }
      }
    } else if (item === 'item_cluster') {
      // Launch 6 tactical homing micro-rockets (nerfed burst damage)
      const rocketDmg = Math.round(36 * tacticsScale);
      this.spawnShockwave(px, py, 68, '#f97316', 0.28);
      for (let i = 0; i < 6; i++) {
        const fanAngle = (p.facing > 0 ? 0 : Math.PI) + (i - 2.5) * 0.24;
        this.projectiles.push({
          id: this.allocId(),
          owner: p.slot === 1 ? 'p1' : 'p2',
          weapon: 'nova_homing',
          level: 3,
          x: px,
          y: py - 8,
          vx: Math.cos(fanAngle) * 640,
          vy: Math.sin(fanAngle) * 640 - 90,
          radius: 9.5,
          damage: rocketDmg,
          pierce: 1,
          age: 0,
          maxAge: 2.3,
          baseX: px,
          baseY: py,
          angle: fanAngle,
          hitIds: [],
          explosiveRadius: 68,
        });
      }
    } else if (item === 'item_cryo_bomb') {
      // Deep-freeze 350px blast: tactical freeze control + fire clear (nerfed burst damage)
      const cryoDmg = Math.round(78 * tacticsScale);
      this.spawnShockwave(px, py, 350, '#67e8f9', 0.4);
      this.hazards = this.hazards.filter((h) => h.kind !== 'fire');
      p.chillTimer = 0;
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - px, ey - py) <= 360) {
          if (this.tryInterceptMiniBossSpecialSkill(e, p, cryoDmg)) continue;
          if (this.absorbEnemyHitShield(e, 4)) continue;
          e.state = 'stunned';
          e.stunTimer = Math.max(e.stunTimer, 2.6);
          e.hp -= cryoDmg;
          e.hitFlashTimer = 0.16;
          this.spawnShockwave(ex, ey, 46, '#67e8f9', 0.26);
          if (e.hp <= 0) this.killEnemy(e, p, false);
        }
      }
      const bCore = this.getBossCorePos();
      if (this.boss.active && !this.boss.defeated && Math.hypot(bCore.x - px, bCore.y - py) <= 440) {
        if (
          !this.tryInterceptBossSpecialSkill(p, bCore.x, bCore.y, cryoDmg) &&
          !this.absorbBossHitShield(p, bCore.x, bCore.y, 4)
        ) {
          this.damageBossCore(Math.round(cryoDmg * 0.55), p, bCore.x, bCore.y);
        }
      }
    }

    return true;
  }

  private triggerPerfectDodge(p: PlayerState, x: number, y: number): void {
    if (p.perfectDodgeTimer > 2.3) return; // Once per dodge roll
    p.perfectDodgeTimer = 2.8;
    p.dodgeCooldown = Math.min(p.dodgeCooldown, 0.08);
    p.score += 300;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.addShake(0.24);
    this.spawnShockwave(x, y, 64, '#22d3ee', 0.26);
    this.emit({
      type: 'perfect_dodge',
      x,
      y,
      slot: p.slot,
      label: '完美闪避 · 暴击!',
      heavy: true,
    });
  }

  private breakBossShield(attacker: PlayerState, x: number, y: number, label: string): void {
    const boss = this.boss;
    if (!boss.active || boss.defeated) return;
    boss.armorState = 'vulnerable';
    boss.armorTimer = 3.2;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.075);
    this.addShake(0.55);
    this.spawnShockwave(x, y, 130, '#facc15', 0.36);
    attacker.score += 650;
    this.emit({
      type: 'boss_shield_break',
      x,
      y,
      slot: attacker.slot,
      label,
      heavy: true,
    });
  }

  private isPlayerGunDisarmed(p: PlayerState): boolean {
    return (
      (p.activeWeaponIndex === 0 && p.disarmedSlot === 'primary') ||
      (p.activeWeaponIndex === 1 && p.disarmedSlot === 'secondary')
    );
  }

  public applyPlayerDisarm(p: PlayerState, enemy: EnemyState): void {
    const slot: 'primary' | 'secondary' | 'melee' =
      p.lastUsedWeaponKind === 'melee'
        ? 'melee'
        : p.activeWeaponIndex === 0
          ? 'primary'
          : 'secondary';
    p.disarmedSlot = slot;
    p.disarmSourceEnemyId = enemy.id;
    p.disarmManualSwitched = false;
    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    this.spawnShockwave(cx, cy, 68, '#c084fc', 0.3);
    this.emit({
      type: 'shield_deflect',
      x: cx,
      y: p.y - 8,
      slot: p.slot,
      label: slot === 'melee' ? '近战被缴械! 切枪击杀解除' : '枪械被缴械! 切枪击杀解除',
      heavy: true,
    });
  }

  public performMeleeAttack(p: PlayerState, dir: MeleeSlashDir = 'forward'): void {
    const px0 = p.x + p.width / 2;
    const py0 = p.y + p.height * 0.45;
    if (p.disarmedSlot === 'melee') {
      p.meleeCooldown = 0.24;
      p.dryFireFeedbackTimer = 0.35;
      this.emit({
        type: 'shield_deflect',
        x: px0,
        y: py0,
        slot: p.slot,
        label: '近战已缴械!',
      });
      return;
    }
    if (this.hardMode && (p.meleeOverheatTimer ?? 0) > 0) {
      p.meleeCooldown = 0.24;
      p.dryFireFeedbackTimer = 0.35;
      this.emit({
        type: 'shield_deflect',
        x: px0,
        y: py0,
        slot: p.slot,
        label: '近战过热冷却!',
      });
      return;
    }

    p.lastUsedWeaponKind = 'melee';
    if (this.hardMode) {
      const nextHeat = Math.min(100, (p.meleeHeat ?? 0) + 22);
      p.meleeHeat = nextHeat;
      p.meleeHeatCoolDelay = 0.6;
      if (nextHeat >= 100) {
        p.meleeOverheatTimer = 3.2;
        this.spawnShockwave(px0, py0, 62, '#f97316', 0.28);
        this.emit({
          type: 'shield_deflect',
          x: px0,
          y: p.y - 6,
          slot: p.slot,
          label: '近战过热!',
          heavy: true,
        });
      }
    }

    const def = MELEE_WEAPON_DEFS[p.meleeWeapon];
    const step = p.meleeComboStep;
    const isFinisher = step === 2;
    const berserkMult = p.berserkTimer > 0 ? 0.76 : 1;
    const meleeAtkMult = this.loadout.meleeAttackMults?.[p.meleeWeapon] ?? 1;
    const meleeSpdMult = this.loadout.meleeSpeedMults?.[p.meleeWeapon] ?? 1;
    const geneSpdMult = this.loadout.attackSpeedMult ?? 1;

    p.meleeDir = dir;
    p.meleeCooldown = def.cooldown * berserkMult * meleeSpdMult * geneSpdMult;
    p.meleeActiveTimer = def.activeDuration;
    p.meleeComboResetTimer = 0.75;
    p.meleeComboStep = ((step + 1) % 3) as 0 | 1 | 2;
    if (dir === 'forward') {
      p.vx += p.facing * (isFinisher ? 170 : 92);
    } else if (dir === 'up') {
      p.scaleX = 0.88;
      p.scaleY = 1.2;
    } else {
      p.scaleX = 1.15;
      p.scaleY = 0.84;
    }
    if (dir === 'forward') {
      p.scaleX = 1.18;
      p.scaleY = 0.88;
    }

    const meleeLv: 1 | 2 | 3 = p.meleeLevel ?? 1;
    const waveBonus = this.loadout.meleeWaveBonus?.[p.meleeWeapon] ?? 0;
    const hasGlow = meleeLv >= 2 || waveBonus > 0;
    const lvDmgMult = meleeLv === 1 ? 1.0 : meleeLv === 2 ? 1.32 : 1.72;
    const lvRangeBonus = meleeLv === 1 ? 0 : meleeLv === 2 ? 14 : 28;

    const range = def.range + this.loadout.meleeRangeBonus + lvRangeBonus + (isFinisher ? 16 : 0);
    const brutalityMult = 1.18 ** p.scrolls.brutality;
    const surgeDmg = p.surgeTimer > 0 ? 1.25 : 1;
    const perfectCrit = p.perfectDodgeTimer > 0 ? 1.5 : 1;
    const aerialPogoCrit = dir === 'down' ? 1.25 : dir === 'up' ? 1.12 : 1;
    const geneCritMult =
      (this.loadout.critChance ?? 0) > 0 && Math.random() < (this.loadout.critChance ?? 0)
        ? 1.6
        : 1;
    const dmg = Math.round(
      def.damage *
        lvDmgMult *
        meleeAtkMult *
        (isFinisher ? def.comboFinisherMult : 1) *
        this.loadout.meleeDamageMult *
        brutalityMult *
        surgeDmg *
        perfectCrit *
        aerialPogoCrit *
        geneCritMult
    );

    const px = p.x + p.width / 2;
    const py = p.y + p.height * 0.46;
    const cx = dir === 'forward' ? px + p.facing * (range * 0.42) : px + p.facing * 8;
    const cy =
      dir === 'up'
        ? p.y - range * 0.34
        : dir === 'down'
          ? p.y + p.height + range * 0.24
          : py;

    this.slashes.push({
      id: this.allocId(),
      slot: p.slot,
      weapon: p.meleeWeapon,
      level: meleeLv,
      hasGlow,
      waveCount: Math.max(1, 1 + waveBonus),
      dir,
      x: px,
      y: dir === 'up' ? p.y + 4 : dir === 'down' ? p.y + p.height - 6 : py,
      facing: p.facing,
      radius: range,
      comboStep: step,
      age: 0,
      maxAge: def.activeDuration + 0.08,
      color: def.accentColor,
    });

    // Weapon-specific melee ground/signature mechanics (energy blade glow VFX activates at Forge Lv.2+!)
    if (p.meleeWeapon === 'war_hammer') {
      if (hasGlow) {
        this.spawnShockwave(cx, dir === 'up' ? cy : p.y + p.height - 6, range + 42, '#f59e0b', 0.34);
      }
      this.addShake(0.32);
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - cx, ey - cy) <= range + 38) {
          e.state = 'stunned';
          e.stunTimer = Math.max(e.stunTimer, 1.25);
          if (e.archetype === 'shield_trooper' && !e.shieldBroken) {
            e.shieldBroken = true;
          }
        }
      }
    } else if (hasGlow && p.meleeWeapon === 'fusion_greatsword' && (isFinisher || dir === 'down')) {
      this.spawnShockwave(cx, cy, range + 28, '#f97316', 0.3);
    } else if (p.meleeWeapon === 'abyss_reaper') {
      if (hasGlow) {
        this.spawnShockwave(cx, cy, range + 34, '#14b8a6', 0.3);
      }
      // Scythe vortex pulls nearby non-stationary enemies slightly inward & exposes shields
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'wall_pod' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - cx, ey - cy) <= range + 36) {
          e.vx = (cx - ex) * 1.4;
          if (e.archetype === 'shield_trooper' && !e.shieldBroken) {
            e.shieldBroken = true;
          }
        }
      }
    } else if (p.meleeWeapon === 'titan_breaker') {
      if (hasGlow) {
        this.spawnShockwave(cx, cy, range + 52, '#fbbf24', 0.34);
      }
      this.addShake(0.36);
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - cx, ey - cy) <= range + 44) {
          e.state = 'stunned';
          e.stunTimer = Math.max(e.stunTimer, 1.35);
          if (e.archetype === 'shield_trooper' && !e.shieldBroken) {
            e.shieldBroken = true;
          }
        }
      }
    } else if (p.meleeWeapon === 'cryo_halberd') {
      if (hasGlow) {
        this.spawnShockwave(cx, cy, range + 32, '#22d3ee', 0.3);
      }
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - cx, ey - cy) <= range + 34) {
          e.chillTimer = Math.max(e.chillTimer ?? 0, 2.8);
          if (e.archetype === 'shield_trooper' && !e.shieldBroken) {
            e.shieldBroken = true;
          }
        }
      }
    } else if (
      hasGlow &&
      (p.meleeWeapon === 'twin_arc_blades' ||
        p.meleeWeapon === 'quantum_whip' ||
        p.meleeWeapon === 'hyperion_chainblade' ||
        p.meleeWeapon === 'celestial_reaper')
    ) {
      this.lightningArcs.push({
        id: this.allocId(),
        x1: px,
        y1: py - 10,
        x2:
          dir === 'up'
            ? px + p.facing * 12
            : dir === 'down'
              ? px + p.facing * 12
              : cx + p.facing * (range * 0.68),
        y2:
          dir === 'up'
            ? cy - range * 0.45
            : dir === 'down'
              ? cy + range * 0.45
              : cy + (step === 1 ? -14 : 14),
        color: def.accentColor,
        age: 0,
        maxAge: 0.18,
      });
    } else if (p.meleeWeapon === 'eclipse_glaive') {
      if (hasGlow) {
        this.spawnShockwave(cx, cy, range + 38, step % 2 === 0 ? '#f43f5e' : '#38bdf8', 0.3);
      }
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - cx, ey - cy) <= range + 38) {
          e.chillTimer = Math.max(e.chillTimer ?? 0, 2.8);
          if (e.archetype === 'shield_trooper' && !e.shieldBroken) e.shieldBroken = true;
        }
      }
    } else if (p.meleeWeapon === 'abyssal_dragon_blade') {
      if (hasGlow) {
        this.spawnShockwave(cx, cy, range + 52, '#fb7185', 0.32);
      }
      this.addShake(0.32);
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'wall_pod' || e.archetype === 'falcon_capsule') continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - cx, ey - cy) <= range + 48) {
          if (!e.isTreasureScout) e.vx = (cx - ex) * 1.5;
          if (e.archetype === 'shield_trooper' && !e.shieldBroken) e.shieldBroken = true;
        }
      }
    }

    this.emit({
      type: 'melee_slash',
      x: cx,
      y: cy,
      meleeWeapon: p.meleeWeapon,
      level: meleeLv,
      slot: p.slot,
      heavy:
        isFinisher ||
        p.meleeWeapon === 'war_hammer' ||
        p.meleeWeapon === 'fusion_greatsword' ||
        p.meleeWeapon === 'abyss_reaper' ||
        p.meleeWeapon === 'titan_breaker',
    });

    // 1. Bullet Deflection / Parry check! (Slightly tightened radius + directional alignment + anti-spam window)
    const parryRadius = Math.round(range * 0.74 + def.parryRadiusBonus * 0.65);
    let parriedAny = false;
    const parryWindowReady = (p.parryCooldown ?? 0) <= 0;
    if (parryWindowReady) {
      for (const b of this.projectiles) {
        if (b.owner !== 'enemy' || b.parryable === false) continue;
        const dist = Math.hypot(b.x - cx, b.y - cy);
        if (dist > parryRadius) continue;
        // Require slash direction to face the incoming projectile (no accidental behind-the-back parries)
        const dirAligned =
          dir === 'up'
            ? b.y <= p.y + p.height * 0.5 && Math.abs(b.x - px) <= parryRadius * 0.85
            : dir === 'down'
              ? b.y >= p.y + p.height * 0.3 && Math.abs(b.x - px) <= parryRadius * 0.85
              : (b.x - px) * p.facing >= -10 && Math.abs(b.y - py) <= parryRadius * 0.88;
        if (!dirAligned) continue;

        parriedAny = true;
        b.owner = p.slot === 1 ? 'p1' : 'p2';
        b.weapon = 'parry_bolt';
        const parryMult = this.hasRelic('parry_capacitor') ? 2.5 : 1.65;
        b.damage = Math.round((86 + dmg * 0.7) * parryMult);
        b.pierce = 3;
        b.age = 0;
        b.maxAge = 1.8;
        b.hitIds = [];
        const target = this.findHomingTarget(
          b.x,
          b.y,
          this.enemies.filter((e) => e.activated && e.state !== 'ko')
        );
        const angle = target
          ? Math.atan2(target.y - b.y, target.x - b.x)
          : dir === 'up'
            ? -Math.PI / 2
            : dir === 'down'
              ? Math.PI / 2
              : p.facing > 0
                ? 0
                : Math.PI;
        b.angle = angle;
        b.vx = Math.cos(angle) * 980;
        b.vy = Math.sin(angle) * 980;

        p.parryCount++;
        p.score += 380;
        if (this.hasRelic('parry_capacitor') && p.parryCount % 2 === 0 && p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 1);
        }
        if (p.meleeWeapon === 'twin_arc_blades') {
          p.barrierTimer = Math.max(p.barrierTimer, 3.5);
        }
      }
    }

    if (parriedAny) {
      // Successful parry immediately refreshes parry window so skilled players can chain-parry volleys!
      p.parryCooldown = 0;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.065);
      this.addShake(0.36);
      this.spawnShockwave(cx, cy, 72, '#fef08a', 0.25);
      this.emit({
        type: 'parry',
        x: cx,
        y: cy,
        slot: p.slot,
        label: '弹反暴击!',
        heavy: true,
      });
    } else if (parryWindowReady) {
      // Brief cooldown on whiffed parry swing to prevent mindless button-hold auto-parrying
      p.parryCooldown = 0.22;
    }

    // 2. Melee Hitbox vs Active Enemies (Directional Forward / Up / Down!)
    let hitEnemy = false;
    for (const e of this.enemies) {
      if (!e.activated || e.state === 'ko') continue;
      const ex = e.x + e.width / 2;
      const ey = e.y + e.height / 2;
      const dist = Math.hypot(ex - cx, ey - cy);
      const reach = range * 0.78 + Math.max(e.width, e.height) * 0.46;

      let dirValid = false;
      if (dir === 'up') {
        dirValid = ey <= p.y + p.height * 0.55 && Math.abs(ex - px) <= range * 0.9 + e.width * 0.5;
      } else if (dir === 'down') {
        dirValid = ey >= p.y + p.height * 0.35 && Math.abs(ex - px) <= range * 0.9 + e.width * 0.5;
      } else {
        dirValid = (ex - px) * p.facing >= -24;
      }

      if (dirValid && dist <= reach) {
        hitEnemy = true;
        // Mini-Boss Special Skill strict invulnerability!
        if (this.tryInterceptMiniBossSpecialSkill(e, p, dmg)) {
          continue;
        }
        // Hard Mode Melee Immunity check (blocks melee damage & shield peel!)
        if (this.isEnemyImmuneTo(e, 'melee')) {
          this.deflectImmuneHit(e, 'melee', ex, ey);
          continue;
        }
        // Hit-count bullet shield intercepts hits until broken (heavy/super/ultimate melee peels 2 hits!)
        if ((e.shieldHitsLeft ?? 0) > 0) {
          const shieldPeel =
            def.superWeapon || def.ultimateWeapon || isFinisher ? 2 : 1;
          this.absorbEnemyHitShield(e, shieldPeel);
          continue;
        }

        // Punishing stunned or post-attack recover enemies triggers 1.45x Weakpoint Crit (immune in Hard Mode!)
        const isExposed = !this.hardMode && (e.state === 'recover' || e.state === 'stunned');
        const finalDmg = Math.round(dmg * (isExposed ? 1.45 : 1));

        // Down-slash or Up-slash or Heavy melee bypasses/shatters shields!
        const breaksGuard =
          def.breaksShield || isFinisher || dir === 'down' || dir === 'up' || p.perfectDodgeTimer > 0;
        if (e.archetype === 'shield_trooper' && !e.shieldBroken && breaksGuard) {
          e.shieldBroken = true;
          e.state = 'stunned';
          e.stunTimer = Math.max(e.stunTimer, def.stunDuration + 0.75);
          this.emit({
            type: 'shield_shatter',
            x: ex,
            y: ey,
            label: dir === 'down' ? '下劈破盾!' : '破盾!',
            heavy: true,
          });
        } else if (e.archetype !== 'wall_pod' && e.archetype !== 'falcon_capsule') {
          e.state = 'stunned';
          e.stunTimer = Math.max(e.stunTimer, def.stunDuration);
          e.vx = dir === 'forward' ? p.facing * (def.breaksShield ? 210 : 120) : e.vx * 0.3;
        }

        e.hp -= finalDmg;
        e.hitFlashTimer = 0.09;

        if (Math.random() < def.bonusCellChance * 0.35 && e.hp > 0) {
          this.spawnPickup(ex, ey - 10, 'cell_orb', 2);
        }

        if (
          this.hasRelic('frost_amp') ||
          p.meleeWeapon === 'cryo_halberd' ||
          p.meleeWeapon === 'eclipse_glaive'
        ) {
          e.chillTimer = Math.max(e.chillTimer ?? 0, 2.2);
        }

        if (def.chainLightning || this.hasRelic('chain_dynamo')) {
          this.triggerChainLightning(
            ex,
            ey,
            Math.round(finalDmg * 0.55),
            e.id,
            p,
            def.chainLightning ? def.accentColor : '#60a5fa',
            'melee'
          );
        }

        if (e.hp <= 0) {
          this.killEnemy(e, p, true);
        } else {
          this.emit({
            type: 'hit',
            x: ex,
            y: ey,
            label: isExposed ? '破绽暴击!' : undefined,
          });
        }
      }
    }

    // 3. Melee Hitbox vs Boss Core & Turrets
    if (this.boss.active && !this.boss.defeated) {
      const bCore = this.getBossCorePos();
      const coreX = bCore.x;
      const coreY = bCore.y;
      if (Math.hypot(coreX - cx, coreY - cy) <= range * 0.8 + 52) {
        hitEnemy = true;
        if (!this.tryInterceptBossSpecialSkill(p, coreX, coreY, dmg)) {
          const bossPeel = def.superWeapon || def.ultimateWeapon ? 3 : isFinisher || dir === 'down' ? 2 : 1;
          if (!this.absorbBossHitShield(p, coreX, coreY, bossPeel)) {
            if (this.boss.armorState === 'shielded' && (def.breaksShield || dir === 'down' || isFinisher)) {
              this.breakBossShield(p, coreX, coreY, '重斩破盾!');
            }
            this.damageBossCore(dmg, p, coreX, coreY, false, p.meleeWeapon);
          }
        }
      }
      for (const t of this.boss.turrets) {
        if (t.destroyed) continue;
        const tx = this.boss.x + t.offsetX;
        const ty = this.boss.y + t.offsetY;
        if (Math.hypot(tx - cx, ty - cy) <= range * 0.82 + 34) {
          hitEnemy = true;
          if (!this.tryInterceptBossSpecialSkill(p, tx, ty, dmg)) {
            this.damageBossTurret(t, dmg, p, tx, ty, p.meleeWeapon);
          }
        }
      }

      // 3b. Two-Way Kinetic Interaction vs Boss Articulated Appendages (Clash Parry & Down-Slash Pogo!)
      if (this.boss.appendages && this.boss.appendages.length > 0) {
        for (const app of this.boss.appendages) {
          const distTip = Math.hypot(app.x - cx, app.y - cy);
          const distMid =
            app.elbowX !== undefined && app.elbowY !== undefined
              ? Math.hypot((app.x + app.elbowX) * 0.5 - cx, (app.y + app.elbowY) * 0.5 - cy)
              : distTip;
          const hitDist = Math.min(distTip, distMid);
          if (hitDist > range * 0.86 + app.radius + 14) continue;

          // Clash Parry on active/telegraphed mechanical limb / claw / scythe / tail
          if (
            app.parryable &&
            (app.phase === 'active' || app.phase === 'telegraph') &&
            (app.staggerTimer ?? 0) <= 0
          ) {
            parriedAny = true;
            hitEnemy = true;
            app.staggerTimer = 1.45;
            app.phase = 'recover';
            p.perfectDodgeTimer = Math.max(p.perfectDodgeTimer, 2.0);
            p.invulnTimer = Math.max(p.invulnTimer, 0.36);
            p.score += 420;
            this.boss.recoil = Math.min(1, this.boss.recoil + 0.72);
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
            this.addShake(0.42);
            this.spawnShockwave(app.x, app.y, 92, '#38bdf8', 0.34);
            this.emit({
              type: 'parry',
              x: app.x,
              y: app.y,
              slot: p.slot,
              label: '格挡反震!',
              heavy: true,
            });
            if (!this.tryInterceptBossSpecialSkill(p, app.x, app.y, Math.round(dmg * 1.15))) {
              if (!this.absorbBossHitShield(p, app.x, app.y, 2)) {
                if (this.boss.armorState === 'shielded') {
                  this.breakBossShield(p, app.x, app.y, '反震破盾!');
                }
                this.damageBossCore(Math.round(dmg * 1.15), p, app.x, app.y, false, p.meleeWeapon);
              }
            }
          } else if (dir === 'down' && app.pogoable) {
            // Airborne Down-Slash Pogo off Boss limb / ram / tail!
            hitEnemy = true;
            p.score += 220;
            this.spawnShockwave(app.x, app.y, 64, '#facc15', 0.24);
            if (!this.tryInterceptBossSpecialSkill(p, app.x, app.y, Math.round(dmg * 0.9))) {
              if (!this.absorbBossHitShield(p, app.x, app.y, 1)) {
                this.damageBossCore(Math.round(dmg * 0.9), p, app.x, app.y, false, p.meleeWeapon);
              }
            }
          } else if ((app.staggerTimer ?? 0) > 0) {
            // Punish a staggered limb directly
            hitEnemy = true;
            if (!this.tryInterceptBossSpecialSkill(p, app.x, app.y, Math.round(dmg * 0.8))) {
              if (!this.absorbBossHitShield(p, app.x, app.y, 1)) {
                this.damageBossCore(Math.round(dmg * 0.8), p, app.x, app.y, false, p.meleeWeapon);
              }
            }
          }
        }
      }
    }

    // Hollow-Knight-style Aerial Down-Slash Pogo Bounce!
    if (dir === 'down' && (hitEnemy || parriedAny)) {
      p.vy = -595;
      p.jumping = true;
      p.grounded = false;
      p.airJumpsLeft = this.loadout.maxAirJumps;
      p.invulnTimer = Math.max(p.invulnTimer, 0.18);
      p.doubleJumpAnimTimer = 0.24;
      this.spawnShockwave(p.x + p.width / 2, p.y + p.height + 4, 52, '#38bdf8', 0.24);
      this.emit({
        type: 'pogo_bounce',
        x: p.x + p.width / 2,
        y: p.y + p.height,
        slot: p.slot,
        label: '下劈弹跳!',
      });
    }

    if (hitEnemy) {
      this.hitstopTimer = Math.max(this.hitstopTimer, isFinisher ? 0.028 : 0.014);
      this.addShake(isFinisher ? 0.32 : 0.16);
    }

    // 4. Crescent Energy Slash Waves (scales dynamically with Forge tier + 刀光数量 meleeWaveBonus!)
    const isEndgameMelee = Boolean(def.superWeapon || def.ultimateWeapon);
    const canLaunchBaseWave =
      isEndgameMelee ||
      (meleeLv >= 3
        ? def.launchesWave || isFinisher
        : meleeLv >= 2 && def.launchesWave && (isFinisher || p.meleeWeapon !== 'twin_arc_blades'));
    const baseWaveCount = canLaunchBaseWave
      ? p.meleeWeapon === 'celestial_reaper'
        ? 4
        : p.meleeWeapon === 'falcon_god_scythe' || p.meleeWeapon === 'abyssal_dragon_blade'
          ? 3
          : p.meleeWeapon === 'abyss_reaper' ||
              p.meleeWeapon === 'eclipse_glaive' ||
              p.meleeWeapon === 'hyperion_chainblade'
            ? 2
            : 1
      : 0;
    const totalWaves = baseWaveCount + waveBonus;
    if (totalWaves > 0) {
      const baseAngle =
        dir === 'up' ? -Math.PI / 2 : dir === 'down' ? Math.PI / 2 : p.facing > 0 ? 0 : Math.PI;
      const fanStep = totalWaves >= 5 ? 0.11 : 0.145;
      const half = (totalWaves - 1) / 2;
      const waveAngles: number[] = [];
      for (let wi = 0; wi < totalWaves; wi++) {
        waveAngles.push(baseAngle + (wi - half) * fanStep);
      }
      const waveExplosive =
        p.meleeWeapon === 'abyssal_dragon_blade' || p.meleeWeapon === 'celestial_reaper'
          ? 92
          : p.meleeWeapon === 'eclipse_glaive'
            ? 78
            : p.meleeWeapon === 'wyrm_inferno_blade'
              ? 80
              : p.meleeWeapon === 'falcon_god_scythe'
                ? 72
                : p.meleeWeapon === 'titan_breaker'
                  ? 68
                  : p.meleeWeapon === 'fusion_greatsword'
                    ? 48
                    : undefined;
      const isHeavyWave =
        isEndgameMelee ||
        meleeLv >= 3 ||
        p.meleeWeapon === 'fusion_greatsword' ||
        p.meleeWeapon === 'titan_breaker' ||
        p.meleeWeapon === 'wyrm_inferno_blade' ||
        p.meleeWeapon === 'falcon_god_scythe';
      const waveSpeed =
        p.meleeWeapon === 'celestial_reaper' || p.meleeWeapon === 'abyssal_dragon_blade'
          ? 880
          : p.meleeWeapon === 'falcon_god_scythe' ||
              p.meleeWeapon === 'eclipse_glaive' ||
              p.meleeWeapon === 'hyperion_chainblade'
            ? 820
            : p.meleeWeapon === 'abyss_reaper' || p.meleeWeapon === 'wyrm_inferno_blade'
              ? 760
              : 720;
      const waveDmgMult =
        p.meleeWeapon === 'celestial_reaper' || p.meleeWeapon === 'abyssal_dragon_blade'
          ? 0.72
          : p.meleeWeapon === 'eclipse_glaive' || p.meleeWeapon === 'hyperion_chainblade'
            ? 0.66
            : p.meleeWeapon === 'falcon_god_scythe'
              ? 0.58
              : p.meleeWeapon === 'abyss_reaper'
                ? 0.56
                : p.meleeWeapon === 'wyrm_inferno_blade'
                  ? 0.72
                  : 0.65;
      for (let wi = 0; wi < waveAngles.length; wi++) {
        const waveAngle = waveAngles[wi];
        const dualEclipseColor =
          p.meleeWeapon === 'eclipse_glaive'
            ? wi % 2 === 0
              ? '#f43f5e'
              : '#38bdf8'
            : p.meleeWeapon === 'abyssal_dragon_blade'
              ? wi % 2 === 0
                ? '#fb7185'
                : '#2dd4bf'
              : def.accentColor;
        this.projectiles.push({
          id: this.allocId(),
          owner: p.slot === 1 ? 'p1' : 'p2',
          weapon: 'melee_wave',
          level: isHeavyWave ? 3 : 2,
          x: cx,
          y: cy,
          vx: Math.cos(waveAngle) * waveSpeed,
          vy: Math.sin(waveAngle) * waveSpeed,
          radius: isHeavyWave ? 24 : 17,
          damage: Math.round(dmg * waveDmgMult),
          pierce: isEndgameMelee
            ? 14
            : p.meleeWeapon === 'falcon_god_scythe' || p.meleeWeapon === 'wyrm_inferno_blade'
              ? 10
              : p.meleeWeapon === 'titan_breaker'
                ? 8
                : 6,
          age: 0,
          maxAge: isEndgameMelee
            ? 0.6
            : p.meleeWeapon === 'falcon_god_scythe' ||
                p.meleeWeapon === 'wyrm_inferno_blade' ||
                p.meleeWeapon === 'abyss_reaper' ||
                p.meleeWeapon === 'titan_breaker'
              ? 0.52
              : 0.42,
          baseX: cx,
          baseY: cy,
          angle: waveAngle,
          hitIds: [],
          explosiveRadius: waveExplosive,
          leavesFireZone:
            p.meleeWeapon === 'wyrm_inferno_blade' || p.meleeWeapon === 'abyssal_dragon_blade',
          freezesTarget:
            p.meleeWeapon === 'cryo_halberd' ||
            (p.meleeWeapon === 'eclipse_glaive' && wi % 2 === 1),
          chainLightning: def.chainLightning,
          sourceMelee: p.meleeWeapon,
          customColor: dualEclipseColor,
        });
      }
    }
  }

  private triggerChainLightning(
    x: number,
    y: number,
    damage: number,
    excludeEnemyId: number,
    attacker: PlayerState,
    color = '#38bdf8',
    damageKind: 'melee' | 'ranged' | 'neutral' = 'neutral'
  ): void {
    let jumps = 3;
    let prevX = x;
    let prevY = y;
    for (const e of this.enemies) {
      if (jumps <= 0) break;
      if (!e.activated || e.state === 'ko' || e.id === excludeEnemyId) continue;
      const ex = e.x + e.width / 2;
      const ey = e.y + e.height / 2;
      if (Math.hypot(ex - prevX, ey - prevY) <= 250) {
        jumps--;
        this.lightningArcs.push({
          id: this.allocId(),
          x1: prevX,
          y1: prevY,
          x2: ex,
          y2: ey,
          color,
          age: 0,
          maxAge: 0.22,
        });
        prevX = ex;
        prevY = ey;
        if (this.tryInterceptMiniBossSpecialSkill(e, attacker, damage)) {
          continue;
        }
        if (damageKind !== 'neutral' && this.isEnemyImmuneTo(e, damageKind)) {
          this.deflectImmuneHit(e, damageKind, ex, ey);
          continue;
        }
        if (this.absorbEnemyHitShield(e, 1)) {
          continue;
        }
        e.hp -= damage;
        e.hitFlashTimer = 0.08;
        this.emit({ type: 'hit', x: ex, y: ey });
        if (e.hp <= 0) {
          this.killEnemy(e, attacker, damageKind === 'melee');
        }
      }
    }
  }

  private applyAoEDamage(
    x: number,
    y: number,
    radius: number,
    damage: number,
    attacker: PlayerState,
    emitBoom: boolean,
    ringColor = '#fb923c',
    damageKind: 'melee' | 'ranged' | 'neutral' = 'neutral'
  ): void {
    this.spawnShockwave(x, y, radius, ringColor, 0.28);
    if (emitBoom) {
      this.emit({ type: 'explosion', x, y, heavy: radius >= 70 });
    }
    for (const e of this.enemies) {
      if (!e.activated || e.state === 'ko') continue;
      const ex = e.x + e.width / 2;
      const ey = e.y + e.height / 2;
      if (Math.hypot(ex - x, ey - y) <= radius) {
        if (this.tryInterceptMiniBossSpecialSkill(e, attacker, damage)) {
          continue;
        }
        if (damageKind !== 'neutral' && this.isEnemyImmuneTo(e, damageKind)) {
          this.deflectImmuneHit(e, damageKind, ex, ey);
          continue;
        }
        if (this.absorbEnemyHitShield(e, 1)) {
          continue;
        }
        e.hp -= damage;
        e.hitFlashTimer = 0.07;
        if (e.hp <= 0) {
          this.killEnemy(e, attacker, damageKind === 'melee');
        }
      }
    }
    if (this.boss.active && !this.boss.defeated) {
      const bCore = this.getBossCorePos();
      if (Math.hypot(bCore.x - x, bCore.y - y) <= radius + 45) {
        if (
          !this.tryInterceptBossSpecialSkill(attacker, bCore.x, bCore.y, damage) &&
          !this.absorbBossHitShield(attacker, bCore.x, bCore.y, 1)
        ) {
          this.damageBossCore(Math.round(damage * 0.6), attacker, bCore.x, bCore.y);
        }
      }
    }
  }

  private computeAimDir(p: PlayerState, input: PlayerInput, moveDir: number): AimDir {
    if (p.prone) {
      return p.facing > 0 ? 'R' : 'L';
    }
    if (input.up) {
      if (moveDir > 0) return 'UR';
      if (moveDir < 0) return 'UL';
      return 'U';
    }
    if (input.down) {
      if (!p.grounded && moveDir === 0) return 'D';
      if (moveDir > 0) return 'DR';
      if (moveDir < 0) return 'DL';
    }
    return p.facing > 0 ? 'R' : 'L';
  }

  public getMuzzlePosition(p: PlayerState): { x: number; y: number } {
    const cx = p.x + p.width / 2;
    const bottomY = p.y + p.height;
    if (p.prone) {
      // Matches drawSkeletalCommando prone weapon mount (cx + facing*22, bottomY - 13) + barrel length
      return { x: cx + p.facing * 43, y: bottomY - 13.5 };
    }
    const isRunning = p.grounded && Math.abs(p.vx) > 18;
    const runBob = isRunning ? Math.abs(Math.sin(p.strideDistance * 0.11)) * 3.5 : 0;
    // Matches drawSkeletalCommando shoulder anchor (hipY = bottomY - 26 - runBob, shoulderY = -16)
    const shoulderX = cx + p.facing * 2;
    const shoulderY = bottomY - 42 - runBob;
    const { dx, dy } = getAimVector(p.aimDir);
    const barrelLen = 37;
    const upOffsetY = Math.abs(dx) > 0.5 ? -1.2 : 0;
    return {
      x: shoulderX + dx * barrelLen,
      y: shoulderY + dy * barrelLen + upOffsetY,
    };
  }

  private firePlayerWeapon(p: PlayerState, chargeRatio?: number): void {
    const slot = p.weapons[p.activeWeaponIndex];
    const muzzleCheck = this.getMuzzlePosition(p);
    if (this.isPlayerGunDisarmed(p)) {
      p.fireCooldown = 0.26;
      p.dryFireFeedbackTimer = 0.35;
      this.emit({
        type: 'shield_deflect',
        x: muzzleCheck.x,
        y: muzzleCheck.y,
        slot: p.slot,
        label: '当前武器已缴械!',
      });
      return;
    }
    if (slot.ammo <= 0) {
      p.fireCooldown = 0.28;
      p.dryFireFeedbackTimer = 0.35;
      this.emit({
        type: 'shield_deflect',
        x: muzzleCheck.x,
        y: muzzleCheck.y,
        slot: p.slot,
        label: '弹药耗尽!',
      });
      return;
    }

    slot.ammo = Math.max(0, slot.ammo - 1);
    p.lastUsedWeaponKind = 'ranged';

    const def = WEAPON_DEFS[slot.type];
    const lvIdx = (slot.level - 1) as 0 | 1 | 2;
    const rapidMult = p.rapidTimer > 0 ? 0.68 : 1;
    const berserkMult = p.berserkTimer > 0 ? 0.72 : 1;
    const relicRateMult = this.hasRelic('overclock_mag') ? 0.85 : 1;
    const tacticsRateMult = Math.max(0.7, 1 - p.scrolls.tactics * 0.05);
    const gunAtkMult = this.loadout.weaponAttackMults?.[slot.type] ?? 1;
    const gunSpdMult = this.loadout.weaponSpeedMults?.[slot.type] ?? 1;
    const geneSpdMult = this.loadout.attackSpeedMult ?? 1;
    const supplyMachineMult = p.supplyEffects?.includes('machine') ? 0.84 : 1;
    const jamMult = (p.weaponJamTimer ?? 0) > 0 ? 1.45 : 1;
    p.fireCooldown =
      def.fireRates[lvIdx] *
      rapidMult *
      berserkMult *
      relicRateMult *
      tacticsRateMult *
      gunSpdMult *
      geneSpdMult *
      supplyMachineMult *
      jamMult;
    p.recoilTimer = chargeRatio !== undefined && chargeRatio >= 0.85 ? 0.14 : 0.09;

    const relicDmgMult = this.hasRelic('overclock_mag') ? 1.25 : 1;
    const surgeMult = p.surgeTimer > 0 ? 1.25 : 1;
    const tacticsDmgMult = 1.16 ** p.scrolls.tactics;
    const perfectCrit = p.perfectDodgeTimer > 0 ? 1.45 : 1;
    const geneCritMult =
      (this.loadout.critChance ?? 0) > 0 && Math.random() < (this.loadout.critChance ?? 0)
        ? 1.6
        : 1;
    p.shotCount = (p.shotCount ?? 0) + 1;
    const isFocusEligible =
      Boolean(def.chargeTime && def.chargeTime > 0) || def.projectilesPerShot[lvIdx] === 1;
    const focusStacks = isFocusEligible ? Math.min(3, p.focusMissStacks ?? 0) : 0;
    const focusDmgMult = 1 + focusStacks * 0.18;
    if (def.chargeTime && def.chargeTime > 0) {
      p.focusChargeBonus = 0;
    }
    const triggerDynamo = this.hasRelic('chain_dynamo') && p.shotCount % 4 === 0;
    const muzzle = this.getMuzzlePosition(p);
    const shots = spawnWeaponProjectiles(
      p,
      muzzle.x,
      muzzle.y,
      () => this.allocId(),
      this.loadout.rangedDamageMult *
        gunAtkMult *
        relicDmgMult *
        surgeMult *
        tacticsDmgMult *
        perfectCrit *
        geneCritMult *
        focusDmgMult,
      chargeRatio
    );
    for (const s of shots) {
      if (triggerDynamo) s.chainLightning = true;
      this.projectiles.push(s);
    }
    if (chargeRatio !== undefined && chargeRatio >= 0.85) {
      this.spawnShockwave(muzzle.x, muzzle.y, 44, def.accentColor, 0.22);
      this.addShake(0.14);
    }

    // Weapon-specific muzzle signature VFX!
    if (slot.type === 'spread' || slot.type === 'inferno_spread') {
      this.spawnShockwave(
        muzzle.x,
        muzzle.y,
        slot.type === 'inferno_spread' ? 38 : 26,
        slot.type === 'inferno_spread' ? '#fb923c' : '#ef4444',
        0.16
      );
    } else if (slot.type === 'laser' || slot.type === 'prism_laser') {
      this.spawnShockwave(
        muzzle.x,
        muzzle.y,
        slot.type === 'prism_laser' ? 34 : 24,
        slot.type === 'prism_laser' ? '#e879f9' : '#38bdf8',
        0.15
      );
    } else if (slot.type === 'nova_homing') {
      this.spawnShockwave(muzzle.x, muzzle.y, 32, '#c084fc', 0.18);
    } else if (slot.type === 'storm_vulcan') {
      this.lightningArcs.push({
        id: this.allocId(),
        x1: muzzle.x,
        y1: muzzle.y,
        x2: muzzle.x + p.facing * 26,
        y2: muzzle.y + (Math.random() - 0.5) * 18,
        color: '#38bdf8',
        age: 0,
        maxAge: 0.1,
      });
    } else if (slot.type === 'gorgon_cannon') {
      this.spawnShockwave(muzzle.x, muzzle.y, 40, '#f97316', 0.2);
      this.addShake(0.14);
    } else if (slot.type === 'phantom_railgun') {
      this.spawnShockwave(muzzle.x, muzzle.y, 34, '#818cf8', 0.18);
      this.lightningArcs.push({
        id: this.allocId(),
        x1: muzzle.x,
        y1: muzzle.y,
        x2: muzzle.x + p.facing * 42,
        y2: muzzle.y + (Math.random() - 0.5) * 14,
        color: '#818cf8',
        age: 0,
        maxAge: 0.12,
      });
    } else if (slot.type === 'frostbite_howitzer') {
      this.spawnShockwave(muzzle.x, muzzle.y, 36, '#38bdf8', 0.18);
    } else if (slot.type === 'crimson_hive') {
      this.spawnShockwave(muzzle.x, muzzle.y, 34, '#f43f5e', 0.18);
    } else if (slot.type === 'leviathan_torpedo') {
      this.spawnShockwave(muzzle.x, muzzle.y, 40, '#0ea5e9', 0.2);
      this.addShake(0.14);
    } else if (slot.type === 'aegis_star_cannon') {
      this.spawnShockwave(muzzle.x, muzzle.y, 42, '#6366f1', 0.2);
      this.lightningArcs.push({
        id: this.allocId(),
        x1: muzzle.x,
        y1: muzzle.y,
        x2: muzzle.x + p.facing * 52,
        y2: muzzle.y + (Math.random() - 0.5) * 16,
        color: '#c7d2fe',
        age: 0,
        maxAge: 0.14,
      });
      this.addShake(0.16);
    } else if (slot.type === 'omega_cataclysm') {
      // 轩辕射日天弓: golden bowstring release ring
      this.spawnShockwave(muzzle.x, muzzle.y, 44, '#f59e0b', 0.2);
      this.addShake(0.14);
    } else if (slot.type === 'hivemind_oblivion') {
      // 诛仙万剑归宗匣: imperial sword-array ring
      this.spawnShockwave(muzzle.x, muzzle.y, 42, '#d946ef', 0.2);
    }

    this.emit({
      type: 'shoot',
      x: muzzle.x,
      y: muzzle.y,
      weapon: slot.type,
      level: slot.level,
      slot: p.slot,
    });
  }

  private updateMovingPlatforms(dt: number): void {
    for (const plat of this.platforms) {
      if (plat.moveAxis) {
        if (plat.baseX === undefined) plat.baseX = plat.x;
        if (plat.baseY === undefined) plat.baseY = plat.y;
        plat.prevX = plat.x;
        plat.prevY = plat.y;
        const offset =
          Math.sin(this.time * (plat.moveSpeed ?? 1.5) + (plat.movePhase ?? 0)) *
          (plat.moveAmp ?? 100);
        if (plat.moveAxis === 'x') {
          plat.x = plat.baseX + offset;
        } else {
          plat.y = plat.baseY + offset;
        }
      }

      // Interactive Crumble Slab lifecycle (shaking -> collapsed -> intact)
      if (plat.surface === 'crumble') {
        if (plat.crumbleState === 'shaking') {
          plat.crumbleTimer = Math.max(0, (plat.crumbleTimer ?? 0) - dt);
          if (plat.crumbleTimer <= 0) {
            plat.crumbleState = 'collapsed';
            plat.crumbleTimer = 3.0;
          }
        } else if (plat.crumbleState === 'collapsed') {
          plat.crumbleTimer = Math.max(0, (plat.crumbleTimer ?? 0) - dt);
          if (plat.crumbleTimer <= 0) {
            plat.crumbleState = 'intact';
            plat.crumbleTimer = 0;
          }
        }
      }

      // Interactive Holographic / Astral Phase Platform cycle
      if (plat.surface === 'phase_deck') {
        const period = plat.phasePeriod ?? 4.4;
        const t = (this.time + (plat.phaseOffset ?? 0)) % period;
        const solidSpan = period * 0.68;
        plat.phaseSolid = t < solidSpan;
        plat.phaseWarning = t >= solidSpan - 0.65 && t < solidSpan;
      }

      // Interactive Superheated / Electrified Hazard Deck cycle (safe -> warning -> active pulse)
      if (plat.surface === 'hazard_deck') {
        const period = 4.3;
        const t = (this.time + (plat.phaseOffset ?? 0)) % period;
        plat.hazardWarning = t >= 2.4 && t < 3.3;
        plat.hazardActive = t >= 3.3;
      }
    }
  }

  private getGroundPlatformUnder(p: PlayerState): Platform | null {
    const bottom = p.y + p.height;
    for (const plat of this.platforms) {
      if (plat.surface === 'crumble' && plat.crumbleState === 'collapsed') continue;
      if (plat.surface === 'phase_deck' && plat.phaseSolid === false) continue;
      const refX = plat.prevX ?? plat.x;
      const refY = plat.prevY ?? plat.y;
      const overlap =
        (p.x + p.width - 5 > plat.x && p.x + 5 < plat.x + plat.width) ||
        (p.x + p.width - 5 > refX && p.x + 5 < refX + plat.width);
      if (!overlap) continue;
      if (Math.abs(bottom - refY) <= 10 || Math.abs(bottom - plat.y) <= 10) {
        return plat;
      }
    }
    return null;
  }

  private isStandingOnOneWay(p: PlayerState): boolean {
    const bottom = p.y + p.height;
    for (const plat of this.platforms) {
      if (!plat.oneWay) continue;
      if (plat.surface === 'crumble' && plat.crumbleState === 'collapsed') continue;
      if (plat.surface === 'phase_deck' && plat.phaseSolid === false) continue;
      if (
        p.x + p.width - 5 > plat.x &&
        p.x + 5 < plat.x + plat.width &&
        Math.abs(bottom - plat.y) <= 8
      ) {
        return true;
      }
    }
    return false;
  }

  private getWalkableSurfaces(): Array<{
    x: number;
    y: number;
    width: number;
    oneWay: boolean;
    surface?: Platform['surface'];
    prevY?: number;
  }> {
    if (this.walkableSurfacesTick === this.tick) {
      return this.walkableSurfacesCache;
    }
    const list = this.walkableSurfacesCache;
    let count = 0;
    for (let i = 0; i < this.platforms.length; i++) {
      const plat = this.platforms[i];
      if (plat.surface === 'crumble' && plat.crumbleState === 'collapsed') continue;
      if (plat.surface === 'phase_deck' && plat.phaseSolid === false) continue;
      const slot = list[count];
      if (slot) {
        slot.x = plat.x;
        slot.y = plat.y;
        slot.width = plat.width;
        slot.oneWay = plat.oneWay;
        slot.surface = plat.surface;
        slot.prevY = plat.prevY;
      } else {
        list.push({
          x: plat.x,
          y: plat.y,
          width: plat.width,
          oneWay: plat.oneWay,
          surface: plat.surface,
          prevY: plat.prevY,
        });
      }
      count++;
    }
    for (let i = 0; i < this.bridges.length; i++) {
      const seg = this.bridges[i];
      if (seg.state !== 'destroyed') {
        const slot = list[count];
        if (slot) {
          slot.x = seg.x;
          slot.y = seg.y;
          slot.width = seg.width;
          slot.oneWay = false;
          slot.surface = undefined;
          slot.prevY = undefined;
        } else {
          list.push({ x: seg.x, y: seg.y, width: seg.width, oneWay: false });
        }
        count++;
      }
    }
    list.length = count;
    this.walkableSurfacesTick = this.tick;
    return list;
  }

  private updateCamera(dt: number): void {
    const alive = this.players.filter((p) => p.active && !p.dead);
    if (alive.length === 0) return;

    const leadX = Math.max(...alive.map((p) => p.x));
    const avgX = alive.reduce((sum, p) => sum + p.x, 0) / alive.length;
    const anchorX = alive.length === 2 ? avgX * 0.6 + leadX * 0.4 : leadX;

    const desired = Math.max(
      0,
      Math.min(this.bossLockCameraX, anchorX - this.viewWidth * 0.36)
    );
    if (desired > this.cameraX) {
      const alpha = 1 - Math.exp(-8.5 * dt);
      this.cameraX += (desired - this.cameraX) * alpha;
    } else if (this.cameraX - desired > 160 && !this.boss.active) {
      const alpha = 1 - Math.exp(-4.0 * dt);
      this.cameraX += (desired - this.cameraX) * alpha;
    }

    if (!this.boss.active && !this.boss.defeated && this.cameraX >= this.bossLockCameraX - 180) {
      this.boss.active = true;
      this.addShake(0.5);
      this.emit({ type: 'boss_wake', x: this.boss.x, y: this.boss.y + 160, heavy: true });
    }

    const zone = getZoneForStageX(this.stage.zones, leadX);
    if (zone.index > this.lastZoneIndex) {
      this.lastZoneIndex = zone.index;
      // Nano-Plating relic refreshes energy barrier on entering a new zone
      if (this.hasRelic('nano_plating')) {
        for (const p of alive) {
          p.barrierTimer = Math.max(p.barrierTimer, 6);
        }
      }
    }
  }

  private updateBridges(dt: number): void {
    const alive = this.players.filter((p) => p.active && !p.dead);

    for (const seg of this.bridges) {
      if (seg.state === 'intact') {
        const triggered = alive.some((p) => p.x + p.width > seg.x + 10);
        if (triggered) {
          seg.state = 'warning';
          seg.timer = 0.72 + seg.segmentIndex * 0.04;
          this.emit({ type: 'bridge_warn', x: seg.x + seg.width / 2, y: seg.y });
        }
      } else if (seg.state === 'warning') {
        seg.timer -= dt;
        if (seg.timer <= 0) {
          seg.state = 'destroyed';
          this.addShake(0.38);
          this.emit({
            type: 'bridge_boom',
            x: seg.x + seg.width / 2,
            y: seg.y + 12,
            heavy: true,
          });
        }
      }
    }
  }

  private restoreAllPlayersAtCheckpoint(cp: Checkpoint): void {
    for (const p of this.players) {
      if (!p.active) continue;
      if (p.dead) {
        p.dead = false;
        p.respawnTimer = 0;
        p.x = cp.x + (p.slot === 2 ? 38 : 0);
        p.y = cp.y - PLAYER_HEIGHT;
        p.vx = 0;
        p.vy = 0;
        p.prone = false;
        p.height = PLAYER_HEIGHT;
      }
      // Restore FULL HP, FULL starting lives, clear debuffs, reset mobility cooldowns & grant brief shield!
      p.hp = p.maxHp;
      p.lives = Math.max(p.lives, this.startingLives);
      p.chillTimer = 0;
      p.dodgeCooldown = 0;
      p.grapple.cooldown = 0;
      p.airJumpsLeft = this.loadout.maxAirJumps;
      p.barrierTimer = Math.max(p.barrierTimer, 3.0);
      p.invulnTimer = Math.max(p.invulnTimer, 1.8);
      // Full status restoration includes full ammo, cooled melee, and cleared disarm
      p.weapons[0].ammo = p.weapons[0].maxAmmo;
      p.weapons[1].ammo = p.weapons[1].maxAmmo;
      p.meleeHeat = 0;
      p.meleeOverheatTimer = 0;
      p.disarmedSlot = null;
      p.disarmSourceEnemyId = null;
      p.disarmManualSwitched = false;
    }
  }

  private activateCheckpointIfReached(candidates: PlayerState[]): void {
    if (candidates.length === 0 || this.checkpoints.length === 0) return;

    for (const cp of this.checkpoints) {
      if (cp.index <= this.activeCheckpointIndex) continue;
      // Generous trigger so jumping over or crossing slightly past the beacon always lights it!
      const reached = candidates.some((p) => p.x + p.width >= cp.x - 42);
      if (reached) {
        for (const prev of this.checkpoints) {
          if (prev.index <= cp.index) prev.activated = true;
        }
        // Strictly monotonic: activeCheckpointIndex can NEVER roll back to a previous node!
        this.activeCheckpointIndex = Math.max(this.activeCheckpointIndex, cp.index);
        this.restoreAllPlayersAtCheckpoint(cp);
        this.spawnShockwave(cp.x, cp.y - 36, 108, '#10b981', 0.42);
        this.emit({
          type: 'checkpoint',
          x: cp.x,
          y: cp.y - 44,
          label: `检查点点亮 · 全状态回复!`,
          heavy: true,
        });
      }
    }
  }

  private updateCheckpoints(): void {
    const alive = this.players.filter((p) => p.active && !p.dead);
    this.activateCheckpointIfReached(alive);
  }

  private computeLeadAimAngle(
    sx: number,
    sy: number,
    target: PlayerState | null,
    projectileSpeed: number
  ): number {
    if (!target) return Math.PI;
    const tx = target.x + target.width / 2;
    const ty = target.y + target.height / 2;
    const dist = Math.hypot(tx - sx, ty - sy);
    const flightTime = Math.min(0.65, dist / Math.max(120, projectileSpeed));
    const predX = tx + target.vx * flightTime * 0.72;
    const predY = ty + target.vy * flightTime * 0.42;
    return Math.atan2(predY - sy, predX - sx);
  }

  private hasIncomingPlayerBullet(e: EnemyState, rangeX: number, rangeY: number): boolean {
    const ex = e.x + e.width / 2;
    const ey = e.y + e.height / 2;
    for (const b of this.projectiles) {
      if (b.owner === 'enemy') continue;
      const dx = ex - b.x;
      const dy = ey - b.y;
      if (Math.abs(dx) <= rangeX && Math.abs(dy) <= rangeY && Math.sign(b.vx) === Math.sign(dx)) {
        return true;
      }
    }
    return false;
  }

  private updateEnemies(dt: number): void {
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    let activeAttackers = this.enemies.filter(
      (e) => e.activated && (e.state === 'windup' || e.state === 'attack')
    ).length;

    const surfaces = this.getWalkableSurfaces();
    const stageDiff = getStageEnemyDifficulty(this.stageId);
    const diffCadence = Math.max(
      0.42,
      (0.86 - this.loadout.difficultyTier * 0.08) * stageDiff.cadenceMult
    );
    const baseMoveDt = dt * stageDiff.moveSpeedMult;

    for (const e of this.enemies) {
      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += GRAVITY * 0.75 * dt;
        continue;
      }

      if (!e.activated) {
        if (e.x < this.cameraX + this.viewWidth + 140 && e.x > this.cameraX - 120) {
          e.activated = true;
          e.state = 'patrol';
          if (e.isMiniBoss && e.miniBossName) {
            this.addShake(0.32);
          }
        } else {
          continue;
        }
      }

      // Never cull an active Mini-Boss just for walking left of camera edge
      if (!e.isMiniBoss && e.x < this.cameraX - 300) {
        e.state = 'ko';
        e.koTimer = 0;
        continue;
      }

      if ((e.tacticTimer ?? 0) > 0) e.tacticTimer = Math.max(0, (e.tacticTimer ?? 0) - dt);
      if ((e.guardFlashTimer ?? 0) > 0) e.guardFlashTimer = Math.max(0, (e.guardFlashTimer ?? 0) - dt);
      if ((e.chillTimer ?? 0) > 0) {
        e.chillTimer = Math.max(0, (e.chillTimer ?? 0) - dt);
        if (e.fireCooldown > 0) e.fireCooldown += dt * 0.35;
      }
      const moveDt = baseMoveDt * ((e.chillTimer ?? 0) > 0 ? 0.65 : 1);

      // Stunned stagger recovery (triggered by melee, war hammer, EMP & shield shatter)
      if (e.state === 'stunned') {
        e.stunTimer -= dt;
        e.x += e.vx * dt;
        e.vx *= Math.pow(0.08, dt);
        if (e.stunTimer <= 0) {
          e.state = 'patrol';
        }
        continue;
      }

      const target = this.findNearestPlayer(e.x, e.y, alivePlayers);
      // Bespoke AI + 2 Unique Invulnerable Special Skills for all 10 Stage-Exclusive Mini-Bosses
      if (e.isMiniBoss && e.miniBossKind) {
        if (e.specialSkillCooldown === undefined) {
          e.specialSkillCooldown = 4.6;
        }
        if (e.specialSkill) {
          const ox = e.x + e.width / 2;
          const oy = e.y + e.height / 2;
          const done = stepSpecialSkillRuntime(e.specialSkill, ox, oy, {
            dt,
            cameraX: this.cameraX,
            viewWidth: this.viewWidth,
            target,
            alivePlayers,
            allocId: () => this.allocId(),
            pushProjectile: (proj) => this.projectiles.push(proj),
            pushZone: (zone) => this.specialSkillZones.push(zone),
            spawnShockwave: (sx, sy, rad, col, dur) => this.spawnShockwave(sx, sy, rad, col, dur),
            addShake: (amt) => this.addShake(amt),
            healOwner: (amt) => {
              e.hp = Math.min(e.maxHp, e.hp + amt);
            },
            damagePlayer: (pl, amt, fromPit) => this.damagePlayer(pl, amt, fromPit),
            triggerPerfectDodge: (pl, dx, dy) => this.triggerPerfectDodge(pl, dx, dy),
          });
          // Keep Mini-Boss grounded cleanly while executing invulnerable Special Skill
          const prevBottom = e.y + e.height;
          e.vx *= Math.pow(0.08, dt);
          e.vy = Math.min(820, e.vy + GRAVITY * dt);
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          this.resolveEnemyGround(e, prevBottom, surfaces, false);
          if (done) {
            const finishedId = e.specialSkill.id;
            const list = MINI_BOSS_SPECIAL_SKILLS[e.miniBossKind];
            const finishedDef = list.find((s) => s.id === finishedId);
            e.specialSkill = null;
            e.specialSkillCooldown = finishedDef?.cooldown ?? 8.5;
            this.specialSkillZones = this.specialSkillZones.filter(
              (z) => !(z.sourceEnemyId === e.id && z.kind === 'tether')
            );
          }
          continue;
        } else {
          e.specialSkillCooldown = Math.max(0, e.specialSkillCooldown - dt);
          if (
            e.specialSkillCooldown <= 0 &&
            target &&
            Math.hypot(target.x - e.x, target.y - e.y) < 640
          ) {
            this.triggerMiniBossSpecialSkill(e);
            continue;
          }
        }

        stepMiniBossBehavior(e, target, {
          dt,
          time: this.time,
          cameraX: this.cameraX,
          viewWidth: this.viewWidth,
          worldWidth: this.worldWidth,
          alivePlayers,
          surfaces,
          stageCadenceMult: diffCadence,
          stageMoveMult: stageDiff.moveSpeedMult * ((e.chillTimer ?? 0) > 0 ? 0.7 : 1),
          stageProjSpeedMult: stageDiff.projectileSpeedMult,
          eliteDamage: stageDiff.eliteDamage,
          allocId: () => this.allocId(),
          pushProjectile: (proj) => this.projectiles.push(proj),
          spawnShockwave: (sx, sy, rad, col, dur) => this.spawnShockwave(sx, sy, rad, col, dur),
          spawnFireZone: (fx, fy, fw, dur) => {
            this.hazards.push({
              id: this.allocId(),
              kind: 'fire',
              x: fx,
              y: fy,
              width: fw,
              age: 0,
              maxAge: dur,
              tickTimer: 0.12,
            });
          },
          spawnCryoZone: (fx, fy, fw, dur) => {
            this.hazards.push({
              id: this.allocId(),
              kind: 'cryo',
              x: fx,
              y: fy,
              width: fw,
              age: 0,
              maxAge: dur,
              tickTimer: 0.12,
            });
          },
          addShake: (amt) => this.addShake(amt),
          checkBodyContact: (enemy, pls, bodyDmg) => this.checkEnemyBodyContact(enemy, pls, bodyDmg),
          resolveGround: (enemy, pb, surfs, allowFall) =>
            this.resolveEnemyGround(enemy, pb, surfs, allowFall),
        });
        continue;
      }

      const tx = target ? target.x + target.width / 2 : e.x - 100;
      const ty = target ? target.y + target.height / 2 : e.y;
      const dx = tx - (e.x + e.width / 2);
      const dy = ty - (e.y + e.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      if (e.state !== 'attack' && e.state !== 'recover') {
        e.facing = dx >= 0 ? 1 : -1;
      }
      e.aimAngle = Math.atan2(dy, dx);
      e.phase += dt;

      if (e.archetype === 'falcon_capsule') {
        e.vx = -155;
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.phase * 3.8) * 34;
        continue;
      }

      if (e.archetype === 'wall_pod') {
        continue;
      }

      // === FLEEING TREASURE SCOUT: Stage-Scaled Hit-Count Shield + Timed Escape ===
      if (e.archetype === 'treasure_scout') {
        if ((e.shieldFlashTimer ?? 0) > 0) {
          e.shieldFlashTimer = Math.max(0, (e.shieldFlashTimer ?? 0) - dt);
        }
        e.fleeTimer = Math.max(0, (e.fleeTimer ?? 14) - dt);
        if (e.fleeTimer <= 0) {
          // Escaped via emergency warp! Vanishes cleanly with no reward.
          e.escaped = true;
          e.state = 'ko';
          e.koTimer = 0;
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 74, '#38bdf8', 0.3);
          continue;
        }

        // Run away from nearest player; reverse cleanly if approaching Boss lock wall or stage edge
        let fleeDir: 1 | -1 = dx >= 0 ? -1 : 1;
        if (e.x > this.bossLockCameraX - 180) fleeDir = -1;
        else if (e.x < Math.max(80, this.cameraX - 40)) fleeDir = 1;
        e.facing = fleeDir;

        const fleeSpeed = (182 + this.stageId * 6) * ((e.chillTimer ?? 0) > 0 ? 0.65 : 1);
        e.vx = fleeDir * fleeSpeed;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);

        const prevBottom = e.y + e.height;
        e.x = Math.max(60, Math.min(this.bossLockCameraX - 120, e.x + e.vx * dt));
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
        const landed = Math.abs(e.vy) <= 1;

        // Agile leap when nearing platform edge or periodically dodging player fire
        if (landed) {
          const probeX = e.x + (fleeDir > 0 ? e.width + 26 : -26);
          const hasAheadGround = surfaces.some(
            (s) => probeX >= s.x && probeX <= s.x + s.width && Math.abs(s.y - (e.y + e.height)) <= 64
          );
          if (!hasAheadGround || (dist < 170 && Math.sin(e.phase * 5.2) > 0.72)) {
            e.vy = -485;
          }
        }
        if (e.y > WATER_Y - 10) {
          // Emergency thruster hop out of pit so treasure scout never suicides before player can catch it
          e.y = WATER_Y - 12;
          e.vy = -590;
        }
        continue;
      }

      // === BERSERKER MECH ELITE: Dash-Slam + Vertical Jump-Slam vs Elevated Players ===
      if (e.archetype === 'berserker_mech') {
        const wasOnGround = Math.abs(e.vy) <= 1;
        const wasAirborne = e.vy > 120;
        e.vy = Math.min(840, e.vy + GRAVITY * dt);
        const prevBottom = e.y + e.height;
        if (e.state === 'windup') {
          e.vx *= Math.pow(0.05, dt);
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.44;
            e.vx = e.facing * (e.elite ? 515 : 455);
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          this.checkEnemyBodyContact(e, alivePlayers, 2);
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.92;
            e.vx = 0;
            e.fireCooldown = 1.12 * diffCadence;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.pow(0.1, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
          }
        } else {
          // Intelligent vertical Jump-Slam when target camps on elevated platform!
          if (
            target &&
            wasOnGround &&
            dy < -75 &&
            Math.abs(dx) < 330 &&
            (e.tacticTimer ?? 0) <= 0
          ) {
            e.vy = -650;
            e.vx = e.facing * 240;
            e.tacticTimer = 2.6;
            this.spawnShockwave(e.x + e.width / 2, e.y + e.height, 58, '#f97316', 0.24);
          } else if (wasOnGround) {
            e.vx = Math.abs(dx) > 90 ? e.facing * 122 : 0;
          }
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0 && dist < 480 && Math.abs(dy) < 120 && target) {
            e.state = 'windup';
            e.windupTimer = 0.46 * stageDiff.windupMult;
          }
        }

        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        // Seismic shockwave on heavy landing after Jump-Slam
        if (wasAirborne && e.vy === 0) {
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height, 96, '#f97316', 0.28);
          for (const p of alivePlayers) {
            if (p.grounded && Math.abs(p.x + p.width / 2 - (e.x + e.width / 2)) < 98) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
              } else {
                this.damagePlayer(p, 1, false);
              }
            }
          }
        }
        if (e.state !== 'recover') {
          this.checkEnemyBodyContact(e, alivePlayers, 1);
        }
        continue;
      }

      // === RUNNER: Agile Trooper that Leaps Incoming Gunfire + Close-Range Lunge Slash ===
      if (e.archetype === 'runner') {
        const wasOnGround = Math.abs(e.vy) <= 1;
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);

        if (e.state === 'windup') {
          e.vx *= Math.pow(0.1, dt);
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.24;
            e.vx = e.facing * 380;
            e.vy = -205;
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          this.checkEnemyBodyContact(e, alivePlayers, 1);
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.36;
            e.vx = 0;
            e.fireCooldown = 0.9 * diffCadence;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.pow(0.08, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
          }
        } else {
          const runSpeed = e.elite ? 238 : 198;
          e.vx = e.facing * runSpeed;
          // Smart tactical bullet-vault over incoming low player fire!
          if (
            wasOnGround &&
            (e.tacticTimer ?? 0) <= 0 &&
            this.hasIncomingPlayerBullet(e, 190, 38)
          ) {
            e.vy = -485;
            e.tacticTimer = 1.6;
          }
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0 && dist < 155 && Math.abs(dy) < 80 && target) {
            e.state = 'windup';
            e.windupTimer = 0.28 * stageDiff.windupMult;
          }
        }

        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
        if (e.y > WATER_Y + 40) {
          e.state = 'ko';
          e.koTimer = 0;
        }
        if (e.state !== 'recover') {
          this.checkEnemyBodyContact(e, alivePlayers, 1);
        }
        continue;
      }

      // === DISARM BLADE (缴械猎刃兵): Disarm-First Priority Hunter AI + Relentless Shadow-Step Pursuit ===
      if (e.archetype === 'disarm_blade') {
        const prevBottom = e.y + e.height;
        const wasOnGround = Math.abs(e.vy) < 12;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        if ((e.disarmCooldown ?? 0) > 0) {
          e.disarmCooldown = Math.max(0, (e.disarmCooldown ?? 0) - dt);
        }

        // Priority #1: Lock onto nearest UNDISARMED player first!
        const undisarmedPlayers = alivePlayers.filter((pl) => !pl.disarmedSlot);
        const huntTarget = this.findNearestPlayer(
          e.x,
          e.y,
          undisarmedPlayers.length > 0 ? undisarmedPlayers : alivePlayers
        );
        e.disarmPriorityActive = Boolean(huntTarget && !huntTarget.disarmedSlot);
        const htx = huntTarget ? huntTarget.x + huntTarget.width / 2 : tx;
        const hty = huntTarget ? huntTarget.y + huntTarget.height / 2 : ty;
        const hdx = htx - (e.x + e.width / 2);
        const hdy = hty - (e.y + e.height / 2);
        const hdist = Math.hypot(hdx, hdy) || 1;

        if (e.state === 'windup') {
          e.vx *= Math.pow(0.05, dt);
          e.windupTimer -= dt;
          if (huntTarget) {
            e.facing = hdx >= 0 ? 1 : -1;
          }
          if (e.windupTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = e.disarmSubState === 'combo' ? 0.24 : 0.3;
            const lungeSpeed =
              e.disarmSubState === 'combo'
                ? e.elite
                  ? 560
                  : 510
                : e.disarmPriorityActive
                  ? e.elite
                    ? 630
                    : 575
                  : e.elite
                    ? 520
                    : 470;
            e.vx = e.facing * lungeSpeed;
            if (huntTarget && huntTarget.y + huntTarget.height < e.y + 12) {
              e.vy = -370;
            }
            this.spawnShockwave(
              e.x + e.width / 2,
              e.y + e.height / 2,
              52,
              e.disarmPriorityActive ? '#f43f5e' : '#c084fc',
              0.22
            );
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          // Extended disarm blade strike reach during hunter lunge!
          const strikePad = e.disarmPriorityActive ? 24 : 18;
          for (const p of alivePlayers) {
            const hitX =
              p.x + p.width > e.x - strikePad && p.x < e.x + e.width + strikePad;
            const hitY =
              p.y + p.height > e.y - 10 && p.y < e.y + e.height + 10;
            if (hitX && hitY) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
                continue;
              }
              if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
                this.damagePlayer(p, 1, false);
                if (!p.dead && ((e.disarmCooldown ?? 0) <= 0 || !p.disarmedSlot)) {
                  this.applyPlayerDisarm(p, e);
                  e.disarmCooldown = 1.25;
                }
              }
            }
          }
          if (e.stateTimer <= 0) {
            const enraged = e.hp <= e.maxHp * 0.65 || e.disarmPriorityActive;
            if (enraged && e.disarmSubState !== 'combo' && huntTarget && hdist < 265) {
              // Relentless follow-up cross-slash if target is still undisarmed or hunter is enraged!
              e.disarmSubState = 'combo';
              e.state = 'windup';
              e.windupTimer = 0.18;
              e.facing = hdx >= 0 ? 1 : -1;
            } else {
              e.disarmSubState = 'stalk';
              e.state = 'recover';
              e.stateTimer = e.disarmPriorityActive ? (e.elite ? 0.28 : 0.34) : e.elite ? 0.44 : 0.56;
              e.vx = 0;
              e.fireCooldown =
                (e.disarmPriorityActive ? (e.elite ? 0.42 : 0.58) : e.elite ? 0.85 : 1.08) *
                diffCadence;
            }
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.pow(0.08, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.disarmSubState = 'stalk';
          }
        } else {
          // Disarm-Priority Mode: Hyper-aggressive pursuit + shadow-step gap-close + bullet evade!
          const chaseSpeed = e.disarmPriorityActive
            ? e.elite
              ? 365
              : 325
            : e.elite
              ? 235
              : 210;
          if (huntTarget) {
            e.facing = hdx >= 0 ? 1 : -1;
            if (!e.disarmPriorityActive && Math.abs(hdx) < 88) {
              // Tactical skirmish spacing once target is already disarmed
              e.vx = -e.facing * 155;
            } else {
              e.vx = Math.abs(hdx) > 44 ? e.facing * chaseSpeed : e.facing * 120;
            }
          }
          // Shadow-step gap-close dash when hunting an undisarmed player at mid-range!
          if (
            e.disarmPriorityActive &&
            huntTarget &&
            hdist > 170 &&
            hdist < 400 &&
            Math.abs(hdy) < 130 &&
            (e.tacticTimer ?? 0) <= 0
          ) {
            e.disarmSubState = 'hunt_dash';
            e.tacticTimer = 1.05;
            e.vx = e.facing * (e.elite ? 620 : 560);
            if (wasOnGround && hdy < -24) e.vy = -420;
            this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 42, '#f43f5e', 0.18);
          }
          // Vertical leap when player holds elevated platform
          if (wasOnGround && huntTarget && hdy < -44 && Math.abs(hdx) < 310 && (e.tacticTimer ?? 0) <= 0) {
            e.vy = -615;
            e.tacticTimer = 0.85;
          }
          // Reactive bullet-evade dash straight toward target!
          if (
            huntTarget &&
            (e.tacticTimer ?? 0) <= 0 &&
            this.hasIncomingPlayerBullet(e, 245, 52)
          ) {
            e.disarmSubState = 'evade';
            e.tacticTimer = e.disarmPriorityActive ? 0.95 : 1.45;
            e.vy = wasOnGround ? -460 : e.vy;
            e.vx = e.facing * (e.disarmPriorityActive ? 510 : 420);
            this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 36, '#a855f7', 0.18);
          }
          e.fireCooldown -= dt;
          const strikeRange = e.disarmPriorityActive ? 245 : 195;
          if (e.fireCooldown <= 0 && huntTarget && hdist < strikeRange && Math.abs(hdy) < 110) {
            e.disarmSubState = 'telegraph';
            e.state = 'windup';
            e.windupTimer = (e.disarmPriorityActive ? 0.26 : 0.36) * stageDiff.windupMult;
            e.vx = 0;
          }
        }

        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
        if (e.y > WATER_Y + 40) {
          e.state = 'ko';
          e.koTimer = 0;
        }
        continue;
      }

      // === ASSASSIN NINJA: Reactive Shadow-Blink Ambush + Shuriken Cross-Slash ===
      if (e.archetype === 'assassin_ninja') {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.stealthAlpha = e.state === 'patrol' ? 0.45 + 0.35 * Math.sin(e.phase * 6) : 1;

        if (e.state === 'windup') {
          e.vx *= Math.pow(0.08, dt);
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.26;
            e.vx = e.facing * (e.elite ? 555 : 490);
            this.fireEnemyAttack(e, target); // Fan of shurikens while lunging!
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          this.checkEnemyBodyContact(e, alivePlayers, 1);
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.48;
            e.vx = 0;
            e.fireCooldown = (e.elite ? 1.05 : 1.38) * diffCadence;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.pow(0.1, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
          }
        } else {
          e.vx = Math.abs(dx) > 120 ? e.facing * 224 : -e.facing * 108;
          e.fireCooldown -= dt;
          const evadingFire =
            target && (e.tacticTimer ?? 0) <= 0 && this.hasIncomingPlayerBullet(e, 210, 44);
          if ((e.fireCooldown <= 0 && dist < 560 && target) || evadingFire) {
            if (evadingFire) e.tacticTimer = 2.2;
            const blinkOffset = evadingFire ? -target!.facing * 98 : dx >= 0 ? -120 : 120;
            const candidateX = Math.max(
              this.cameraX + 32,
              Math.min(this.cameraX + this.viewWidth - e.width - 32, target!.x + blinkOffset)
            );
            this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 34, '#e879f9', 0.2);
            e.x = candidateX;
            e.y = Math.min(e.y, target!.y - 6);
            this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 38, '#e879f9', 0.22);
            e.facing = target!.x >= e.x ? 1 : -1;
            e.state = 'windup';
            e.windupTimer = 0.3 * stageDiff.windupMult;
          }
        }

        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
        if (e.y > WATER_Y + 40) {
          e.state = 'ko';
          e.koTimer = 0;
        }
        continue;
      }

      // === LASER SENTINEL: Hovering Orbital Beam Turret with Evade + Cooling Opening ===
      if (e.archetype === 'laser_sentinel') {
        const hoverY = e.baseY + Math.sin(e.phase * 2.5) * 20;
        e.y += (hoverY - e.y) * Math.min(1, dt * 4);

        if (e.state === 'windup') {
          e.windupTimer -= dt;
          if (e.windupTimer > 0.25 && target) {
            e.beamTargetX = target.x + target.width / 2;
            e.beamTargetY = target.y + target.height / 2;
          }
          if (e.windupTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.44;
            this.addShake(0.18);
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          const sx = e.x + e.width / 2;
          const sy = e.y + e.height / 2;
          const bx = e.beamTargetX ?? sx - 320;
          const by = e.beamTargetY ?? sy + 180;
          for (const p of alivePlayers) {
            if (this.pointToSegmentDist(p.x + p.width / 2, p.y + p.height / 2, sx, sy, bx, by) < 22) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
                continue;
              }
              if (p.invulnTimer > 0 || p.barrierTimer > 0) continue;
              this.damagePlayer(p, 1, false);
            }
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 1.05;
            e.beamTargetX = undefined;
            e.beamTargetY = undefined;
            e.fireCooldown = (e.elite ? 1.5 : 1.95) * diffCadence;
          }
        } else if (e.state === 'recover') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
          }
        } else {
          // Reactive vertical reposition when taking sustained fire
          if (e.hitFlashTimer > 0 && (e.tacticTimer ?? 0) <= 0) {
            e.tacticTimer = 2.4;
            e.baseY = e.baseY > 240 ? Math.max(135, e.baseY - 75) : Math.min(320, e.baseY + 75);
          }
          e.fireCooldown -= dt;
          const inRange =
            dist < 760 && e.x > this.cameraX + 20 && e.x < this.cameraX + this.viewWidth - 20;
          if (e.fireCooldown <= 0 && inRange && target) {
            e.state = 'windup';
            e.windupTimer = 0.72 * stageDiff.windupMult;
            e.beamTargetX = target.x + target.width / 2;
            e.beamTargetY = target.y + target.height / 2;
          }
        }
        continue;
      }

      // === BOMBER JET: High-Altitude Air-Strike Jet Dropping Timed Cluster Bombs ===
      if (e.archetype === 'bomber_jet') {
        const leftBound = Math.max(80, this.cameraX + 90);
        const rightBound = Math.min(this.worldWidth - 160, this.cameraX + this.viewWidth - 130);
        if (e.vx === 0) e.vx = -225;
        if (e.x < leftBound) e.vx = Math.abs(e.vx);
        if (e.x > rightBound) e.vx = -Math.abs(e.vx);
        e.facing = e.vx >= 0 ? 1 : -1;
        e.x += e.vx * moveDt;
        e.y = e.baseY + Math.sin(e.phase * 3.1) * 18;

        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(e.x + e.width / 2 - tx) < 400) {
          this.fireEnemyAttack(e, target);
          e.fireCooldown = (e.elite ? 0.92 : 1.18) * diffCadence;
        }
        continue;
      }

      // === Tactical Guard / Reposition / Recover handling for tactical ground/air units ===
      if (e.state === 'recover') {
        const prevBottom = e.y + e.height;
        e.vx *= Math.pow(0.08, dt);
        if (e.archetype !== 'hover_drone' && e.archetype !== 'turret') {
          e.vy = Math.min(820, e.vy + GRAVITY * dt);
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          this.resolveEnemyGround(e, prevBottom, surfaces, false);
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'patrol';
        }
        continue;
      }

      if (e.state === 'guard' && e.archetype === 'shield_trooper') {
        const prevBottom = e.y + e.height;
        e.vx = 0;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        e.stateTimer -= dt;
        if (e.shieldBroken) {
          e.state = 'patrol';
        } else if (e.stateTimer <= 0) {
          // Immediately retaliate out of guard with a counter-mortar!
          e.state = 'windup';
          e.windupTimer = 0.38;
        }
        continue;
      }

      if (e.state === 'reposition') {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.vx = 0;
          e.state = 'patrol';
        }
        continue;
      }

      // === HYDRO SERPENT (Stage 3): Leaps out of waterfall pools in high arcs & spits 3-way aqua lances! ===
      if (e.archetype === 'hydro_serpent') {
        if (e.state === 'windup') {
          e.windupTimer -= dt;
          e.y += Math.sin(e.phase * 14) * 28 * dt;
          if (e.windupTimer <= 0) {
            this.fireEnemyAttack(e, target);
            e.state = 'attack';
            e.stateTimer = 0.72;
            e.vy = 180;
            e.fireCooldown = (e.elite ? 1.25 : 1.55) * diffCadence;
          }
        } else if (e.state === 'attack') {
          e.vy = Math.min(720, e.vy + GRAVITY * 0.65 * dt);
          e.y += e.vy * dt;
          if (e.y >= e.baseY) {
            e.y = e.baseY;
            e.vy = 0;
            e.state = 'patrol';
          }
        } else {
          // Coil & patrol laterally near its waterfall pool, then surge skyward to attack!
          e.x += Math.sin(e.phase * 1.9) * 55 * moveDt;
          e.y = e.baseY + Math.sin(e.phase * 4.2) * 14;
          e.fireCooldown -= dt;
          const inRange =
            dist < 760 && e.x > this.cameraX + 18 && e.x < this.cameraX + this.viewWidth - 18;
          if (e.fireCooldown <= 0 && inRange && target) {
            e.vy = -520;
            e.y = Math.max(185, e.baseY - 130);
            this.spawnShockwave(e.x + e.width / 2, e.baseY + 24, 54, '#06b6d4', 0.28);
            e.state = 'windup';
            e.windupTimer = 0.44 * stageDiff.windupMult;
          }
        }
        this.checkEnemyBodyContact(e, alivePlayers, 1);
        continue;
      }

      // === ALIEN BROODMOTHER (Stage 6): Floating Hive-Sac Firing Bio-Spores & Hatching Xeno Swarmers! ===
      if (e.archetype === 'alien_broodmother') {
        const desiredX = tx + Math.cos(e.phase * 1.15) * 230;
        const desiredY = Math.max(105, Math.min(285, e.baseY + Math.sin(e.phase * 2.2) * 42));
        e.vx += ((desiredX - e.x) * 1.9 - e.vx) * Math.min(1, dt * 3.4);
        e.vy += ((desiredY - e.y) * 2.2 - e.vy) * Math.min(1, dt * 3.4);
        e.x = Math.max(this.cameraX + 40, Math.min(this.cameraX + this.viewWidth - e.width - 40, e.x + e.vx * moveDt));
        e.y += e.vy * dt;

        // Periodically hatch an agile xeno_spitter below (strictly capped at 2 per broodmother!)
        e.tacticTimer = (e.tacticTimer ?? 2.4) - dt;
        const maxHatch = e.elite ? 2 : 1;
        if (e.tacticTimer <= 0 && (e.spawnedCount ?? 0) < maxHatch && target && dist < 740) {
          e.tacticTimer = 4.6;
          e.spawnedCount = (e.spawnedCount ?? 0) + 1;
          const child = this.buildEnemy(e.x + 8, e.y + e.height, 'xeno_spitter', undefined, false);
          child.activated = true;
          child.state = 'patrol';
          child.hp = Math.round(child.hp * 0.65);
          child.maxHp = child.hp;
          child.vy = -120;
          this.enemies.push(child);
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height, 48, '#a3e635', 0.26);
        }

        if (e.state === 'windup') {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            this.fireEnemyAttack(e, target);
            e.fireCooldown = (e.elite ? 1.55 : 1.95) * diffCadence;
            e.state = 'patrol';
          }
        } else {
          e.fireCooldown -= dt;
          const inRange = dist < 780 && e.x > this.cameraX + 20 && e.x < this.cameraX + this.viewWidth - 20;
          if (e.fireCooldown <= 0 && inRange && target && activeAttackers < MAX_CONCURRENT_ATTACKERS) {
            e.state = 'windup';
            e.windupTimer = 0.45 * stageDiff.windupMult;
            activeAttackers++;
          }
        }
        continue;
      }

      // === JUNGLE STALKER (Stage 1): Agile Canopy Guerrilla Leaping & Firing Venom Bursts ===
      if (e.archetype === 'jungle_stalker' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.vx = dist > 230 ? e.facing * 155 : dist < 130 ? -e.facing * 145 : Math.sin(e.phase * 4) * 70;
        if ((e.tacticTimer ?? 0) <= 0 && dist < 340 && e.vy === 0) {
          e.tacticTimer = 2.6;
          e.vy = -440;
          e.vx = (dist < 170 ? -e.facing : e.facing) * 210;
        }
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
      }

      // === CYBER SPIDER (Stage 2): Scuttling Quantum Drone Laying Proximity Shock Mines ===
      if (e.archetype === 'cyber_spider' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.vx = dist > 165 ? e.facing * 188 : dist < 95 ? -e.facing * 155 : e.facing * 95;
        if ((e.tacticTimer ?? 0) <= 0 && dist < 320 && e.vy === 0) {
          e.tacticTimer = 2.4;
          e.vy = -400;
        }
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }

      // === FROST YETI (Stage 4): Hulking Ice Brute with Cryo-Boulder Hurl & Leap Shockwave Slam! ===
      if (e.archetype === 'frost_yeti' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(840, e.vy + GRAVITY * dt);
        e.vx = dist > 140 ? e.facing * 112 : 0;
        if (dist < 190 && (e.tacticTimer ?? 0) <= 0 && e.vy === 0) {
          // Frost Leap Slam!
          e.tacticTimer = 3.2;
          e.vy = -450;
          e.vx = e.facing * 185;
          e.state = 'attack';
          e.stateTimer = 0.7;
        }
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }
      if (e.archetype === 'frost_yeti' && e.state === 'attack') {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(920, e.vy + GRAVITY * 1.1 * dt);
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        e.stateTimer -= dt;
        if (e.vy === 0 || e.stateTimer <= 0) {
          // Ground frost shockwave!
          const slamX = e.x + e.width / 2;
          const slamY = e.y + e.height;
          this.spawnShockwave(slamX, slamY, 115, '#7dd3fc', 0.34);
          this.addShake(0.28);
          for (const p of alivePlayers) {
            if (Math.hypot(p.x + p.width / 2 - slamX, p.y + p.height - slamY) < 112) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, slamX, slamY);
              } else if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
                p.chillTimer = Math.max(p.chillTimer, 2.0);
                this.damagePlayer(p, 1, false);
              }
            }
          }
          e.vx = 0;
          e.state = 'recover';
          e.stateTimer = 0.6;
        }
        continue;
      }

      // === PYRO JUGGERNAUT (Stage 5): Heavy Napalm Furnace Trooper with Close-Range Thermal Ring! ===
      if (e.archetype === 'pyro_juggernaut' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.vx = dist > 175 ? e.facing * 88 : 0;
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        if (dist < 125 && (e.tacticTimer ?? 0) <= 0) {
          e.tacticTimer = 3.0;
          const cx = e.x + e.width / 2;
          const cy = e.y + e.height / 2;
          this.spawnShockwave(cx, cy, 108, '#f97316', 0.3);
          this.addShake(0.22);
          for (const p of alivePlayers) {
            if (Math.hypot(p.x + p.width / 2 - cx, p.y + p.height / 2 - cy) < 105) {
              if (p.dodgeTimer > 0) this.triggerPerfectDodge(p, cx, cy);
              else if (p.invulnTimer <= 0 && p.barrierTimer <= 0) this.damagePlayer(p, 1, false);
            }
          }
        }
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }

      // === XENO SPITTER (Stage 6): Fast Sprinting & Pouncing Acid Xenomorph Hound! ===
      if (e.archetype === 'xeno_spitter' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(840, e.vy + GRAVITY * dt);
        e.vx = dist > 150 ? e.facing * 205 : dist < 95 ? -e.facing * 130 : e.facing * 120;
        if ((e.tacticTimer ?? 0) <= 0 && dist < 260 && e.vy === 0) {
          e.tacticTimer = 2.1;
          e.vy = -440;
          e.vx = e.facing * 265;
        }
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, true);
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }

      // === ABYSS DIVER (Stage 7): Buoyant Deep-Sea Harpoon Commando Strafing & Jet-Dashing! ===
      if (e.archetype === 'abyss_diver' && e.state === 'patrol' && target) {
        const desiredX = tx + (e.x > tx ? 225 : -225) + Math.sin(e.phase * 1.9) * 55;
        const desiredY = Math.max(125, Math.min(480, ty - 70 + Math.cos(e.phase * 2.5) * 48));
        const targetVx = Math.max(-220, Math.min(220, (desiredX - e.x) * 2.0));
        const targetVy = Math.max(-180, Math.min(180, (desiredY - e.y) * 2.2));
        e.vx += (targetVx - e.vx) * Math.min(1, dt * 4.5);
        e.vy += (targetVy - e.vy) * Math.min(1, dt * 4.5);
        if ((e.tacticTimer ?? 0) <= 0 && dist < 260) {
          e.tacticTimer = 2.6;
          e.vx = -e.facing * 320;
          e.vy = -120;
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 42, '#0ea5e9', 0.24);
        }
        const diverRightCap = Math.max(e.x, this.cameraX + this.viewWidth - e.width - 24);
        e.x = Math.max(this.cameraX + 24, Math.min(diverRightCap, e.x + e.vx * moveDt));
        e.y += e.vy * dt;
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }

      // === MAGMA GOLEM (Stage 8): Volcanic Obsidian Colossus with Leap Magma-Slam! ===
      if (e.archetype === 'magma_golem' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(860, e.vy + GRAVITY * dt);
        e.vx = dist > 155 ? e.facing * 102 : 0;
        if (dist < 220 && (e.tacticTimer ?? 0) <= 0 && e.vy === 0) {
          e.tacticTimer = 3.1;
          e.vy = -485;
          e.vx = e.facing * 205;
          e.state = 'attack';
          e.stateTimer = 0.78;
        }
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }
      if (e.archetype === 'magma_golem' && e.state === 'attack') {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(940, e.vy + GRAVITY * 1.15 * dt);
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        e.stateTimer -= dt;
        if (e.vy === 0 || e.stateTimer <= 0) {
          const slamX = e.x + e.width / 2;
          const slamY = e.y + e.height;
          this.spawnShockwave(slamX, slamY, 130, '#ff5500', 0.34);
          this.hazards.push({
            id: this.allocId(),
            kind: 'fire',
            x: slamX - 55,
            y: slamY,
            width: 110,
            age: 0,
            maxAge: 3.4,
            tickTimer: 0,
          });
          this.addShake(0.32);
          for (const p of alivePlayers) {
            if (Math.hypot(p.x + p.width / 2 - slamX, p.y + p.height - slamY) < 122) {
              if (p.dodgeTimer > 0) this.triggerPerfectDodge(p, slamX, slamY);
              else if (p.invulnTimer <= 0 && p.barrierTimer <= 0) this.damagePlayer(p, 1, false);
            }
          }
          e.vx = 0;
          e.state = 'recover';
          e.stateTimer = 0.62;
        }
        continue;
      }

      // === ORBITAL VALKYRIE (Stage 9): High-Speed Zero-G Jet Striker Flanking Overhead! ===
      if (e.archetype === 'orbital_valkyrie' && e.state === 'patrol' && target) {
        const orbitSide = Math.sin(e.phase * 1.45) >= 0 ? 1 : -1;
        const desiredX = tx + orbitSide * 245;
        const desiredY = Math.max(95, Math.min(310, ty - 145 + Math.sin(e.phase * 3.1) * 44));
        const targetVx = Math.max(-280, Math.min(280, (desiredX - e.x) * 2.4));
        const targetVy = Math.max(-220, Math.min(220, (desiredY - e.y) * 2.4));
        e.vx += (targetVx - e.vx) * Math.min(1, dt * 5.2);
        e.vy += (targetVy - e.vy) * Math.min(1, dt * 5.0);
        if ((e.tacticTimer ?? 0) <= 0 && this.hasIncomingPlayerBullet(e, 190, 46)) {
          e.tacticTimer = 2.4;
          e.vy = e.y > 210 ? -360 : 280;
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 40, '#818cf8', 0.22);
        }
        const valkRightCap = Math.max(e.x, this.cameraX + this.viewWidth - e.width - 24);
        e.x = Math.max(this.cameraX + 24, Math.min(valkRightCap, e.x + e.vx * moveDt));
        e.y = Math.max(80, Math.min(430, e.y + e.vy * dt));
      }

      // === VOID ARCHON (Stage 10): Astral Dimensional Teleporter Blinking Around the Player! ===
      if (e.archetype === 'void_archon' && e.state === 'patrol' && target) {
        e.y = Math.max(115, Math.min(450, e.baseY + Math.sin(e.phase * 2.4) * 46));
        e.tacticTimer = (e.tacticTimer ?? 2.8) - dt;
        if (e.tacticTimer <= 0 && dist < 680) {
          e.tacticTimer = e.elite ? 2.5 : 3.2;
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 48, '#f43f5e', 0.24);
          const side = e.x > tx ? -1 : 1;
          e.x = Math.max(
            this.cameraX + 42,
            Math.min(this.cameraX + this.viewWidth - e.width - 42, tx + side * 225)
          );
          e.baseY = Math.max(145, Math.min(410, ty - 75));
          e.y = e.baseY;
          e.facing = tx >= e.x ? 1 : -1;
          this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 54, '#fef08a', 0.26);
        }
      }

      // === CRYO TROOPER: Armored Frost Soldier Advancing & Kiting Behind Ice Zones ===
      if (e.archetype === 'cryo_trooper' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vy = Math.min(820, e.vy + GRAVITY * dt);
        e.vx = dist > 205 ? e.facing * 105 : dist < 130 ? -e.facing * 96 : 0;
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
      }

      // === SNIPER: Smart Marksman with Tactical Backstep Vault when Rushed or Suppressed ===
      if (e.archetype === 'sniper' && e.state === 'patrol' && target) {
        const underFire = this.hasIncomingPlayerBullet(e, 180, 42);
        if (((dist < 245 && Math.abs(dy) < 85) || underFire) && (e.tacticTimer ?? 0) <= 0) {
          e.state = 'reposition';
          e.stateTimer = 0.38;
          e.tacticTimer = 2.2;
          e.vx = -e.facing * 285;
          e.vy = -270;
          e.fireCooldown = Math.min(e.fireCooldown, 0.28);
          continue;
        } else if (dist < 165 && Math.abs(dy) < 75) {
          const prevBottom = e.y + e.height;
          e.vx = -e.facing * 145;
          e.x += e.vx * moveDt;
          this.resolveEnemyGround(e, prevBottom, surfaces, false);
        }
      }

      // === SHIELD TROOPER: Advances Aggressively While Shielded ===
      if (e.archetype === 'shield_trooper' && e.state === 'patrol' && target) {
        const prevBottom = e.y + e.height;
        e.vx = dist > 140 ? e.facing * (e.shieldBroken ? 118 : 92) : 0;
        e.x += e.vx * moveDt;
        this.resolveEnemyGround(e, prevBottom, surfaces, false);
        this.checkEnemyBodyContact(e, alivePlayers, 1);
      }

      // === HOVER DRONE: Flanking Orbit ===
      if (e.archetype === 'hover_drone') {
        const desiredX = tx + Math.cos(e.phase * 1.75) * 205;
        const desiredY = Math.max(110, Math.min(310, ty - 155 + Math.sin(e.phase * 2.6) * 40));
        e.vx += ((desiredX - e.x) * 2.5 - e.vx) * Math.min(1, dt * 4.2);
        e.vy += ((desiredY - e.y) * 2.5 - e.vy) * Math.min(1, dt * 4.2);
        e.x += e.vx * moveDt;
        e.y += e.vy * dt;
      }

      // Ranged enemy attack state machine with clear telegraph & post-shot tactical recovery
      if (e.state === 'windup') {
        e.windupTimer -= dt;
        if (e.windupTimer <= 0) {
          this.fireEnemyAttack(e, target);
          const baseCd =
            e.archetype === 'sniper'
              ? 1.24
              : e.archetype === 'turret'
                ? 1.16
                : e.archetype === 'cryo_trooper'
                  ? 1.32
                  : e.archetype === 'mortar_bomber'
                    ? 1.72
                    : e.archetype === 'shield_trooper'
                      ? 1.48
                      : e.archetype === 'frost_yeti'
                        ? 1.65
                        : e.archetype === 'pyro_juggernaut'
                          ? 1.35
                          : e.archetype === 'cyber_spider'
                            ? 1.45
                            : 1.22;
          e.fireCooldown = baseCd * diffCadence * (e.elite ? 0.8 : 1);
          if (
            e.archetype === 'sniper' ||
            e.archetype === 'shield_trooper' ||
            e.archetype === 'cryo_trooper' ||
            e.archetype === 'jungle_stalker'
          ) {
            e.state = 'recover';
            e.stateTimer = e.archetype === 'shield_trooper' ? 0.56 : 0.44;
            if (e.archetype === 'cryo_trooper' || e.archetype === 'jungle_stalker') {
              e.vx = -e.facing * (e.archetype === 'jungle_stalker' ? 190 : 135);
              if (e.archetype === 'jungle_stalker') e.vy = -240;
            }
          } else {
            e.state = 'patrol';
          }
        }
      } else {
        e.fireCooldown -= dt;
        const inRange =
          dist < 820 && e.x > this.cameraX + 20 && e.x < this.cameraX + this.viewWidth - 20;
        if (e.fireCooldown <= 0 && inRange && target && activeAttackers < MAX_CONCURRENT_ATTACKERS) {
          e.state = 'windup';
          const baseWindup =
            e.archetype === 'sniper'
              ? 0.36
              : e.archetype === 'cryo_trooper'
                ? 0.36
                : e.archetype === 'mortar_bomber' || e.archetype === 'frost_yeti'
                  ? 0.44
                  : e.archetype === 'shield_trooper' || e.archetype === 'pyro_juggernaut'
                    ? 0.4
                    : 0.32;
          e.windupTimer = baseWindup * stageDiff.windupMult;
          activeAttackers++;
        }
      }
    }

    this.enemies = this.enemies.filter((e) => !(e.state === 'ko' && e.koTimer <= 0));
  }

  private pointToSegmentDist(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  }

  private resolveEnemyGround(
    e: EnemyState,
    prevBottom: number,
    surfaces: Array<{ x: number; y: number; width: number; oneWay: boolean }>,
    leapAtEdge: boolean
  ): void {
    for (const s of surfaces) {
      if (e.x + e.width - 4 > s.x && e.x + 4 < s.x + s.width) {
        if (prevBottom <= s.y + 14 && e.y + e.height >= s.y && e.vy >= 0) {
          e.y = s.y - e.height;
          e.vy = 0;
          const edgeX = e.facing > 0 ? e.x + e.width + 12 : e.x - 12;
          if (edgeX < s.x || edgeX > s.x + s.width) {
            if (leapAtEdge) {
              e.vy = -510;
            } else {
              e.x = Math.max(s.x + 4, Math.min(s.x + s.width - e.width - 4, e.x));
              e.vx = 0;
            }
          }
          break;
        }
      }
    }
  }

  private fireEnemyAttack(e: EnemyState, target: PlayerState | null = null): void {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height * 0.42;
    const projStartIdx = this.projectiles.length;
    const stageDiff = getStageEnemyDifficulty(this.stageId);

    if (e.archetype === 'sniper') {
      // Predictive lead-aimed high-velocity marksman burst (parryable!)
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 485) : e.aimAngle;
      e.aimAngle = leadAngle;
      const speeds = e.elite ? [510, 445] : [485];
      for (const speed of speeds) {
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_orb',
          level: 1,
          x: cx,
          y: cy,
          vx: Math.cos(leadAngle) * speed,
          vy: Math.sin(leadAngle) * speed,
          radius: 6.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.6,
          baseX: cx,
          baseY: cy,
          angle: leadAngle,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'turret') {
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 395) : e.aimAngle;
      const snapped = Math.round(leadAngle / (Math.PI / 6)) * (Math.PI / 6);
      const speed = 395;
      const spread = e.elite ? [-0.22, 0, 0.22] : [-0.14, 0.14];
      for (const offset of spread) {
        const a = snapped + offset;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_orb',
          level: 1,
          x: cx,
          y: cy,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: 7,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.8,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'shield_trooper') {
      const targetVx = target
        ? Math.max(-390, Math.min(390, (target.x + target.width / 2 - cx + target.vx * 0.35) / 0.88))
        : e.facing * 310;
      this.projectiles.push({
        id: this.allocId(),
        owner: 'enemy',
        weapon: 'enemy_mortar',
        level: 1,
        x: cx + e.facing * 16,
        y: cy - 8,
        vx: targetVx,
        vy: -435,
        radius: 9,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 2.8,
        baseX: cx,
        baseY: cy,
        angle: e.aimAngle,
        hitIds: [],
        parryable: true,
      });
    } else if (e.archetype === 'mortar_bomber') {
      // Ballistic prediction mortar targeting player's projected X!
      const dx = target ? target.x + target.width / 2 - cx : e.facing * 240;
      const aimedVx = target
        ? Math.max(-420, Math.min(420, (dx + target.vx * 0.5) / 0.92))
        : e.facing * 255;
      const shots = e.elite ? [-50, 50] : [0];
      for (const extraVx of shots) {
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_mortar',
          level: 2,
          x: cx,
          y: cy - 12,
          vx: aimedVx + extraVx,
          vy: -510,
          radius: 9.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 3.1,
          baseX: cx,
          baseY: cy,
          angle: e.aimAngle,
          hitIds: [],
          parryable: true,
          leavesFireZone: true,
        });
      }
    } else if (e.archetype === 'assassin_ninja') {
      // 3-way razor shuriken fan with lead aim (all parryable!)
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 465) : e.aimAngle;
      const fan = e.elite ? [-0.26, -0.1, 0.1, 0.26] : [-0.2, 0, 0.2];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_shuriken',
          level: 1,
          x: cx,
          y: cy,
          vx: Math.cos(a) * 465,
          vy: Math.sin(a) * 465,
          radius: 7.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.2,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'cryo_trooper') {
      // Freezing lead-aimed cryo cone that chills players and freezes the floor!
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 365) : e.aimAngle;
      const fan = e.elite ? [-0.22, -0.07, 0.07, 0.22] : [-0.16, 0, 0.16];
      for (let i = 0; i < fan.length; i++) {
        const a = leadAngle + fan[i];
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_cryo',
          level: 1,
          x: cx + e.facing * 14,
          y: cy,
          vx: Math.cos(a) * 365,
          vy: Math.sin(a) * 365 + 42,
          radius: 8,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 1.9,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
          leavesCryoZone: i === Math.floor(fan.length / 2),
        });
      }
    } else if (e.archetype === 'bomber_jet') {
      // Drop aerial cluster bombs with downward gravity
      const count = e.elite ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const spreadVx = (i - (count - 1) / 2) * 85;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_bomb',
          level: 2,
          x: cx + spreadVx * 0.2,
          y: e.y + e.height + 4,
          vx: e.vx * 0.35 + spreadVx,
          vy: 45,
          radius: 9.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 3.2,
          baseX: cx,
          baseY: cy,
          angle: Math.PI / 2,
          hitIds: [],
          parryable: true,
          leavesFireZone: true,
        });
      }
    } else if (e.archetype === 'hover_drone') {
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 405) : e.aimAngle;
      const speed = 405;
      const fan = e.elite ? [-0.18, 0, 0.18] : [-0.11, 0.11];
      for (const offset of fan) {
        const a = leadAngle + offset;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_orb',
          level: 1,
          x: cx,
          y: cy + 8,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: 6.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.4,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'jungle_stalker') {
      // Stage 1 Guerrilla: 3-dart curved toxic venom burst
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 415) : e.aimAngle;
      const fan = e.elite ? [-0.24, -0.08, 0.08, 0.24] : [-0.18, 0, 0.18];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_acid',
          level: 1,
          x: cx + e.facing * 12,
          y: cy - 4,
          vx: Math.cos(a) * 415,
          vy: Math.sin(a) * 415 - 65,
          radius: 7,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.2,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'cyber_spider') {
      // Stage 2 Quantum Spider: deploys hovering armed proximity shock mines toward player!
      const count = e.elite ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const tossVx = e.facing * (145 + i * 75);
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_mine',
          level: e.elite ? 2 : 1,
          x: cx + e.facing * 12,
          y: cy,
          vx: tossVx,
          vy: -135 - i * 40,
          radius: 10,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 3.4,
          baseX: cx,
          baseY: cy,
          angle: 0,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'hydro_serpent') {
      // Stage 3 Waterfall Serpent: high-pressure 3-way aqua-lance fan!
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 485) : e.aimAngle;
      const fan = e.elite ? [-0.28, -0.1, 0.1, 0.28] : [-0.2, 0, 0.2];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_water',
          level: 2,
          x: cx + e.facing * 14,
          y: cy - 6,
          vx: Math.cos(a) * 485,
          vy: Math.sin(a) * 485,
          radius: 7.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.3,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'frost_yeti') {
      // Stage 4 Frost Brute: hurls heavy arcing cryo-boulders that freeze the ground on impact!
      const dx = target ? target.x + target.width / 2 - cx : e.facing * 260;
      const aimedVx = Math.max(-410, Math.min(410, dx / 0.85));
      const shots = e.elite ? [-55, 55] : [0];
      for (const offVx of shots) {
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_cryo',
          level: 2,
          x: cx + e.facing * 18,
          y: cy - 14,
          vx: aimedVx + offVx,
          vy: -340,
          radius: 11.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.8,
          baseX: cx,
          baseY: cy,
          angle: e.aimAngle,
          hitIds: [],
          parryable: true,
          leavesCryoZone: true,
        });
      }
    } else if (e.archetype === 'pyro_juggernaut') {
      // Stage 5 Furnace Trooper: sweeping multi-ember napalm stream leaving fire zones!
      const baseAngle = target ? this.computeLeadAimAngle(cx, cy, target, 360) : e.aimAngle;
      const fan = e.elite ? [-0.22, -0.07, 0.07, 0.22] : [-0.15, 0, 0.15];
      for (let i = 0; i < fan.length; i++) {
        const a = baseAngle + fan[i];
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_flame',
          level: 2,
          x: cx + e.facing * 20,
          y: cy,
          vx: Math.cos(a) * 370,
          vy: Math.sin(a) * 370 + 30,
          radius: 9.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 1.55,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
          leavesFireZone: i === Math.floor(fan.length / 2),
        });
      }
    } else if (e.archetype === 'xeno_spitter') {
      // Stage 6 Alien Hound: spits twin arcing corrosive acid globs
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 390) : e.aimAngle;
      const fan = e.elite ? [-0.18, 0, 0.18] : [-0.1, 0.1];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_acid',
          level: 2,
          x: cx + e.facing * 16,
          y: cy - 4,
          vx: Math.cos(a) * 390,
          vy: Math.sin(a) * 390 - 95,
          radius: 8,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.3,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'alien_broodmother') {
      // Stage 6 Hive Mother: launches homing bio-spores + acid spray!
      const baseAngle = target ? Math.atan2(target.y + 24 - cy, target.x + 17 - cx) : Math.PI;
      this.projectiles.push({
        id: this.allocId(),
        owner: 'enemy',
        weapon: 'boss_homing',
        level: 2,
        x: cx,
        y: cy + 12,
        vx: Math.cos(baseAngle) * 235,
        vy: Math.sin(baseAngle) * 235,
        radius: 8.5,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.1,
        baseX: cx,
        baseY: cy,
        angle: baseAngle,
        hitIds: [],
        parryable: true,
      });
      for (const off of [-0.35, 0.35]) {
        const a = baseAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_acid',
          level: 1,
          x: cx,
          y: cy + 10,
          vx: Math.cos(a) * 340,
          vy: Math.sin(a) * 340 - 40,
          radius: 7,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.1,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'abyss_diver') {
      // Stage 7 Abyssal Commando: fires twin high-pressure hydro-torpedoes!
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 470) : e.aimAngle;
      const fan = e.elite ? [-0.22, 0, 0.22] : [-0.12, 0.12];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_water',
          level: 2,
          x: cx + e.facing * 14,
          y: cy,
          vx: Math.cos(a) * 470,
          vy: Math.sin(a) * 470,
          radius: 8,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.4,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'magma_golem') {
      // Stage 8 Magma Golem: hurls blazing molten lava boulders that ignite the floor!
      const dx = target ? target.x + target.width / 2 - cx : e.facing * 260;
      const aimedVx = Math.max(-420, Math.min(420, dx / 0.82));
      const shots = e.elite ? [-65, 65] : [0];
      for (const offVx of shots) {
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_mortar',
          level: 2,
          x: cx + e.facing * 18,
          y: cy - 16,
          vx: aimedVx + offVx,
          vy: -370,
          radius: 11.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.9,
          baseX: cx,
          baseY: cy,
          angle: e.aimAngle,
          hitIds: [],
          parryable: true,
          leavesFireZone: true,
        });
      }
    } else if (e.archetype === 'orbital_valkyrie') {
      // Stage 9 Space Valkyrie: fires ultra-fast twin orbital plasma sniper bolts!
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 540) : e.aimAngle;
      const fan = e.elite ? [-0.14, 0, 0.14] : [-0.07, 0.07];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'boss_beam',
          level: 2,
          x: cx + e.facing * 14,
          y: cy,
          vx: Math.cos(a) * 540,
          vy: Math.sin(a) * 540,
          radius: 7.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.3,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (e.archetype === 'void_archon') {
      // Stage 10 Void Archon: fires 3-way crimson-gold astral void star-orbs!
      const leadAngle = target ? this.computeLeadAimAngle(cx, cy, target, 420) : e.aimAngle;
      const fan = e.elite ? [-0.28, -0.09, 0.09, 0.28] : [-0.2, 0, 0.2];
      for (const off of fan) {
        const a = leadAngle + off;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_void',
          level: 2,
          x: cx,
          y: cy,
          vx: Math.cos(a) * 420,
          vy: Math.sin(a) * 420,
          radius: 8.5,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 2.6,
          baseX: cx,
          baseY: cy,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    }

    // Apply progressive stage projectile speed & elite damage scaling across all enemy archetypes
    for (let i = projStartIdx; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.weapon !== 'enemy_mortar' && p.weapon !== 'enemy_bomb' && p.weapon !== 'enemy_mine') {
        p.vx *= stageDiff.projectileSpeedMult;
        p.vy *= stageDiff.projectileSpeedMult;
      }
      if (e.elite) {
        p.damage = Math.max(p.damage, stageDiff.eliteDamage);
      }
    }
  }

  private checkEnemyBodyContact(
    e: EnemyState,
    players: PlayerState[],
    damage: number
  ): void {
    for (const p of players) {
      if (
        p.x < e.x + e.width - 6 &&
        p.x + p.width > e.x + 6 &&
        p.y < e.y + e.height - 6 &&
        p.y + p.height > e.y + 6
      ) {
        if (p.dodgeTimer > 0) {
          this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
          continue;
        }
        if (p.invulnTimer > 0 || p.barrierTimer > 0) continue;
        this.damagePlayer(p, damage, false);
      }
    }
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss.active) return;

    if (boss.defeated) {
      boss.explosionTimer -= dt;
      if (Math.random() < dt * 16) {
        this.emit({
          type: 'explosion',
          x: boss.x + Math.random() * 220,
          y: boss.y + 60 + Math.random() * 320,
          heavy: true,
        });
      }
      if (boss.explosionTimer <= 0 && this.status === 'playing') {
        this.status = 'victory';
        this.emit({ type: 'victory', x: boss.x + 90, y: boss.y + 220, heavy: true });
      }
      return;
    }

    boss.animPhase += dt;
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    const target = this.findNearestPlayer(boss.x, boss.y + boss.coreOffsetY, alivePlayers);
    const hpRatio = boss.coreHp / Math.max(1, boss.coreMaxHp);

    // Frequent Boss Arena tactical ammo air-drops so players can sustain firefights!
    this.bossAmmoDropTimer -= dt;
    if (this.bossAmmoDropTimer <= 0 && alivePlayers.length > 0) {
      const activeArenaAmmo = this.pickups.filter(
        (pk) => !pk.collected && pk.kind === 'ammo_crate' && pk.x >= this.bossLockCameraX - 40
      ).length;
      const anyLowAmmo = alivePlayers.some((p) => {
        const cur = p.weapons[p.activeWeaponIndex];
        return cur.ammo <= Math.ceil(cur.maxAmmo * 0.4);
      });
      if (activeArenaAmmo < 2) {
        const dropX =
          this.bossLockCameraX + 180 + ((this.tick * 73) % 440);
        this.spawnPickup(dropX, 140, 'ammo_crate', 1);
      }
      this.bossAmmoDropTimer = this.hardMode
        ? anyLowAmmo
          ? 3.6
          : 5.2
        : anyLowAmmo
          ? 4.2
          : 6.0;
    }

    const coreX = boss.x + boss.coreOffsetX;
    const coreY = boss.y + boss.coreOffsetY;
    if ((boss.shieldFlashTimer ?? 0) > 0) {
      boss.shieldFlashTimer = Math.max(0, (boss.shieldFlashTimer ?? 0) - dt);
    }

    // === Boss Unique Invulnerable Special Skills (3 Signature Skills per Boss!) ===
    if (boss.specialSkillCooldown === undefined) {
      boss.specialSkillCooldown = 5.6;
    }
    if (boss.specialSkill) {
      const done = stepSpecialSkillRuntime(boss.specialSkill, coreX, coreY, {
        dt,
        cameraX: this.cameraX,
        viewWidth: this.viewWidth,
        target,
        alivePlayers,
        allocId: () => this.allocId(),
        pushProjectile: (proj) => this.projectiles.push(proj),
        pushZone: (zone) => this.specialSkillZones.push(zone),
        spawnShockwave: (sx, sy, rad, col, dur) => this.spawnShockwave(sx, sy, rad, col, dur),
        addShake: (amt) => this.addShake(amt),
        healOwner: (amt) => {
          this.boss.coreHp = Math.min(this.boss.coreMaxHp, this.boss.coreHp + amt);
        },
        damagePlayer: (pl, amt, fromPit) => this.damagePlayer(pl, amt, fromPit),
        triggerPerfectDodge: (pl, dx, dy) => this.triggerPerfectDodge(pl, dx, dy),
      });
      if (done) {
        const finishedId = boss.specialSkill.id;
        const finishedDef = BOSS_SPECIAL_SKILLS[boss.kind].find((s) => s.id === finishedId);
        boss.specialSkill = null;
        boss.specialSkillCooldown = Math.max(
          6.8,
          (finishedDef?.cooldown ?? 9.5) - (boss.phase - 1) * 1.1
        );
        this.specialSkillZones = this.specialSkillZones.filter(
          (z) => !(z.sourceBoss && z.kind === 'tether')
        );
      }
      // Calm articulated appendages during Special Skill so player can read & dodge cleanly
      if (boss.appendages) {
        for (const app of boss.appendages) {
          if (app.phase === 'active' || app.phase === 'telegraph') {
            app.phase = 'idle';
          }
          app.forceVx = 0;
          app.forceVy = 0;
        }
      }
      // Pause normal Boss attacks while Special Skill is active so the player can read & dodge cleanly
      return;
    } else {
      boss.specialSkillCooldown = Math.max(0, boss.specialSkillCooldown - dt);
      if (boss.specialSkillCooldown <= 0 && alivePlayers.length > 0) {
        this.triggerBossSpecialSkill();
        return;
      }
    }

    // === Modular Per-Boss Unique Movement, Animated Actions & Signature Attacks ===
    const bossCtx: BossBehaviorContext = {
      boss,
      bossSpec: this.stage.bossSpec,
      stageId: this.stageId,
      cameraX: this.cameraX,
      viewWidth: this.viewWidth,
      alivePlayers,
      target,
      allocId: () => this.allocId(),
      pushProjectile: (p) => this.projectiles.push(p),
      spawnShockwave: (x, y, maxRadius, color, maxAge) =>
        this.spawnShockwave(x, y, maxRadius, color, maxAge),
      spawnOrbitalHazard: (x, width, color) => this.spawnBossOrbitalHazard(x, width, color),
      spawnFireZone: (x, y, width, duration = 3.5) => {
        this.hazards.push({
          id: this.allocId(),
          kind: 'fire',
          x,
          y,
          width,
          age: 0,
          maxAge: duration,
          tickTimer: 0,
        });
      },
      spawnGuardEnemy: (archetype, x, y, elite = true, dropPickup) => {
        const guard = this.buildEnemy(x, y, archetype, dropPickup, elite);
        guard.activated = true;
        guard.state = 'patrol';
        this.enemies.push(guard);
      },
      damagePlayer: (p, amount, fromPit) => this.damagePlayer(p, amount, fromPit),
      triggerPerfectDodge: (p, x, y) => this.triggerPerfectDodge(p, x, y),
      addShake: (amount) => this.addShake(amount),
      emit: (ev) => this.emit(ev),
      computeLeadAimAngle: (sx, sy, t, spd) => this.computeLeadAimAngle(sx, sy, t, spd),
    };

    stepBossUniqueBehavior(bossCtx, dt);

    // Phase 2 transition at <= 65% HP (regenerates 70% stage-scaled hit-count bullet shield!)
    if (boss.phase === 1 && hpRatio <= 0.65) {
      boss.phase = 2;
      const regenShield = Math.max(10, Math.round((boss.shieldHitsMax ?? 20) * 0.7));
      boss.shieldHitsLeft = Math.max(boss.shieldHitsLeft ?? 0, regenShield);
      boss.shieldFlashTimer = 0.25;
      this.spawnShockwave(coreX, coreY, 138, '#38bdf8', 0.38);
      this.hitstopTimer = 0.08;
      this.addShake(0.65);
      this.spawnPickup(boss.x - 90, boss.y + 220, 'cell_orb', 18 + this.stageId * 4);
      this.spawnPickup(boss.x - 130, boss.y + 220, 'mat_plasma', 1);
      for (const t of boss.turrets) {
        if (t.destroyed) {
          t.destroyed = false;
          t.hp = Math.round(t.maxHp * 0.65);
        }
      }
      this.emit({ type: 'boss_phase', x: coreX, y: coreY, heavy: true });
    }

    // Phase 3 transition at <= 30% HP (regenerates 85% stage-scaled hit-count bullet shield!)
    if (boss.phase === 2 && hpRatio <= 0.3) {
      boss.phase = 3;
      const regenShield = Math.max(12, Math.round((boss.shieldHitsMax ?? 20) * 0.85));
      boss.shieldHitsLeft = Math.max(boss.shieldHitsLeft ?? 0, regenShield);
      boss.shieldFlashTimer = 0.25;
      this.spawnShockwave(coreX, coreY, 152, '#a855f7', 0.42);
      this.hitstopTimer = 0.08;
      this.addShake(0.8);
      this.spawnPickup(boss.x - 95, boss.y + 210, 'cell_orb', 25 + this.stageId * 5);
      this.spawnPickup(boss.x - 140, boss.y + 210, 'mat_xeno', 1);
      if (!this.bossGuardSpawned) {
        this.bossGuardSpawned = true;
        const guardType = getPhase3GuardArchetype(boss.kind);
        const guardY =
          guardType === 'hydro_serpent'
            ? 495
            : guardType === 'abyss_diver' || guardType === 'orbital_valkyrie' || guardType === 'void_archon'
              ? 280
              : 515;
        bossCtx.spawnGuardEnemy(guardType, boss.x - 130, guardY, true, 'medkit');
        if (boss.kind === 'alien_heart') {
          bossCtx.spawnGuardEnemy('alien_broodmother', boss.x - 210, 200, true, 'cell_orb');
        } else if (boss.kind === 'red_falcon_emperor') {
          bossCtx.spawnGuardEnemy('void_archon', boss.x - 220, 210, true, 'cell_orb');
        }
      }
      this.emit({ type: 'boss_phase', x: coreX, y: coreY, heavy: true });
    }

    // === Boss Turrets / Orbit Nodes / Tentacles / Scythe Pods ===
    for (const t of boss.turrets) {
      if (t.destroyed) continue;
      const tx = boss.x + t.offsetX;
      const ty = boss.y + t.offsetY;
      if (target) {
        t.aimAngle = Math.atan2(target.y + 20 - ty, target.x + 17 - tx);
      }
      if (t.windupTimer > 0) {
        t.windupTimer -= dt;
        if (t.windupTimer <= 0) {
          fireBossTurretVolley(bossCtx, tx, ty, t.aimAngle);
          t.fireTimer = boss.phase === 3 ? 1.32 : boss.phase === 2 ? 1.58 : 1.92;
        }
      } else {
        t.fireTimer -= dt;
        if (t.fireTimer <= 0) {
          t.windupTimer = 0.48;
        }
      }
    }

    // === Tactical Aegis Shield & Exposed Core Cycle (Encourages Parrying & Punish Windows!) ===
    boss.armorTimer -= dt;
    if (boss.armorState === 'vulnerable') {
      if (boss.armorTimer <= 0) {
        boss.armorState = 'open';
        boss.armorTimer = boss.phase === 3 ? 4.4 : 5.6;
      }
    } else if (boss.armorState === 'open') {
      if (boss.armorTimer <= 0) {
        boss.armorState = 'shielded';
        boss.armorTimer = boss.phase === 3 ? 6.8 : 5.8;
        this.spawnShockwave(coreX, coreY, 110, '#38bdf8', 0.34);
        // Fire an immediate parryable orb so skilled players can shatter the shield!
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'boss_homing',
          level: boss.phase,
          x: coreX - 24,
          y: coreY - 10,
          vx: -255,
          vy: -45,
          radius: 13,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 4.4,
          baseX: coreX,
          baseY: coreY,
          angle: Math.PI,
          hitIds: [],
          parryable: true,
        });
      }
    } else if (boss.armorState === 'shielded') {
      if (boss.armorTimer <= 0) {
        boss.armorState = 'open';
        boss.armorTimer = 4.6;
      }
    }

    // === Anti-Camp Repulse Shockwave Pulse (Counterplay: Perfect Dodge or Pogo Bounce!) ===
    boss.repulseTimer -= dt;
    const nearestDistToCore = target
      ? Math.hypot(target.x + target.width / 2 - coreX, target.y + target.height / 2 - coreY)
      : 999;
    if (boss.repulseState === 'idle') {
      if (boss.repulseTimer <= 0 && nearestDistToCore < 225) {
        boss.repulseState = 'windup';
        boss.repulseTimer = 0.6;
        this.spawnShockwave(coreX, coreY, 85, '#f43f5e', 0.35);
      }
    } else if (boss.repulseState === 'windup') {
      if (boss.repulseTimer <= 0) {
        boss.repulseState = 'burst';
        boss.repulseTimer = 0.22;
        this.addShake(0.45);
        this.spawnShockwave(coreX, coreY, 240, '#fb7185', 0.32);
        this.emit({ type: 'boss_repulse', x: coreX, y: coreY, heavy: true });
        for (const p of alivePlayers) {
          const pd = Math.hypot(p.x + p.width / 2 - coreX, p.y + p.height / 2 - coreY);
          if (pd < 235) {
            if (p.dodgeTimer > 0) {
              this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
              continue;
            }
            if (p.invulnTimer > 0 || p.barrierTimer > 0) continue;
            this.damagePlayer(p, 1, false);
            p.vx = p.x + p.width / 2 >= coreX ? 380 : -380;
            p.vy = -250;
          }
        }
      }
    } else if (boss.repulseState === 'burst') {
      if (boss.repulseTimer <= 0) {
        boss.repulseState = 'idle';
        boss.repulseTimer = boss.phase === 3 ? 2.5 : 3.2;
      }
    }

    // === Sweeping Hyper-Laser Beam (Phase 2 & 3 -> Overheat Punish Window!) ===
    if (boss.phase >= 2) {
      const laser = boss.laser;
      laser.timer -= dt;
      if (laser.state === 'idle' && laser.timer <= 0) {
        laser.state = 'telegraph';
        laser.timer = 0.85;
        laser.y = target ? Math.max(320, Math.min(555, target.y + 22)) : 520;
        laser.sweepDir = laser.y > 450 ? -1 : 1;
        this.emit({ type: 'boss_laser', x: coreX, y: laser.y });
      } else if (laser.state === 'telegraph' && laser.timer <= 0) {
        laser.state = 'firing';
        laser.timer = boss.phase === 3 ? 1.4 : 1.1;
        this.addShake(0.35);
      } else if (laser.state === 'firing') {
        laser.y = Math.max(290, Math.min(575, laser.y + laser.sweepDir * 124 * dt));
        const laserRight = (boss.facing ?? -1) === 1;
        for (const p of alivePlayers) {
          const inBeamX = laserRight ? p.x + p.width > coreX - 20 : p.x < coreX + 20;
          if (inBeamX && Math.abs(p.y + p.height / 2 - laser.y) < 28) {
            if (p.dodgeTimer > 0) {
              this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
              continue;
            }
            if (p.invulnTimer > 0 || p.barrierTimer > 0) continue;
            this.damagePlayer(p, 1, false);
          }
        }
        if (laser.timer <= 0) {
          laser.state = 'idle';
          laser.timer = boss.phase === 3 ? 3.5 : 4.4;
          // Post-laser overheating opens a tighter tactical punish window!
          boss.armorState = 'vulnerable';
          boss.armorTimer = Math.max(boss.armorTimer, 1.9);
        }
      }
    }

    // === Main Alien Core Fan Barrage + Parryable Homing Plasma Orbs ===
    if (boss.coreWindupTimer > 0) {
      boss.coreWindupTimer -= dt;
      if (boss.coreWindupTimer <= 0) {
        const fan =
          boss.phase === 3
            ? [-0.42, -0.21, 0, 0.21, 0.42]
            : boss.phase === 2
              ? [-0.32, -0.16, 0, 0.16, 0.32]
              : [-0.24, 0, 0.24];
        const baseAngle = target
          ? this.computeLeadAimAngle(coreX, coreY, target, boss.phase === 3 ? 425 : 365)
          : Math.PI;
        const speed = boss.phase === 3 ? 425 : boss.phase === 2 ? 385 : 350;
        for (const off of fan) {
          const a = baseAngle + off;
          this.projectiles.push({
            id: this.allocId(),
            owner: 'enemy',
            weapon: 'boss_beam',
            level: boss.phase,
            x: coreX,
            y: coreY,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            radius: 10,
            damage: 1,
            pierce: 1,
            age: 0,
            maxAge: 3.2,
            baseX: coreX,
            baseY: coreY,
            angle: a,
            hitIds: [],
            parryable: true,
          });
        }
        // Fire large glowing Parryable Homing Plasma Orb in Phase 2+ or while shielded!
        if (boss.phase >= 2 || boss.armorState === 'shielded') {
          this.projectiles.push({
            id: this.allocId(),
            owner: 'enemy',
            weapon: 'boss_homing',
            level: boss.phase,
            x: coreX - 18,
            y: coreY - 24,
            vx: -255,
            vy: -105,
            radius: 13,
            damage: 1,
            pierce: 1,
            age: 0,
            maxAge: 4.5,
            baseX: coreX,
            baseY: coreY,
            angle: Math.PI,
            hitIds: [],
            parryable: true,
          });
        }
        boss.coreFireTimer = boss.phase === 3 ? 1.4 : boss.phase === 2 ? 1.75 : 2.1;
      }
    } else {
      boss.coreFireTimer -= dt;
      if (boss.coreFireTimer <= 0 && boss.armorState !== 'vulnerable') {
        boss.coreWindupTimer = 0.52;
      }
    }

    // === Phase 3 Spiral Bullet Curtain ===
    if (boss.phase === 3) {
      boss.spiralTimer += dt;
      if (boss.spiralTimer >= 0.3) {
        boss.spiralTimer = 0;
        boss.spiralAngle += 0.38;
        const a = Math.PI + Math.sin(boss.spiralAngle) * 0.72;
        this.projectiles.push({
          id: this.allocId(),
          owner: 'enemy',
          weapon: 'enemy_orb',
          level: 3,
          x: coreX,
          y: coreY,
          vx: Math.cos(a) * 310,
          vy: Math.sin(a) * 310,
          radius: 8,
          damage: 1,
          pierce: 1,
          age: 0,
          maxAge: 3.4,
          baseX: coreX,
          baseY: coreY,
          angle: a,
          hitIds: [],
          parryable: true,
        });
      }
    }

    // Supply capsule drop during Boss fight (rarer cadence for higher tension)
    this.bossSupportSpawnTimer += dt;
    if (this.bossSupportSpawnTimer >= 16.0) {
      this.bossSupportSpawnTimer = 0;
      const pool: PickupKind[] = [
        'item_emp',
        'medkit',
        'upgrade_core',
        'item_orbital',
        'spread',
        'laser',
        'barrier',
      ];
      const pick = pool[this.tick % pool.length];
      this.enemies.push(
        this.buildEnemy(this.cameraX + this.viewWidth + 40, 145, 'falcon_capsule', pick)
      );
    }
  }

  private spawnBossOrbitalHazard(x: number, width: number, color: string): void {
    this.orbitalBeams.push({
      id: this.allocId(),
      x,
      width,
      color,
      age: 0,
      maxAge: 0.72,
    });
    this.spawnShockwave(x, 575, width * 1.4, color, 0.34);
    this.emit({ type: 'boss_laser', x, y: 360 });
    for (const p of this.players) {
      if (!p.active || p.dead) continue;
      const px = p.x + p.width / 2;
      if (Math.abs(px - x) <= width * 0.52) {
        if (p.dodgeTimer > 0) {
          this.triggerPerfectDodge(p, px, p.y + p.height / 2);
        } else if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
          this.damagePlayer(p, 1, false);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    const activeTargets = this.enemies.filter((e) => e.activated && e.state !== 'ko');
    const surfaces = this.getWalkableSurfaces();

    const nextProjectiles: Projectile[] = [];
    const spawnedSubs: Projectile[] = [];

    for (const b of this.projectiles) {
      b.age += dt;
      if (b.age >= b.maxAge) {
        if (b.owner !== 'enemy' && b.hitIds.length === 0 && !b.hitBoss) {
          const shooter = b.owner === 'p1' ? this.players[0] : this.players[1];
          if (b.missAoERadius && b.missAoERadius > 0) {
            this.triggerProjectileMissAoE(b, shooter, 'expiry');
          }
          if (b.trackFocusMiss) {
            this.recordSingleShotMiss(shooter, b.weapon);
          }
        }
        // Super Weapon expiry shatter bursts (Chrono Prism Orb / Singularity Mortar)
        if (b.owner !== 'enemy' && b.shatterCount && b.shatterCount > 0) {
          const n = b.shatterCount;
          const subDmg = Math.max(24, Math.round(b.damage * 0.42));
          for (let i = 0; i < n; i++) {
            const a = (i * Math.PI * 2) / n + b.angle;
            spawnedSubs.push({
              id: this.allocId(),
              owner: b.owner,
              weapon: b.weapon === 'singularity_mortar' ? 'void_seeker' : 'cryo_shatter',
              level: b.level,
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * 760,
              vy: Math.sin(a) * 760,
              radius: 5.5,
              damage: subDmg,
              pierce: 2,
              age: 0,
              maxAge: 0.55,
              baseX: b.x,
              baseY: b.y,
              angle: a,
              hitIds: [...b.hitIds],
              freezesTarget: b.freezesTarget,
              customColor: b.customColor,
            });
          }
          this.spawnShockwave(b.x, b.y, 64, b.customColor ?? '#38bdf8', 0.24);
        }
        continue;
      }

      if (b.weapon === 'enemy_mortar' || b.weapon === 'enemy_bomb') {
        b.vy += GRAVITY * (b.weapon === 'enemy_bomb' ? 0.52 : 0.58) * dt;
        const prevY = b.y;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle = Math.atan2(b.vy, b.vx);

        // Ignite ground fire hazard & blast shockwave on platform impact
        if (b.leavesFireZone && b.vy > 0) {
          let landed = false;
          for (const s of surfaces) {
            if (b.x > s.x && b.x < s.x + s.width && prevY <= s.y + 8 && b.y >= s.y - 4) {
              this.hazards.push({
                id: this.allocId(),
                kind: 'fire',
                x: b.x - 42,
                y: s.y,
                width: 84,
                age: 0,
                maxAge: 3.6,
                tickTimer: 0,
              });
              this.spawnShockwave(b.x, s.y, 58, '#fb923c', 0.25);
              this.emit({ type: 'explosion', x: b.x, y: s.y, heavy: b.weapon === 'enemy_bomb' });
              landed = true;
              break;
            }
          }
          if (landed) continue;
        }
      } else if (b.weapon === 'enemy_cryo') {
        const prevY = b.y;
        b.vy += GRAVITY * 0.22 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle = Math.atan2(b.vy, b.vx);
        if (b.leavesCryoZone && b.vy > 0) {
          let landed = false;
          for (const s of surfaces) {
            if (b.x > s.x && b.x < s.x + s.width && prevY <= s.y + 8 && b.y >= s.y - 4) {
              this.hazards.push({
                id: this.allocId(),
                kind: 'cryo',
                x: b.x - 48,
                y: s.y,
                width: 96,
                age: 0,
                maxAge: 4.5,
                tickTimer: 0,
              });
              this.spawnShockwave(b.x, s.y, 50, '#38bdf8', 0.25);
              landed = true;
              break;
            }
          }
          if (landed) continue;
        }
      } else if (b.weapon === 'enemy_acid') {
        b.vy += GRAVITY * 0.42 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle = Math.atan2(b.vy, b.vx);
      } else if (b.weapon === 'enemy_water') {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle = Math.atan2(b.vy, b.vx);
      } else if (b.weapon === 'enemy_flame') {
        const prevY = b.y;
        b.vx *= Math.pow(0.45, dt);
        b.vy += GRAVITY * 0.25 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle = Math.atan2(b.vy, b.vx);
        if (b.leavesFireZone && b.vy > 0) {
          let landed = false;
          for (const s of surfaces) {
            if (b.x > s.x && b.x < s.x + s.width && prevY <= s.y + 8 && b.y >= s.y - 4) {
              this.hazards.push({
                id: this.allocId(),
                kind: 'fire',
                x: b.x - 40,
                y: s.y,
                width: 80,
                age: 0,
                maxAge: 3.4,
                tickTimer: 0,
              });
              this.spawnShockwave(b.x, s.y, 46, '#f97316', 0.22);
              landed = true;
              break;
            }
          }
          if (landed) continue;
        }
      } else if (b.weapon === 'enemy_mine') {
        // Cyber Spider hovering proximity shock mine: glides briefly, arms, then detonates on proximity or fuse!
        b.vx *= Math.pow(0.05, dt);
        b.vy *= Math.pow(0.05, dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt + Math.sin(b.age * 7) * 14 * dt;
        b.angle += dt * 4.2;
        const armed = b.age >= 0.34;
        const triggeredByProx =
          armed &&
          alivePlayers.some(
            (p) => Math.hypot(p.x + p.width / 2 - b.x, p.y + p.height / 2 - b.y) < 62
          );
        const expired = b.age >= b.maxAge - 0.06;
        if (triggeredByProx || expired) {
          this.spawnShockwave(b.x, b.y, 72, '#38bdf8', 0.28);
          this.emit({ type: 'explosion', x: b.x, y: b.y, heavy: false });
          for (const p of alivePlayers) {
            if (Math.hypot(p.x + p.width / 2 - b.x, p.y + p.height / 2 - b.y) < 70) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, b.x, b.y);
              } else if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
                this.damagePlayer(p, 1, false);
              }
            }
          }
          continue;
        }
      } else if (b.weapon === 'enemy_shuriken') {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += dt * 20;
      } else if (b.weapon === 'boss_homing' && b.owner === 'enemy') {
        const target = this.findNearestPlayer(b.x, b.y, alivePlayers);
        if (target) {
          const desired = Math.atan2(target.y + 24 - b.y, target.x + 17 - b.x);
          let diff = desired - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          b.angle += Math.max(-2.1 * dt, Math.min(2.1 * dt, diff));
          b.vx = Math.cos(b.angle) * 245;
          b.vy = Math.sin(b.angle) * 245;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      } else if (b.weapon === 'supernova_ricochet') {
        // Super Weapon [S2]: Bouncing high-energy solar sphere releasing ember darts on every ricochet!
        const prevY = b.y;
        b.vy += GRAVITY * 0.56 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle = Math.atan2(b.vy, b.vx);

        let bounced = false;
        if (b.vy > 0 && (b.bouncesLeft ?? 0) > 0) {
          for (const s of surfaces) {
            if (b.x > s.x && b.x < s.x + s.width && prevY <= s.y + 10 && b.y >= s.y - b.radius) {
              b.y = s.y - b.radius;
              b.vy = -Math.max(360, Math.abs(b.vy) * 0.88);
              b.bouncesLeft = (b.bouncesLeft ?? 1) - 1;
              bounced = true;
              break;
            }
          }
        }
        if (b.y > WATER_Y - 12 && (b.bouncesLeft ?? 0) > 0) {
          b.y = WATER_Y - 12;
          b.vy = -440;
          b.bouncesLeft = (b.bouncesLeft ?? 1) - 1;
          bounced = true;
        }
        if (bounced) {
          b.hitIds = [];
          this.spawnShockwave(b.x, b.y, 56, '#fb923c', 0.22);
          const emberDmg = Math.max(24, Math.round(b.damage * 0.36));
          for (const off of [-2.4, -1.57, -0.74]) {
            spawnedSubs.push({
              id: this.allocId(),
              owner: b.owner,
              weapon: 'magma_gatling',
              level: b.level,
              x: b.x,
              y: b.y - 4,
              vx: Math.cos(off) * 580,
              vy: Math.sin(off) * 580,
              radius: 5.5,
              damage: emberDmg,
              pierce: 1,
              age: 0,
              maxAge: 0.44,
              baseX: b.x,
              baseY: b.y - 4,
              angle: off,
              hitIds: [],
              customColor: '#fb923c',
            });
          }
        }
      } else if (b.weapon === 'tempest_boomerang' && b.boomerang) {
        // Super Weapon [S3]: Decelerates outward, zaps near apex, then boomerangs back toward owning player!
        const ownerPlayer = b.owner === 'p1' ? this.players[0] : this.players[1];
        const returnTime = b.boomerangReturnTime ?? 0.44;
        if (!b.returning) {
          b.vx *= Math.pow(0.14, dt);
          b.vy *= Math.pow(0.14, dt);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.age >= returnTime) {
            b.returning = true;
            b.hitIds = []; // Fresh slicing pass on return!
            this.triggerChainLightning(
              b.x,
              b.y,
              Math.round(b.damage * 0.55),
              -1,
              ownerPlayer,
              '#a78bfa'
            );
          }
        } else {
          const tx = ownerPlayer.x + ownerPlayer.width / 2;
          const ty = ownerPlayer.y + ownerPlayer.height * 0.45;
          const dx = tx - b.x;
          const dy = ty - b.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 28 && b.age > returnTime + 0.18) {
            continue; // Caught cleanly back by player
          }
          const retSpeed = 940;
          b.vx += ((dx / d) * retSpeed - b.vx) * Math.min(1, dt * 8);
          b.vy += ((dy / d) * retSpeed - b.vy) * Math.min(1, dt * 8);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
        b.angle += dt * 18;
      } else if (b.weapon === 'chrono_prism_orb') {
        // Super Weapon [S1]: Glides steadily (with forward-cone magnetism) while firing orthogonal cryo-laser pulses!
        this.applyPrecisionMagnetism(b, dt, activeTargets);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.pulseTimer = (b.pulseTimer ?? 0.2) - dt;
        if (b.pulseTimer <= 0) {
          b.pulseTimer = 0.24;
          const pulseDmg = Math.max(28, Math.round(b.damage * 0.34));
          const perpA = b.angle + Math.PI / 2;
          for (const dirSign of [-1, 1]) {
            const pa = perpA + (dirSign < 0 ? Math.PI : 0);
            spawnedSubs.push({
              id: this.allocId(),
              owner: b.owner,
              weapon: 'cryo_shatter',
              level: b.level,
              x: b.x,
              y: b.y,
              vx: Math.cos(pa) * 760,
              vy: Math.sin(pa) * 760,
              radius: 5,
              damage: pulseDmg,
              pierce: 2,
              age: 0,
              maxAge: 0.32,
              baseX: b.x,
              baseY: b.y,
              angle: pa,
              hitIds: [],
              freezesTarget: true,
              customColor: '#38bdf8',
            });
          }
        }
      } else if (b.weapon === 'singularity_mortar') {
        // Super Weapon [S4]: Gravitational vortex shell pulling nearby non-boss foes inward!
        this.applyPrecisionMagnetism(b, dt, activeTargets);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const pullRad = b.vortexPull ?? 180;
        for (const e of activeTargets) {
          if (e.isMiniBoss || e.isTreasureScout || e.archetype === 'wall_pod' || e.archetype === 'turret') {
            continue;
          }
          const ex = e.x + e.width / 2;
          const ey = e.y + e.height / 2;
          const d = Math.hypot(b.x - ex, b.y - ey);
          if (d > 14 && d < pullRad) {
            e.x += ((b.x - ex) / d) * 165 * dt;
            e.y += ((b.y - ey) / d) * 95 * dt;
          }
        }
      } else if (b.weapon === 'zero_point_leviathan') {
        // Ultimate Weapon [U2]: Double-helix weaving cryo-torpedoes around forward axis!
        const speed = Math.hypot(b.vx, b.vy) || 1;
        const dirX = Math.cos(b.angle);
        const dirY = Math.sin(b.angle);
        const perpX = -dirY;
        const perpY = dirX;
        const dist = speed * b.age;
        const amp = b.helixAmp ?? 20;
        const wave = Math.sin(b.age * 20 + (b.helixPhase ?? 0)) * amp;
        b.x = b.baseX + dirX * dist + perpX * wave;
        b.y = b.baseY + dirY * dist + perpY * wave;
      } else if (b.weapon === 'hivemind_oblivion') {
        // Ultimate Weapon [U3] 诛仙万剑归宗匣: Master imperial flying sword summoning homing sub-swords in flight!
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.subSpawnTimer = (b.subSpawnTimer ?? 0.2) - dt;
        if (b.subSpawnTimer <= 0 && activeTargets.length + (this.boss.active ? 1 : 0) > 0) {
          b.subSpawnTimer = 0.22;
          const swordAngle = b.angle + (Math.sin(b.age * 24) >= 0 ? 0.55 : -0.55);
          spawnedSubs.push({
            id: this.allocId(),
            owner: b.owner,
            weapon: 'leviathan_torpedo',
            level: b.level,
            x: b.x,
            y: b.y,
            vx: Math.cos(swordAngle) * 820,
            vy: Math.sin(swordAngle) * 820,
            radius: 6,
            damage: Math.max(36, Math.round(b.damage * 0.35)),
            pierce: 2,
            age: 0,
            maxAge: 1.08,
            baseX: b.x,
            baseY: b.y,
            angle: swordAngle,
            hitIds: [],
            customColor: '#e879f9',
          });
        }
      } else if (b.weapon === 'fire') {
        const phaseOffset = b.hitIds.includes(-999) ? Math.PI : 0;
        const speed = Math.hypot(b.vx, b.vy);
        const dirX = b.vx / (speed || 1);
        const dirY = b.vy / (speed || 1);
        const perpX = -dirY;
        const perpY = dirX;
        const dist = speed * b.age;
        const amp = b.level === 1 ? 16 : b.level === 2 ? 22 : 28;
        const wave = Math.sin(b.age * 18 + phaseOffset) * amp;
        b.x = b.baseX + dirX * dist + perpX * wave;
        b.y = b.baseY + dirY * dist + perpY * wave;
      } else if (
        b.weapon === 'homing' ||
        b.weapon === 'nova_homing' ||
        b.weapon === 'void_seeker' ||
        b.weapon === 'prism_laser' ||
        b.weapon === 'crimson_hive' ||
        b.weapon === 'leviathan_torpedo'
      ) {
        const targetPos = this.findHomingTarget(b.x, b.y, activeTargets);
        if (targetPos) {
          const desired = Math.atan2(targetPos.y - b.y, targetPos.x - b.x);
          let diff = desired - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const baseTurn =
            b.weapon === 'prism_laser'
              ? 4.8
              : b.weapon === 'void_seeker'
                ? 9.6
                : b.weapon === 'leviathan_torpedo'
                  ? b.level === 3
                    ? 10.4
                    : 8.6
                  : b.level === 3
                    ? 8.8
                    : 6.6;
          const turnRate = baseTurn * dt;
          b.angle += Math.max(-turnRate, Math.min(turnRate, diff));
          const speed = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(b.angle) * speed;
          b.vy = Math.sin(b.angle) * speed;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      } else {
        if (b.owner !== 'enemy') {
          this.applyPrecisionMagnetism(b, dt, activeTargets);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      if (
        b.x < this.cameraX - 140 ||
        b.x > this.cameraX + this.viewWidth + 180 ||
        b.y < -140 ||
        b.y > LOGICAL_HEIGHT + 120
      ) {
        if (b.owner !== 'enemy' && b.hitIds.length === 0 && !b.hitBoss) {
          const shooter = b.owner === 'p1' ? this.players[0] : this.players[1];
          if (b.missAoERadius && b.missAoERadius > 0) {
            this.triggerProjectileMissAoE(b, shooter, 'expiry');
          }
          if (b.trackFocusMiss) {
            this.recordSingleShotMiss(shooter, b.weapon);
          }
        }
        continue;
      }

      let alive = true;

      if (b.owner === 'enemy') {
        for (const p of alivePlayers) {
          if (
            b.x + b.radius > p.x + 5 &&
            b.x - b.radius < p.x + p.width - 5 &&
            b.y + b.radius > p.y + 4 &&
            b.y - b.radius < p.y + p.height - 4
          ) {
            if (p.dodgeTimer > 0) {
              // Perfect Dodge through enemy projectile!
              this.triggerPerfectDodge(p, b.x, b.y);
              continue;
            }
            alive = false;
            if (p.barrierTimer > 0) {
              this.emit({ type: 'shield_deflect', x: b.x, y: b.y });
            } else {
              if (b.weapon === 'enemy_cryo') {
                p.chillTimer = Math.max(p.chillTimer, 2.2);
              }
              this.damagePlayer(p, b.damage, false);
            }
            break;
          }
        }
      } else {
        const shooter = b.owner === 'p1' ? this.players[0] : this.players[1];

        for (const e of activeTargets) {
          if (e.state === 'ko' || b.hitIds.includes(e.id)) continue;
          if (
            b.x + b.radius > e.x &&
            b.x - b.radius < e.x + e.width &&
            b.y + b.radius > e.y &&
            b.y - b.radius < e.y + e.height
          ) {
            // Assassin Ninja Shadow-Evade Counter when spammed from the front!
            if (
              e.archetype === 'assassin_ninja' &&
              e.state === 'patrol' &&
              (e.tacticTimer ?? 0) <= 0 &&
              b.weapon !== 'parry_bolt' &&
              Math.sign(b.vx) !== e.facing
            ) {
              e.tacticTimer = 3.4;
              this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 36, '#e879f9', 0.22);
              const blinkX = Math.max(
                this.cameraX + 36,
                Math.min(this.cameraX + this.viewWidth - e.width - 36, shooter.x - shooter.facing * 92)
              );
              e.x = blinkX;
              e.y = Math.min(e.y, shooter.y - 4);
              e.facing = shooter.x >= e.x ? 1 : -1;
              e.state = 'windup';
              e.windupTimer = 0.44;
              this.spawnShockwave(e.x + e.width / 2, e.y + e.height / 2, 40, '#e879f9', 0.24);
              b.hitIds.push(e.id);
              continue;
            }

            const piercesShield =
              b.weapon === 'laser' ||
              b.weapon === 'prism_laser' ||
              b.weapon === 'cryo_shatter' ||
              b.weapon === 'plasma_rail' ||
              b.weapon === 'melee_wave' ||
              b.weapon === 'parry_bolt' ||
              b.weapon === 'gorgon_cannon' ||
              b.weapon === 'phantom_railgun' ||
              b.weapon === 'crimson_hive' ||
              b.weapon === 'leviathan_torpedo' ||
              b.weapon === 'aegis_star_cannon' ||
              b.weapon === 'chrono_prism_orb' ||
              b.weapon === 'supernova_ricochet' ||
              b.weapon === 'tempest_boomerang' ||
              b.weapon === 'singularity_mortar' ||
              b.weapon === 'omega_cataclysm' ||
              b.weapon === 'zero_point_leviathan' ||
              b.weapon === 'hivemind_oblivion';

            const projDamageKind: 'melee' | 'ranged' =
              b.weapon === 'melee_wave' ? 'melee' : 'ranged';

            // Mini-Boss Special Skill strict invulnerability!
            if (this.tryInterceptMiniBossSpecialSkill(e, shooter, b.damage)) {
              b.hitIds.push(e.id);
              b.pierce--;
              if (b.pierce <= 0) {
                alive = false;
                break;
              }
              continue;
            }

            // Hard Mode Stage Damage Immunity check (melee vs ranged)
            if (b.weapon !== 'parry_bolt' && this.isEnemyImmuneTo(e, projDamageKind)) {
              this.deflectImmuneHit(e, projDamageKind, b.x, b.y);
              b.hitIds.push(e.id);
              alive = false;
              break;
            }

            // Hit-count bullet shield absorbs hits until shattered (Scouts, Mini-Bosses, & all Hard Mode enemies)!
            if ((e.shieldHitsLeft ?? 0) > 0) {
              const peel = b.weapon === 'parry_bolt' ? 3 : 1;
              this.absorbEnemyHitShield(e, peel);
              b.hitIds.push(e.id);
              b.pierce--;
              if (b.pierce <= 0) {
                alive = false;
                break;
              }
              continue;
            }

            const hitFromFront =
              e.archetype === 'shield_trooper' &&
              !e.shieldBroken &&
              !piercesShield &&
              e.state !== 'recover' &&
              Math.sign(b.vx) !== e.facing &&
              b.y > e.y + 8;

            if (hitFromFront) {
              e.state = 'guard';
              e.stateTimer = Math.max(e.stateTimer, 0.95);
              e.guardFlashTimer = 0.24;
              this.emit({ type: 'shield_deflect', x: b.x, y: b.y });
              alive = false;
              break;
            }

            // Tactical Weakpoint Crit (1.45×) against staggered/recovering enemies (immune in Hard Mode!)
            const exposedMult =
              !this.hardMode && (e.state === 'recover' || e.state === 'stunned') ? 1.45 : 1;
            const dealt = Math.round(b.damage * exposedMult);
            e.hp -= dealt;
            e.hitFlashTimer = 0.06;
            if (b.weapon !== 'melee_wave' && (shooter.focusMissStacks ?? 0) > 0) {
              shooter.focusMissStacks = 0;
              shooter.focusAmmoWhiffCount = 0;
            }
            if (
              this.hasRelic('frost_amp') ||
              b.weapon === 'cryo_shatter' ||
              b.weapon === 'chrono_prism_orb' ||
              b.weapon === 'zero_point_leviathan'
            ) {
              e.chillTimer = Math.max(e.chillTimer ?? 0, 2.2);
            }
            b.hitIds.push(e.id);
            b.pierce--;

            // Ultimate Weapon [U1] Omega Cataclysm: calls down a surgical Orbital Ion Strike directly on struck target!
            if (b.orbitalStrike) {
              b.orbitalStrike = false; // One orbital strike per lance to prevent beam clutter
              const strikeX = e.x + e.width / 2;
              this.orbitalBeams.push({
                id: this.allocId(),
                x: strikeX,
                width: 28,
                color: '#f59e0b',
                age: 0,
                maxAge: 0.36,
              });
              this.applyAoEDamage(
                strikeX,
                e.y + e.height / 2,
                84,
                Math.round(dealt * 0.5),
                shooter,
                false,
                '#fbbf24',
                projDamageKind
              );
            }

            // Ultimate Weapon [U2] / Super Weapon [S4]: shatter into homing lances on impact
            if (b.shatterCount && b.shatterCount > 0 && b.weapon === 'zero_point_leviathan') {
              const sc = b.shatterCount;
              b.shatterCount = 0;
              for (let si = 0; si < sc; si++) {
                const sa = b.angle + (si - (sc - 1) / 2) * 0.55;
                spawnedSubs.push({
                  id: this.allocId(),
                  owner: b.owner,
                  weapon: 'homing',
                  level: b.level,
                  x: b.x,
                  y: b.y,
                  vx: Math.cos(sa) * 740,
                  vy: Math.sin(sa) * 740,
                  radius: 5.5,
                  damage: Math.max(30, Math.round(dealt * 0.36)),
                  pierce: 2,
                  age: 0,
                  maxAge: 0.85,
                  baseX: b.x,
                  baseY: b.y,
                  angle: sa,
                  hitIds: [e.id],
                  freezesTarget: true,
                  customColor: '#22d3ee',
                });
              }
            }

            if (b.freezesTarget) {
              const freezeRadius = b.explosiveRadius ?? 52;
              for (const target of this.enemies) {
                if (!target.activated || target.state === 'ko') continue;
                if (target.archetype === 'wall_pod' || target.archetype === 'falcon_capsule') continue;
                const tx = target.x + target.width / 2;
                const ty = target.y + target.height / 2;
                if (Math.hypot(tx - b.x, ty - b.y) <= freezeRadius) {
                  target.state = 'stunned';
                  target.stunTimer = Math.max(target.stunTimer, 1.8);
                }
              }
              if (!b.explosiveRadius) {
                this.spawnShockwave(b.x, b.y, 48, '#38bdf8', 0.28);
              }
            }

            if (b.explosiveRadius) {
              const boomColor = b.customColor ?? (b.freezesTarget ? '#38bdf8' : '#fb923c');
              this.applyAoEDamage(
                b.x,
                b.y,
                b.explosiveRadius,
                Math.round(dealt * 0.55),
                shooter,
                true,
                boomColor,
                projDamageKind
              );
            }
            if (b.leavesFireZone) {
              this.spawnShockwave(b.x, b.y, (b.explosiveRadius ?? 86) * 1.12, '#ea580c', 0.36);
            }
            if (b.chainLightning) {
              this.triggerChainLightning(
                b.x,
                b.y,
                Math.round(dealt * 0.6),
                e.id,
                shooter,
                b.customColor ?? '#38bdf8',
                projDamageKind
              );
            }

            if (e.hp <= 0) {
              this.killEnemy(e, shooter, b.weapon === 'melee_wave');
            } else {
              this.emit({ type: 'hit', x: b.x, y: b.y });
            }

            if (b.pierce <= 0) {
              alive = false;
              break;
            }
          }
        }

        if (alive && this.boss.active && !this.boss.defeated) {
          alive = !this.checkProjectileVsBoss(b, shooter);
        }

        // Sonic Graze Wake ("破空余波"): slices narrowly missed targets right as projectile passes them!
        if (alive && b.grazeRadius && b.grazeRadius > 0) {
          this.applyProjectileGrazeWake(b, shooter, activeTargets);
        }

        // Proximity Fuse / Charged Near-Miss Air-Burst ("近炸震爆"): triggers at closest approach if shot missed hitbox!
        if (
          alive &&
          b.proximityFuseRadius &&
          b.proximityFuseRadius > 0 &&
          b.hitIds.length === 0 &&
          !b.hitBoss
        ) {
          const minDist = this.getMinTargetDistance(b.x, b.y, activeTargets);
          if (minDist < Infinity) {
            if (b.closestTargetDist === undefined || minDist < b.closestTargetDist) {
              b.closestTargetDist = minDist;
            } else if (
              b.closestTargetDist <= b.proximityFuseRadius &&
              minDist > b.closestTargetDist + 3
            ) {
              this.triggerProjectileMissAoE(b, shooter, 'near_miss');
              if (b.trackFocusMiss) {
                this.recordSingleShotMiss(shooter, b.weapon);
              }
              alive = false;
            }
          }
        }
      }

      if (alive) {
        nextProjectiles.push(b);
      }
    }

    if (spawnedSubs.length > 0) {
      for (const sub of spawnedSubs) nextProjectiles.push(sub);
    }
    this.projectiles = nextProjectiles;
  }

  private updateHazards(dt: number): void {
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    for (const h of this.hazards) {
      h.age += dt;
      h.tickTimer -= dt;
      for (const p of alivePlayers) {
        if (p.dodgeTimer > 0) continue;
        const px = p.x + p.width / 2;
        const py = p.y + p.height;
        if (px >= h.x && px <= h.x + h.width && Math.abs(py - h.y) <= 18) {
          if (h.kind === 'cryo') {
            p.chillTimer = Math.max(p.chillTimer, 1.8);
          }
          if (h.tickTimer <= 0 && p.invulnTimer <= 0 && p.barrierTimer <= 0) {
            this.damagePlayer(p, 1, false);
            h.tickTimer = h.kind === 'cryo' ? 0.9 : 0.55;
          }
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.age < h.maxAge);
  }

  public triggerBossSpecialSkill(forcedIndex?: number): boolean {
    const boss = this.boss;
    if (!boss.active || boss.defeated) return false;
    const list = BOSS_SPECIAL_SKILLS[boss.kind];
    if (!list) return false;
    const idx = forcedIndex !== undefined ? forcedIndex % list.length : (boss.specialSkillIndex ?? 0) % list.length;
    boss.specialSkillIndex = (idx + 1) % list.length;
    const def = list[idx];
    const corePos = this.getBossCorePos();
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    const target = this.findNearestPlayer(corePos.x, corePos.y, alivePlayers);
    boss.specialSkill = createSpecialSkillRuntime(
      def,
      'boss',
      0,
      corePos.x,
      corePos.y,
      target ? target.x + target.width / 2 : corePos.x - 260,
      target ? target.y + target.height / 2 : 460,
      boss.coreMaxHp
    );
    boss.specialSkillCooldown = def.cooldown;
    this.spawnShockwave(corePos.x, corePos.y, 130, def.accentColor, 0.36);
    this.addShake(0.32);
    this.emit({
      type: 'boss_phase',
      x: corePos.x,
      y: corePos.y,
      label: `★ 特殊技 · ${def.name}`,
      heavy: true,
    });
    return true;
  }

  public triggerMiniBossSpecialSkill(e: EnemyState, forcedIndex?: number): boolean {
    if (!e.isMiniBoss || !e.miniBossKind || e.state === 'ko') return false;
    const list = MINI_BOSS_SPECIAL_SKILLS[e.miniBossKind];
    if (!list) return false;
    const idx = forcedIndex !== undefined ? forcedIndex % list.length : (e.specialSkillIndex ?? 0) % list.length;
    e.specialSkillIndex = (idx + 1) % list.length;
    const def = list[idx];
    const ox = e.x + e.width / 2;
    const oy = e.y + e.height / 2;
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    const target = this.findNearestPlayer(ox, oy, alivePlayers);
    e.specialSkill = createSpecialSkillRuntime(
      def,
      'miniboss',
      e.id,
      ox,
      oy,
      target ? target.x + target.width / 2 : ox - 200,
      target ? target.y + target.height / 2 : oy,
      e.maxHp
    );
    e.specialSkillCooldown = def.cooldown;
    this.spawnShockwave(ox, oy, 92, def.accentColor, 0.3);
    this.emit({
      type: 'boss_phase',
      x: ox,
      y: oy,
      label: `★ ${def.name}`,
      heavy: false,
    });
    return true;
  }

  private tryInterceptBossSpecialSkill(
    attacker: PlayerState,
    hitX: number,
    hitY: number,
    damageAttempted: number
  ): boolean {
    if (!isSpecialSkillInvulnerable(this.boss.specialSkill)) return false;
    const skill = this.boss.specialSkill!;
    const corePos = this.getBossCorePos();
    handleSpecialSkillHitReaction(skill, corePos.x, corePos.y, attacker, damageAttempted, {
      allocId: () => this.allocId(),
      pushProjectile: (proj) => this.projectiles.push(proj),
      spawnShockwave: (sx, sy, rad, col, dur) => this.spawnShockwave(sx, sy, rad, col, dur),
      healOwner: (amt) => {
        this.boss.coreHp = Math.min(this.boss.coreMaxHp, this.boss.coreHp + amt);
      },
      emitLabel: (lx, ly, lbl) => {
        this.emit({ type: 'shield_deflect', x: hitX || lx, y: hitY || ly, label: lbl });
      },
    });
    return true;
  }

  private tryInterceptMiniBossSpecialSkill(
    e: EnemyState,
    attacker: PlayerState,
    damageAttempted: number
  ): boolean {
    if (!isSpecialSkillInvulnerable(e.specialSkill)) return false;
    const skill = e.specialSkill!;
    const ox = e.x + e.width / 2;
    const oy = e.y + e.height / 2;
    handleSpecialSkillHitReaction(skill, ox, oy, attacker, damageAttempted, {
      allocId: () => this.allocId(),
      pushProjectile: (proj) => this.projectiles.push(proj),
      spawnShockwave: (sx, sy, rad, col, dur) => this.spawnShockwave(sx, sy, rad, col, dur),
      healOwner: (amt) => {
        e.hp = Math.min(e.maxHp, e.hp + amt);
      },
      emitLabel: (lx, ly, lbl) => {
        this.emit({ type: 'shield_deflect', x: lx, y: ly, label: lbl });
      },
    });
    return true;
  }

  private updateSpecialSkillZones(dt: number): void {
    if (this.specialSkillZones.length === 0) return;
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);

    for (const z of this.specialSkillZones) {
      if (z.broken) continue;
      z.age += dt;

      // Sync telegraph/active phase with owner's Special Skill runtime (fallback after 0.85s)
      const ownerEnemy =
        !z.sourceBoss && z.sourceEnemyId !== undefined
          ? this.enemies.find((e) => e.id === z.sourceEnemyId && e.state !== 'ko')
          : undefined;
      const ownerSkill = z.sourceBoss ? this.boss.specialSkill : ownerEnemy?.specialSkill;
      if (ownerSkill) {
        z.telegraph = ownerSkill.phase === 'telegraph';
        z.active = ownerSkill.phase === 'active';
      } else if (z.telegraph && z.age >= 0.85) {
        z.telegraph = false;
        z.active = true;
      }

      if (z.kind === 'tether') {
        const ownerPos = z.sourceBoss
          ? this.getBossCorePos()
          : ownerEnemy
            ? { x: ownerEnemy.x + ownerEnemy.width / 2, y: ownerEnemy.y + ownerEnemy.height / 2 }
            : null;
        if (!ownerPos || (!z.sourceBoss && !ownerEnemy) || (z.sourceBoss && this.boss.defeated)) {
          z.broken = true;
          continue;
        }
        z.x = ownerPos.x;
        z.y = ownerPos.y;
        const target = this.findNearestPlayer(z.x, z.y, alivePlayers);
        if (!target) {
          z.broken = true;
          continue;
        }
        const px = target.x + target.width / 2;
        const py = target.y + target.height / 2;
        z.targetX = px;
        z.targetY = py;
        const dist = Math.hypot(px - z.x, py - z.y);
        const snapRange = z.maxRange ?? 280;
        if (z.active && (dist > snapRange || target.dodgeTimer > 0)) {
          z.broken = true;
          if (target.dodgeTimer > 0) {
            this.triggerPerfectDodge(target, px, py);
          }
          this.spawnShockwave(px, py, 74, '#38bdf8', 0.28);
          this.emit({ type: 'shield_shatter', x: px, y: py, slot: target.slot, label: '扯断虹吸链!' });
          continue;
        }
        if (z.active) {
          z.tickTimer = (z.tickTimer ?? 0.55) - dt;
          if (z.tickTimer <= 0) {
            z.tickTimer = 0.95;
            if (target.invulnTimer <= 0 && target.barrierTimer <= 0) {
              this.damagePlayer(target, 1, false);
              if (z.sourceBoss) {
                this.boss.coreHp = Math.min(
                  this.boss.coreMaxHp,
                  this.boss.coreHp + Math.round(this.boss.coreMaxHp * 0.03)
                );
              } else if (ownerEnemy) {
                ownerEnemy.hp = Math.min(
                  ownerEnemy.maxHp,
                  ownerEnemy.hp + Math.round(ownerEnemy.maxHp * 0.06)
                );
              }
              this.spawnShockwave(z.x, z.y, 58, z.color, 0.24);
            }
          }
        }
        continue;
      }

      if (z.kind === 'beam_sweep') {
        const ownerPos = z.sourceBoss
          ? this.getBossCorePos()
          : ownerEnemy
            ? { x: ownerEnemy.x + ownerEnemy.width / 2, y: ownerEnemy.y + ownerEnemy.height / 2 }
            : null;
        if (ownerPos) {
          z.x = ownerPos.x;
          z.y = ownerPos.y;
        }
        if (z.active) {
          z.angle = (z.angle ?? Math.PI) + (z.sweepSpeed ?? 0.45) * dt;
          const bx = Math.cos(z.angle);
          const by = Math.sin(z.angle);
          const len = z.height;
          for (const p of alivePlayers) {
            const px = p.x + p.width / 2;
            const py = p.y + p.height / 2;
            const proj = Math.max(0, Math.min(len, (px - z.x) * bx + (py - z.y) * by));
            const closestX = z.x + bx * proj;
            const closestY = z.y + by * proj;
            if (Math.hypot(px - closestX, py - closestY) <= 16) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, px, py);
                continue;
              }
              if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
                this.damagePlayer(p, 1, false);
              }
            }
          }
        }
        continue;
      }

      if (z.kind === 'debuff_wave') {
        const maxR = z.maxRadius ?? 420;
        z.radius += (maxR / Math.max(0.4, z.maxAge)) * dt;
        if (z.active) {
          for (const p of alivePlayers) {
            const px = p.x + p.width / 2;
            const py = p.y + p.height / 2;
            const dist = Math.hypot(px - z.x, py - z.y);
            if (Math.abs(dist - z.radius) <= 14) {
              if (p.dodgeTimer > 0) {
                this.triggerPerfectDodge(p, px, py);
                continue;
              }
              if (z.debuffKind === 'slow') {
                p.chillTimer = Math.max(p.chillTimer, 2.2);
              } else if (z.debuffKind === 'burn_mark') {
                p.burnMarkTimer = Math.max(p.burnMarkTimer ?? 0, 2.8);
              } else {
                p.weaponJamTimer = Math.max(p.weaponJamTimer ?? 0, 2.4);
              }
            }
          }
        }
        continue;
      }

      if (!z.active) continue;

      if (z.kind === 'pillar') {
        for (const p of alivePlayers) {
          const px = p.x + p.width / 2;
          if (Math.abs(px - z.x) <= z.width * 0.52) {
            if (p.dodgeTimer > 0) {
              this.triggerPerfectDodge(p, px, p.y + p.height / 2);
              continue;
            }
            if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
              this.damagePlayer(p, 1, false);
            }
          }
        }
      } else if (z.kind === 'restrict_field') {
        for (const p of alivePlayers) {
          const px = p.x + p.width / 2;
          const py = p.y + p.height / 2;
          if (Math.hypot(px - z.x, py - z.y) <= z.radius) {
            if (z.debuffKind === 'item_seal') {
              p.itemSealTimer = Math.max(p.itemSealTimer ?? 0, 1.4);
            } else {
              p.gravityLockTimer = Math.max(p.gravityLockTimer ?? 0, 1.1);
            }
          }
        }
      } else if (z.kind === 'cursed_orb') {
        for (const p of alivePlayers) {
          const px = p.x + p.width / 2;
          const py = p.y + p.height / 2;
          if (Math.hypot(px - z.x, py - z.y) <= z.radius + 14) {
            if (p.dodgeTimer > 0) {
              this.triggerPerfectDodge(p, px, py);
              continue;
            }
            z.broken = true;
            this.spawnShockwave(z.x, z.y, 76, z.color, 0.28);
            if (p.invulnTimer <= 0 && p.barrierTimer <= 0) {
              this.damagePlayer(p, 1, false);
            }
            if (z.debuffKind === 'item_seal') {
              p.itemSealTimer = Math.max(p.itemSealTimer ?? 0, 3.2);
            } else {
              p.weaponJamTimer = Math.max(p.weaponJamTimer ?? 0, 3.0);
            }
            this.emit({ type: 'explosion', x: z.x, y: z.y, label: '中计! 伪装陷阱' });
            break;
          }
        }
      }
    }

    this.specialSkillZones = this.specialSkillZones.filter((z) => !z.broken && z.age < z.maxAge);
  }

  private getBossDamageMult(
    shooter: PlayerState,
    sourceWeapon?: WeaponType | MeleeWeaponType
  ): { mult: number; isWeakness: boolean } {
    const slayerMult = this.hasRelic('boss_slayer') ? 1.22 : 1;
    if (this.hardMode || this.boss.weaknessImmune) {
      return { mult: slayerMult, isWeakness: false };
    }
    const isWeakness = isBossWeaknessWeapon(this.boss.kind, sourceWeapon);
    if (!isWeakness) {
      return { mult: slayerMult, isWeakness: false };
    }
    const lensBonus = this.hasRelic('weakpoint_lens') ? 0.3 : 0;
    const geneBonus = this.loadout.weaknessDamageBonus ?? 0;
    if (this.hasRelic('weakpoint_lens')) {
      shooter.dodgeCooldown = Math.max(0, shooter.dodgeCooldown * 0.85);
      shooter.grapple.cooldown = Math.max(0, shooter.grapple.cooldown * 0.85);
    }
    return {
      mult: (1.45 + lensBonus + geneBonus) * slayerMult,
      isWeakness: true,
    };
  }

  private damageBossTurret(
    t: BossState['turrets'][number],
    damage: number,
    shooter: PlayerState,
    tx: number,
    ty: number,
    sourceWeapon?: WeaponType | MeleeWeaponType
  ): void {
    if (this.tryInterceptBossSpecialSkill(shooter, tx, ty, damage)) return;
    const { mult, isWeakness } = this.getBossDamageMult(shooter, sourceWeapon);
    const finalDmg = Math.round(damage * mult);
    t.hp -= finalDmg;
    t.hitFlashTimer = 0.06;
    const showWeakLabel = isWeakness && this.bossWeaknessCalloutCooldown <= 0;
    if (showWeakLabel) this.bossWeaknessCalloutCooldown = 0.35;
    this.emit({ type: 'hit', x: tx, y: ty, label: showWeakLabel ? '弱点克制!' : undefined });
    if (t.hp <= 0) {
      t.destroyed = true;
      shooter.score += 1500;
      this.hitstopTimer = 0.06;
      this.addShake(0.48);
      this.emit({ type: 'explosion', x: tx, y: ty, heavy: true });
      this.spawnPickup(tx - 45, ty + 10, 'upgrade_core');
      this.spawnPickup(tx - 80, ty + 10, 'cell_orb', 14);
      if ((this.boss.shieldHitsLeft ?? 0) > 0) {
        this.absorbBossHitShield(shooter, tx, ty, 4);
      } else if (this.boss.armorState === 'shielded') {
        this.breakBossShield(shooter, tx, ty, '炮塔摧毁 · 护盾崩溃!');
      }
    }
  }

  private damageBossCore(
    damage: number,
    shooter: PlayerState,
    coreX: number,
    coreY: number,
    bypassShield = false,
    sourceWeapon?: WeaponType | MeleeWeaponType
  ): void {
    if (this.tryInterceptBossSpecialSkill(shooter, coreX, coreY, damage)) return;
    const boss = this.boss;
    const { mult, isWeakness } = this.getBossDamageMult(shooter, sourceWeapon);
    const boosted = Math.round(damage * mult);
    let finalDmg = boosted;
    const showWeakLabel = isWeakness && this.bossWeaknessCalloutCooldown <= 0;
    if (showWeakLabel) this.bossWeaknessCalloutCooldown = 0.35;

    if (boss.armorState === 'shielded' && !bypassShield) {
      // Weakness weapon pierces 50% of Boss shield reduction (0.625x instead of 0.25x)!
      finalDmg = Math.max(4, Math.round(boosted * (isWeakness ? 0.625 : 0.25)));
      this.emit({
        type: isWeakness ? 'hit' : 'shield_deflect',
        x: coreX,
        y: coreY,
        label: showWeakLabel ? '弱点穿盾!' : undefined,
      });
    } else if (boss.armorState === 'vulnerable') {
      finalDmg = Math.round(boosted * 1.65);
      this.emit({ type: 'hit', x: coreX, y: coreY, label: showWeakLabel ? '弱点克制!' : undefined });
    } else {
      this.emit({ type: 'hit', x: coreX, y: coreY, label: showWeakLabel ? '弱点克制!' : undefined });
    }

    boss.coreHp = Math.max(0, boss.coreHp - finalDmg);
    boss.coreHitFlashTimer = 0.055;
    shooter.score += 30;

    if (boss.coreHp <= 0 && !boss.defeated) {
      boss.defeated = true;
      boss.explosionTimer = 2.2;
      shooter.score += 8000;
      const stageCellMult = getStageEnemyDifficulty(this.stageId).cellDropMult;
      this.runLoot.cells += Math.round(52 * this.loadout.salvageMult * stageCellMult);
      this.runLoot.materials.xeno += 1;
      this.runLoot.materials.boss_core += this.stageId >= 6 ? 3 : 2;
      this.hitstopTimer = 0.08;
      this.addShake(0.9);
      this.emit({ type: 'boss_defeat', x: coreX, y: coreY, heavy: true });
    }
  }

  private checkProjectileVsBoss(b: Projectile, shooter: PlayerState): boolean {
    const boss = this.boss;
    const sourceWeapon: WeaponType | MeleeWeaponType | undefined =
      b.weapon === 'melee_wave'
        ? b.sourceMelee
        : b.weapon in WEAPON_DEFS
          ? (b.weapon as WeaponType)
          : undefined;

    for (const t of boss.turrets) {
      if (t.destroyed) continue;
      const tx = boss.x + t.offsetX;
      const ty = boss.y + t.offsetY;
      if (Math.hypot(b.x - tx, b.y - ty) < 28 + b.radius) {
        b.hitBoss = true;
        if (this.tryInterceptBossSpecialSkill(shooter, tx, ty, b.damage)) {
          return true;
        }
        shooter.focusMissStacks = 0;
        shooter.focusAmmoWhiffCount = 0;
        this.damageBossTurret(t, b.damage, shooter, tx, ty, sourceWeapon);
        return true;
      }
    }

    const bCore = this.getBossCorePos();
    const coreX = bCore.x;
    const coreY = bCore.y;
    if (Math.hypot(b.x - coreX, b.y - coreY) < 50 + b.radius) {
      b.hitBoss = true;
      if (this.tryInterceptBossSpecialSkill(shooter, b.x, b.y, b.damage)) {
        return true;
      }
      shooter.focusMissStacks = 0;
      shooter.focusAmmoWhiffCount = 0;
      const isParry = b.weapon === 'parry_bolt';
      const isWeakness =
        !this.hardMode &&
        !boss.weaknessImmune &&
        Boolean(sourceWeapon && isBossWeaknessWeapon(boss.kind, sourceWeapon));
      if ((boss.shieldHitsLeft ?? 0) > 0) {
        const shieldPeel = isParry ? 4 : isWeakness ? 2 : 1;
        this.absorbBossHitShield(shooter, b.x, b.y, shieldPeel);
        if (b.explosiveRadius) {
          this.emit({ type: 'explosion', x: b.x, y: b.y, heavy: false });
        }
        return true;
      }
      if (isParry && boss.armorState === 'shielded') {
        this.breakBossShield(shooter, b.x, b.y, '弹反破盾!');
      }
      this.damageBossCore(b.damage, shooter, b.x, b.y, isParry, sourceWeapon);
      if (b.orbitalStrike) {
        b.orbitalStrike = false;
        this.orbitalBeams.push({
          id: this.allocId(),
          x: coreX,
          width: 30,
          color: '#f59e0b',
          age: 0,
          maxAge: 0.36,
        });
        this.damageBossCore(Math.round(b.damage * 0.45), shooter, coreX, coreY, false, sourceWeapon);
      }
      if (b.explosiveRadius) {
        this.emit({ type: 'explosion', x: b.x, y: b.y, heavy: false });
      }
      return true;
    }

    if (b.x > boss.x + 28 && b.x < boss.x + boss.width && b.y > boss.y && b.y < boss.y + boss.height) {
      b.hitBoss = true;
      this.emit({ type: 'shield_deflect', x: b.x, y: b.y });
      return true;
    }

    return false;
  }

  private killEnemy(e: EnemyState, killer: PlayerState, viaMelee: boolean): void {
    e.state = 'ko';
    e.koTimer = e.archetype === 'falcon_capsule' || e.archetype === 'wall_pod' ? 0.05 : 0.36;
    e.vx = -e.facing * (viaMelee ? 220 : 120);
    e.vy = -270;

    // Berserk Injector Relic: Melee kill triggers 5s Berserk frenzy!
    if (viaMelee && this.hasRelic('berserk_injector')) {
      killer.berserkTimer = 5.0;
    }
    // Vampiric Core Relic: Heal +1 HP every 10 kills!
    if (
      this.hasRelic('vampiric_core') &&
      e.archetype !== 'falcon_capsule' &&
      e.archetype !== 'wall_pod'
    ) {
      killer.killStreakCount = (killer.killStreakCount ?? 0) + 1;
      if (killer.killStreakCount >= 10) {
        killer.killStreakCount = 0;
        if (killer.hp < killer.maxHp) {
          killer.hp = Math.min(killer.maxHp, killer.hp + 1);
          this.emit({
            type: 'pickup',
            x: killer.x + killer.width / 2,
            y: killer.y,
            slot: killer.slot,
            label: '噬魂回血 +1 HP',
          });
        }
      }
    }

    const scoreMap: Record<EnemyArchetype, number> = {
      runner: 180,
      sniper: 280,
      turret: 420,
      shield_trooper: 550,
      hover_drone: 380,
      berserker_mech: 900,
      mortar_bomber: 480,
      assassin_ninja: 660,
      cryo_trooper: 540,
      laser_sentinel: 720,
      bomber_jet: 820,
      jungle_stalker: 520,
      cyber_spider: 580,
      hydro_serpent: 640,
      frost_yeti: 960,
      pyro_juggernaut: 880,
      xeno_spitter: 620,
      alien_broodmother: 1050,
      abyss_diver: 740,
      magma_golem: 1120,
      orbital_valkyrie: 860,
      void_archon: 1200,
      treasure_scout: 4500,
      disarm_blade: 980,
      falcon_capsule: 300,
      wall_pod: 300,
    };
    const baseCells: Record<EnemyArchetype, number> = {
      runner: 3,
      sniper: 4,
      turret: 6,
      shield_trooper: 8,
      hover_drone: 6,
      berserker_mech: 16,
      mortar_bomber: 7,
      assassin_ninja: 10,
      cryo_trooper: 8,
      laser_sentinel: 12,
      bomber_jet: 14,
      jungle_stalker: 9,
      cyber_spider: 10,
      hydro_serpent: 11,
      frost_yeti: 18,
      pyro_juggernaut: 16,
      xeno_spitter: 11,
      alien_broodmother: 20,
      abyss_diver: 14,
      magma_golem: 22,
      orbital_valkyrie: 18,
      void_archon: 26,
      treasure_scout: 900,
      disarm_blade: 16,
      falcon_capsule: 2,
      wall_pod: 4,
    };

    killer.score += Math.round(scoreMap[e.archetype] * (e.elite ? 1.6 : 1));
    this.totalKills++;
    // Guns & melee weapons only upgrade via collected materials in the Forge (no kill-XP auto-leveling).

    const heavy =
      e.elite ||
      e.isTreasureScout ||
      e.archetype === 'turret' ||
      e.archetype === 'shield_trooper' ||
      e.archetype === 'berserker_mech' ||
      e.archetype === 'laser_sentinel' ||
      e.archetype === 'bomber_jet' ||
      e.archetype === 'frost_yeti' ||
      e.archetype === 'pyro_juggernaut' ||
      e.archetype === 'alien_broodmother' ||
      e.archetype === 'magma_golem' ||
      e.archetype === 'void_archon' ||
      e.archetype === 'hover_drone';

    if (heavy) {
      if (e.elite || e.isTreasureScout) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
      }
      this.addShake(0.28);
    } else {
      this.addShake(0.11);
    }

    const ex = e.x + e.width / 2;
    const ey = e.y + e.height / 2;

    this.emit({
      type: heavy ? 'explosion' : 'enemy_ko',
      x: ex,
      y: ey,
      heavy,
    });

    // Drop Dead-Cells style Energy Cells (scales progressively by stage + bonus for melee kills & Elites!)
    const relicMult = this.hasRelic('cell_harvester') ? 1.5 : 1;
    const stageCellMult = getStageEnemyDifficulty(this.stageId).cellDropMult;

    if (e.isTreasureScout) {
      // MASSIVE JACKPOT CELL BURST for catching the Fleeing Treasure Scout in time!
      const jackpotCells = Math.round(
        (1200 + this.stageId * 420) * this.loadout.salvageMult * relicMult
      );
      this.runLoot.cells += Math.round(jackpotCells * 0.7);
      const orbPortion = Math.max(120, Math.round((jackpotCells * 0.3) / 4));
      for (let oi = 0; oi < 4; oi++) {
        this.spawnPickup(ex + (oi - 1.5) * 14, ey - 10, 'cell_orb', orbPortion);
      }
      this.spawnPickup(ex + 16, ey - 14, 'mat_quantum', 1);
      this.spawnShockwave(ex, ey, 128, '#fbbf24', 0.42);
      this.addShake(0.5);
      this.emit({
        type: 'cell_pickup',
        x: ex,
        y: ey - 16,
        slot: killer.slot,
        label: `巨额细胞 +${jackpotCells}!`,
        heavy: true,
      });
    } else {
      const cellValue = Math.max(
        1,
        Math.round(
          baseCells[e.archetype] *
            stageCellMult *
            (e.isMiniBoss ? 4.5 : e.elite ? 1.8 : 1) *
            (viaMelee ? 1.35 : 1) *
            this.loadout.salvageMult *
            relicMult
        )
      );
      this.spawnPickup(ex - 10, ey - 8, 'cell_orb', cellValue);
    }

    if (e.isMiniBoss) {
      killer.score += 3500;
      const coreDrop = this.stageId >= 6 ? 2 : 1;
      this.runLoot.materials.boss_core += coreDrop;
      this.spawnPickup(ex - 16, ey - 14, 'mat_boss_core', 1);
      this.spawnShockwave(ex, ey, 145, '#facc15', 0.45);
      this.addShake(0.6);
      this.spawnPickup(ex + 18, ey - 12, 'medkit', 1);
    }

    // Random synthesis material drop chance from non-capsule enemies
    const matChance = (e.elite ? 0.6 : 0.14) * this.loadout.salvageMult;
    if (
      !e.dropPickup &&
      !e.isTreasureScout &&
      e.archetype !== 'falcon_capsule' &&
      e.archetype !== 'wall_pod' &&
      Math.random() < matChance
    ) {
      const zone = getZoneForStageX(this.stage.zones, e.x).index;
      const matPool: PickupKind[] =
        zone === 1
          ? ['mat_alloy', 'mat_alloy', 'mat_plasma']
          : zone === 2
            ? ['mat_alloy', 'mat_plasma', 'mat_xeno']
            : ['mat_plasma', 'mat_xeno', 'mat_quantum'];
      const mat = matPool[this.tick % matPool.length];
      this.spawnPickup(ex + 12, ey - 10, mat, 1);
    }

    if (e.dropPickup) {
      this.spawnPickup(ex, ey, e.dropPickup);
    }

    // Designated ammo-carrier enemies & Mini-Bosses drop an ammo crate restoring one weapon!
    if ((e.dropsAmmo || e.isMiniBoss) && e.dropPickup !== 'ammo_crate') {
      this.spawnPickup(ex - 18, ey - 10, 'ammo_crate', 1);
    }

    // Disarm unlock condition: defeating the exact Disarmer lifts disarm ONLY once the player manually switched weapons!
    for (const p of this.players) {
      if (!p.active || p.disarmSourceEnemyId !== e.id) continue;
      if (p.disarmManualSwitched) {
        p.disarmedSlot = null;
        p.disarmSourceEnemyId = null;
        p.disarmManualSwitched = false;
        this.spawnShockwave(p.x + p.width / 2, p.y + p.height / 2, 66, '#4ade80', 0.28);
        this.emit({
          type: 'pickup',
          x: p.x + p.width / 2,
          y: p.y - 8,
          slot: p.slot,
          label: '缴械已解除!',
          heavy: true,
        });
      } else {
        // Mark source enemy defeated — disarm lifts as soon as the player manually presses weapon swap!
        p.disarmSourceEnemyId = -1;
      }
    }
  }

  private spawnPickup(x: number, y: number, kind: PickupKind, value = 1): void {
    this.pickups.push({
      id: this.allocId(),
      kind,
      x,
      y,
      vx: (Math.random() - 0.4) * 120,
      vy: -280 - Math.random() * 80,
      age: 0,
      value,
      collected: false,
    });
  }

  private updatePickups(dt: number): void {
    const surfaces = this.getWalkableSurfaces();
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    const magnetRange = this.hasRelic('cell_harvester') ? 260 : 125;

    for (const pk of this.pickups) {
      if (pk.collected) continue;
      pk.age += dt;

      const isLootGem =
        pk.kind === 'cell_orb' ||
        pk.kind === 'mat_alloy' ||
        pk.kind === 'mat_plasma' ||
        pk.kind === 'mat_xeno' ||
        pk.kind === 'mat_quantum' ||
        pk.kind === 'mat_boss_core';

      // Auto-magnet cells & materials smoothly toward nearby players
      let magnetized = false;
      if (isLootGem && pk.age > 0.18) {
        const nearest = this.findNearestPlayer(pk.x, pk.y, alivePlayers);
        if (nearest) {
          const dx = nearest.x + nearest.width / 2 - pk.x;
          const dy = nearest.y + nearest.height / 2 - pk.y;
          const d = Math.hypot(dx, dy);
          if (d < magnetRange && d > 1) {
            pk.x += (dx / d) * 460 * dt;
            pk.y += (dy / d) * 460 * dt;
            magnetized = true;
          }
        }
      }

      const isStaticMapPickup = pk.value === -1;
      if (!magnetized && !isStaticMapPickup) {
        pk.vy = Math.min(620, pk.vy + GRAVITY * 0.65 * dt);
        const prevY = pk.y;
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        pk.vx *= Math.pow(0.22, dt);

        for (const s of surfaces) {
          if (pk.x > s.x && pk.x < s.x + s.width && prevY <= s.y - 10 && pk.y >= s.y - 16) {
            pk.y = s.y - 16;
            pk.vy = 0;
            break;
          }
        }
      }

      for (const p of alivePlayers) {
        if (
          Math.abs(pk.x - (p.x + p.width / 2)) < 38 &&
          Math.abs(pk.y - (p.y + p.height / 2)) < 44
        ) {
          pk.collected = true;
          if (pk.kind === 'cell_orb') {
            const val = pk.value ?? 3;
            this.runLoot.cells += val;
            p.score += val * 40;
            this.emit({
              type: 'cell_pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label: `+${val} 细胞`,
            });
          } else if (
            pk.kind === 'mat_alloy' ||
            pk.kind === 'mat_plasma' ||
            pk.kind === 'mat_xeno' ||
            pk.kind === 'mat_quantum' ||
            pk.kind === 'mat_boss_core'
          ) {
            const matKey = pk.kind.replace('mat_', '') as MaterialType;
            this.runLoot.materials[matKey] += pk.value ?? 1;
            p.score += matKey === 'boss_core' ? 1200 : 450;
            const matNames: Record<MaterialType, string> = {
              alloy: '高密度合金 +1',
              plasma: '等离子晶核 +1',
              xeno: '异形生物核 +1',
              quantum: '量子火控芯 +1',
              boss_core: '领主星核 +1',
            };
            this.emit({
              type: 'pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label: matNames[matKey],
            });
          } else if (isTacticalItemPickup(pk.kind)) {
            p.tacticalItem = pk.kind;
            p.score += 450;
            const def = TACTICAL_ITEM_DEFS[pk.kind];
            this.emit({
              type: 'pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label: `[C] ${def.shortName}`,
            });
          } else if (isScrollPickup(pk.kind)) {
            p.score += 600;
            let scrollLabel = '';
            if (pk.kind === 'scroll_brutality') {
              p.scrolls.brutality += 1;
              scrollLabel = `暴虐卷轴 +1 (近战×${(1.18 ** p.scrolls.brutality).toFixed(2)})`;
            } else if (pk.kind === 'scroll_tactics') {
              p.scrolls.tactics += 1;
              scrollLabel = `战术卷轴 +1 (枪械×${(1.16 ** p.scrolls.tactics).toFixed(2)})`;
            } else {
              p.scrolls.survival += 1;
              p.maxHp += 1;
              p.hp = Math.min(p.maxHp, p.hp + 1);
              scrollLabel = `生存卷轴 +1 (最大生命 ${p.maxHp})`;
            }
            this.spawnShockwave(pk.x, pk.y, 76, '#facc15', 0.28);
            this.emit({
              type: 'scroll_pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label: scrollLabel,
              heavy: true,
            });
          } else if (pk.kind === 'upgrade_core') {
            p.score += 600;
            p.rapidTimer = Math.min(24, p.rapidTimer + 8);
            const stageCellMult = getStageEnemyDifficulty(this.stageId).cellDropMult;
            const bonusCells = Math.round(18 * this.loadout.salvageMult * stageCellMult);
            this.runLoot.cells += bonusCells;
            const zone = getZoneForStageX(this.stage.zones, p.x).index;
            const bonusMat: MaterialType = zone >= 3 ? 'quantum' : zone === 2 ? 'plasma' : 'alloy';
            this.runLoot.materials[bonusMat] += 1;
            const matLabel =
              bonusMat === 'quantum' ? '量子芯+1' : bonusMat === 'plasma' ? '晶核+1' : '合金+1';
            const label = `武器核心 · +${bonusCells}细胞 · ${matLabel} · 极速+8s`;
            this.emit({
              type: 'pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label,
            });
          } else if (pk.kind === 'ammo_crate') {
            p.score += 250;
            const ammoRes = refillOneWeaponAmmo(p, 0.6);
            this.spawnShockwave(pk.x, pk.y, 46, '#4ade80', 0.22);
            this.emit({
              type: 'pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label: ammoRes.label,
            });
          } else {
            p.score += 500;
            const res = applyWeaponPickup(
              p,
              pk.kind,
              this.loadout.weaponLevels,
              this.loadout.meleeLevels
            );
            this.emit({
              type: res.leveledUp ? 'levelup' : 'pickup',
              x: pk.x,
              y: pk.y,
              slot: p.slot,
              label: res.label,
            });
          }
          break;
        }
      }
    }

    this.pickups = this.pickups.filter(
      (pk) => !pk.collected && (pk.value === -1 || pk.age < 22) && pk.y < WATER_Y + 40
    );
  }

  public damagePlayer(p: PlayerState, amount: number, instantPit: boolean): void {
    if (p.dead) return;
    if (!instantPit && (p.invulnTimer > 0 || p.barrierTimer > 0 || p.dodgeTimer > 0)) return;

    // Ensure any checkpoint the player just crossed is lit BEFORE processing death so respawn never regresses!
    this.activateCheckpointIfReached([p]);

    p.hp = Math.max(0, p.hp - amount);
    p.aegisRechargeTimer = 0;
    p.hitFlashTimer = 0.14;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
    this.addShake(0.45);
    this.emit({
      type: 'player_hurt',
      x: p.x + p.width / 2,
      y: p.y + p.height / 2,
      slot: p.slot,
      heavy: true,
    });

    if (p.hp <= 0) {
      if (!this.infiniteLives) {
        p.lives = Math.max(0, p.lives - 1);
      }
      p.dead = true;
      p.respawnTimer = this.infiniteLives ? 0.75 : 1.65;
      p.vx = 0;
      p.vy = 0;
    } else {
      p.invulnTimer = 1.25 + (this.loadout.bonusInvulnDuration ?? 0);
      p.vy = -260;
      p.vx = -p.facing * 150;
    }
  }

  private rollbackToActiveCheckpoint(cp: Checkpoint): void {
    // Rewind camera to active checkpoint (never behind it!)
    this.cameraX = Math.max(0, Math.min(this.bossLockCameraX, cp.x - 160));

    // Revive all defeated enemies from this checkpoint onward (preserving Mini-Boss metadata!)
    const reviveThresholdX = cp.x - 140;
    const retainedBehind = this.enemies.filter(
      (e) =>
        e.state !== 'ko' &&
        (e.x < reviveThresholdX || (e.isTreasureScout && !e.escaped))
    );
    const revivedAhead: EnemyState[] = [];
    for (const s of this.stage.enemySpawns) {
      if (s.x >= reviveThresholdX) {
        revivedAhead.push(this.buildEnemyFromSpec(s));
      }
    }
    this.enemies = [...retainedBehind, ...revivedAhead];
    this.spawnHardModeExtraMiniBosses(reviveThresholdX);
    this.spawnDisarmBlades(reviveThresholdX);

    // Restore destructible bridge segments & crumbling slabs so respawned players can always traverse cleanly
    for (const seg of this.bridges) {
      if (seg.x >= cp.x - 40) {
        seg.state = 'intact';
        seg.timer = 0;
      }
    }
    for (const plat of this.platforms) {
      if (plat.surface === 'crumble') {
        plat.crumbleState = 'intact';
        plat.crumbleTimer = 0;
      }
    }
    this.walkableSurfacesTick = -1;

    // Reset active undefeated Boss so the Boss encounter starts fresh from the pre-boss checkpoint
    if (this.boss.active && !this.boss.defeated) {
      this.boss = createBossFromSpec(
        this.stage.bossSpec,
        this.mode !== 'solo',
        this.loadout.difficultyTier,
        this.stageId,
        this.hardMode
      );
      this.bossGuardSpawned = false;
      this.bossSupportSpawnTimer = 0;
      this.bossAmmoDropTimer = 4.2;
    }

    // Clear enemy projectiles, lingering ground hazards & special skill zones so the player never spawn-dies
    this.projectiles = this.projectiles.filter((b) => b.owner !== 'enemy');
    this.hazards = [];
    this.specialSkillZones = [];
    this.spawnShockwave(cp.x, cp.y - 34, 88, '#10b981', 0.36);
  }

  private respawnPlayer(p: PlayerState): void {
    const activeCp: Checkpoint =
      this.checkpoints[this.activeCheckpointIndex] ??
      this.checkpoints[0] ?? {
        id: 'cp_fallback',
        index: 0,
        x: 140,
        y: this.stage.spawnY + PLAYER_HEIGHT,
        label: '起点营地',
        activated: true,
      };

    const otherAlive = this.players.some((o) => o.slot !== p.slot && o.active && !o.dead);
    const isSquadReset = this.mode === 'solo' || !otherAlive;

    // Never respawn in-place: always return to the active death checkpoint!
    const slotOffsetX = p.slot === 2 ? 38 : 0;
    p.x = activeCp.x + slotOffsetX;
    p.y = activeCp.y - PLAYER_HEIGHT;
    p.vx = 0;
    p.vy = 0;
    p.hp = p.maxHp;
    p.prone = false;
    p.height = PLAYER_HEIGHT;
    p.dead = false;
    p.invulnTimer = 2.6;
    p.airJumpsLeft = this.loadout.maxAirJumps;
    p.doubleJumpAnimTimer = 0;
    p.chillTimer = 0;
    p.surgeTimer = 0;
    p.weapons[0].ammo = p.weapons[0].maxAmmo;
    p.weapons[1].ammo = p.weapons[1].maxAmmo;
    p.meleeHeat = 0;
    p.meleeOverheatTimer = 0;
    p.disarmedSlot = null;
    p.disarmSourceEnemyId = null;
    p.disarmManualSwitched = false;
    p.weaponCharging = false;
    p.weaponChargeTimer = 0;
    p.gravityLockTimer = 0;
    p.itemSealTimer = 0;
    p.weaponJamTimer = 0;
    p.burnMarkTimer = 0;
    p.focusMissStacks = 0;
    p.focusAmmoWhiffCount = 0;
    p.focusChargeBonus = 0;
    p.grapple = { active: false, anchorX: 0, anchorY: 0, targetEnemyId: null, timer: 0, cooldown: 0 };
    if (this.hasRelic('nano_plating')) {
      p.barrierTimer = Math.max(p.barrierTimer, 6);
    }
    if ((this.loadout.respawnBarrierDuration ?? 0) > 0) {
      p.barrierTimer = Math.max(p.barrierTimer, this.loadout.respawnBarrierDuration);
    }

    if (isSquadReset) {
      this.rollbackToActiveCheckpoint(activeCp);
    } else {
      this.spawnShockwave(activeCp.x, activeCp.y - 34, 68, '#10b981', 0.3);
    }
  }

  private checkOutcome(): void {
    if (this.infiniteLives) return;
    const activePlayers = this.players.filter((p) => p.active);
    const anyRemaining = activePlayers.some((p) => !p.dead || p.lives > 0);
    if (!anyRemaining && this.status === 'playing') {
      this.status = 'gameover';
      this.emit({ type: 'gameover', x: this.cameraX + this.viewWidth / 2, y: 360 });
    }
  }

  private findNearestPlayer(x: number, y: number, players: PlayerState[]): PlayerState | null {
    let best: PlayerState | null = null;
    let bestDist = Infinity;
    for (const p of players) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private findHomingTarget(
    x: number,
    y: number,
    enemies: EnemyState[]
  ): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = 660;

    for (const e of enemies) {
      if (e.archetype === 'falcon_capsule') continue;
      const ex = e.x + e.width / 2;
      const ey = e.y + e.height / 2;
      const d = Math.hypot(ex - x, ey - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: ex, y: ey };
      }
    }

    if (this.boss.active && !this.boss.defeated) {
      const bCore = this.getBossCorePos();
      const d = Math.hypot(bCore.x - x, bCore.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: bCore.x, y: bCore.y };
      }
      for (const t of this.boss.turrets) {
        if (t.destroyed) continue;
        const tx = this.boss.x + t.offsetX;
        const ty = this.boss.y + t.offsetY;
        const td = Math.hypot(tx - x, ty - y);
        if (td < bestDist) {
          bestDist = td;
          best = { x: tx, y: ty };
        }
      }
    }

    return best;
  }

  private findForwardConeTarget(
    x: number,
    y: number,
    angle: number,
    maxCone: number,
    maxDist: number,
    enemies: EnemyState[]
  ): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestScore = Infinity;

    const consider = (tx: number, ty: number) => {
      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10 || dist > maxDist) return;
      let diff = Math.atan2(dy, dx) - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const absDiff = Math.abs(diff);
      if (absDiff > maxCone) return;
      const score = absDiff + (dist / maxDist) * 0.14;
      if (score < bestScore) {
        bestScore = score;
        best = { x: tx, y: ty };
      }
    };

    for (const e of enemies) {
      if (e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
      consider(e.x + e.width / 2, e.y + e.height / 2);
    }

    if (this.boss.active && !this.boss.defeated) {
      const bCore = this.getBossCorePos();
      consider(bCore.x, bCore.y);
      for (const t of this.boss.turrets) {
        if (t.destroyed) continue;
        consider(this.boss.x + t.offsetX, this.boss.y + t.offsetY);
      }
    }

    return best;
  }

  private applyPrecisionMagnetism(b: Projectile, dt: number, enemies: EnemyState[]): void {
    if (!b.precisionAssistCone || !b.precisionTurnRate) return;
    const targetPos = this.findForwardConeTarget(
      b.x,
      b.y,
      b.angle,
      b.precisionAssistCone,
      480,
      enemies
    );
    if (!targetPos) return;
    const desired = Math.atan2(targetPos.y - b.y, targetPos.x - b.x);
    let diff = desired - b.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxStep = b.precisionTurnRate * dt;
    b.angle += Math.max(-maxStep, Math.min(maxStep, diff));
    const speed = Math.hypot(b.vx, b.vy) || 1;
    b.vx = Math.cos(b.angle) * speed;
    b.vy = Math.sin(b.angle) * speed;
  }

  private getMinTargetDistance(x: number, y: number, enemies: EnemyState[]): number {
    let bestDist = Infinity;
    for (const e of enemies) {
      if (e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
      const d = Math.hypot(e.x + e.width / 2 - x, e.y + e.height / 2 - y);
      if (d < bestDist) bestDist = d;
    }
    if (this.boss.active && !this.boss.defeated) {
      const bCore = this.getBossCorePos();
      const d = Math.hypot(bCore.x - x, bCore.y - y);
      if (d < bestDist) bestDist = d;
      for (const t of this.boss.turrets) {
        if (t.destroyed) continue;
        const td = Math.hypot(this.boss.x + t.offsetX - x, this.boss.y + t.offsetY - y);
        if (td < bestDist) bestDist = td;
      }
    }
    return bestDist;
  }

  private triggerProjectileMissAoE(
    b: Projectile,
    shooter: PlayerState,
    reason: 'near_miss' | 'expiry'
  ): void {
    const detX = Math.max(
      this.cameraX + 44,
      Math.min(this.cameraX + this.viewWidth - 44, b.x)
    );
    const detY = Math.max(52, Math.min(WATER_Y - 24, b.y));
    const aoeRadius = b.missAoERadius ?? 108;
    const aoeDmg = Math.max(18, Math.round(b.damage * (b.missAoEDamageRatio ?? 0.64)));
    const def = b.weapon in WEAPON_DEFS ? WEAPON_DEFS[b.weapon as WeaponType] : null;
    const ringColor = b.customColor ?? def?.accentColor ?? '#38bdf8';

    this.applyAoEDamage(detX, detY, aoeRadius, aoeDmg, shooter, true, ringColor, 'ranged');

    // Signature charge-weapon miss-detonation flair
    if (b.weapon === 'omega_cataclysm' && (b.chargeRatio ?? 0) >= 0.35) {
      this.orbitalBeams.push({
        id: this.allocId(),
        x: detX,
        width: 26,
        color: '#f59e0b',
        age: 0,
        maxAge: 0.34,
      });
    }
    if (b.freezesTarget) {
      for (const e of this.enemies) {
        if (!e.activated || e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
        if (this.isEnemyImmuneTo(e, 'ranged')) continue;
        if (e.isMiniBoss && e.specialSkill) continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        if (Math.hypot(ex - detX, ey - detY) <= aoeRadius) {
          e.chillTimer = Math.max(e.chillTimer ?? 0, 2.0);
        }
      }
    }

    this.emit({
      type: 'hit',
      x: detX,
      y: detY - 12,
      slot: shooter.slot,
      label: reason === 'near_miss' ? '近炸震爆' : '余威震爆',
    });
  }

  private applyProjectileGrazeWake(
    b: Projectile,
    shooter: PlayerState,
    enemies: EnemyState[]
  ): void {
    const grazeRad = b.grazeRadius ?? 0;
    if (grazeRad <= 0) return;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 1) return;
    const dirX = b.vx / speed;
    const dirY = b.vy / speed;
    const grazeDmg = Math.max(10, Math.round(b.damage * (b.grazeDamageRatio ?? 0.48)));
    if (!b.grazedIds) b.grazedIds = [];

    for (const e of enemies) {
      if (e.state === 'ko' || e.archetype === 'falcon_capsule') continue;
      if (b.hitIds.includes(e.id) || b.grazedIds.includes(e.id)) continue;
      const ex = e.x + e.width / 2;
      const ey = e.y + e.height / 2;
      const dx = ex - b.x;
      const dy = ey - b.y;
      const forwardProj = dx * dirX + dy * dirY;
      // Only trigger graze once projectile is abeam or just past target so direct hits are never stolen
      if (forwardProj > 10) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > grazeRad + Math.max(e.width, e.height) * 0.3) continue;

      b.grazedIds.push(e.id);
      if (this.tryInterceptMiniBossSpecialSkill(e, shooter, grazeDmg)) continue;
      if (this.isEnemyImmuneTo(e, 'ranged')) {
        this.deflectImmuneHit(e, 'ranged', ex, ey);
        continue;
      }
      if (this.absorbEnemyHitShield(e, 1)) continue;

      e.hp -= grazeDmg;
      e.hitFlashTimer = 0.06;
      this.spawnShockwave(ex, ey, 24, b.customColor ?? '#38bdf8', 0.16);
      if (e.hp <= 0) {
        this.killEnemy(e, shooter, false);
      } else {
        this.emit({ type: 'hit', x: ex, y: ey, slot: shooter.slot, label: '余波' });
      }
    }

    if (this.boss.active && !this.boss.defeated && !b.hitBoss && !b.grazedIds.includes(-100)) {
      const bCore = this.getBossCorePos();
      const dx = bCore.x - b.x;
      const dy = bCore.y - b.y;
      const forwardProj = dx * dirX + dy * dirY;
      if (forwardProj <= 14 && Math.hypot(dx, dy) <= grazeRad + 58) {
        b.grazedIds.push(-100);
        const bossGrazeDmg = Math.max(10, Math.round(grazeDmg * 0.85));
        if (
          !this.tryInterceptBossSpecialSkill(shooter, bCore.x, bCore.y, bossGrazeDmg) &&
          !this.absorbBossHitShield(shooter, bCore.x, bCore.y, 1)
        ) {
          this.damageBossCore(bossGrazeDmg, shooter, bCore.x, bCore.y);
          this.spawnShockwave(bCore.x, bCore.y, 30, b.customColor ?? '#38bdf8', 0.16);
        }
      }
    }
  }

  private recordSingleShotMiss(shooter: PlayerState, weapon: Projectile['weapon']): void {
    shooter.focusMissStacks = Math.min(3, (shooter.focusMissStacks ?? 0) + 1);
    if (weapon in WEAPON_DEFS && (WEAPON_DEFS[weapon as WeaponType].chargeTime ?? 0) > 0) {
      shooter.focusChargeBonus = 0.35;
    }
    shooter.focusAmmoWhiffCount = (shooter.focusAmmoWhiffCount ?? 0) + 1;
    if (shooter.focusAmmoWhiffCount >= 2) {
      shooter.focusAmmoWhiffCount = 0;
      const targetSlot =
        shooter.weapons.find((w) => w.type === weapon) ?? shooter.weapons[shooter.activeWeaponIndex];
      if (targetSlot && targetSlot.ammo < targetSlot.maxAmmo) {
        targetSlot.ammo = Math.min(targetSlot.maxAmmo, targetSlot.ammo + 1);
        this.emit({
          type: 'hit',
          x: shooter.x + shooter.width / 2,
          y: shooter.y - 10,
          slot: shooter.slot,
          label: '专注回弹 +1',
        });
      }
    }
  }

  private updateVents(dt: number): void {
    void dt;
    const alivePlayers = this.players.filter((p) => p.active && !p.dead);
    for (const v of this.vents) {
      const cycle = (this.time + v.phaseOffset) % v.period;
      const activeStart = v.period - v.activeDuration;
      const telegraphStart = Math.max(0, activeStart - 0.65);
      v.active = cycle >= activeStart;
      v.telegraph = !v.active && cycle >= telegraphStart;

      if (!v.active) continue;
      for (const p of alivePlayers) {
        const hit =
          p.x + p.width > v.x + 4 &&
          p.x < v.x + v.width - 4 &&
          p.y + p.height > v.y + 4 &&
          p.y < v.y + v.height - 4;
        if (hit) {
          if (p.dodgeTimer > 0) {
            this.triggerPerfectDodge(p, p.x + p.width / 2, p.y + p.height / 2);
            continue;
          }
          if (v.kind === 'ice_spike') {
            p.chillTimer = Math.max(p.chillTimer, 1.5);
          }
          this.damagePlayer(p, 1, false);
        }
      }
    }
  }

  /**
   * Lightweight zero-clone view of current state for synchronous local canvas rendering.
   */
  public getRenderView(): GameSnapshot {
    const leadX = Math.max(
      this.players[0].active ? this.players[0].x : 0,
      this.players[1].active ? this.players[1].x : 0
    );
    const zone = getZoneForStageX(this.stage.zones, leadX);
    if (!this.renderViewCache) {
      this.renderViewCache = {
        tick: this.tick,
        time: this.time,
        mode: this.mode,
        stageId: this.stageId,
        stageName: this.stage.name,
        stageShortName: this.stage.shortName,
        stageTheme: this.stage.theme,
        bossLockCameraX: this.bossLockCameraX,
        status: this.status,
        zoneIndex: zone.index,
        zoneName: zone.name,
        cameraX: this.cameraX,
        worldWidth: this.worldWidth,
        hitstopTimer: this.hitstopTimer,
        shakeTrauma: this.shakeTrauma,
        difficultyTier: this.loadout.difficultyTier,
        runNumber: this.loadout.runNumber,
        players: this.players,
        enemies: this.enemies,
        projectiles: this.projectiles,
        slashes: this.slashes,
        lightningArcs: this.lightningArcs,
        shockwaves: this.shockwaves,
        orbitalBeams: this.orbitalBeams,
        hazards: this.hazards,
        specialSkillZones: this.specialSkillZones,
        vents: this.vents,
        pickups: this.pickups,
        bridges: this.bridges,
        checkpoints: this.checkpoints,
        activeCheckpointIndex: this.activeCheckpointIndex,
        boss: this.boss,
        events: this.pendingEvents,
        totalKills: this.totalKills,
        runLoot: this.runLoot,
        infiniteLives: this.infiniteLives,
        usedInfiniteLives: this.usedInfiniteLives,
        hardMode: this.hardMode,
      };
    } else {
      const v = this.renderViewCache;
      v.tick = this.tick;
      v.time = this.time;
      v.status = this.status;
      v.zoneIndex = zone.index;
      v.zoneName = zone.name;
      v.cameraX = this.cameraX;
      v.hitstopTimer = this.hitstopTimer;
      v.shakeTrauma = this.shakeTrauma;
      v.enemies = this.enemies;
      v.projectiles = this.projectiles;
      v.slashes = this.slashes;
      v.lightningArcs = this.lightningArcs;
      v.shockwaves = this.shockwaves;
      v.orbitalBeams = this.orbitalBeams;
      v.hazards = this.hazards;
      v.specialSkillZones = this.specialSkillZones;
      v.vents = this.vents;
      v.pickups = this.pickups;
      v.bridges = this.bridges;
      v.checkpoints = this.checkpoints;
      v.activeCheckpointIndex = this.activeCheckpointIndex;
      v.boss = this.boss;
      v.events = this.pendingEvents;
      v.totalKills = this.totalKills;
      v.infiniteLives = this.infiniteLives;
      v.usedInfiniteLives = this.usedInfiniteLives;
      v.hardMode = this.hardMode;
    }
    return this.renderViewCache;
  }

  public getSnapshot(): GameSnapshot {
    const leadX = Math.max(
      this.players[0].active ? this.players[0].x : 0,
      this.players[1].active ? this.players[1].x : 0
    );
    const zone = getZoneForStageX(this.stage.zones, leadX);

    return {
      tick: this.tick,
      time: this.time,
      mode: this.mode,
      stageId: this.stageId,
      stageName: this.stage.name,
      stageShortName: this.stage.shortName,
      stageTheme: this.stage.theme,
      bossLockCameraX: this.bossLockCameraX,
      status: this.status,
      zoneIndex: zone.index,
      zoneName: zone.name,
      cameraX: this.cameraX,
      worldWidth: this.worldWidth,
      hitstopTimer: this.hitstopTimer,
      shakeTrauma: this.shakeTrauma,
      difficultyTier: this.loadout.difficultyTier,
      runNumber: this.loadout.runNumber,
      players: [
        {
          ...this.players[0],
          grapple: { ...this.players[0].grapple },
          scrolls: { ...this.players[0].scrolls },
          weapons: [{ ...this.players[0].weapons[0] }, { ...this.players[0].weapons[1] }],
          supplyEffects: [...(this.players[0].supplyEffects ?? [])],
        },
        {
          ...this.players[1],
          grapple: { ...this.players[1].grapple },
          scrolls: { ...this.players[1].scrolls },
          weapons: [{ ...this.players[1].weapons[0] }, { ...this.players[1].weapons[1] }],
          supplyEffects: [...(this.players[1].supplyEffects ?? [])],
        },
      ],
      enemies: this.enemies.map((e) => ({ ...e })),
      projectiles: this.projectiles.map((b) => ({ ...b })),
      slashes: this.slashes.map((s) => ({ ...s })),
      lightningArcs: this.lightningArcs.map((a) => ({ ...a })),
      shockwaves: this.shockwaves.map((w) => ({ ...w })),
      orbitalBeams: this.orbitalBeams.map((ob) => ({ ...ob })),
      hazards: this.hazards.map((h) => ({ ...h })),
      specialSkillZones: this.specialSkillZones.map((z) => ({ ...z })),
      vents: this.vents.map((v) => ({ ...v })),
      pickups: this.pickups.map((pk) => ({ ...pk })),
      bridges: this.bridges.map((br) => ({ ...br })),
      checkpoints: this.checkpoints.map((cp) => ({ ...cp })),
      activeCheckpointIndex: this.activeCheckpointIndex,
      boss: {
        ...this.boss,
        laser: { ...this.boss.laser },
        turrets: this.boss.turrets.map((t) => ({ ...t })),
        segments: this.boss.segments?.map((seg) => ({ ...seg })),
        appendages: this.boss.appendages?.map((app) => ({ ...app })),
        dashTrail: this.boss.dashTrail?.map((tr) => ({ ...tr })),
        specialSkill: this.boss.specialSkill ? { ...this.boss.specialSkill } : null,
      },
      events: this.pendingEvents.slice(),
      totalKills: this.totalKills,
      runLoot: {
        cells: this.runLoot.cells,
        materials: { ...this.runLoot.materials },
      },
      infiniteLives: this.infiniteLives,
      usedInfiniteLives: this.usedInfiniteLives,
      hardMode: this.hardMode,
    };
  }
}
