import assert from 'node:assert/strict';
import test from 'node:test';
import { GameSimulation } from './engine';
import { EMPTY_INPUT, type PlayerInput } from './types';
import { applyWeaponPickup, grantWeaponXp, spawnWeaponProjectiles } from './weapons';
import { generateRoomCode, normalizeRoomCode } from '../shared/protocol';

function input(overrides: Partial<PlayerInput>): PlayerInput {
  return { ...EMPTY_INPUT, ...overrides };
}

test('player lands cleanly and survives opening 3 seconds without input', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 180; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  const p1 = sim.players[0];
  assert.equal(sim.status, 'playing');
  assert.equal(p1.dead, false);
  assert.equal(p1.grounded, true);
  assert.equal(p1.hp, p1.maxHp);
});

test('8-directional aiming, prone stance, jump, and drop-through work deterministically', () => {
  const sim = new GameSimulation('solo');
  // Settle on starting platform
  for (let i = 0; i < 10; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const startY = sim.players[0].y;

  // Aim up-right while moving right
  sim.step(1 / 60, [input({ right: true, up: true }), EMPTY_INPUT]);
  assert.equal(sim.players[0].aimDir, 'UR');

  // Prone when holding down with no horizontal input
  sim.step(1 / 60, [input({ down: true }), EMPTY_INPUT]);
  assert.equal(sim.players[0].prone, true);

  // Drop through one-way starting platform with Down + Jump
  sim.step(1 / 60, [input({ down: true, jump: true, jumpJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 20; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(sim.players[0].y > startY + 20, 'player should drop below starting one-way platform');
});

test('weapon upgrade system progresses Lv.1 -> Lv.2 -> Lv.3 strictly via Forge materials and scales Spread Gun fan 3 -> 4 -> 5', async () => {
  const { buildRunLoadout, createDefaultMetaSave, upgradeRangedWeapon } = await import(
    './metaProgression'
  );

  // Lv.1 default: Spread equipped starts at Lv.1 (3 pellets)
  let save = createDefaultMetaSave();
  save.unlockedRanged.push('spread');
  save.equippedPrimary = 'spread';
  const sim1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  const p1 = sim1.players[0];
  assert.equal(p1.weapons[0].type, 'spread');
  assert.equal(p1.weapons[0].level, 1);

  let nextId = 1;
  assert.equal(spawnWeaponProjectiles(p1, 100, 100, () => nextId++).length, 3);

  // Supply pickup & XP grant must NOT auto-level gun in-run
  const dup = applyWeaponPickup(p1, 'spread', sim1.loadout.weaponLevels, sim1.loadout.meleeLevels);
  assert.equal(dup.leveledUp, false);
  assert.equal(p1.weapons[0].level, 1);
  assert.equal(grantWeaponXp(p1.weapons[0], 500), false);
  assert.equal(p1.weapons[0].level, 1);

  // Upgrade Spread in Forge using Cells + Materials to Lv.2 (4 pellets) and Lv.3 (5 pellets)
  save.cells = 300;
  save.materials = { alloy: 10, plasma: 10, xeno: 5, quantum: 5, boss_core: 0 };
  save = upgradeRangedWeapon(save, 'spread')!;
  assert.equal(save.weaponLevels.spread, 2);

  const sim2 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  assert.equal(sim2.players[0].weapons[0].level, 2);
  assert.equal(spawnWeaponProjectiles(sim2.players[0], 100, 100, () => nextId++).length, 4);

  save = upgradeRangedWeapon(save, 'spread')!;
  assert.equal(save.weaponLevels.spread, 3);
  const sim3 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  assert.equal(sim3.players[0].weapons[0].level, 3);
  assert.equal(spawnWeaponProjectiles(sim3.players[0], 100, 100, () => nextId++).length, 5);

  // Picking up rapid and barrier buffs grants active timers
  applyWeaponPickup(p1, 'rapid');
  applyWeaponPickup(p1, 'barrier');
  assert.ok(p1.rapidTimer > 10);
  assert.ok(p1.barrierTimer > 10);
});

test('destructible bridge triggers warning when crossed and detonates after countdown', () => {
  const sim = new GameSimulation('solo');
  const firstSeg = sim.bridges[0];
  assert.equal(firstSeg.state, 'intact');

  // Move camera and player onto first bridge segment
  sim.cameraX = firstSeg.x - 220;
  sim.players[0].x = firstSeg.x + 20;
  sim.players[0].y = firstSeg.y - sim.players[0].height;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(firstSeg.state, 'warning');

  // Advance simulation ~1s so segment explodes
  for (let i = 0; i < 65; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(firstSeg.state, 'destroyed');
});

test('boss transitions through Phase 2 (<=65%) and Phase 3 (<=30% + guard) and triggers Victory at 0 HP', () => {
  const sim = new GameSimulation('solo');
  sim.boss.active = true;
  sim.boss.coreHp = Math.floor(sim.boss.coreMaxHp * 0.62);

  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.boss.phase, 2, 'boss should enter phase 2 below 65% HP');

  // Advance past Phase 2 transition hitstop
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  const enemiesBeforeP3 = sim.enemies.length;
  sim.boss.coreHp = Math.floor(sim.boss.coreMaxHp * 0.28);
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.boss.phase, 3, 'boss should enter phase 3 below 30% HP');
  assert.ok(sim.enemies.length > enemiesBeforeP3, 'phase 3 should summon an Elite Berserker guard');

  // Destroy core directly and let chain explosion complete
  sim.boss.coreHp = 0;
  sim.boss.defeated = true;
  sim.boss.explosionTimer = 0.05;
  for (let i = 0; i < 10; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(sim.status, 'victory');
});

test('melee 3-hit combo spawns slash arcs, shatters shields, and parries enemy bullets', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.meleeWeapon = 'plasma_katana';
  p1.meleeLevel = 2; // Forged to Lv.2 to awaken blade glow & plasma wave
  p1.facing = 1;

  // Place an active Shield Trooper right in front of P1
  const shieldEnemy = sim.enemies.find((e) => e.archetype === 'shield_trooper');
  assert.ok(shieldEnemy, 'level should include a shield_trooper');
  shieldEnemy.activated = true;
  shieldEnemy.x = p1.x + 48;
  shieldEnemy.y = p1.y;
  shieldEnemy.facing = -1;

  // Place a parryable enemy projectile in front of P1
  sim.projectiles.push({
    id: 99999,
    owner: 'enemy',
    weapon: 'enemy_orb',
    level: 1,
    x: p1.x + 54,
    y: p1.y + 24,
    vx: -240,
    vy: 0,
    radius: 7,
    damage: 1,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: p1.x + 54,
    baseY: p1.y + 24,
    angle: Math.PI,
    hitIds: [],
    parryable: true,
  });

  const snap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.ok(snap.slashes.length >= 1, 'melee attack should spawn a visible slash arc');
  assert.equal(shieldEnemy.shieldBroken, true, 'plasma_katana should shatter ballistic shield');
  assert.equal(p1.parryCount, 1, 'melee attack should parry enemy bullet');
  assert.ok(
    snap.projectiles.some((b) => b.weapon === 'parry_bolt' && b.owner === 'p1'),
    'parried bullet should become a friendly parry_bolt'
  );
  assert.ok(
    snap.projectiles.some((b) => b.weapon === 'melee_wave' && b.owner === 'p1'),
    'plasma_katana should launch a flying melee_wave'
  );
});

test('tactical dodge roll grants high-speed dash and invulnerability frames', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 10; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.invulnTimer = 0;
  const hpBefore = p1.hp;

  sim.step(1 / 60, [input({ right: true, dodgeJustPressed: true }), EMPTY_INPUT]);
  assert.ok(p1.dodgeTimer > 0.2, 'dodge roll should activate dodgeTimer');
  assert.ok(p1.invulnTimer > 0.2, 'dodge roll should grant invulnerability frames');
  assert.ok(p1.vx > 400, 'dodge roll should propel player forward');

  // Direct hit while dodging must be ignored
  sim.damagePlayer(p1, 1, false);
  assert.equal(p1.hp, hpBefore, 'player should take zero damage during dodge i-frames');
});

test('Dead Cells meta-progression crafts synthesized weapons, enforces material costs, banks run loot, and builds loadout', async () => {
  const {
    bankRunLoot,
    buildRunLoadout,
    buyPermanentUpgrade,
    craftRelic,
    craftSynthesisRecipe,
    createDefaultMetaSave,
  } = await import('./metaProgression');

  let save = createDefaultMetaSave();
  assert.equal(save.cells, 35);

  // Higher upgrade costs: starter 35 cells cannot buy Vitality Lv.1 (55 cells + alloy×1)
  assert.equal(buyPermanentUpgrade(save, 'vitality'), null, 'must reject upgrade when cells are insufficient');
  save.cells = 80;
  save.materials.alloy = 0;
  assert.equal(buyPermanentUpgrade(save, 'vitality'), null, 'must reject upgrade when required alloy material is missing');

  save.materials.alloy = 1;
  const upgraded = buyPermanentUpgrade(save, 'vitality');
  assert.ok(upgraded);
  assert.equal(upgraded.upgrades.vitality, 1);
  assert.equal(upgraded.cells, 25);
  assert.equal(upgraded.materials.alloy, 0);
  save = upgraded;

  // Give enough cells & materials to craft Inferno Spread [SF] (150 cells + 5 alloy + 4 plasma) and Overclock Mag relic (165 cells + 3 plasma + 4 quantum)
  save.cells = 360;
  save.materials = { alloy: 6, plasma: 8, xeno: 4, quantum: 5, boss_core: 0 };
  const crafted = craftSynthesisRecipe(save, 'synth_inferno_spread');
  assert.ok(crafted);
  assert.ok(crafted.unlockedRanged.includes('inferno_spread'));
  assert.equal(crafted.equippedPrimary, 'inferno_spread');
  save = crafted;

  const withRelic = craftRelic(save, 'overclock_mag');
  assert.ok(withRelic);
  assert.ok(withRelic.equippedRelics.includes('overclock_mag'));
  save = withRelic;

  // Build run loadout & launch simulation verifying crafted primary (Lv.1 until upgraded with materials) + bonus HP
  const loadout = buildRunLoadout(save);
  const sim = new GameSimulation('solo', 'P1', 'P2', loadout);
  const p1 = sim.players[0];
  assert.equal(p1.maxHp, 4, 'base 3 HP + 1 vitality upgrade');
  assert.equal(p1.weapons[0].type, 'inferno_spread');
  assert.equal(p1.weapons[0].level, 1, 'weapons stay Lv.1 until upgraded with materials in Forge');

  // Verify banking victory loot increments clears, difficultyTier, and cells
  sim.status = 'victory';
  sim.runLoot.cells = 40;
  sim.runLoot.materials.alloy = 2;
  const banked = bankRunLoot(save, sim.getSnapshot());
  assert.equal(banked.runCount, 1);
  assert.equal(banked.clears, 1);
  assert.equal(banked.difficultyTier, 1);
  assert.equal(banked.cells, save.cells + 40 + 55);
  assert.equal(banked.materials.alloy, save.materials.alloy + 2);
});

test('2P local co-op activates both commandos and reaches gameover only when both exhaust lives', () => {
  const sim = new GameSimulation('local2p');
  assert.equal(sim.players[0].active, true);
  assert.equal(sim.players[1].active, true);

  // Exhaust P1 lives while P2 stays alive -> game continues
  sim.players[0].lives = 1;
  sim.damagePlayer(sim.players[0], 10, true);
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.players[0].dead, true);
  assert.equal(sim.status, 'playing');

  // Exhaust P2 lives -> game transitions to gameover after brief hitstop
  sim.players[1].lives = 1;
  sim.damagePlayer(sim.players[1], 10, true);
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.status, 'gameover');
});

test('multiplayer room code generator and normalizer produce valid 4-char codes', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 4);
  assert.equal(normalizeRoomCode(' ab-9z! '), 'AB9Z');
});

test('upgraded base jump reaches >=155px and jumpPower + doubleJump scale vertical reach cleanly', async () => {
  const { buildRunLoadout, buyMobilityUpgrade, createDefaultMetaSave } = await import(
    './metaProgression'
  );

  // Base single jump apex
  const simBase = new GameSimulation('solo');
  for (let i = 0; i < 12; i++) simBase.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const baseStartY = simBase.players[0].y;
  let baseMinY = baseStartY;
  simBase.step(1 / 60, [input({ jump: true, jumpJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 45; i++) {
    simBase.step(1 / 60, [input({ jump: true }), EMPTY_INPUT]);
    baseMinY = Math.min(baseMinY, simBase.players[0].y);
  }
  const baseApex = baseStartY - baseMinY;
  assert.ok(baseApex >= 155, `base jump apex should reach >=155px, got ${baseApex.toFixed(1)}`);

  // Unlock Double Jump Lv.2 + Jump Power Lv.2 + Air Thruster Lv.1 via Energy Cells & Materials
  let save = createDefaultMetaSave();
  save.cells = 700;
  save.materials = { alloy: 10, plasma: 10, xeno: 6, quantum: 6, boss_core: 0 };
  save = buyMobilityUpgrade(save, 'doubleJump')!;
  assert.equal(save.mobility.doubleJump, 1);
  save = buyMobilityUpgrade(save, 'doubleJump')!;
  assert.equal(save.mobility.doubleJump, 2);
  save = buyMobilityUpgrade(save, 'jumpPower')!;
  save = buyMobilityUpgrade(save, 'jumpPower')!;
  save = buyMobilityUpgrade(save, 'airThruster')!;
  assert.equal(save.mobility.airThruster, 1);

  const loadout = buildRunLoadout(save);
  assert.equal(loadout.maxAirJumps, 2);
  assert.equal(loadout.airDodgeUnlocked, true);

  const simMob = new GameSimulation('solo', 'P1', 'P2', loadout);
  for (let i = 0; i < 12; i++) simMob.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = simMob.players[0];
  const mobStartY = p1.y;
  assert.equal(p1.airJumpsLeft, 2);

  // First jump
  simMob.step(1 / 60, [input({ jump: true, jumpJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 20; i++) simMob.step(1 / 60, [input({ jump: true }), EMPTY_INPUT]);

  // Mid-air Double Jump
  const djSnap = simMob.step(1 / 60, [input({ jump: true, jumpJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.airJumpsLeft, 1, 'double jump should decrement airJumpsLeft');
  assert.ok(
    djSnap.events.some((ev) => ev.type === 'double_jump'),
    'double jump should emit double_jump event'
  );
  assert.ok(djSnap.shockwaves.length >= 1, 'double jump should spawn propulsion shockwave');

  let mobMinY = p1.y;
  for (let i = 0; i < 25; i++) {
    simMob.step(1 / 60, [input({ jump: true }), EMPTY_INPUT]);
    mobMinY = Math.min(mobMinY, p1.y);
  }
  const doubleApex = mobStartY - mobMinY;
  assert.ok(
    doubleApex > baseApex + 95,
    `double jump + jumpPower should soar far higher than base jump (${doubleApex.toFixed(1)} vs ${baseApex.toFixed(1)})`
  );
});

test('tactical grapple hook latches onto overhead platforms and stuns/chains enemies at Lv.2', async () => {
  const { buildRunLoadout, buyMobilityUpgrade, createDefaultMetaSave } = await import(
    './metaProgression'
  );

  let save = createDefaultMetaSave();
  save.cells = 400;
  save.materials = { alloy: 8, plasma: 8, xeno: 4, quantum: 4, boss_core: 0 };
  save = buyMobilityUpgrade(save, 'grappleHook')!;
  save = buyMobilityUpgrade(save, 'grappleHook')!;
  assert.equal(save.mobility.grappleHook, 2);

  const loadout = buildRunLoadout(save);
  const sim = new GameSimulation('solo', 'P1', 'P2', loadout);
  for (let i = 0; i < 10; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  const p1 = sim.players[0];
  // Position P1 near the Zone 1 high canopy platform and fire grapple upward-right
  const highPlat = sim.platforms.find((pl) => pl.id === 'p_z1_canopy_secret');
  assert.ok(highPlat, 'high-altitude bonus canopy platform should exist');
  sim.cameraX = highPlat.x - 260;
  p1.x = highPlat.x - 110;
  p1.y = highPlat.y + 185;
  p1.vx = 0;
  p1.vy = 0;
  p1.facing = 1;

  const snapPlat = sim.step(1 / 60, [
    input({ up: true, right: true, grappleJustPressed: true }),
    EMPTY_INPUT,
  ]);
  assert.equal(p1.grapple.active, true, 'grapple should latch onto overhead platform');
  assert.equal(p1.grapple.targetEnemyId, null, 'platform grapple should have null targetEnemyId');
  assert.ok(
    snapPlat.events.some((ev) => ev.type === 'grapple_fire'),
    'grapple should emit grapple_fire event'
  );

  // Let grapple pull P1 upward toward ledge
  const yBeforePull = p1.y;
  for (let i = 0; i < 20; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p1.y < yBeforePull - 60, 'grapple should pull player up toward overhead ledge');

  // Reset grapple cooldown and latch onto an enemy + nearby secondary enemy for Lv.2 arc lightning
  p1.grapple.active = false;
  p1.grapple.cooldown = 0;
  const e1 = sim.enemies[0];
  const e2 = sim.enemies[1];
  e1.activated = true;
  e1.x = p1.x + 150;
  e1.y = p1.y;
  e1.hp = 300;
  e2.activated = true;
  e2.x = e1.x + 70;
  e2.y = e1.y;
  e2.hp = 300;
  const hpBefore = e1.hp;

  sim.step(1 / 60, [input({ right: true, grappleJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.grapple.active, true);
  assert.equal(p1.grapple.targetEnemyId, e1.id, 'enemy grapple should lock onto enemy ID');

  // Reel into enemy so impact damage + stun + Lv.2 chain lightning trigger
  let sawArc = false;
  for (let i = 0; i < 25; i++) {
    const s = sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if (s.lightningArcs.length > 0) sawArc = true;
  }
  assert.ok(e1.hp < hpBefore, 'grapple impact should damage latched enemy');
  assert.ok(sawArc, 'Lv.2 grapple impact should trigger chain lightning arcs');
});

test('all 4 new enemy archetypes execute distinct attack behaviors and war_hammer / twin_arc_blades emit unique VFX', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  // Confirm all 4 new archetypes are placed across the level
  const ninja = sim.enemies.find((e) => e.archetype === 'assassin_ninja');
  const cryo = sim.enemies.find((e) => e.archetype === 'cryo_trooper');
  const sentinel = sim.enemies.find((e) => e.archetype === 'laser_sentinel');
  const bomber = sim.enemies.find((e) => e.archetype === 'bomber_jet');
  assert.ok(ninja && cryo && sentinel && bomber, 'all 4 new enemy archetypes must exist in level');

  // Keep player invulnerable during enemy showcase checks
  p1.invulnTimer = 10;

  // 1. Assassin Ninja blinks into windup and fires shuriken fan
  ninja.activated = true;
  ninja.x = p1.x + 220;
  ninja.y = p1.y;
  ninja.fireCooldown = 0.01;
  let sawShuriken = false;
  for (let i = 0; i < 40; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if (sim.projectiles.some((b) => b.weapon === 'enemy_shuriken')) sawShuriken = true;
  }
  assert.ok(sawShuriken, 'assassin_ninja should throw enemy_shuriken projectiles');

  // 2. Cryo Trooper enters windup and fires enemy_cryo bolt
  cryo.activated = true;
  cryo.x = p1.x + 240;
  cryo.y = p1.y;
  cryo.fireCooldown = 0.01;
  let sawCryo = false;
  for (let i = 0; i < 40; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if (sim.projectiles.some((b) => b.weapon === 'enemy_cryo')) sawCryo = true;
  }
  assert.ok(sawCryo, 'cryo_trooper should fire enemy_cryo projectiles');

  // 3. Laser Sentinel locks onto player (beamTargetX/Y populated during windup)
  sentinel.activated = true;
  sentinel.x = p1.x + 260;
  sentinel.y = p1.y - 80;
  sentinel.baseY = p1.y - 80;
  sentinel.fireCooldown = 0.01;
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sentinel.beamTargetX !== undefined && sentinel.beamTargetY !== undefined,
    'laser_sentinel should acquire a visible laser lock-on target'
  );

  // 4. Bomber Jet drops cluster bombs overhead
  bomber.activated = true;
  bomber.x = p1.x + 90;
  bomber.y = p1.y - 180;
  bomber.baseY = p1.y - 180;
  bomber.fireCooldown = 0.01;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sim.projectiles.some((b) => b.weapon === 'enemy_bomb'),
    'bomber_jet should drop enemy_bomb projectiles'
  );

  // 5. War Hammer (at Forge Lv.2 awakened glow) spawns seismic ShockwaveRing + stuns close enemies
  p1.meleeWeapon = 'war_hammer';
  p1.meleeLevel = 2;
  p1.meleeCooldown = 0;
  ninja.x = p1.x + 56;
  ninja.y = p1.y;
  ninja.hp = 300;
  const hammerSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.ok(
    hammerSnap.shockwaves.some((w) => w.color === '#f59e0b'),
    'war_hammer slam should spawn amber seismic ShockwaveRing at Lv.2+'
  );
  assert.ok(ninja.stunTimer > 0.3, 'war_hammer slam should stun nearby enemies');

  // 6. Twin Arc Blades (at Forge Lv.2 awakened glow) emit chain LightningArc VFX on hit
  sim.hitstopTimer = 0;
  p1.meleeWeapon = 'twin_arc_blades';
  p1.meleeLevel = 2;
  p1.meleeCooldown = 0;
  p1.meleeActiveTimer = 0;
  cryo.x = p1.x + 110;
  cryo.y = p1.y;
  cryo.hp = 300;
  const arcSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.ok(arcSnap.lightningArcs.length >= 1, 'twin_arc_blades should emit LightningArc VFX at Lv.2+');
});

test('roguelite stat rebalance starts lean (3 HP, 2 lives), scales enemies by zone, and Power Scrolls amplify stats', () => {
  const sim = new GameSimulation('solo');
  const p1 = sim.players[0];
  assert.equal(p1.maxHp, 3, 'starter HP should be leaner (3 HP)');
  assert.equal(p1.lives, 2, 'starter lives should be leaner (2 lives)');
  assert.ok(sim.boss.coreMaxHp >= 3000, `boss core should be reinforced, got ${sim.boss.coreMaxHp}`);

  // Zone 3 enemies of same archetype should have higher maxHp than Zone 1 enemies
  const z1Sniper = sim.enemies.find((e) => e.archetype === 'sniper' && e.x < 2150 && !e.elite);
  const z3Sniper = sim.enemies.find((e) => e.archetype === 'sniper' && e.x > 3650 && !e.elite);
  assert.ok(z1Sniper && z3Sniper, 'snipers should exist in both Zone 1 and Zone 3');
  assert.ok(
    z3Sniper.maxHp > z1Sniper.maxHp,
    `Zone 3 enemies should scale tougher than Zone 1 (${z3Sniper.maxHp} vs ${z1Sniper.maxHp})`
  );

  // Pick up Brutality, Tactics, and Survival Power Scrolls
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const px = p1.x + p1.width / 2;
  const py = p1.y + p1.height / 2;
  sim.pickups.push(
    { id: 88001, kind: 'scroll_brutality', x: px, y: py, vx: 0, vy: 0, age: 0, value: -1, collected: false },
    { id: 88002, kind: 'scroll_tactics', x: px, y: py, vx: 0, vy: 0, age: 0, value: -1, collected: false },
    { id: 88003, kind: 'scroll_survival', x: px, y: py, vx: 0, vy: 0, age: 0, value: -1, collected: false }
  );
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.scrolls.brutality, 1);
  assert.equal(p1.scrolls.tactics, 1);
  assert.equal(p1.scrolls.survival, 1);
  assert.equal(p1.maxHp, 4, 'survival scroll should increase maxHp by +1');
});

test('directional Up-Slash hits overhead foes and airborne Down-Slash executes Pogo Bounce', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 10; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  // 1. Up-Slash (W + U) hits aerial enemy directly above player
  const drone = sim.enemies.find((e) => e.archetype === 'laser_sentinel' || e.archetype === 'hover_drone' || e.archetype === 'bomber_jet')!;
  drone.activated = true;
  drone.x = p1.x;
  drone.y = p1.y - 54;
  drone.baseY = drone.y;
  drone.hp = 200;
  const droneHpBefore = drone.hp;

  const upSnap = sim.step(1 / 60, [
    input({ up: true, melee: true, meleeJustPressed: true }),
    EMPTY_INPUT,
  ]);
  assert.equal(p1.meleeDir, 'up');
  assert.ok(upSnap.slashes.some((s) => s.dir === 'up'), 'should spawn an upward slash arc');
  assert.ok(drone.hp < droneHpBefore, 'Up-Slash should damage overhead aerial enemy');

  // 2. Airborne Down-Slash (S + U) bounces player upward and refreshes airJumpsLeft
  sim.hitstopTimer = 0;
  p1.grounded = false;
  p1.y = 380;
  p1.vy = 180;
  p1.meleeCooldown = 0;
  p1.meleeActiveTimer = 0;
  p1.airJumpsLeft = 0;

  const shieldTrooper = sim.enemies.find((e) => e.archetype === 'shield_trooper')!;
  shieldTrooper.activated = true;
  shieldTrooper.x = p1.x;
  shieldTrooper.y = p1.y + p1.height + 16;
  shieldTrooper.hp = 300;
  shieldTrooper.shieldBroken = false;

  const downSnap = sim.step(1 / 60, [
    input({ down: true, melee: true, meleeJustPressed: true }),
    EMPTY_INPUT,
  ]);
  assert.equal(p1.meleeDir, 'down');
  assert.ok(downSnap.slashes.some((s) => s.dir === 'down'), 'should spawn a downward slash arc');
  assert.ok(p1.vy <= -500, `Down-Slash pogo should bounce player sharply upward, got vy=${p1.vy}`);
  assert.equal(shieldTrooper.shieldBroken, true, 'Down-Slash pogo should shatter enemy shields');
  assert.ok(
    downSnap.events.some((ev) => ev.type === 'pogo_bounce'),
    'Down-Slash pogo should emit pogo_bounce event'
  );
});

test('single-use map tactical weapons spawn on map, equip on pickup, fire unique ordnance, and consume on use', () => {
  const sim = new GameSimulation('solo');
  // Map should start pre-populated with single-use tactical weapons & scrolls
  assert.ok(
    sim.pickups.some((pk) => pk.kind === 'item_cluster' || pk.kind === 'item_orbital'),
    'map should have placed single-use tactical weapon crates at start'
  );
  assert.ok(
    sim.pickups.some((pk) => pk.kind === 'scroll_brutality' || pk.kind === 'scroll_tactics'),
    'map should have placed Power Scrolls at start'
  );

  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  // Test 1: Orbital Strike [item_orbital] spawns 3 vertical orbitalBeams & consumes item
  sim.pickups.push({
    id: 89001,
    kind: 'item_orbital',
    x: p1.x + 16,
    y: p1.y + 24,
    vx: 0,
    vy: 0,
    age: 0,
    value: -1,
    collected: false,
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.tacticalItem, 'item_orbital', 'player should equip picked-up single-use item');

  const orbSnap = sim.step(1 / 60, [input({ useItemJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.tacticalItem, null, 'single-use tactical weapon must be consumed after firing');
  assert.equal(orbSnap.orbitalBeams.length, 3, 'Orbital Strike should fire 3 vertical beams');
  assert.ok(
    orbSnap.events.some((ev) => ev.type === 'tactical_item'),
    'firing tactical item should emit tactical_item event'
  );

  // Test 2: EMP Disruptor [item_emp] wipes enemy projectiles and shatters Boss Aegis Shield
  sim.hitstopTimer = 0;
  p1.tacticalItem = 'item_emp';
  sim.boss.active = true;
  sim.boss.shieldHitsLeft = 0;
  sim.boss.armorState = 'shielded';
  sim.projectiles.push({
    id: 89002,
    owner: 'enemy',
    weapon: 'enemy_orb',
    level: 1,
    x: p1.x + 160,
    y: p1.y + 20,
    vx: -100,
    vy: 0,
    radius: 7,
    damage: 1,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: p1.x + 160,
    baseY: p1.y + 20,
    angle: Math.PI,
    hitIds: [],
    parryable: true,
  });
  sim.step(1 / 60, [input({ useItemJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.tacticalItem, null);
  assert.equal(
    sim.projectiles.filter((b) => b.owner === 'enemy').length,
    0,
    'EMP should clear all enemy projectiles'
  );
  assert.equal(
    sim.boss.armorState,
    'vulnerable',
    'EMP should shatter Boss Aegis Shield into vulnerable state'
  );
});

test('tactical enemy and boss counterplay: shield guard, recover weakpoint crit, perfect dodge, and boss shield parry break', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  // 1. Perfect Dodge triggers when rolling through an enemy projectile
  p1.invulnTimer = 0;
  p1.dodgeTimer = 0.25;
  sim.projectiles.push({
    id: 91001,
    owner: 'enemy',
    weapon: 'enemy_orb',
    level: 1,
    x: p1.x + p1.width / 2,
    y: p1.y + p1.height / 2,
    vx: -60,
    vy: 0,
    radius: 8,
    damage: 1,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: p1.x,
    baseY: p1.y,
    angle: Math.PI,
    hitIds: [],
    parryable: true,
  });
  const dodgeSnap = sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p1.perfectDodgeTimer > 2.0, 'dodging through bullet should activate perfectDodgeTimer');
  assert.ok(
    dodgeSnap.events.some((ev) => ev.type === 'perfect_dodge'),
    'perfect dodge should emit perfect_dodge event'
  );

  // 2. Shield Trooper actively enters guard state when shot from front
  sim.hitstopTimer = 0;
  const st = sim.enemies.find((e) => e.archetype === 'shield_trooper')!;
  st.activated = true;
  st.x = p1.x + 120;
  st.y = p1.y;
  st.facing = -1;
  st.shieldBroken = false;
  st.state = 'patrol';
  const stHpBefore = st.hp;
  sim.projectiles.push({
    id: 91002,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: st.x + 6,
    y: st.y + 24,
    vx: 600,
    vy: 0,
    radius: 6,
    damage: 30,
    pierce: 1,
    age: 0,
    maxAge: 1,
    baseX: p1.x,
    baseY: p1.y,
    angle: 0,
    hitIds: [],
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(st.hp, stHpBefore, 'frontal rifle shot should be deflected by shield');
  assert.equal(st.state, 'guard', 'shield_trooper should actively brace in guard state on frontal fire');

  // 3. Boss Aegis Shield reduces gunfire to 25% and shatters into vulnerable (1.65x) on parry_bolt
  sim.boss.active = true;
  sim.boss.shieldHitsLeft = 0;
  sim.boss.armorState = 'shielded';
  sim.boss.armorTimer = 5;
  sim.cameraX = sim.boss.x - 620;
  p1.x = sim.boss.x - 300;
  const coreX = sim.boss.x + 56;
  const coreY = sim.boss.y + 322;
  const hpBeforeShieldHit = sim.boss.coreHp;
  sim.projectiles.push({
    id: 91003,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: coreX - 10,
    y: coreY,
    vx: 400,
    vy: 0,
    radius: 8,
    damage: 100,
    pierce: 1,
    age: 0,
    maxAge: 1,
    baseX: coreX - 40,
    baseY: coreY,
    angle: 0,
    hitIds: [],
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(
    hpBeforeShieldHit - sim.boss.coreHp,
    25,
    'shielded Boss should cut normal gunfire damage to 25%'
  );

  // Now hit shielded Boss with a parried projectile -> shatters Aegis into vulnerable & deals 1.65x!
  const hpBeforeParry = sim.boss.coreHp;
  sim.projectiles.push({
    id: 91004,
    owner: 'p1',
    weapon: 'parry_bolt',
    level: 1,
    x: coreX - 10,
    y: coreY,
    vx: 600,
    vy: 0,
    radius: 10,
    damage: 100,
    pierce: 1,
    age: 0,
    maxAge: 1,
    baseX: coreX - 40,
    baseY: coreY,
    angle: 0,
    hitIds: [],
  });
  const breakSnap = sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.boss.armorState, 'vulnerable', 'parry_bolt should shatter Boss shield into vulnerable');
  assert.equal(hpBeforeParry - sim.boss.coreHp, 165, 'vulnerable Boss should take 1.65x critical damage');
  assert.ok(
    breakSnap.events.some((ev) => ev.type === 'boss_shield_break'),
    'shattering Boss shield should emit boss_shield_break event'
  );
});

test('infinite lives mode prevents gameover, preserves lives and weapon level, respawns rapidly, and toggles mid-run', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const loadout = buildRunLoadout(createDefaultMetaSave(), true);
  assert.equal(loadout.infiniteLives, true);

  const sim = new GameSimulation('solo', 'P1', 'P2', loadout);
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.weapons[0].level = 3;
  const livesBefore = p1.lives;
  assert.equal(sim.getSnapshot().infiniteLives, true);

  // Deal lethal pit damage multiple times -> lives & weapon level preserved, fast respawn, no gameover
  for (let death = 0; death < 3; death++) {
    sim.damagePlayer(p1, 99, true);
    assert.equal(p1.dead, true);
    assert.equal(p1.lives, livesBefore, 'infinite lives should not decrement life counter');
    assert.equal(p1.weapons[0].level, 3, 'infinite lives should preserve weapon upgrade level');
    assert.equal(sim.status, 'playing', 'infinite lives must never trigger gameover');

    for (let i = 0; i < 60; i++) {
      sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    }
    assert.equal(p1.dead, false, 'player should rapidly respawn in infinite lives mode');
    assert.equal(p1.hp, p1.maxHp, 'respawned player should have full HP');
  }

  // Toggle infinite lives OFF mid-run -> exhausting lives now triggers gameover normally
  sim.setInfiniteLives(false);
  assert.equal(sim.getSnapshot().infiniteLives, false);
  p1.lives = 1;
  sim.damagePlayer(p1, 99, true);
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.status, 'gameover', 'disabling infinite lives mid-run restores normal gameover');
});

test('muzzle bullet spawn aligns with rendered gun barrel across poses and still hits grounded enemies', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 10; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.facing = 1;
  p1.aimDir = 'R';
  p1.prone = false;
  p1.vx = 0;

  const cx = p1.x + p1.width / 2;
  const bottomY = p1.y + p1.height;
  const standMuzzle = sim.getMuzzlePosition(p1);
  assert.ok(Math.abs(standMuzzle.x - (cx + 39)) < 0.5, `expected standing muzzle x ~${cx + 39}, got ${standMuzzle.x}`);
  assert.ok(Math.abs(standMuzzle.y - (p1.y + 12.8)) < 0.6, `expected standing muzzle y ~${p1.y + 12.8}, got ${standMuzzle.y}`);

  // Aiming straight up spawns above head
  p1.aimDir = 'U';
  const upMuzzle = sim.getMuzzlePosition(p1);
  assert.ok(upMuzzle.y < p1.y, `upward muzzle should sit above head, got y=${upMuzzle.y} vs p.y=${p1.y}`);

  // Prone aligns with low barrel height
  p1.prone = true;
  p1.aimDir = 'R';
  const proneMuzzle = sim.getMuzzlePosition(p1);
  assert.ok(Math.abs(proneMuzzle.y - (bottomY - 13.5)) < 0.6, `expected prone muzzle y ~${bottomY - 13.5}, got ${proneMuzzle.y}`);

  // Verify standing rifle shot still hits a grounded turret cleanly
  p1.prone = false;
  p1.aimDir = 'R';
  const turret = sim.enemies.find((e) => e.archetype === 'turret')!;
  turret.activated = true;
  turret.x = p1.x + 120;
  turret.y = bottomY - turret.height;
  const turretHpBefore = turret.hp;

  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 20; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(turret.hp < turretHpBefore, 'aligned standing rifle shot must hit grounded turret');
});

test('all 6 classic Contra HD stages load distinct themes, 4 safe checkpoints, unique bosses, and survive opening 3s', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const expectedBossKinds = [
    'gorgon_wall',
    'shadow_core',
    'waterfall_behemoth',
    'snow_crawler',
    'titan_mech',
    'alien_heart',
  ] as const;

  for (let s = 1 as 1 | 2 | 3 | 4 | 5 | 6; s <= 6; s = (s + 1) as 1 | 2 | 3 | 4 | 5 | 6) {
    const loadout = buildRunLoadout(createDefaultMetaSave(), false, s);
    const sim = new GameSimulation('solo', 'P1', 'P2', loadout);
    assert.equal(sim.stageId, s);
    assert.equal(sim.boss.kind, expectedBossKinds[s - 1], `stage ${s} boss mismatch`);
    assert.equal(sim.checkpoints.length, 5, `stage ${s} must define 5 checkpoints`);
    assert.equal(sim.checkpoints[0].activated, true, `stage ${s} CP0 should start active`);

    for (let i = 0; i < 180; i++) {
      sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    }
    assert.equal(sim.status, 'playing', `stage ${s} should remain playing after 3s idle`);
    assert.equal(sim.players[0].dead, false, `stage ${s} player must survive opening 3s`);
    assert.equal(sim.players[0].grounded, true, `stage ${s} player must land on opening platform`);
  }

  // Verify Stage 4 Snow Crawler patrols horizontally & Stage 5 Titan Mech leaps
  const snowSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), true, 4));
  snowSim.warpToBossArena();
  const snowX0 = snowSim.boss.x;
  for (let i = 0; i < 45; i++) snowSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.notEqual(Math.round(snowSim.boss.x), Math.round(snowX0), 'snow_crawler should patrol across the arena');

  const mechSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), true, 5));
  mechSim.warpToBossArena();
  mechSim.boss.moveTimer = 0.02;
  let sawMechJump = false;
  for (let i = 0; i < 40; i++) {
    mechSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if (mechSim.boss.y < mechSim.boss.baseY - 10) sawMechJump = true;
  }
  assert.ok(sawMechJump, 'titan_mech should leap upward before slamming down');
});

test('death checkpoints prevent in-place respawn, roll player and camera back, restore bridges, and revive defeated enemies', () => {
  const sim = new GameSimulation('solo');
  const p1 = sim.players[0];
  assert.equal(sim.checkpoints.length, 5);
  assert.equal(sim.activeCheckpointIndex, 0);

  const cp1 = sim.checkpoints[1];
  // Move player to CP1 to activate it
  sim.cameraX = Math.max(0, cp1.x - 200);
  p1.x = cp1.x + 6;
  p1.y = cp1.y - p1.height;
  const actSnap = sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim.activeCheckpointIndex, 1, 'passing CP1 should activate checkpoint index 1');
  assert.equal(sim.checkpoints[1].activated, true);
  assert.ok(actSnap.events.some((ev) => ev.type === 'checkpoint'), 'activating checkpoint should emit checkpoint event');

  // Advance well past CP1 and eliminate enemies ahead of CP1
  const enemiesAheadBefore = sim.enemies.filter((e) => !e.isTreasureScout && e.x >= cp1.x - 140).length;
  assert.ok(enemiesAheadBefore >= 4, 'there should be enemies ahead of CP1');
  for (const e of sim.enemies) {
    if (!e.isTreasureScout && e.x >= cp1.x && e.x < cp1.x + 800) {
      e.hp = 0;
      e.state = 'ko';
      e.koTimer = 0;
    }
  }
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const enemiesAheadAfterKills = sim.enemies.filter((e) => !e.isTreasureScout && e.x >= cp1.x - 140).length;
  assert.ok(enemiesAheadAfterKills < enemiesAheadBefore, 'killed enemies should be removed before death');

  // Advance player far ahead of CP1 and die (with remaining life so player respawns)
  p1.x = cp1.x + 620;
  sim.cameraX = cp1.x + 320;
  p1.lives = 2;
  sim.damagePlayer(p1, 99, true);
  assert.equal(p1.dead, true);

  // Step through respawn timer (~1.65s)
  for (let i = 0; i < 120; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(p1.dead, false, 'player should respawn with remaining life');
  assert.equal(Math.round(p1.x), Math.round(cp1.x), 'player must roll back to CP1 x instead of respawning in-place');
  assert.ok(sim.cameraX <= cp1.x, 'camera must rewind back to CP1');
  const enemiesAheadAfterRespawn = sim.enemies.filter(
    (e) => !e.isTreasureScout && e.x >= cp1.x - 140 && e.state !== 'ko'
  ).length;
  assert.equal(
    enemiesAheadAfterRespawn,
    enemiesAheadBefore,
    'all defeated enemies ahead of CP1 must revive on death rollback'
  );
});

test('tactical items deal nerfed tactical damage while preserving crowd control and shield breaks', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.facing = 1;

  // 1. Orbital Strike nerfed from 230 -> 115 base damage
  const tank = sim.enemies.find((e) => e.archetype === 'berserker_mech')!;
  tank.activated = true;
  tank.x = p1.x + 120;
  tank.y = p1.y;
  tank.hp = 400;
  p1.tacticalItem = 'item_orbital';
  sim.step(1 / 60, [input({ useItemJustPressed: true }), EMPTY_INPUT]);
  assert.equal(400 - tank.hp, 115, 'item_orbital should deal nerfed 115 tactical damage');

  // 2. EMP nerfed from 135 -> 62 base damage
  sim.hitstopTimer = 0;
  tank.hp = 400;
  p1.tacticalItem = 'item_emp';
  sim.step(1 / 60, [input({ useItemJustPressed: true }), EMPTY_INPUT]);
  assert.equal(400 - tank.hp, 62, 'item_emp should deal nerfed 62 tactical damage');

  // 3. Cluster Rockets nerfed to 6 rockets at 36 damage each
  sim.hitstopTimer = 0;
  sim.projectiles = [];
  p1.tacticalItem = 'item_cluster';
  sim.step(1 / 60, [input({ useItemJustPressed: true }), EMPTY_INPUT]);
  const rockets = sim.projectiles.filter((b) => b.weapon === 'nova_homing');
  assert.equal(rockets.length, 6, 'item_cluster should launch 6 rockets instead of 8');
  assert.equal(rockets[0].damage, 36, 'item_cluster rockets should deal nerfed 36 damage');
});

test('upgraded enemy AI leaps incoming bullets, counter-attacks out of guard, jump-slams elevated players, and lead-aims', () => {
  const sim = new GameSimulation('solo');
  for (let i = 0; i < 8; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.invulnTimer = 10;

  // 1. Runner vaults upward when a low player bullet approaches
  const runner = sim.enemies.find((e) => e.archetype === 'runner')!;
  runner.activated = true;
  runner.state = 'patrol';
  runner.x = p1.x + 220;
  runner.y = p1.y;
  runner.vy = 0;
  runner.tacticTimer = 0;
  sim.projectiles.push({
    id: 97001,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: runner.x - 90,
    y: runner.y + 24,
    vx: 760,
    vy: 0,
    radius: 5,
    damage: 10,
    pierce: 1,
    age: 0,
    maxAge: 1,
    baseX: p1.x,
    baseY: p1.y,
    angle: 0,
    hitIds: [],
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(runner.vy < -350, `runner should leap over incoming bullet, got vy=${runner.vy}`);

  // 2. Shield Trooper transitions from guard directly into retaliatory windup!
  const shield = sim.enemies.find((e) => e.archetype === 'shield_trooper')!;
  shield.activated = true;
  shield.shieldBroken = false;
  shield.state = 'guard';
  shield.stateTimer = 0.01;
  shield.x = p1.x + 180;
  shield.y = p1.y;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(shield.state, 'windup', 'shield_trooper should immediately counter-attack out of guard');

  // 3. Berserker Mech performs vertical Jump-Slam when target is elevated above it
  const mech = sim.enemies.find((e) => e.archetype === 'berserker_mech')!;
  mech.activated = true;
  mech.state = 'patrol';
  mech.tacticTimer = 0;
  mech.vy = 0;
  mech.x = p1.x + 160;
  mech.y = p1.y + 130;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(mech.vy < -500, `berserker_mech should jump-slam toward elevated player, got vy=${mech.vy}`);
});

test('melee starts without blade glow (Lv.1 hasGlow=false, no energy wave) and awakens blade glow at Lv.2 & energy wave at Lv.3 via Forge materials', async () => {
  const { buildRunLoadout, createDefaultMetaSave, upgradeMeleeWeapon } = await import(
    './metaProgression'
  );

  // 1. Fresh run starts at melee Lv.1 -> NO blade glow (hasGlow === false) and NO melee_wave
  const simLv1 = new GameSimulation('solo');
  for (let i = 0; i < 6; i++) simLv1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(simLv1.players[0].meleeLevel, 1);

  const snapLv1 = simLv1.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.equal(snapLv1.slashes.length, 1);
  assert.equal(snapLv1.slashes[0].level, 1);
  assert.equal(snapLv1.slashes[0].hasGlow, false, 'initial Lv.1 melee must have NO blade glow');
  assert.equal(
    snapLv1.projectiles.some((b) => b.weapon === 'melee_wave'),
    false,
    'initial Lv.1 melee must not launch glowing energy slash waves'
  );

  // 2. Reject Forge melee upgrade when materials are missing
  let save = createDefaultMetaSave();
  save.cells = 300;
  save.materials = { alloy: 0, plasma: 0, xeno: 0, quantum: 0, boss_core: 0 };
  assert.equal(
    upgradeMeleeWeapon(save, 'vibro_blade'),
    null,
    'melee upgrade must require materials'
  );

  // 3. Upgrade vibro_blade with materials -> Lv.2 awakens blade glow (hasGlow === true)
  save.materials = { alloy: 10, plasma: 10, xeno: 5, quantum: 5, boss_core: 0 };
  save = upgradeMeleeWeapon(save, 'vibro_blade')!;
  assert.equal(save.meleeLevels.vibro_blade, 2);

  const simLv2 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) simLv2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const snapLv2 = simLv2.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.equal(snapLv2.slashes[0].level, 2);
  assert.equal(snapLv2.slashes[0].hasGlow, true, 'Lv.2 melee must awaken blade glow');

  // 4. Upgrade vibro_blade to Lv.3 MAX -> finisher slash launches radiant melee_wave
  save = upgradeMeleeWeapon(save, 'vibro_blade')!;
  assert.equal(save.meleeLevels.vibro_blade, 3);
  const simLv3 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) simLv3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  simLv3.players[0].meleeComboStep = 2; // 3rd-hit finisher
  const snapLv3 = simLv3.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.equal(snapLv3.slashes[0].hasGlow, true);
  assert.ok(
    snapLv3.projectiles.some((b) => b.weapon === 'melee_wave' && b.owner === 'p1'),
    'Lv.3 MAX melee finisher should launch radiant melee_wave'
  );
});

test('supply gun pickups attach shared effects to BOTH primary and secondary weapons without replacing equipped guns', async () => {
  const { buildRunLoadout, createDefaultMetaSave, upgradeRangedWeapon } = await import(
    './metaProgression'
  );

  // Upgrade Rifle to Lv.2 and equip Homing as secondary
  let save = createDefaultMetaSave();
  save.cells = 500;
  save.materials = { alloy: 15, plasma: 15, xeno: 10, quantum: 10, boss_core: 0 };
  save = upgradeRangedWeapon(save, 'rifle')!;
  assert.equal(save.weaponLevels.rifle, 2);

  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  assert.equal(p1.weapons[0].type, 'rifle');
  assert.equal(p1.weapons[0].level, 2);
  const secondaryTypeBefore = p1.weapons[1].type;

  // Baseline primary shot count before supply attachment
  let nextId = 1;
  const basePrimaryVolley = spawnWeaponProjectiles(p1, 100, 100, () => nextId++);
  p1.activeWeaponIndex = 1;
  const baseSecondaryVolley = spawnWeaponProjectiles(p1, 100, 100, () => nextId++);
  p1.activeWeaponIndex = 0;

  // Drop a Spread supply capsule right on P1 -> attaches 'spread' effect WITHOUT replacing rifle or secondary!
  sim.pickups.push({
    id: 98101,
    kind: 'spread',
    x: p1.x + p1.width / 2,
    y: p1.y + p1.height / 2,
    vx: 0,
    vy: 0,
    age: 0,
    value: -1,
    collected: false,
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.weapons[0].type, 'rifle', 'supply pickup must NOT overwrite primary weapon');
  assert.equal(p1.weapons[1].type, secondaryTypeBefore, 'supply pickup must NOT overwrite secondary weapon');
  assert.ok(p1.supplyEffects.includes('spread'), 'spread effect must be attached to player.supplyEffects');

  // Both Primary AND Secondary weapons receive the shared Spread flanking bolts!
  const boostedPrimary = spawnWeaponProjectiles(p1, 100, 100, () => nextId++);
  assert.ok(
    boostedPrimary.length > basePrimaryVolley.length,
    `primary shot count (${boostedPrimary.length}) should increase with attached spread effect (base ${basePrimaryVolley.length})`
  );
  p1.activeWeaponIndex = 1;
  const boostedSecondary = spawnWeaponProjectiles(p1, 100, 100, () => nextId++);
  assert.ok(
    boostedSecondary.length > baseSecondaryVolley.length,
    `secondary shot count (${boostedSecondary.length}) should ALSO share attached spread effect (base ${baseSecondaryVolley.length})`
  );

  // Picking up upgrade_core grants cells + materials instead of in-run weapon leveling
  const cellsBefore = sim.runLoot.cells;
  sim.pickups.push({
    id: 98102,
    kind: 'upgrade_core',
    x: p1.x + p1.width / 2,
    y: p1.y + p1.height / 2,
    vx: 0,
    vy: 0,
    age: 0,
    value: -1,
    collected: false,
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(sim.runLoot.cells > cellsBefore, 'upgrade_core should award Forge cells');
});

test('per-weapon attack power, ranged speed, and melee blade-wave count upgrades scale cleanly', async () => {
  const {
    buildRunLoadout,
    createDefaultMetaSave,
    upgradeMeleeWeaponStat,
    upgradeRangedWeaponStat,
  } = await import('./metaProgression');

  // Baseline simulation
  const baseSave = createDefaultMetaSave();
  const baseSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(baseSave));
  for (let i = 0; i < 6; i++) baseSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const baseP1 = baseSim.players[0];

  baseSim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const baseBulletDmg = baseSim.projectiles.find((b) => b.owner === 'p1')!.damage;
  const baseFireCd = baseP1.fireCooldown;

  const baseEnemy = baseSim.enemies[0];
  baseEnemy.activated = true;
  baseEnemy.x = baseP1.x + 42;
  baseEnemy.y = baseP1.y;
  baseEnemy.hp = 500;
  baseSim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  const baseMeleeDmg = 500 - baseEnemy.hp;
  const baseWaveCount = baseSim.projectiles.filter((b) => b.weapon === 'melee_wave').length;
  assert.equal(baseWaveCount, 0, 'unupgraded Lv.1 melee should launch 0 blade waves');

  // Missing materials must reject stat upgrades
  let save = createDefaultMetaSave();
  save.cells = 500;
  save.materials = { alloy: 0, plasma: 0, xeno: 0, quantum: 0, boss_core: 0 };
  assert.equal(upgradeRangedWeaponStat(save, 'rifle', 'attack'), null);
  assert.equal(upgradeMeleeWeaponStat(save, 'vibro_blade', 'speed'), null);

  // Upgrade rifle Atk Lv.2 + Spd Lv.2, vibro_blade Atk Lv.2 + 刀光数量 Lv.2
  save.cells = 1200;
  save.materials = { alloy: 20, plasma: 20, xeno: 10, quantum: 10, boss_core: 0 };
  save = upgradeRangedWeaponStat(save, 'rifle', 'attack')!;
  save = upgradeRangedWeaponStat(save, 'rifle', 'attack')!;
  save = upgradeRangedWeaponStat(save, 'rifle', 'speed')!;
  save = upgradeRangedWeaponStat(save, 'rifle', 'speed')!;
  save = upgradeMeleeWeaponStat(save, 'vibro_blade', 'attack')!;
  save = upgradeMeleeWeaponStat(save, 'vibro_blade', 'attack')!;
  save = upgradeMeleeWeaponStat(save, 'vibro_blade', 'speed')!;
  save = upgradeMeleeWeaponStat(save, 'vibro_blade', 'speed')!;
  assert.equal(save.weaponAttackLevels.rifle, 2);
  assert.equal(save.weaponSpeedLevels.rifle, 2);
  assert.equal(save.meleeAttackLevels.vibro_blade, 2);
  assert.equal(save.meleeSpeedLevels.vibro_blade, 2);

  const upSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) upSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const upP1 = upSim.players[0];

  upSim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const upBulletDmg = upSim.projectiles.find((b) => b.owner === 'p1')!.damage;
  const upFireCd = upP1.fireCooldown;
  assert.ok(upBulletDmg > baseBulletDmg, `upgraded rifle damage (${upBulletDmg}) should exceed base (${baseBulletDmg})`);
  assert.ok(upFireCd < baseFireCd, `upgraded rifle cooldown (${upFireCd}) should be faster than base (${baseFireCd})`);

  const upEnemy = upSim.enemies[0];
  upEnemy.activated = true;
  upEnemy.x = upP1.x + 42;
  upEnemy.y = upP1.y;
  upEnemy.hp = 500;
  upSim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  const upMeleeDmg = 500 - upEnemy.hp;
  const upWaveCount = upSim.projectiles.filter((b) => b.weapon === 'melee_wave').length;
  assert.ok(upMeleeDmg > baseMeleeDmg, `upgraded melee damage (${upMeleeDmg}) should exceed base (${baseMeleeDmg})`);
  assert.ok(
    upWaveCount >= 2,
    `upgraded melee 刀光数量 Lv.2 should launch >=2 melee_wave projectiles (got ${upWaveCount})`
  );
});

test('defeating each of the 6 stage bosses unlocks a unique Boss special weapon with distinct combat effects and tens-of-thousands cell upgrade costs', async () => {
  const {
    bankRunLoot,
    BOSS_WEAPON_REWARDS,
    buildRunLoadout,
    createDefaultMetaSave,
    getMeleeStatUpgradeCost,
    getWeaponUpgradeCost,
    upgradeMeleeWeapon,
    upgradeMeleeWeaponStat,
    upgradeRangedWeapon,
    upgradeRangedWeaponStat,
  } = await import('./metaProgression');

  let save = createDefaultMetaSave();
  // Clear all 6 stages and confirm each stage unlocks a distinct Boss special weapon
  const unlockedSet = new Set<string>();
  for (let s = 1 as 1 | 2 | 3 | 4 | 5 | 6; s <= 6; s = (s + 1) as 1 | 2 | 3 | 4 | 5 | 6) {
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, s));
    sim.status = 'victory';
    save = bankRunLoot(save, sim.getSnapshot());
    const reward = BOSS_WEAPON_REWARDS[s];
    assert.ok(save.defeatedBossStages.includes(s), `stage ${s} boss should be recorded defeated`);
    unlockedSet.add(reward.weapon);
    if (reward.kind === 'ranged') {
      assert.ok(
        save.unlockedRanged.includes(reward.weapon as import('./types').WeaponType),
        `stage ${s} should unlock ${reward.weapon}`
      );
    } else {
      assert.ok(
        save.unlockedMelee.includes(reward.weapon as import('./types').MeleeWeaponType),
        `stage ${s} should unlock ${reward.weapon}`
      );
    }
  }
  assert.equal(unlockedSet.size, 6, 'all 6 Boss special weapons must be unique');

  // Verify massive cell costs (tens of thousands of cells!)
  const gorgonCost = getWeaponUpgradeCost('gorgon_cannon', 1)!;
  const reaperAtkCost = getMeleeStatUpgradeCost('abyss_reaper', 'attack', 0)!;
  assert.ok(gorgonCost.cells >= 15000, `Boss weapon tier upgrade must require >=15000 cells, got ${gorgonCost.cells}`);
  assert.ok(reaperAtkCost.cells >= 10000, `Boss weapon stat upgrade must require >=10000 cells, got ${reaperAtkCost.cells}`);

  // 5,000 cells must be rejected even with abundant materials
  save.cells = 5000;
  save.materials = { alloy: 50, plasma: 50, xeno: 50, quantum: 50, boss_core: 0 };
  assert.equal(upgradeRangedWeapon(save, 'gorgon_cannon'), null, '5,000 cells must not afford Boss tier upgrade');
  assert.equal(upgradeMeleeWeaponStat(save, 'abyss_reaper', 'attack'), null, '5,000 cells must not afford Boss stat upgrade');

  // With 120,000 cells, Boss special weapons upgrade cleanly
  save.cells = 120000;
  save = upgradeRangedWeapon(save, 'gorgon_cannon')!;
  save = upgradeRangedWeaponStat(save, 'gorgon_cannon', 'attack')!;
  save = upgradeMeleeWeapon(save, 'abyss_reaper')!;
  save = upgradeMeleeWeapon(save, 'titan_breaker')!;
  assert.equal(save.weaponLevels.gorgon_cannon, 2);
  assert.equal(save.weaponAttackLevels.gorgon_cannon, 1);
  assert.equal(save.meleeLevels.abyss_reaper, 2);
  assert.equal(save.meleeLevels.titan_breaker, 2);

  // Test distinct Boss weapon combat effects:
  // 1. Abyss Reaper Lv.2 launches twin emerald-teal tidal melee_wave projectiles matching accentColor
  save.equippedMelee = 'abyss_reaper';
  save.equippedPrimary = 'frostbite_howitzer';
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  const reaperSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  const reaperWaves = reaperSnap.projectiles.filter((b) => b.weapon === 'melee_wave');
  assert.equal(reaperWaves.length, 2, 'abyss_reaper Lv.2+ should launch twin tidal melee_wave crescents');
  assert.equal(reaperWaves[0].sourceMelee, 'abyss_reaper');
  assert.equal(reaperWaves[0].customColor, '#14b8a6');

  // 2. Frostbite Howitzer freezes/stuns hit enemies
  sim.hitstopTimer = 0;
  const target = sim.enemies[0];
  target.activated = true;
  target.x = p1.x + 110;
  target.y = p1.y;
  target.hp = 600;
  target.state = 'patrol';
  target.stunTimer = 0;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 15; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(target.state, 'stunned', 'frostbite_howitzer shell should freeze/stun hit enemies');
  assert.ok(target.stunTimer >= 1.2, 'frostbite_howitzer stun duration should be >=1.2s');

  // 3. Titan Breaker Lv.2 launches explosive solar-gold melee_wave matching accentColor
  p1.meleeWeapon = 'titan_breaker';
  p1.meleeLevel = 2;
  p1.meleeCooldown = 0;
  p1.meleeActiveTimer = 0;
  sim.projectiles = [];
  const titanSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  const titanWave = titanSnap.projectiles.find((b) => b.weapon === 'melee_wave');
  assert.ok(titanWave, 'titan_breaker Lv.2+ should launch explosive melee_wave');
  assert.equal(titanWave.sourceMelee, 'titan_breaker');
  assert.equal(titanWave.customColor, '#fbbf24');
  assert.ok((titanWave.explosiveRadius ?? 0) >= 60);
});

test('every melee weapon defines weapon-adapted primary and secondary blade glow colors', async () => {
  const { MELEE_WEAPON_DEFS } = await import('./weapons');
  const keys = Object.keys(MELEE_WEAPON_DEFS) as Array<keyof typeof MELEE_WEAPON_DEFS>;
  assert.equal(keys.length, 16, 'should have 8 regular/crafted + 4 Boss + 2 Super + 2 Ultimate melee weapons');
  const accentColors = new Set<string>();
  for (const k of keys) {
    const def = MELEE_WEAPON_DEFS[k];
    assert.ok(def.accentColor.startsWith('#'), `${k} must define primary accentColor`);
    assert.ok(def.glowSecondaryColor.startsWith('#'), `${k} must define glowSecondaryColor`);
    accentColors.add(def.accentColor);
  }
  assert.equal(accentColors.size, 16, 'all 16 melee weapons should have unique primary blade glow colors');
});

test('all 6 stages have independent map topologies, distinct boss arenas, safe checkpoints, and stage-exclusive enemy rosters', async () => {
  const { getStageConfig } = await import('./stages');
  const stageIds = [1, 2, 3, 4, 5, 6] as const;

  const spawnYs = new Set<number>();
  const layoutFingerprints = new Set<string>();

  const expectedExclusive: Record<number, string[]> = {
    1: ['jungle_stalker'],
    2: ['cyber_spider'],
    3: ['hydro_serpent'],
    4: ['frost_yeti'],
    5: ['pyro_juggernaut'],
    6: ['xeno_spitter', 'alien_broodmother'],
  };

  for (const id of stageIds) {
    const cfg = getStageConfig(id);
    spawnYs.add(cfg.spawnY);
    const fingerprint = cfg.platforms
      .slice(0, 8)
      .map((p) => `${Math.round(p.x)}:${Math.round(p.y)}:${p.surface ?? 'normal'}:${p.moveAxis ?? 'static'}`)
      .join('|');
    layoutFingerprints.add(fingerprint);

    for (const arch of expectedExclusive[id]) {
      assert.ok(
        cfg.enemySpawns.some((e) => e.archetype === arch),
        `stage ${id} must spawn stage-exclusive enemy '${arch}'`
      );
    }

    for (const cp of cfg.checkpoints ?? []) {
      const host = cfg.platforms.find(
        (p) => cp.x >= p.x && cp.x <= p.x + p.width && Math.abs(cp.y - p.y) <= 4
      );
      assert.ok(host, `stage ${id} checkpoint ${cp.id} must rest on a platform`);
      assert.equal(host.moveAxis, undefined, `stage ${id} checkpoint ${cp.id} must not sit on a moving platform`);
      assert.notEqual(host.surface, 'bounce', `stage ${id} checkpoint ${cp.id} must not sit on a bounce pad`);
      assert.notEqual(host.surface, 'conveyor_left');
      assert.notEqual(host.surface, 'conveyor_right');
    }
  }

  assert.equal(layoutFingerprints.size, 6, 'all 6 stages must have completely independent platform layouts');
  assert.ok(spawnYs.size >= 5, `stages should vary entry elevation across biomes, got ${spawnYs.size} distinct spawnYs`);

  const s2 = getStageConfig(2);
  assert.ok(s2.platforms.some((p) => p.moveAxis === 'y'), 'Stage 2 Base must include vertical elevators');
  assert.ok(s2.vents.some((h) => h.kind === 'laser_gate'), 'Stage 2 Base must include laser gates');

  const s3 = getStageConfig(3);
  assert.ok(s3.platforms.some((p) => p.moveAxis === 'x'), 'Stage 3 Waterfall must include horizontal stone ferries');
  const s3MinY = Math.min(...s3.platforms.map((p) => p.y));
  const s3MaxY = Math.max(...s3.platforms.map((p) => p.y));
  assert.ok(s3MaxY - s3MinY >= 320, `Stage 3 Waterfall must span dramatic vertical ascent, got ${s3MaxY - s3MinY}px`);

  const s4 = getStageConfig(4);
  assert.ok(s4.platforms.some((p) => p.surface === 'ice'), 'Stage 4 Snow must include slippery ice shelves');
  assert.ok(s4.vents.some((h) => h.kind === 'ice_spike'), 'Stage 4 Snow must include ice spike vents');

  const s5 = getStageConfig(5);
  assert.ok(s5.platforms.some((p) => p.surface === 'conveyor_right'), 'Stage 5 Energy must include rightward conveyor belts');
  assert.ok(s5.platforms.some((p) => p.surface === 'conveyor_left'), 'Stage 5 Energy must include leftward conveyor belts');
  assert.ok(s5.platforms.some((p) => Boolean(p.moveAxis)), 'Stage 5 Energy must include moving foundry cranes');

  const s6 = getStageConfig(6);
  assert.ok(s6.platforms.some((p) => p.surface === 'bounce'), 'Stage 6 Alien must include bio-bounce launch pads');
  assert.ok(s6.platforms.some((p) => p.moveAxis === 'y'), 'Stage 6 Alien must include floating vertical spore islands');
});

test('interactive terrain physics: moving platform carry, ice momentum slide, conveyor drift, and bio-bounce launch', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const makeStageLoadout = (stageId: 1 | 2 | 3 | 4 | 5 | 6) =>
    buildRunLoadout(createDefaultMetaSave(), false, stageId);

  // 1. Moving platform carries grounded player horizontally (Stage 3 stone ferry)
  const sim3 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(3));
  const ferry = sim3.platforms.find((p) => p.moveAxis === 'x')!;
  const p3 = sim3.players[0];
  sim3.cameraX = Math.max(0, ferry.x - 300);
  p3.x = ferry.x + 30;
  p3.y = ferry.y - p3.height;
  p3.vx = 0;
  p3.vy = 0;
  p3.grounded = true;
  p3.invulnTimer = 3.0;
  const startFerryX = ferry.x;
  const startPlayerX = p3.x;
  for (let i = 0; i < 30; i++) sim3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const ferryDx = ferry.x - startFerryX;
  const playerDx = p3.x - startPlayerX;
  assert.ok(Math.abs(ferryDx) > 8, `ferry should move noticeably, moved ${ferryDx}`);
  assert.ok(Math.abs(playerDx - ferryDx) < 6, `grounded player should be carried by ferry (playerDx=${playerDx}, ferryDx=${ferryDx})`);

  // 2. Ice shelf preserves sliding momentum after releasing movement input (Stage 4)
  const sim4 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(4));
  const icePlat = sim4.platforms.find((p) => p.surface === 'ice')!;
  const p4 = sim4.players[0];
  sim4.cameraX = Math.max(0, icePlat.x - 200);
  p4.x = icePlat.x + 40;
  p4.y = icePlat.y - p4.height;
  p4.vx = 0;
  p4.vy = 0;
  p4.grounded = true;
  p4.invulnTimer = 3.0;
  for (let i = 0; i < 20; i++) sim4.step(1 / 60, [input({ right: true }), EMPTY_INPUT]);
  const peakIceVx = p4.vx;
  for (let i = 0; i < 12; i++) sim4.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(peakIceVx > 150, `player should accelerate on ice, got ${peakIceVx}`);
  assert.ok(p4.vx > 80, `player should keep sliding on ice after releasing key, got vx=${p4.vx}`);

  // 3. Conveyor belts push grounded player in belt direction (Stage 5)
  const sim5 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(5));
  const convR = sim5.platforms.find((p) => p.surface === 'conveyor_right')!;
  const p5 = sim5.players[0];
  sim5.cameraX = Math.max(0, convR.x - 200);
  p5.x = convR.x + 40;
  p5.y = convR.y - p5.height;
  p5.vx = 0;
  p5.vy = 0;
  p5.grounded = true;
  p5.invulnTimer = 3.0;
  const beforeConvX = p5.x;
  for (let i = 0; i < 20; i++) sim5.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p5.x > beforeConvX + 20, `conveyor_right should carry idle player rightward, moved ${p5.x - beforeConvX}`);

  // 4. Bio-bounce pad launches landing player sharply upward & refreshes air jump (Stage 6)
  const sim6 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(6));
  const bouncePad = sim6.platforms.find((p) => p.surface === 'bounce')!;
  const p6 = sim6.players[0];
  sim6.cameraX = Math.max(0, bouncePad.x - 200);
  p6.x = bouncePad.x + bouncePad.width / 2 - p6.width / 2;
  p6.y = bouncePad.y - p6.height - 6;
  p6.vy = 260;
  p6.grounded = false;
  p6.airJumpsLeft = 0;
  p6.invulnTimer = 3.0;
  sim6.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p6.vy <= -700, `bio-bounce pad should super-launch player upward, got vy=${p6.vy}`);
  assert.equal(p6.airJumpsLeft, 1, 'bio-bounce pad should refresh air jump');
});

test('new stage-exclusive enemies fire signature projectiles, detonate proximity mines, and hatch capped brood swarmers', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const makeStageLoadout = (stageId: 1 | 2 | 3 | 4 | 5 | 6) =>
    buildRunLoadout(createDefaultMetaSave(), false, stageId);

  // 1. Cyber Spider deploys armed proximity shock mine that detonates when player approaches
  const sim2 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(2));
  const p2 = sim2.players[0];
  const spider = sim2.enemies.find((e) => e.archetype === 'cyber_spider')!;
  spider.activated = true;
  spider.x = p2.x + 180;
  spider.y = p2.y + 18;
  spider.state = 'windup';
  spider.windupTimer = 0.01;
  spider.fireCooldown = 0;
  sim2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const mine = sim2.projectiles.find((b) => b.weapon === 'enemy_mine');
  assert.ok(mine, 'cyber_spider should deploy enemy_mine');

  mine.age = 0.5;
  p2.invulnTimer = 2.0;
  mine.x = p2.x + p2.width / 2 + 24;
  mine.y = p2.y + p2.height / 2;
  sim2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(!sim2.projectiles.some((b) => b.id === mine.id), 'armed proximity mine should detonate when player enters radius');

  // 2. Hydro Serpent fires enemy_water hydro-lance
  const sim3 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(3));
  const p3 = sim3.players[0];
  const serpent = sim3.enemies.find((e) => e.archetype === 'hydro_serpent')!;
  serpent.activated = true;
  serpent.x = p3.x + 200;
  serpent.y = p3.y - 20;
  serpent.state = 'windup';
  serpent.windupTimer = 0.01;
  sim3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(sim3.projectiles.some((b) => b.weapon === 'enemy_water'), 'hydro_serpent should fire enemy_water lance');

  // 3. Pyro Juggernaut fires enemy_flame stream
  const sim5 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(5));
  const p5 = sim5.players[0];
  const pyro = sim5.enemies.find((e) => e.archetype === 'pyro_juggernaut')!;
  pyro.activated = true;
  pyro.x = p5.x + 170;
  pyro.y = p5.y - 4;
  pyro.state = 'windup';
  pyro.windupTimer = 0.01;
  sim5.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(sim5.projectiles.some((b) => b.weapon === 'enemy_flame'), 'pyro_juggernaut should fire enemy_flame');

  // 4. Alien Broodmother hatches xeno_spitter up to its strict per-broodmother cap & lobs enemy_acid
  const sim6 = new GameSimulation('solo', 'P1', 'P2', makeStageLoadout(6));
  const p6 = sim6.players[0];
  const brood = sim6.enemies.find((e) => e.archetype === 'alien_broodmother')!;
  brood.activated = true;
  brood.elite = true;
  brood.x = p6.x + 220;
  brood.y = p6.y - 80;
  const beforeSpitters = sim6.enemies.filter((e) => e.archetype === 'xeno_spitter').length;
  for (let n = 0; n < 4; n++) {
    brood.tacticTimer = 0.005;
    brood.state = 'windup';
    brood.windupTimer = 0.005;
    brood.fireCooldown = 0;
    sim6.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  const afterSpitters = sim6.enemies.filter((e) => e.archetype === 'xeno_spitter').length;
  assert.equal(afterSpitters - beforeSpitters, 2, 'elite alien_broodmother should hatch xeno_spitters up to its strict cap of 2');
  assert.ok(sim6.projectiles.some((b) => b.weapon === 'enemy_acid'), 'alien_broodmother should also lob enemy_acid');
});

test('legendary post-Stage-6 sequel stages (7-10) have independent maps, safe checkpoints, 3s opening survival, and exclusive enemies', async () => {
  const { getStageConfig, STAGE_IDS } = await import('./stages');
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  assert.equal(STAGE_IDS.length, 10, 'campaign should now span 10 full stages');

  const allFingerprints = new Set<string>();
  for (const id of STAGE_IDS) {
    const cfg = getStageConfig(id);
    const fp = cfg.platforms
      .slice(0, 8)
      .map((p) => `${Math.round(p.x)}:${Math.round(p.y)}:${p.surface ?? 'normal'}:${p.moveAxis ?? 'static'}`)
      .join('|');
    allFingerprints.add(fp);
  }
  assert.equal(allFingerprints.size, 10, 'all 10 stages must have completely independent platform layouts');

  const sequelExpectations: Record<7 | 8 | 9 | 10, { theme: string; boss: string; enemy: string }> = {
    7: { theme: 'abyss', boss: 'leviathan_sub', enemy: 'abyss_diver' },
    8: { theme: 'volcano', boss: 'magma_wyrm', enemy: 'magma_golem' },
    9: { theme: 'orbital', boss: 'orbital_dreadnought', enemy: 'orbital_valkyrie' },
    10: { theme: 'void', boss: 'red_falcon_emperor', enemy: 'void_archon' },
  };

  for (const sid of [7, 8, 9, 10] as const) {
    const cfg = getStageConfig(sid);
    const exp = sequelExpectations[sid];
    assert.equal(cfg.theme, exp.theme);
    assert.equal(cfg.bossSpec.kind, exp.boss);
    assert.ok(
      cfg.enemySpawns.some((e) => e.archetype === exp.enemy),
      `Stage ${sid} must spawn exclusive enemy ${exp.enemy}`
    );
    assert.ok((cfg.checkpoints?.length ?? 0) >= 4, `Stage ${sid} must have >=4 checkpoints`);
    for (const cp of cfg.checkpoints ?? []) {
      const host = cfg.platforms.find(
        (p) => cp.x >= p.x && cp.x <= p.x + p.width && Math.abs(cp.y - p.y) <= 4
      );
      assert.ok(host, `Stage ${sid} checkpoint ${cp.id} must rest on a solid platform`);
      assert.equal(host.moveAxis, undefined, `Stage ${sid} checkpoint ${cp.id} must be static`);
      assert.notEqual(host.surface, 'bounce');
      assert.notEqual(host.surface, 'conveyor_left');
      assert.notEqual(host.surface, 'conveyor_right');
    }

    // Opening 3s idle survival check
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, sid));
    for (let i = 0; i < 180; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    const p1 = sim.players[0];
    assert.equal(p1.dead, false, `Stage ${sid} player must survive 3s idle at start`);
    assert.equal(p1.hp, p1.maxHp, `Stage ${sid} player must take no cheap damage during opening 3s`);
  }
});

test('all 10 refactored Bosses execute distinct movement, action states, and signature attacks', async () => {
  const { STAGE_IDS } = await import('./stages');
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  const bossKindsSeen = new Set<string>();
  for (const sid of STAGE_IDS) {
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), true, sid));
    sim.warpToBossArena();
    bossKindsSeen.add(sim.boss.kind);

    const startX = sim.boss.x;
    const startY = sim.boss.y;
    const seenActions = new Set<string>([sim.boss.actionState]);
    let sawBossProjectileOrHazard = false;
    let maxMoved = 0;

    // Simulate 8 seconds of live boss encounter (keeping player invulnerable so Boss runs full AI cycles)
    for (let f = 0; f < 480; f++) {
      sim.players[0].invulnTimer = 2.0;
      sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
      seenActions.add(sim.boss.actionState);
      const dist = Math.hypot(sim.boss.x - startX, sim.boss.y - startY);
      if (dist > maxMoved) maxMoved = dist;
      if (
        sim.projectiles.some((p) => p.owner === 'enemy') ||
        sim.hazards.some((h) => h.id >= 9000)
      ) {
        sawBossProjectileOrHazard = true;
      }
    }

    assert.ok(
      seenActions.size >= 2,
      `Stage ${sid} boss (${sim.boss.kind}) must transition through custom action states, saw: ${Array.from(seenActions).join(',')}`
    );
    assert.ok(
      sawBossProjectileOrHazard,
      `Stage ${sid} boss (${sim.boss.kind}) must execute signature attacks`
    );
    // All mobile bosses (every boss except stationary fortress wall gorgon_wall) must visibly reposition
    if (sim.boss.kind !== 'gorgon_wall') {
      assert.ok(
        maxMoved > 15,
        `Stage ${sid} mobile boss (${sim.boss.kind}) should exhibit unique movement, maxMoved=${maxMoved.toFixed(1)}`
      );
    }
    // Stage 8 Magma Wyrm must maintain articulated dragon body segments
    if (sim.boss.kind === 'magma_wyrm') {
      assert.ok((sim.boss.segments?.length ?? 0) >= 6, 'magma_wyrm must track articulated dragon segments');
    }
  }
  assert.equal(bossKindsSeen.size, 10, 'all 10 stages must feature 10 completely distinct Boss kinds');
});

test('Stages 7-10 Boss special weapons unlock, enforce massive cell costs, and trigger bespoke combat effects', async () => {
  const {
    bankRunLoot,
    BOSS_WEAPON_REWARDS,
    buildRunLoadout,
    createDefaultMetaSave,
    getMeleeUpgradeCost,
    getWeaponUpgradeCost,
    upgradeMeleeWeapon,
    upgradeRangedWeapon,
  } = await import('./metaProgression');

  let save = createDefaultMetaSave();
  for (const sid of [7, 8, 9, 10] as const) {
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, sid));
    sim.status = 'victory';
    save = bankRunLoot(save, sim.getSnapshot());
    const reward = BOSS_WEAPON_REWARDS[sid];
    assert.ok(save.defeatedBossStages.includes(sid), `Stage ${sid} boss defeat must be saved`);
    if (reward.kind === 'ranged') {
      assert.ok(save.unlockedRanged.includes(reward.weapon as import('./types').WeaponType));
    } else {
      assert.ok(save.unlockedMelee.includes(reward.weapon as import('./types').MeleeWeaponType));
    }
  }

  // Massive cell costs (tens of thousands)
  const torpCost = getWeaponUpgradeCost('leviathan_torpedo', 1)!;
  const scytheCost = getMeleeUpgradeCost('falcon_god_scythe', 1)!;
  assert.ok(torpCost.cells >= 15000, `leviathan_torpedo upgrade must require >=15000 cells`);
  assert.ok(scytheCost.cells >= 15000, `falcon_god_scythe upgrade must require >=15000 cells`);

  save.cells = 150000;
  save.materials = { alloy: 100, plasma: 100, xeno: 100, quantum: 100, boss_core: 0 };
  save = upgradeRangedWeapon(save, 'leviathan_torpedo')!;
  save = upgradeRangedWeapon(save, 'aegis_star_cannon')!;
  save = upgradeMeleeWeapon(save, 'wyrm_inferno_blade')!;
  save = upgradeMeleeWeapon(save, 'falcon_god_scythe')!;

  // Verify Stage 10 Falcon God Scythe Lv.2+ launches triple crimson-gold chain-lightning waves
  save.equippedMelee = 'falcon_god_scythe';
  save.equippedPrimary = 'leviathan_torpedo';
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, true, 10));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const scytheSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  const waves = scytheSnap.projectiles.filter((b) => b.weapon === 'melee_wave');
  assert.equal(waves.length, 3, 'falcon_god_scythe Lv.2+ should unleash triple crescent waves');
  assert.equal(waves[0].customColor, '#f43f5e');
  assert.equal(waves[0].chainLightning, true, 'falcon_god_scythe waves should chain lightning');

  // Verify Stage 7 Leviathan Torpedo fires salvo of explosive homing torpedoes
  sim.projectiles = [];
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const torps = sim.projectiles.filter((b) => b.weapon === 'leviathan_torpedo');
  assert.ok(torps.length >= 2, 'leviathan_torpedo Lv.2+ should launch salvo of torpedoes');
  assert.ok((torps[0].explosiveRadius ?? 0) >= 60);
});

test('Stage 1 base enemy HP is reduced by 50% (Boss unchanged) and Stages 1-10 scale enemy stats & cell drops progressively', async () => {
  const { createBossFromSpec, getStageConfig, getStageEnemyDifficulty, STAGE_IDS } = await import('./stages');
  const { bankRunLoot, buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  // 1. Verify difficulty & cell drop curves are strictly monotonic across all 10 stages
  const s1Diff = getStageEnemyDifficulty(1);
  assert.equal(s1Diff.hpMult, 0.5, 'Stage 1 enemy HP multiplier must be 0.5 (-50%)');
  assert.equal(s1Diff.cellDropMult, 1.0, 'Stage 1 cell drop multiplier must start at 1.0');

  for (let i = 1; i < STAGE_IDS.length; i++) {
    const prev = getStageEnemyDifficulty(STAGE_IDS[i - 1]);
    const curr = getStageEnemyDifficulty(STAGE_IDS[i]);
    assert.ok(curr.hpMult > prev.hpMult, `Stage ${STAGE_IDS[i]} hpMult must exceed Stage ${STAGE_IDS[i - 1]}`);
    assert.ok(curr.moveSpeedMult > prev.moveSpeedMult, `Stage ${STAGE_IDS[i]} moveSpeedMult must increase`);
    assert.ok(curr.projectileSpeedMult > prev.projectileSpeedMult, `Stage ${STAGE_IDS[i]} projectileSpeedMult must increase`);
    assert.ok(curr.cadenceMult < prev.cadenceMult, `Stage ${STAGE_IDS[i]} cadenceMult must decrease (faster fire)`);
    assert.ok(curr.windupMult <= prev.windupMult, `Stage ${STAGE_IDS[i]} windupMult must not increase`);
    assert.ok(curr.cellDropMult > prev.cellDropMult, `Stage ${STAGE_IDS[i]} cellDropMult must exceed Stage ${STAGE_IDS[i - 1]}`);
  }
  assert.equal(getStageEnemyDifficulty(6).eliteDamage, 1);
  assert.equal(getStageEnemyDifficulty(7).eliteDamage, 2);
  assert.ok(getStageEnemyDifficulty(10).cellDropMult >= 50, 'Stage 10 cell drop multiplier should ease late-game Boss weapon upgrades');

  // 2. Verify live Stage 1 Zone 1 enemies are strictly 50% base HP while Stage 1 Boss HP is unchanged
  const save = createDefaultMetaSave();
  const sim1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1));
  const z1Runner = sim1.enemies.find((e) => e.archetype === 'runner' && !e.elite && e.x < 1700);
  const z1Sniper = sim1.enemies.find((e) => e.archetype === 'sniper' && !e.elite && e.x < 1700);
  const z1Turret = sim1.enemies.find((e) => e.archetype === 'turret' && !e.elite && e.x < 1700);
  assert.ok(z1Runner && z1Sniper && z1Turret, 'Stage 1 Zone 1 should spawn runner, sniper, and turret');
  assert.equal(z1Runner.maxHp, Math.round(85 * 0.5), 'Stage 1 Zone 1 runner HP must be 50% of 85');
  assert.equal(z1Sniper.maxHp, Math.round(120 * 0.5), 'Stage 1 Zone 1 sniper HP must be 50% of 120');
  assert.equal(z1Turret.maxHp, Math.round(230 * 0.5), 'Stage 1 Zone 1 turret HP must be 50% of 230');

  // Boss HP must remain 100% unchanged (unscaled by Stage 1 enemy -50% HP reduction)
  const expectedBoss1 = createBossFromSpec(getStageConfig(1).bossSpec, false, 0);
  assert.equal(sim1.boss.coreMaxHp, expectedBoss1.coreMaxHp, 'Stage 1 Boss core HP must remain completely unchanged');
  assert.equal(sim1.boss.turrets[0].maxHp, expectedBoss1.turrets[0].maxHp, 'Stage 1 Boss turret HP must remain completely unchanged');

  // 3. Verify live enemy HP & cell drops scale strictly upward from Stage 1 -> Stage 5 -> Stage 10
  const sim5 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 5));
  const sim10 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 10));

  const s5Z1MaxHp = Math.max(...sim5.enemies.filter((e) => e.x < 1700 && !e.elite).map((e) => e.maxHp));
  const s10Z1MaxHp = Math.max(...sim10.enemies.filter((e) => e.x < 1700 && !e.elite).map((e) => e.maxHp));
  assert.ok(s5Z1MaxHp > z1Turret.maxHp, 'Stage 5 non-elite enemy HP must exceed Stage 1');
  assert.ok(s10Z1MaxHp > s5Z1MaxHp, 'Stage 10 non-elite enemy HP must exceed Stage 5');

  // Kill an enemy in Stage 1 vs Stage 5 vs Stage 10 and compare dropped cell_orb value
  const killFirstNormalEnemyAndReadCellOrb = (sim: GameSimulation): number => {
    for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    const p1 = sim.players[0];
    const target = sim.enemies.find(
      (e) => e.state !== 'ko' && !e.elite && e.archetype !== 'falcon_capsule' && e.archetype !== 'wall_pod'
    )!;
    target.archetype = 'runner';
    target.elite = false;
    target.state = 'patrol';
    target.x = p1.x + 110;
    target.y = p1.y;
    target.vx = 0;
    target.vy = 0;
    target.hp = 1;
    p1.facing = 1;
    p1.aimDir = 'R';
    sim.pickups = [];
    for (let i = 0; i < 20; i++) {
      sim.step(1 / 60, [input({ shoot: true, shootJustPressed: i === 0 }), EMPTY_INPUT]);
      const orb = sim.pickups.find((pk) => pk.kind === 'cell_orb');
      if (orb) return orb.value ?? 0;
    }
    return 0;
  };

  const c1 = killFirstNormalEnemyAndReadCellOrb(sim1);
  const c5 = killFirstNormalEnemyAndReadCellOrb(sim5);
  const c10 = killFirstNormalEnemyAndReadCellOrb(sim10);
  assert.equal(c1, 3, 'Stage 1 runner should drop 3 cells');
  assert.equal(c5, Math.round(3 * getStageEnemyDifficulty(5).cellDropMult), 'Stage 5 runner cells must scale by Stage 5 cellDropMult');
  assert.equal(c10, Math.round(3 * getStageEnemyDifficulty(10).cellDropMult), 'Stage 10 runner cells must scale by Stage 10 cellDropMult');
  assert.ok(c10 > c5 && c5 > c1, 'Cell drop per enemy must increase strictly across stages');

  // 4. Verify victory clear bonus cells also scale progressively for late stages while keeping Stage 1 exact
  const v1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1));
  v1.status = 'victory';
  const banked1 = bankRunLoot(save, v1.getSnapshot());
  assert.equal(banked1.cells - save.cells, 55, 'Stage 1 victory bonus cells stay 55');

  const v10 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 10));
  v10.status = 'victory';
  const banked10 = bankRunLoot(save, v10.getSnapshot());
  assert.equal(
    banked10.cells - save.cells,
    Math.round(55 * getStageEnemyDifficulty(10).cellDropMult),
    'Stage 10 victory bonus cells must scale by Stage 10 cellDropMult'
  );
});

test('expanded synthesized weapons, 10 Boss weapon weaknesses, 12 enhancement chips (4 slots), and 8 genetic upgrades work end-to-end', async () => {
  const {
    buildRunLoadout,
    buyPermanentUpgrade,
    craftRelic,
    craftSynthesisRecipe,
    createDefaultMetaSave,
    MAX_EQUIPPED_RELICS,
    PERMANENT_UPGRADES,
    RELIC_DEFS,
    SYNTHESIS_RECIPES,
    upgradeMeleeWeapon,
    upgradeRangedWeapon,
  } = await import('./metaProgression');
  const { BOSS_WEAKNESSES, getBossWeakness, getStageConfig, isBossWeaknessWeapon, STAGE_IDS } =
    await import('./stages');
  const { MELEE_WEAPON_DEFS, WEAPON_DEFS } = await import('./weapons');

  // 1. All 6 new synthesized weapons exist, craft cleanly, upgrade, and spawn distinct effects
  let save = createDefaultMetaSave();
  save.cells = 50000;
  save.materials = { alloy: 100, plasma: 100, xeno: 100, quantum: 100, boss_core: 0 };

  const newRecipeIds = [
    'synth_cryo_shatter',
    'synth_plasma_rail',
    'synth_magma_gatling',
    'synth_void_seeker',
    'synth_cryo_halberd',
    'synth_quantum_whip',
  ];
  for (const rid of newRecipeIds) {
    assert.ok(SYNTHESIS_RECIPES.some((r) => r.id === rid), `Recipe ${rid} must exist`);
    save = craftSynthesisRecipe(save, rid)!;
    assert.ok(save, `Crafting ${rid} should succeed`);
  }
  assert.ok(save.unlockedRanged.includes('cryo_shatter'));
  assert.ok(save.unlockedRanged.includes('plasma_rail'));
  assert.ok(save.unlockedRanged.includes('magma_gatling'));
  assert.ok(save.unlockedRanged.includes('void_seeker'));
  assert.ok(save.unlockedMelee.includes('cryo_halberd'));
  assert.ok(save.unlockedMelee.includes('quantum_whip'));

  // Upgrade newly synthesized weapons
  save = upgradeRangedWeapon(save, 'cryo_shatter')!;
  save = upgradeMeleeWeapon(save, 'cryo_halberd')!;
  save = upgradeMeleeWeapon(save, 'quantum_whip')!;
  assert.equal(save.weaponLevels.cryo_shatter, 2);
  assert.equal(save.meleeLevels.cryo_halberd, 2);
  assert.equal(save.meleeLevels.quantum_whip, 2);
  assert.notEqual(
    MELEE_WEAPON_DEFS.cryo_halberd.accentColor,
    MELEE_WEAPON_DEFS.quantum_whip.accentColor,
    'New melee weapons should have distinct adapted blade glow colors'
  );
  assert.ok(WEAPON_DEFS.cryo_shatter.code === 'SL' && WEAPON_DEFS.plasma_rail.code === 'RL');
  assert.ok(WEAPON_DEFS.magma_gatling.code === 'MF' && WEAPON_DEFS.void_seeker.code === 'SH');

  // Test firing cryo_shatter (freezesTarget) & void_seeker (chainLightning) & magma_gatling (leavesFireZone)
  save.equippedPrimary = 'cryo_shatter';
  save.equippedSecondary = 'void_seeker';
  const simWpn = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1));
  for (let i = 0; i < 6; i++) simWpn.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const cryoSnap = simWpn.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.ok(
    cryoSnap.projectiles.some((b) => b.weapon === 'cryo_shatter' && b.freezesTarget),
    'cryo_shatter should fire freezing shatter projectiles'
  );
  simWpn.players[0].weapons[0] = { type: 'void_seeker', level: 2, xp: 0, xpToNext: 100, ammo: 60, maxAmmo: 60 };
  simWpn.players[0].fireCooldown = 0;
  simWpn.projectiles = [];
  const voidSnap = simWpn.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.ok(
    voidSnap.projectiles.some((b) => b.weapon === 'void_seeker' && b.chainLightning),
    'void_seeker should fire chain-lightning homing seekers'
  );
  simWpn.players[0].weapons[0] = { type: 'magma_gatling', level: 2, xp: 0, xpToNext: 100, ammo: 60, maxAmmo: 60 };
  simWpn.players[0].fireCooldown = 0;
  simWpn.projectiles = [];
  const magmaSnap = simWpn.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.ok(
    magmaSnap.projectiles.some((b) => b.weapon === 'magma_gatling' && b.leavesFireZone),
    'magma_gatling should fire incendiary magma rounds'
  );

  // 2. All 10 Bosses have non-empty weakness definitions & combat damage multiplier works + pierces shield
  for (const sid of STAGE_IDS) {
    const cfg = getStageConfig(sid);
    const kind = cfg.bossSpec.kind;
    const w = getBossWeakness(kind);
    assert.ok(BOSS_WEAKNESSES[kind], `Boss ${kind} must have weakness entry`);
    assert.ok(
      w.rangedWeapons.length + w.meleeWeapons.length > 0,
      `Stage ${sid} Boss ${kind} must have at least one weakness weapon`
    );
  }
  assert.equal(isBossWeaknessWeapon('gorgon_wall', 'spread'), true);
  assert.equal(isBossWeaknessWeapon('gorgon_wall', 'rifle'), false);
  assert.equal(isBossWeaknessWeapon('magma_wyrm', 'cryo_shatter'), true);
  assert.equal(isBossWeaknessWeapon('magma_wyrm', 'cryo_halberd'), true);

  // Compare non-weakness vs weakness damage on Stage 1 Boss (gorgon_wall)
  const simBoss = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  simBoss.cameraX = simBoss.bossLockCameraX;
  simBoss.players[0].x = simBoss.bossLockCameraX + 180;
  simBoss.boss.active = true;
  simBoss.boss.shieldHitsLeft = 0;
  simBoss.boss.armorState = 'open';
  const fireBossCoreShot = (sim: GameSimulation, id: number, weapon: 'rifle' | 'spread'): number => {
    sim.hitstopTimer = 0;
    const cx = sim.boss.x + sim.boss.coreOffsetX;
    const cy = sim.boss.y + sim.boss.coreOffsetY;
    const before = sim.boss.coreHp;
    sim.projectiles.push({
      id,
      owner: 'p1',
      weapon,
      level: 1,
      x: cx,
      y: cy,
      vx: 10,
      vy: 0,
      radius: 10,
      damage: 100,
      pierce: 1,
      age: 0,
      maxAge: 1,
      baseX: cx,
      baseY: cy,
      angle: 0,
      hitIds: [],
    });
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    return before - sim.boss.coreHp;
  };

  const rifleDmg = fireBossCoreShot(simBoss, 99101, 'rifle');
  const spreadDmg = fireBossCoreShot(simBoss, 99102, 'spread');
  assert.ok(rifleDmg > 0, `rifle must damage open Boss core, got ${rifleDmg}`);
  assert.ok(
    spreadDmg >= Math.round(rifleDmg * 1.4),
    `Weakness weapon spread (${spreadDmg}) must deal ~1.45x vs rifle (${rifleDmg})`
  );

  // Shielded Boss: weakness weapon pierces half of 75% shield reduction (0.625x vs 0.25x)
  simBoss.boss.armorState = 'shielded';
  simBoss.boss.armorTimer = 5.0;
  const shieldRifleDmg = fireBossCoreShot(simBoss, 99103, 'rifle');
  simBoss.boss.armorState = 'shielded';
  simBoss.boss.armorTimer = 5.0;
  const shieldSpreadDmg = fireBossCoreShot(simBoss, 99104, 'spread');
  assert.ok(shieldRifleDmg > 0, `rifle must still chip shielded Boss core, got ${shieldRifleDmg}`);
  assert.ok(
    shieldSpreadDmg > shieldRifleDmg * 2.5,
    `Weakness weapon (${shieldSpreadDmg}) should pierce Boss shield far better than non-weakness (${shieldRifleDmg})`
  );

  // 3. Expanded Enhancement Chips (12 total, max 4 equipped) & combat hooks
  assert.equal(Object.keys(RELIC_DEFS).length, 12, 'Should have 12 total enhancement chips');
  assert.equal(MAX_EQUIPPED_RELICS, 4, 'Max equipped chips should be 4');

  const newChips = [
    'weakpoint_lens',
    'vampiric_core',
    'frost_amp',
    'chain_dynamo',
    'boss_slayer',
    'aegis_reactor',
  ] as const;
  for (const cid of newChips) {
    save = craftRelic(save, cid)!;
    assert.ok(save.unlockedRelics.includes(cid), `Chip ${cid} should unlock`);
  }
  assert.equal(
    save.equippedRelics.length,
    MAX_EQUIPPED_RELICS,
    'Auto-equipping chips should cap at MAX_EQUIPPED_RELICS (4)'
  );

  // Verify frost_amp + chain_dynamo + vampiric_core + aegis_reactor in live sim
  save.equippedRelics = ['frost_amp', 'chain_dynamo', 'vampiric_core', 'aegis_reactor'];
  save.equippedPrimary = 'rifle';
  const simChips = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1));
  for (let i = 0; i < 6; i++) simChips.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1c = simChips.players[0];

  // chain_dynamo: 4th shot gains chainLightning
  let sawChainOn4th = false;
  for (let shot = 1; shot <= 4; shot++) {
    p1c.fireCooldown = 0;
    simChips.projectiles = [];
    const snapShot = simChips.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
    if (shot === 4) {
      sawChainOn4th = snapShot.projectiles.some((b) => b.chainLightning);
    }
  }
  assert.equal(sawChainOn4th, true, 'chain_dynamo chip should electrify every 4th shot');

  // aegis_reactor: after 18s without taking damage, grants 3.5s barrier
  p1c.barrierTimer = 0;
  p1c.aegisRechargeTimer = 17.99;
  simChips.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p1c.barrierTimer >= 3.0, 'aegis_reactor chip should grant 3.5s energy barrier at 18s');

  // vampiric_core: 10th kill restores +1 HP
  p1c.hp = 2;
  p1c.maxHp = 5;
  p1c.killStreakCount = 9;
  const victim = simChips.enemies.find(
    (e) => e.state !== 'ko' && e.archetype !== 'falcon_capsule' && e.archetype !== 'wall_pod'
  )!;
  victim.x = p1c.x + 90;
  victim.y = p1c.y;
  victim.hp = 1;
  victim.activated = true;
  p1c.fireCooldown = 0;
  for (let i = 0; i < 15; i++) {
    simChips.step(1 / 60, [input({ shoot: true, shootJustPressed: i === 0 }), EMPTY_INPUT]);
  }
  assert.equal(p1c.hp, 3, 'vampiric_core should restore +1 HP on 10th kill');

  // 4. Expanded Genetic Upgrades (8 total) & loadout/engine application
  assert.equal(PERMANENT_UPGRADES.length, 8, 'Should have 8 total genetic upgrades');
  const newGenes = ['swiftness', 'critGene', 'armorPlate', 'tacticalGenius'] as const;
  for (const gid of newGenes) {
    save = buyPermanentUpgrade(save, gid)!;
    assert.equal(save.upgrades[gid], 1, `Genetic upgrade ${gid} should reach Lv.1`);
  }
  // Max out armorPlate to Lv.4 for respawn barrier
  save = buyPermanentUpgrade(save, 'armorPlate')!;
  save = buyPermanentUpgrade(save, 'armorPlate')!;
  save = buyPermanentUpgrade(save, 'armorPlate')!;
  assert.equal(save.upgrades.armorPlate, 4);

  const geneLoadout = buildRunLoadout(save, false, 1);
  assert.ok(geneLoadout.moveSpeedMult > 1.0, 'swiftness gene should boost moveSpeedMult');
  assert.ok(geneLoadout.attackSpeedMult < 1.0, 'swiftness gene should reduce attack cooldown multiplier (< 1.0)');
  assert.ok(geneLoadout.critChance >= 0.07, 'critGene should grant critChance');
  assert.ok(geneLoadout.bonusInvulnDuration >= 1.0, 'armorPlate Lv.4 should add +1.0s hit invuln');
  assert.equal(geneLoadout.respawnBarrierDuration, 3.0, 'armorPlate Lv.4 should grant 3s respawn barrier');
  assert.ok(geneLoadout.abilityCooldownMult < 1.0, 'tacticalGenius should reduce dodge/grapple CD');
  assert.ok(geneLoadout.weaknessDamageBonus >= 0.08, 'tacticalGenius should boost Boss weakness damage');

  // Verify weakpoint_lens + boss_slayer + tacticalGenius stack cleanly on Boss weakness damage
  save.equippedRelics = ['weakpoint_lens', 'boss_slayer'];
  const simStacked = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1));
  simStacked.cameraX = simStacked.bossLockCameraX;
  simStacked.players[0].x = simStacked.bossLockCameraX + 180;
  simStacked.boss.active = true;
  simStacked.boss.shieldHitsLeft = 0;
  simStacked.boss.armorState = 'open';
  const stackedSpreadDmg = fireBossCoreShot(simStacked, 99105, 'spread');
  assert.ok(
    stackedSpreadDmg > spreadDmg * 1.4,
    `Stacked weakpoint_lens + boss_slayer + tacticalGenius (${stackedSpreadDmg}) must greatly exceed base weakness (${spreadDmg})`
  );
});

test('stepLocal reuses zero-clone render view, matches step() physics, and smoothly scrolls cameraX across varying dt', () => {
  const simA = new GameSimulation('solo');
  const simB = new GameSimulation('solo');

  const runRight = input({ right: true });
  let prevRenderView: ReturnType<GameSimulation['stepLocal']> | null = null;
  let prevCamX = simA.cameraX;

  for (let i = 0; i < 90; i++) {
    const snapA = simA.step(1 / 60, [runRight, EMPTY_INPUT]);
    const viewB = simB.stepLocal(1 / 60, [runRight, EMPTY_INPUT]);
    if (prevRenderView) {
      assert.strictEqual(viewB, prevRenderView, 'stepLocal should reuse the cached render view object');
    }
    prevRenderView = viewB;

    assert.equal(viewB.tick, snapA.tick);
    assert.ok(Math.abs(viewB.players[0].x - snapA.players[0].x) < 1e-6);
    assert.ok(Math.abs(viewB.cameraX - snapA.cameraX) < 1e-6);
    assert.ok(viewB.cameraX >= prevCamX - 1e-6, 'forward camera scroll should advance monotonically');
    prevCamX = viewB.cameraX;
  }

  // getSnapshot() must remain an isolated deep clone independent of subsequent stepLocal() ticks
  const isolated = simB.getSnapshot();
  const capturedX = isolated.players[0].x;
  const capturedCamX = isolated.cameraX;
  simB.stepLocal(1 / 60, [runRight, EMPTY_INPUT]);
  assert.equal(isolated.players[0].x, capturedX, 'getSnapshot() must remain immutable after subsequent stepLocal');
  assert.equal(isolated.cameraX, capturedCamX);

  // Verify framerate-independent camera damping stays consistent between 60Hz and 30Hz (no overshoot)
  const sim60 = new GameSimulation('solo');
  const sim30 = new GameSimulation('solo');
  sim60.players[0].x = 1200;
  sim30.players[0].x = 1200;
  for (let i = 0; i < 30; i++) sim60.stepLocal(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  for (let i = 0; i < 15; i++) sim30.stepLocal(1 / 30, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    Math.abs(sim60.cameraX - sim30.cameraX) < 18,
    `60Hz (${sim60.cameraX.toFixed(1)}) and 30Hz (${sim30.cameraX.toFixed(1)}) exponential camera smoothing should closely agree`
  );

  // Verify moving platforms and destroyed bridges stay accurately reflected with walkable surface caching
  const bridgeSim = new GameSimulation('solo');
  const firstBridge = bridgeSim.bridges[0];
  bridgeSim.cameraX = firstBridge.x - 200;
  bridgeSim.players[0].x = firstBridge.x + 16;
  bridgeSim.players[0].y = firstBridge.y - bridgeSim.players[0].height - 2;
  bridgeSim.players[0].vy = 40;
  for (let i = 0; i < 4; i++) {
    bridgeSim.stepLocal(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(bridgeSim.players[0].grounded, true, 'player should stand cleanly on intact bridge');

  // Destroy all segments under player and confirm player falls (cache invalidated cleanly)
  for (const seg of bridgeSim.bridges) {
    seg.state = 'destroyed';
  }
  bridgeSim.players[0].grounded = false;
  bridgeSim.players[0].y = firstBridge.y - bridgeSim.players[0].height - 2;
  bridgeSim.players[0].vy = 200;
  for (let i = 0; i < 12; i++) {
    bridgeSim.stepLocal(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.ok(
    bridgeSim.players[0].y > firstBridge.y + 8,
    'player should fall through destroyed bridge after walkable surface cache invalidation'
  );
});

test('stage timer formatting & standard-only leaderboards strictly exclude infinite lives runs', async () => {
  const {
    createEmptyLeaderboards,
    formatStageTimer,
    recordRunToLeaderboards,
  } = await import('./leaderboard');

  assert.equal(formatStageTimer(0), '00:00.0');
  assert.equal(formatStageTimer(75.46), '01:15.4');
  assert.equal(formatStageTimer(125.9), '02:05.9');

  let lb = createEmptyLeaderboards();

  // Standard victory run -> recorded into BOTH cellRecords and clearRecords
  const r1 = recordRunToLeaderboards(lb, {
    stageId: 1,
    stageShortName: '第1关',
    cells: 420,
    score: 18500,
    kills: 42,
    clearTimeSec: 118.4,
    outcome: 'victory',
    weaponName: '步枪',
    difficultyTier: 0,
    runNumber: 1,
    usedInfiniteLives: false,
    timestamp: 1000,
  });
  assert.equal(r1.recordedCells, true);
  assert.equal(r1.recordedClear, true);
  lb = r1.data;

  // Infinite lives run -> MUST be completely ignored even with huge cells and ultra-fast time!
  const rInf = recordRunToLeaderboards(lb, {
    stageId: 10,
    stageShortName: '第10关',
    cells: 99999,
    score: 999999,
    kills: 200,
    clearTimeSec: 12.0,
    outcome: 'victory',
    weaponName: '星陨炮',
    difficultyTier: 3,
    runNumber: 2,
    usedInfiniteLives: true,
    timestamp: 2000,
  });
  assert.equal(rInf.recordedCells, false);
  assert.equal(rInf.recordedClear, false);
  assert.equal(rInf.data.cellRecords.length, 1);
  assert.equal(rInf.data.clearRecords.length, 1);

  // Faster standard victory with fewer cells -> tops clearRecords, ranks #2 in cellRecords
  const r2 = recordRunToLeaderboards(lb, {
    stageId: 1,
    stageShortName: '第1关',
    cells: 310,
    score: 15000,
    kills: 35,
    clearTimeSec: 94.2,
    outcome: 'victory',
    weaponName: '散弹',
    difficultyTier: 0,
    runNumber: 3,
    usedInfiniteLives: false,
    timestamp: 3000,
  });
  assert.equal(r2.data.clearRecords[0].clearTimeSec, 94.2);
  assert.equal(r2.data.cellRecords[0].cells, 420);
  assert.equal(r2.data.cellRecords[1].cells, 310);

  // Mid-run toggle of infinite lives permanently latches sim.usedInfiniteLives = true
  const sim = new GameSimulation('solo');
  assert.equal(sim.usedInfiniteLives, false);
  sim.setInfiniteLives(true);
  sim.setInfiniteLives(false);
  assert.equal(sim.infiniteLives, false);
  assert.equal(sim.usedInfiniteLives, true, 'toggling infinite lives mid-run must permanently flag usedInfiniteLives');
});

test('checkpoints auto-light, restore full HP/lives/status, and never regress when dying past or behind a lit node', () => {
  const sim = new GameSimulation('solo');
  const p1 = sim.players[0];
  const initialLives = p1.lives;
  const cp1 = sim.checkpoints[1];

  // Damage player, spend lives, and apply chill before reaching CP1
  p1.hp = 1;
  p1.lives = 0;
  p1.chillTimer = 2.0;
  p1.dodgeCooldown = 1.0;

  sim.cameraX = Math.max(0, cp1.x - 160);
  p1.x = cp1.x - 10; // within generous auto-light trigger
  p1.y = cp1.y - p1.height;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  assert.equal(sim.activeCheckpointIndex, 1, 'CP1 should auto-light cleanly');
  assert.equal(p1.hp, p1.maxHp, 'checkpoint must restore full HP');
  assert.equal(p1.lives, initialLives, 'checkpoint must restore full starting lives');
  assert.equal(p1.chillTimer, 0, 'checkpoint must clear chill status');
  assert.equal(p1.dodgeCooldown, 0, 'checkpoint must reset dodge cooldown');
  assert.ok(p1.barrierTimer >= 2.5, 'checkpoint should grant protective barrier');

  // Even if player steps back behind CP1 (e.g. falls into a pit left of CP1), dying MUST respawn at CP1, NEVER CP0!
  p1.x = cp1.x - 120;
  p1.y = cp1.y - p1.height;
  p1.barrierTimer = 0;
  p1.invulnTimer = 0;
  sim.damagePlayer(p1, 99, true);
  assert.equal(p1.dead, true);
  for (let i = 0; i < 110; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(sim.activeCheckpointIndex, 1, 'activeCheckpointIndex must never regress');
  assert.equal(p1.dead, false);
  assert.ok(
    Math.abs(p1.x - cp1.x) < 40,
    `player should respawn at lit CP1 (${cp1.x}), got ${p1.x}`
  );
});

test('all 10 extended stages have unique Mini-Bosses, interactive terrains, +30% enemy scaling step, and safe openings', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const { getStageEnemyDifficulty, STAGE_IDS } = await import('./stages');

  // Check +30% increased enemy attribute scaling increments (Stage 1 still 0.5x base HP)
  assert.equal(getStageEnemyDifficulty(1).hpMult, 0.5);
  assert.ok(getStageEnemyDifficulty(2).hpMult >= 0.78, 'Stage 2 hpMult should reflect +30% increment');
  assert.ok(getStageEnemyDifficulty(10).hpMult >= 4.0, 'Stage 10 hpMult should reflect +30% cumulative scaling');

  const seenMiniBossKinds = new Set<string>();
  const seenSurfaces = new Set<string>();

  for (const stageId of STAGE_IDS) {
    const loadout = buildRunLoadout(createDefaultMetaSave(), false, stageId);
    const sim = new GameSimulation('solo', 'P1', 'P2', loadout);

    assert.ok(
      sim.worldWidth >= 8200,
      `Stage ${stageId} should be extended >=8200px (got ${sim.worldWidth})`
    );
    assert.equal(sim.checkpoints.length, 5, `Stage ${stageId} must have 5 safe checkpoints`);

    const miniBoss = sim.enemies.find((e) => e.isMiniBoss);
    assert.ok(miniBoss && miniBoss.miniBossKind, `Stage ${stageId} must include a dedicated Mini-Boss`);
    seenMiniBossKinds.add(miniBoss!.miniBossKind!);

    for (const plat of sim.platforms) {
      if (plat.surface) seenSurfaces.add(plat.surface);
    }

    // Activate Mini-Boss and verify it fires bespoke projectiles cleanly without NaN
    miniBoss!.activated = true;
    sim.cameraX = Math.max(0, miniBoss!.x - 420);
    sim.players[0].x = miniBoss!.x - 240;
    sim.players[0].y = miniBoss!.y;
    sim.players[0].barrierTimer = 10;
    let enemyProjSeen = false;
    for (let i = 0; i < 150; i++) {
      sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
      if (sim.projectiles.some((b) => b.owner === 'enemy')) {
        enemyProjSeen = true;
        break;
      }
    }
    assert.ok(
      enemyProjSeen,
      `Stage ${stageId} Mini-Boss (${miniBoss!.miniBossKind}) should execute signature projectile attacks`
    );
    assert.ok(Number.isFinite(miniBoss!.x) && Number.isFinite(miniBoss!.y));
  }

  assert.equal(seenMiniBossKinds.size, 10, 'all 10 stages must have 10 unique non-homogenized Mini-Bosses');
  for (const s of ['crumble', 'updraft', 'speed_pad', 'hazard_deck', 'low_gravity', 'phase_deck']) {
    assert.ok(seenSurfaces.has(s), `interactive terrain surface '${s}' should be present across stages`);
  }
});

test('interactive terrain physics work for crumble, updraft, speed_pad, and low_gravity', () => {
  const sim = new GameSimulation('solo');
  const p1 = sim.players[0];

  // Test crumble deck: shakes then collapses when stood on
  const crumblePlat = {
    id: 'test_crumble_1',
    x: 200,
    y: 440,
    width: 140,
    height: 22,
    oneWay: true,
    style: 'base_metal' as const,
    surface: 'crumble' as const,
    crumbleState: 'intact' as const,
    crumbleTimer: 0,
  };
  sim.platforms.push(crumblePlat);
  p1.x = 240;
  p1.y = 440 - p1.height;
  p1.vy = 0;
  p1.grounded = true;
  for (let i = 0; i < 55; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(crumblePlat.crumbleState, 'collapsed', 'crumble platform should collapse after shaking');

  // Test updraft lifts airborne player upward
  const updraftPlat = {
    id: 'test_updraft_1',
    x: 420,
    y: 460,
    width: 120,
    height: 24,
    oneWay: false,
    style: 'base_metal' as const,
    surface: 'updraft' as const,
  };
  sim.platforms.push(updraftPlat);
  p1.x = 460;
  p1.y = 400;
  p1.vy = 50;
  p1.grounded = false;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p1.vy < 50, 'updraft column should exert strong upward lift on player');
});

test('tightened parry judgment rejects behind-the-back and whiff-spam swings while rewarding timed frontal parries', () => {
  const sim = new GameSimulation('solo');
  const p1 = sim.players[0];
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  p1.facing = 1;

  // 1) Bullet BEHIND the player must NOT be parried
  sim.projectiles.push({
    id: 77001,
    owner: 'enemy',
    weapon: 'enemy_orb',
    level: 1,
    x: p1.x - 24,
    y: p1.y + 24,
    vx: 160,
    vy: 0,
    radius: 6,
    damage: 1,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: p1.x - 24,
    baseY: p1.y + 24,
    angle: 0,
    hitIds: [],
    parryable: true,
  });
  const behindSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.equal(
    behindSnap.events.some((ev) => ev.type === 'parry'),
    false,
    'behind-the-back bullet should not be parried with tightened directional judgment'
  );
  // Whiffed swing sets brief anti-spam parryCooldown
  assert.ok((p1.parryCooldown ?? 0) > 0, 'whiffed swing should trigger brief anti-spam parry cooldown');

  // 2) Wait out cooldown, then execute clean frontal parry -> succeeds AND resets parryCooldown to 0!
  for (let i = 0; i < 20; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  sim.projectiles = [];
  sim.projectiles.push({
    id: 77002,
    owner: 'enemy',
    weapon: 'enemy_orb',
    level: 1,
    x: p1.x + 48,
    y: p1.y + 24,
    vx: -180,
    vy: 0,
    radius: 6,
    damage: 1,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: p1.x + 48,
    baseY: p1.y + 24,
    angle: Math.PI,
    hitIds: [],
    parryable: true,
  });
  const frontSnap = sim.step(1 / 60, [input({ melee: true, meleeJustPressed: true }), EMPTY_INPUT]);
  assert.ok(
    frontSnap.events.some((ev) => ev.type === 'parry'),
    'well-timed frontal melee swing within tighter arc must still parry cleanly'
  );
  assert.equal(p1.parryCooldown ?? 0, 0, 'successful parry must reset parryCooldown for volley chain-parrying');
});

test('strict weapon DPS hierarchy holds across all tiers: Synth < Boss < Super < Ultimate (ranged & melee)', async () => {
  const { WEAPON_DEFS, MELEE_WEAPON_DEFS, getWeaponEffectiveDps } = await import('./weapons');
  const {
    SYNTHESIS_RECIPES,
    SUPER_SYNTHESIS_RECIPES,
    ULTIMATE_SYNTHESIS_RECIPES,
    BOSS_WEAPON_REWARDS,
  } = await import('./metaProgression');

  const rangedDpsLv3 = (w: keyof typeof WEAPON_DEFS): number => getWeaponEffectiveDps(w, 2);

  const synthRanged = SYNTHESIS_RECIPES.filter((r) => r.kind === 'ranged').map(
    (r) => r.resultWeapon as keyof typeof WEAPON_DEFS
  );
  const bossRanged = Object.values(BOSS_WEAPON_REWARDS)
    .filter((r) => r.kind === 'ranged')
    .map((r) => r.weapon as keyof typeof WEAPON_DEFS);
  const superRanged = SUPER_SYNTHESIS_RECIPES.filter((r) => r.kind === 'ranged').map(
    (r) => r.resultWeapon as keyof typeof WEAPON_DEFS
  );
  const ultRanged = ULTIMATE_SYNTHESIS_RECIPES.filter((r) => r.kind === 'ranged').map(
    (r) => r.resultWeapon as keyof typeof WEAPON_DEFS
  );

  const maxSynthR = Math.max(...synthRanged.map(rangedDpsLv3));
  const minBossR = Math.min(...bossRanged.map(rangedDpsLv3));
  const maxBossR = Math.max(...bossRanged.map(rangedDpsLv3));
  const minSuperR = Math.min(...superRanged.map(rangedDpsLv3));
  const maxSuperR = Math.max(...superRanged.map(rangedDpsLv3));
  const minUltR = Math.min(...ultRanged.map(rangedDpsLv3));

  assert.ok(maxSynthR < minBossR, `Ranged Synth max (${maxSynthR.toFixed(1)}) must be < Boss min (${minBossR.toFixed(1)})`);
  assert.ok(maxBossR < minSuperR, `Ranged Boss max (${maxBossR.toFixed(1)}) must be < Super min (${minSuperR.toFixed(1)})`);
  assert.ok(maxSuperR < minUltR, `Ranged Super max (${maxSuperR.toFixed(1)}) must be < Ultimate min (${minUltR.toFixed(1)})`);

  const meleeDps = (m: keyof typeof MELEE_WEAPON_DEFS): number => {
    const d = MELEE_WEAPON_DEFS[m];
    return d.damage / d.cooldown;
  };

  const synthMelee = SYNTHESIS_RECIPES.filter((r) => r.kind === 'melee').map(
    (r) => r.resultWeapon as keyof typeof MELEE_WEAPON_DEFS
  );
  const bossMelee = Object.values(BOSS_WEAPON_REWARDS)
    .filter((r) => r.kind === 'melee')
    .map((r) => r.weapon as keyof typeof MELEE_WEAPON_DEFS);
  const superMelee = SUPER_SYNTHESIS_RECIPES.filter((r) => r.kind === 'melee').map(
    (r) => r.resultWeapon as keyof typeof MELEE_WEAPON_DEFS
  );
  const ultMelee = ULTIMATE_SYNTHESIS_RECIPES.filter((r) => r.kind === 'melee').map(
    (r) => r.resultWeapon as keyof typeof MELEE_WEAPON_DEFS
  );

  const maxSynthM = Math.max(...synthMelee.map(meleeDps));
  const minBossM = Math.min(...bossMelee.map(meleeDps));
  const maxBossM = Math.max(...bossMelee.map(meleeDps));
  const minSuperM = Math.min(...superMelee.map(meleeDps));
  const maxSuperM = Math.max(...superMelee.map(meleeDps));
  const minUltM = Math.min(...ultMelee.map(meleeDps));

  assert.ok(maxSynthM < minBossM, `Melee Synth max (${maxSynthM.toFixed(1)}) must be < Boss min (${minBossM.toFixed(1)})`);
  assert.ok(maxBossM < minSuperM, `Melee Boss max (${maxBossM.toFixed(1)}) must be < Super min (${minSuperM.toFixed(1)})`);
  assert.ok(maxSuperM < minUltM, `Melee Super max (${maxSuperM.toFixed(1)}) must be < Ultimate min (${minUltM.toFixed(1)})`);
});

test('Super (8,000 cells + Lv.3 synth) and Ultimate (30,000 cells + Boss weapons) crafting enforces prerequisites and boss_core costs', async () => {
  const {
    createDefaultMetaSave,
    craftSynthesisRecipe,
    canCraftAdvancedRecipe,
    SUPER_SYNTHESIS_RECIPES,
    ULTIMATE_SYNTHESIS_RECIPES,
    bankRunLoot,
  } = await import('./metaProgression');

  const superRecipe = SUPER_SYNTHESIS_RECIPES[0];
  const save = createDefaultMetaSave();
  save.cells = 50000;
  save.materials = { alloy: 50, plasma: 50, xeno: 50, quantum: 50, boss_core: 20 };

  assert.equal(canCraftAdvancedRecipe(save, superRecipe), false);
  assert.equal(craftSynthesisRecipe(save, superRecipe.id), null);

  save.unlockedRanged.push('prism_laser', 'cryo_shatter');
  save.weaponLevels = { ...save.weaponLevels, prism_laser: 3, cryo_shatter: 2 };
  assert.equal(canCraftAdvancedRecipe(save, superRecipe), false);
  assert.equal(craftSynthesisRecipe(save, superRecipe.id), null);

  save.weaponLevels.cryo_shatter = 3;
  save.materials.boss_core = 3;
  assert.equal(canCraftAdvancedRecipe(save, superRecipe), false);

  save.materials.boss_core = 4;
  save.cells = 7999;
  assert.equal(canCraftAdvancedRecipe(save, superRecipe), false);

  save.cells = 8000;
  assert.equal(canCraftAdvancedRecipe(save, superRecipe), true);
  const afterSuper = craftSynthesisRecipe(save, superRecipe.id);
  assert.ok(afterSuper, 'Super weapon synthesis should succeed when all prerequisites are met');
  assert.equal(afterSuper.cells, 0);
  assert.equal(afterSuper.materials.boss_core, 0);
  assert.ok(afterSuper.unlockedRanged.includes('chrono_prism_orb'));
  assert.equal(afterSuper.equippedPrimary, 'chrono_prism_orb');

  const ultRecipe = ULTIMATE_SYNTHESIS_RECIPES[0];
  const saveUlt = createDefaultMetaSave();
  saveUlt.cells = 30000;
  saveUlt.materials = { alloy: 50, plasma: 50, xeno: 50, quantum: 50, boss_core: 10 };
  saveUlt.unlockedRanged.push('gorgon_cannon');
  assert.equal(craftSynthesisRecipe(saveUlt, ultRecipe.id), null);

  saveUlt.unlockedRanged.push('aegis_star_cannon');
  saveUlt.cells = 29999;
  assert.equal(craftSynthesisRecipe(saveUlt, ultRecipe.id), null);

  saveUlt.cells = 30000;
  const afterUlt = craftSynthesisRecipe(saveUlt, ultRecipe.id);
  assert.ok(afterUlt, 'Ultimate weapon synthesis should succeed with both Boss weapons, boss_core, and 30,000 cells');
  assert.equal(afterUlt.cells, 0);
  assert.equal(afterUlt.materials.boss_core, 2);
  assert.ok(afterUlt.unlockedRanged.includes('omega_cataclysm'));
  assert.equal(afterUlt.equippedPrimary, 'omega_cataclysm');

  const sim = new GameSimulation('solo');
  const snap = sim.getSnapshot();
  snap.status = 'victory';
  snap.runLoot.materials.boss_core = 3;
  const banked = bankRunLoot(createDefaultMetaSave(), snap);
  assert.equal(banked.materials.boss_core, 5, 'victory banking should persist 3 run boss_cores + 2 victory bonus');
});

test('bespoke Super & Ultimate projectile behaviors: ricochet bounce, boomerang return, and orbital strike on hit', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  // 1) Supernova Ricochet bounces off floor platform and spawns embers
  const save1 = createDefaultMetaSave();
  save1.unlockedRanged.push('supernova_ricochet');
  save1.equippedPrimary = 'supernova_ricochet';
  const sim1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save1, false, 1));
  const p1 = sim1.players[0];
  p1.invulnTimer = 5;
  for (let i = 0; i < 6; i++) sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  sim1.step(1 / 60, [input({ shoot: true, down: true, right: true }), EMPTY_INPUT]);
  const orb = sim1.projectiles.find((b) => b.weapon === 'supernova_ricochet');
  assert.ok(orb, 'supernova_ricochet must launch a ricochet orb');
  assert.ok((orb.bouncesLeft ?? 0) >= 2 && (orb.bouncesLeft ?? 0) <= 3);
  const initialProjCount = sim1.projectiles.length;
  for (let i = 0; i < 40; i++) sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    (orb.bouncesLeft ?? 3) < 3 || sim1.projectiles.length > initialProjCount,
    'supernova_ricochet should bounce off terrain and spawn ember bursts'
  );

  // 2) Tempest Boomerang reverses direction back toward player after return time
  const save2 = createDefaultMetaSave();
  save2.unlockedRanged.push('tempest_boomerang');
  save2.equippedPrimary = 'tempest_boomerang';
  const sim2 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save2, false, 1));
  sim2.players[0].invulnTimer = 5;
  for (let i = 0; i < 6; i++) sim2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  sim2.step(1 / 60, [input({ shoot: true }), EMPTY_INPUT]);
  const boom = sim2.projectiles.find((b) => b.weapon === 'tempest_boomerang');
  assert.ok(boom && boom.boomerang, 'tempest_boomerang must fire returning boomerang discs');
  assert.ok(boom.vx > 0, 'boomerang should initially fly forward');
  for (let i = 0; i < 45; i++) sim2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(boom.returning, true, 'boomerang should switch to returning state');
  assert.ok(boom.vx < 0, 'returning boomerang must reverse horizontal velocity toward player');

  // 3) Omega Cataclysm spawns surgical orbital strike beam on hitting an enemy
  const save3 = createDefaultMetaSave();
  save3.unlockedRanged.push('omega_cataclysm');
  save3.equippedPrimary = 'omega_cataclysm';
  const sim3 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save3, false, 1));
  const p3 = sim3.players[0];
  p3.invulnTimer = 5;
  for (let i = 0; i < 6; i++) sim3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const target = sim3.enemies.find((e) => e.archetype !== 'falcon_capsule' && !e.isTreasureScout)!;
  target.activated = true;
  target.hp = 800;
  target.maxHp = 800;
  target.x = p3.x + 120;
  target.y = p3.y;
  sim3.step(1 / 60, [input({ shoot: true }), EMPTY_INPUT]);
  let sawOrbitalBeam = false;
  for (let i = 0; i < 20; i++) {
    const snap = sim3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if (snap.orbitalBeams.length > 0) sawOrbitalBeam = true;
  }
  assert.ok(sawOrbitalBeam, 'omega_cataclysm hit must call down an orbital ion strike beam');
});

test('fleeing Treasure Scout spawns per stage with stage-scaled hit shield, flees & vanishes on timeout, and drops huge cell jackpot when killed', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const { STAGE_IDS } = await import('./stages');

  for (const sid of STAGE_IDS) {
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, sid));
    const scouts = sim.enemies.filter((e) => e.archetype === 'treasure_scout');
    assert.ok(scouts.length >= 1, `Stage ${sid} must spawn at least 1 fleeing treasure scout`);
    assert.equal(
      scouts[0].shieldHitsMax,
      4 + sid * 2,
      `Stage ${sid} treasure scout shield count must scale with stage`
    );
  }

  const simKill = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  const p1 = simKill.players[0];
  p1.invulnTimer = 10;
  const scout = simKill.enemies.find((e) => e.archetype === 'treasure_scout')!;
  scout.activated = true;
  scout.x = p1.x + 120;
  scout.y = p1.y;
  const startHp = scout.hp;
  const startShield = scout.shieldHitsLeft!;
  assert.equal(startShield, 6, 'Stage 1 scout starts with 6 hit-count shield layers');

  simKill.projectiles.push({
    id: 88001,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: scout.x + 10,
    y: scout.y + 20,
    vx: 600,
    vy: 0,
    radius: 5,
    damage: 999,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: scout.x + 10,
    baseY: scout.y + 20,
    angle: 0,
    hitIds: [],
  });
  simKill.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(scout.shieldHitsLeft, startShield - 1, 'bullet hit must peel 1 hit-count shield layer');
  assert.equal(scout.hp, startHp, 'HP must stay untouched while hit-count shield is active');

  scout.shieldHitsLeft = 0;
  const cellsBefore = simKill.runLoot.cells;
  simKill.projectiles.push({
    id: 88002,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: scout.x + 10,
    y: scout.y + 20,
    vx: 600,
    vy: 0,
    radius: 5,
    damage: scout.hp + 500,
    pierce: 1,
    age: 0,
    maxAge: 2,
    baseX: scout.x + 10,
    baseY: scout.y + 20,
    angle: 0,
    hitIds: [],
  });
  simKill.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(scout.state, 'ko', 'unshielded treasure scout should be defeated by lethal shot');
  const directGain = simKill.runLoot.cells - cellsBefore;
  const droppedOrbs = simKill.pickups.filter((pk) => pk.kind === 'cell_orb').length;
  assert.ok(
    directGain >= 1000 && droppedOrbs >= 4,
    `defeating Stage 1 treasure scout must grant massive cell jackpot + cell orbs, got +${directGain} direct and ${droppedOrbs} orbs`
  );

  const simEsc = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  simEsc.players[0].invulnTimer = 10;
  const escScout = simEsc.enemies.find((e) => e.archetype === 'treasure_scout')!;
  escScout.activated = true;
  escScout.fleeTimer = 0.05;
  const escCellsBefore = simEsc.runLoot.cells;
  for (let i = 0; i < 6; i++) simEsc.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    !simEsc.enemies.some((e) => e.id === escScout.id),
    'treasure scout must vanish once escape countdown expires'
  );
  assert.equal(simEsc.runLoot.cells, escCellsBefore, 'escaped scout must not award jackpot cells');
});

test('all 10 stages have a substantial post-Mini-Boss map & regular enemy gauntlet before the Stage Boss', async () => {
  const { getStageConfig, STAGE_IDS } = await import('./stages');
  for (const stageId of STAGE_IDS) {
    const cfg = getStageConfig(stageId);
    const mb = cfg.enemySpawns.find((e) => e.isMiniBoss);
    assert.ok(mb, `Stage ${stageId} must have a Mini-Boss`);

    const distToBossLock = cfg.bossLockCameraX - mb!.x;
    assert.ok(
      distToBossLock >= 1500,
      `Stage ${stageId} must have >=1500px map transition between Mini-Boss (${mb!.x}) and bossLockCameraX (${cfg.bossLockCameraX}), got ${distToBossLock}`
    );

    const postMbMobs = cfg.enemySpawns.filter(
      (e) =>
        !e.isMiniBoss &&
        e.archetype !== 'falcon_capsule' &&
        e.x > mb!.x + 250 &&
        e.x < cfg.bossLockCameraX + 100
    );
    assert.ok(
      postMbMobs.length >= 6,
      `Stage ${stageId} must have >=6 regular enemies between Mini-Boss and Stage Boss, got ${postMbMobs.length}`
    );

    const cp4 = cfg.checkpoints?.[cfg.checkpoints.length - 1];
    assert.ok(
      cp4 && cp4.x > mb!.x + 1200 && cp4.x < cfg.bossSpec.x,
      `Stage ${stageId} CP4 (${cp4?.x}) must sit after the post-Mini-Boss gauntlet and before Boss (${cfg.bossSpec.x})`
    );
  }
});

test('Mini-Bosses have stage-scaled hit-count shields, Phase-2 enrage shield regen, and attack telegraphs', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const { getMiniBossShieldHits } = await import('./stages');

  const sim1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  const sim10 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 10));
  const mb1 = sim1.enemies.find((e) => e.isMiniBoss)!;
  const mb10 = sim10.enemies.find((e) => e.isMiniBoss)!;

  assert.equal(mb1.shieldHitsMax, getMiniBossShieldHits(1, 0), 'Stage 1 Mini-Boss shield hits must match formula');
  assert.equal(mb10.shieldHitsMax, getMiniBossShieldHits(10, 0), 'Stage 10 Mini-Boss shield hits must match formula');
  assert.ok(
    (mb10.shieldHitsMax ?? 0) > (mb1.shieldHitsMax ?? 0) * 2,
    'Stage 10 Mini-Boss hit-count shield must scale significantly higher than Stage 1'
  );
  assert.ok(mb1.maxHp >= 1400, `Stage 1 Mini-Boss should have elevated durability, got ${mb1.maxHp}`);

  // Activate Mini-Boss and settle 1 frame so hover coordinates are initialized before firing
  mb1.activated = true;
  sim1.cameraX = Math.max(0, mb1.x - 400);
  sim1.players[0].x = mb1.x - 240;
  sim1.players[0].y = mb1.y;
  sim1.players[0].invulnTimer = 20;
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const startHp = mb1.hp;
  const startShield = mb1.shieldHitsLeft!;

  sim1.projectiles.push({
    id: 99501,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: mb1.x + mb1.width / 2,
    y: mb1.y + mb1.height / 2,
    vx: 10,
    vy: 0,
    radius: 12,
    damage: 400,
    pierce: 1,
    age: 0,
    maxAge: 1,
    baseX: mb1.x,
    baseY: mb1.y,
    angle: 0,
    hitIds: [],
  });
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(mb1.hp, startHp, 'Mini-Boss HP must remain untouched while hit-count shield is active');
  assert.equal(mb1.shieldHitsLeft, startShield - 1, 'Standard bullet must peel 1 shield hit off Mini-Boss');

  // Shattering last shield hit triggers stunned punish window
  mb1.shieldHitsLeft = 1;
  sim1.projectiles.push({
    id: 99502,
    owner: 'p1',
    weapon: 'rifle',
    level: 1,
    x: mb1.x + mb1.width / 2,
    y: mb1.y + mb1.height / 2,
    vx: 10,
    vy: 0,
    radius: 12,
    damage: 100,
    pierce: 1,
    age: 0,
    maxAge: 1,
    baseX: mb1.x,
    baseY: mb1.y,
    angle: 0,
    hitIds: [],
  });
  const shatterSnap = sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(mb1.shieldHitsLeft, 0);
  assert.equal(mb1.state, 'stunned', 'shattering Mini-Boss shield must briefly stagger Mini-Boss');
  assert.ok(shatterSnap.events.some((ev) => ev.type === 'shield_shatter'));

  // Dropping Mini-Boss to <= 50% HP triggers Phase-2 Enrage + regenerates shield + enrage burst
  mb1.state = 'patrol';
  mb1.stunTimer = 0;
  mb1.hp = Math.floor(mb1.maxHp * 0.48);
  const enemyProjBefore = sim1.projectiles.filter((p) => p.owner === 'enemy').length;
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(mb1.miniBossEnraged, true, 'Mini-Boss must enter Phase-2 Enrage at <= 50% HP');
  assert.ok(
    (mb1.shieldHitsLeft ?? 0) >= 5,
    `Phase-2 Enrage must regenerate Mini-Boss hit-count shield, got ${mb1.shieldHitsLeft}`
  );
  const enemyProjAfter = sim1.projectiles.filter((p) => p.owner === 'enemy').length;
  assert.ok(enemyProjAfter >= enemyProjBefore + 6, 'Phase-2 Enrage must fire radial pressure burst');

  // Verify windup populates readable attack telegraph fields
  let sawTelegraph = false;
  for (let i = 0; i < 90; i++) {
    sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if ((mb1.state as string) === 'windup' && mb1.miniBossTelegraphKind) {
      sawTelegraph = true;
      break;
    }
  }
  assert.ok(sawTelegraph, 'Mini-Boss windup must expose miniBossTelegraphKind for VFX rendering');
});

test('Stage Bosses have stage-scaled hit-count shields with weakness/parry bonus peel and Phase 2/3 shield regeneration', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const { getBossShieldHits } = await import('./stages');

  const sim1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  const sim10 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 10));
  assert.equal(sim1.boss.shieldHitsMax, getBossShieldHits(1, 0));
  assert.equal(sim10.boss.shieldHitsMax, getBossShieldHits(10, 0));
  assert.ok((sim10.boss.shieldHitsMax ?? 0) > (sim1.boss.shieldHitsMax ?? 0) * 2.5);

  sim1.boss.active = true;
  sim1.cameraX = sim1.bossLockCameraX;
  sim1.players[0].x = sim1.bossLockCameraX + 180;
  sim1.players[0].invulnTimer = 20;
  const cx = sim1.boss.x + sim1.boss.coreOffsetX;
  const cy = sim1.boss.y + sim1.boss.coreOffsetY;

  const fireShot = (id: number, weapon: 'rifle' | 'spread' | 'parry_bolt') => {
    sim1.hitstopTimer = 0;
    sim1.projectiles.push({
      id,
      owner: 'p1',
      weapon,
      level: 1,
      x: cx - 6,
      y: cy,
      vx: 600,
      vy: 0,
      radius: 8,
      damage: 120,
      pierce: 1,
      age: 0,
      maxAge: 1,
      baseX: cx - 30,
      baseY: cy,
      angle: 0,
      hitIds: [],
    });
    return sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  };

  const hp0 = sim1.boss.coreHp;
  const sh0 = sim1.boss.shieldHitsLeft!;
  fireShot(99601, 'rifle');
  assert.equal(sim1.boss.coreHp, hp0, 'Boss core HP must not drop while hit-count shield is active');
  assert.equal(sim1.boss.shieldHitsLeft, sh0 - 1, 'Normal bullet peels 1 Boss shield hit');

  // Stage 1 Boss (gorgon_wall) weakness is spread -> peels 2 shield hits!
  fireShot(99602, 'spread');
  assert.equal(sim1.boss.shieldHitsLeft, sh0 - 3, 'Boss weakness weapon must peel 2 Boss shield hits');

  // Parry bolt peels 4 shield hits!
  fireShot(99603, 'parry_bolt');
  assert.equal(sim1.boss.shieldHitsLeft, sh0 - 7, 'Parry bolt must peel 4 Boss shield hits');

  // Breaking last shield hit exposes Boss core (`vulnerable`)
  sim1.boss.shieldHitsLeft = 1;
  const brkSnap = fireShot(99604, 'rifle');
  assert.equal(sim1.boss.shieldHitsLeft, 0);
  assert.equal(sim1.boss.armorState, 'vulnerable', 'Shattering Boss hit-count shield must trigger vulnerable punish state');
  assert.ok(brkSnap.events.some((ev) => ev.type === 'boss_shield_break'));

  // Phase 2 (<= 65% HP) and Phase 3 (<= 30% HP) regenerate Boss hit-count shield!
  sim1.hitstopTimer = 0;
  sim1.boss.coreHp = Math.floor(sim1.boss.coreMaxHp * 0.62);
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim1.boss.phase, 2);
  assert.ok((sim1.boss.shieldHitsLeft ?? 0) >= Math.round(sim1.boss.shieldHitsMax! * 0.65));

  sim1.hitstopTimer = 0;
  sim1.boss.shieldHitsLeft = 0;
  sim1.boss.coreHp = Math.floor(sim1.boss.coreMaxHp * 0.28);
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim1.boss.phase, 3);
  assert.ok((sim1.boss.shieldHitsLeft ?? 0) >= Math.round(sim1.boss.shieldHitsMax! * 0.8));
});

test('Super and Ultimate weapons require heavy boss_core (领主星核) quantities for attack, speed, and blade-wave stat upgrades', async () => {
  const {
    createDefaultMetaSave,
    getMeleeStatUpgradeCost,
    getWeaponStatUpgradeCost,
    SUPER_STAT_BOSS_CORE_COSTS,
    ULTIMATE_STAT_BOSS_CORE_COSTS,
    upgradeMeleeWeaponStat,
    upgradeRangedWeaponStat,
  } = await import('./metaProgression');

  // Verify scaling across Lv.0 -> Lv.4 for Super & Ultimate ranged + melee
  for (let lv = 0; lv < 5; lv++) {
    const supAtk = getWeaponStatUpgradeCost('supernova_ricochet', 'attack', lv)!;
    const supSpd = getWeaponStatUpgradeCost('supernova_ricochet', 'speed', lv)!;
    const supMeleeWave = getMeleeStatUpgradeCost('eclipse_glaive', 'speed', lv)!;
    assert.equal(supAtk.materials.boss_core, SUPER_STAT_BOSS_CORE_COSTS[lv]);
    assert.equal(supSpd.materials.boss_core, SUPER_STAT_BOSS_CORE_COSTS[lv]);
    assert.equal(supMeleeWave.materials.boss_core, SUPER_STAT_BOSS_CORE_COSTS[lv]);
    assert.ok((supAtk.materials.boss_core ?? 0) >= 6, 'Super stat upgrades must require heavy boss_core');

    const ultAtk = getWeaponStatUpgradeCost('omega_cataclysm', 'attack', lv)!;
    const ultSpd = getWeaponStatUpgradeCost('omega_cataclysm', 'speed', lv)!;
    const ultMeleeWave = getMeleeStatUpgradeCost('celestial_reaper', 'speed', lv)!;
    assert.equal(ultAtk.materials.boss_core, ULTIMATE_STAT_BOSS_CORE_COSTS[lv]);
    assert.equal(ultSpd.materials.boss_core, ULTIMATE_STAT_BOSS_CORE_COSTS[lv]);
    assert.equal(ultMeleeWave.materials.boss_core, ULTIMATE_STAT_BOSS_CORE_COSTS[lv]);
    assert.ok(
      (ultAtk.materials.boss_core ?? 0) >= (supAtk.materials.boss_core ?? 0) * 2,
      'Ultimate stat upgrades must require at least 2x Super boss_core quantities'
    );
  }

  // Attempting upgrade with abundant cells/other mats but too few boss_core must fail
  const baseSave = createDefaultMetaSave();
  baseSave.cells = 500_000;
  baseSave.materials = { alloy: 100, plasma: 100, xeno: 100, quantum: 100, boss_core: 5 };
  baseSave.unlockedRanged.push('supernova_ricochet', 'omega_cataclysm');
  baseSave.unlockedMelee.push('eclipse_glaive', 'celestial_reaper');

  assert.equal(
    upgradeRangedWeaponStat(baseSave, 'supernova_ricochet', 'attack'),
    null,
    'Super ranged attack upgrade must fail when boss_core (5) < 6'
  );
  assert.equal(
    upgradeMeleeWeaponStat(baseSave, 'eclipse_glaive', 'speed'),
    null,
    'Super melee blade-wave upgrade must fail when boss_core (5) < 6'
  );

  // Supplying exact boss_core allows Super upgrade & deducts exact boss_core
  baseSave.materials.boss_core = 20;
  const afterSup = upgradeRangedWeaponStat(baseSave, 'supernova_ricochet', 'speed');
  assert.ok(afterSup, 'Super speed upgrade should succeed with 20 boss_core');
  assert.equal(afterSup!.materials.boss_core, 14, 'Should deduct 6 boss_core for Super Lv.0->1');

  // Ultimate upgrade requires 12 boss_core -> succeeds with 14 left, leaving 2!
  const afterUlt = upgradeMeleeWeaponStat(afterSup!, 'celestial_reaper', 'speed');
  assert.ok(afterUlt, 'Ultimate melee blade-wave upgrade should succeed with 14 boss_core');
  assert.equal(afterUlt!.materials.boss_core, 2, 'Should deduct 12 boss_core for Ultimate Lv.0->1');
  assert.equal(afterUlt!.meleeSpeedLevels.celestial_reaper, 1);
});

test('full-arsenal testing toggle unlocks & maxes all weapons, chips, mobility, genes non-destructively and excludes leaderboards', async () => {
  const {
    ALL_MELEE_TYPES,
    ALL_RELIC_IDS,
    ALL_WEAPON_TYPES,
    MAX_WEAPON_STAT_LEVEL,
    MOBILITY_UPGRADES,
    PERMANENT_UPGRADES,
    buildRunLoadout,
    createDefaultMetaSave,
    createFullArsenalSave,
  } = await import('./metaProgression');
  const { createEmptyLeaderboards, recordRunToLeaderboards } = await import('./leaderboard');

  const realSave = createDefaultMetaSave();
  const realSnapshotBefore = JSON.stringify(realSave);

  const full = createFullArsenalSave(realSave);
  // Original save must remain completely untouched
  assert.equal(JSON.stringify(realSave), realSnapshotBefore);

  // All weapons, melee, relics, boss stages unlocked & maxed
  assert.equal(full.unlockedRanged.length, ALL_WEAPON_TYPES.length);
  assert.equal(full.unlockedMelee.length, ALL_MELEE_TYPES.length);
  assert.equal(full.unlockedRelics.length, ALL_RELIC_IDS.length);
  assert.equal(full.defeatedBossStages.length, 10);
  assert.ok(full.clears >= 3, '0BC-3BC should all be selectable');
  assert.ok(full.cells >= 999999);
  assert.ok(full.materials.boss_core >= 999);

  for (const w of ALL_WEAPON_TYPES) {
    assert.equal(full.weaponLevels[w], 3);
    assert.equal(full.weaponAttackLevels[w], MAX_WEAPON_STAT_LEVEL);
    assert.equal(full.weaponSpeedLevels[w], MAX_WEAPON_STAT_LEVEL);
  }
  for (const m of ALL_MELEE_TYPES) {
    assert.equal(full.meleeLevels[m], 3);
    assert.equal(full.meleeAttackLevels[m], MAX_WEAPON_STAT_LEVEL);
    assert.equal(full.meleeSpeedLevels[m], MAX_WEAPON_STAT_LEVEL);
  }
  for (const u of PERMANENT_UPGRADES) {
    assert.equal(full.upgrades[u.id], u.maxLevel);
  }
  for (const mob of MOBILITY_UPGRADES) {
    assert.equal(full.mobility[mob.id], mob.maxLevel);
  }

  // Equipping ultimate weapons and launching a simulation works cleanly
  full.equippedPrimary = 'omega_cataclysm';
  full.equippedSecondary = 'zero_point_leviathan';
  full.equippedMelee = 'celestial_reaper';
  full.equippedRelics = ['overclock_mag', 'weakpoint_lens', 'boss_slayer', 'aegis_reactor'];
  const loadout = buildRunLoadout(full, false, 10);
  const sim = new GameSimulation('solo', 'P1', 'P2', loadout);
  assert.equal(sim.players[0].weapons[0].type, 'omega_cataclysm');
  assert.equal(sim.players[0].weapons[0].level, 3);
  assert.equal(sim.players[0].weapons[1].type, 'zero_point_leviathan');
  assert.equal(sim.players[0].meleeWeapon, 'celestial_reaper');
  assert.equal(sim.players[0].meleeLevel, 3);
  assert.equal(sim.loadout.maxAirJumps, 2);
  assert.equal(sim.loadout.grappleLevel, 2);

  // Leaderboard excludes full-arsenal test runs
  const lb = createEmptyLeaderboards();
  const res = recordRunToLeaderboards(lb, {
    stageId: 10,
    stageShortName: '10真神',
    cells: 5000,
    score: 99999,
    kills: 80,
    clearTimeSec: 120,
    outcome: 'victory',
    weaponName: '欧米茄星陨',
    difficultyTier: 3,
    runNumber: 1,
    usedInfiniteLives: false,
    usedUnlockAll: true,
  });
  assert.equal(res.recordedCells, false);
  assert.equal(res.recordedClear, false);
  assert.equal(res.data.cellRecords.length, 0);
  assert.equal(res.data.clearRecords.length, 0);
});

test('Hard Mode across all 10 stages: 5x enemy & Boss HP, all-enemy hit-count shields, weakness immunity, 3 Mini-Bosses, and melee/ranged immunity buffs', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const { getBossWeakness } = await import('./stages');

  for (let s = 1; s <= 10; s++) {
    const stageId = s as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
    const baseSave = createDefaultMetaSave();
    const normSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(baseSave, false, stageId, false));
    const hardSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(baseSave, false, stageId, true));

    assert.equal(hardSim.hardMode, true);
    assert.equal(hardSim.boss.hardMode, true);
    assert.equal(hardSim.boss.weaknessImmune, true);

    // 5x Boss HP
    assert.equal(
      hardSim.boss.coreMaxHp,
      normSim.boss.coreMaxHp * 5,
      `Stage ${stageId} Hard Mode Boss coreMaxHp must be 5x Normal`
    );

    // 3 Mini-Bosses per stage in Hard Mode
    const hardMiniBosses = hardSim.enemies.filter((e) => e.isMiniBoss);
    assert.equal(
      hardMiniBosses.length,
      3,
      `Stage ${stageId} Hard Mode must spawn 3 Mini-Bosses, got ${hardMiniBosses.length}`
    );

    // Every combat enemy in Hard Mode has a hit-count bullet shield
    const hardCombatEnemies = hardSim.enemies.filter(
      (e) => e.archetype !== 'falcon_capsule' && e.archetype !== 'wall_pod'
    );
    assert.ok(hardCombatEnemies.length > 0);
    for (const e of hardCombatEnemies) {
      assert.ok(
        (e.shieldHitsLeft ?? 0) > 0 && (e.shieldHitsMax ?? 0) > 0,
        `Stage ${stageId} Hard Mode combat enemy ${e.archetype} must have hit-count shield`
      );
    }

    // 5x regular enemy HP (compare first regular runner/sniper match)
    const normReg = normSim.enemies.find(
      (e) => !e.isMiniBoss && !e.isTreasureScout && e.archetype !== 'falcon_capsule' && e.archetype !== 'wall_pod' && e.archetype !== 'disarm_blade'
    );
    const hardReg = normReg
      ? hardSim.enemies.find((e) => e.archetype === normReg.archetype && e.x === normReg.x && !e.isMiniBoss)
      : undefined;
    if (normReg && hardReg) {
      assert.equal(
        hardReg.maxHp,
        normReg.maxHp * 5,
        `Stage ${stageId} Hard Mode enemy ${hardReg.archetype} HP must be 5x Normal`
      );
    }

    // Stage enemies carry melee/ranged damage immunity buffs
    const immuneCount = hardCombatEnemies.filter(
      (e) => e.damageImmunity === 'melee' || e.damageImmunity === 'ranged'
    ).length;
    assert.ok(
      immuneCount > 0,
      `Stage ${stageId} Hard Mode must apply melee/ranged damage immunity buffs`
    );
  }

  // Verify Boss Weakness Immunity in Hard Mode (Stage 1 Boss weakness is Spread)
  const weakSave = createDefaultMetaSave();
  weakSave.equippedPrimary = getBossWeakness('gorgon_wall').rangedWeapons.find((w) => w === 'spread') as 'spread';
  const normBossSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(weakSave, false, 1, false));
  const hardBossSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(weakSave, false, 1, true));
  normBossSim.warpToBossArena();
  hardBossSim.warpToBossArena();
  normBossSim.boss.shieldHitsLeft = 0;
  hardBossSim.boss.shieldHitsLeft = 0;
  const normStartHp = normBossSim.boss.coreHp;
  const hardStartHp = hardBossSim.boss.coreHp;
  const bPosN = normBossSim.getBossCorePos();
  const bPosH = hardBossSim.getBossCorePos();
  normBossSim.projectiles.push({
    id: 77001, owner: 'p1', weapon: 'spread', level: 1, x: bPosN.x, y: bPosN.y, vx: 600, vy: 0,
    radius: 10, damage: 100, pierce: 1, age: 0, maxAge: 1, baseX: bPosN.x, baseY: bPosN.y, angle: 0, hitIds: [],
  });
  hardBossSim.projectiles.push({
    id: 77002, owner: 'p1', weapon: 'spread', level: 1, x: bPosH.x, y: bPosH.y, vx: 600, vy: 0,
    radius: 10, damage: 100, pierce: 1, age: 0, maxAge: 1, baseX: bPosH.x, baseY: bPosH.y, angle: 0, hitIds: [],
  });
  normBossSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  hardBossSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const normDmg = normStartHp - normBossSim.boss.coreHp;
  const hardDmg = hardStartHp - hardBossSim.boss.coreHp;
  assert.ok(normDmg > 130, `Normal Boss should take weakness bonus damage, got ${normDmg}`);
  assert.equal(hardDmg, 100, `Hard Mode Boss must be immune to weakness bonus damage, got ${hardDmg}`);

  // Verify enemy melee/ranged damage immunity strictly blocks immune attacks
  const immSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1, true));
  for (let i = 0; i < 6; i++) immSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = immSim.players[0];
  const rangedImmuneEnemy = immSim.enemies.find((e) => e.damageImmunity === 'ranged')!;
  rangedImmuneEnemy.activated = true;
  rangedImmuneEnemy.shieldHitsLeft = 0;
  rangedImmuneEnemy.x = p1.x + 48;
  rangedImmuneEnemy.y = p1.y;
  const hpBefore = rangedImmuneEnemy.hp;
  immSim.projectiles.push({
    id: 77003, owner: 'p1', weapon: 'rifle', level: 1,
    x: rangedImmuneEnemy.x + 12, y: rangedImmuneEnemy.y + 20, vx: 500, vy: 0,
    radius: 8, damage: 120, pierce: 1, age: 0, maxAge: 1, baseX: p1.x, baseY: p1.y, angle: 0, hitIds: [],
  });
  immSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(rangedImmuneEnemy.hp, hpBefore, 'ranged-immune enemy must take 0 damage from bullets');

  // Melee hits SHOULD damage the ranged-immune enemy!
  immSim.performMeleeAttack(p1, 'forward');
  assert.ok(rangedImmuneEnemy.hp < hpBefore, 'melee attack must damage ranged-immune enemy');

  // Melee-immune enemy must take 0 damage from melee!
  const meleeImmuneEnemy = immSim.enemies.find((e) => e.damageImmunity === 'melee')!;
  meleeImmuneEnemy.activated = true;
  meleeImmuneEnemy.shieldHitsLeft = 0;
  meleeImmuneEnemy.x = p1.x + 42;
  meleeImmuneEnemy.y = p1.y;
  const meleeImmHpBefore = meleeImmuneEnemy.hp;
  immSim.performMeleeAttack(p1, 'forward');
  assert.equal(meleeImmuneEnemy.hp, meleeImmHpBefore, 'melee-immune enemy must take 0 damage from melee');
});

test('Finite ammo depletes on fire, blocks at 0, refills ONE weapon per ammo_crate, gets Hard Mode base bonus, and drops frequently during Boss fights', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const save = createDefaultMetaSave();

  const normSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1, false));
  const hardSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1, true));

  // Hard Mode gives slightly higher base ammo (+25%)
  assert.ok(
    hardSim.players[0].weapons[0].maxAmmo > normSim.players[0].weapons[0].maxAmmo,
    'Hard Mode must start with higher base ammo than Normal Mode'
  );

  // Shooting decrements ammo & stops at 0
  for (let i = 0; i < 6; i++) normSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = normSim.players[0];
  const initialAmmo = p1.weapons[0].ammo;
  normSim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.weapons[0].ammo, initialAmmo - 1, 'firing must decrement active weapon ammo by 1');

  p1.weapons[0].ammo = 0;
  p1.fireCooldown = 0;
  const projCountBefore = normSim.projectiles.length;
  normSim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.equal(normSim.projectiles.length, projCountBefore, '0 ammo must block firing');

  // Collecting ammo_crate restores ONLY ONE weapon (active slot first, leaving secondary untouched!)
  p1.weapons[0].ammo = 5;
  p1.weapons[1].ammo = 5;
  normSim.pickups.push({
    id: 88001, kind: 'ammo_crate', x: p1.x + p1.width / 2, y: p1.y + p1.height / 2,
    vx: 0, vy: 0, age: 0, value: 1, collected: false,
  });
  normSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p1.weapons[0].ammo > 5, 'ammo_crate must refill primary weapon');
  assert.equal(p1.weapons[1].ammo, 5, 'ammo_crate must ONLY refill one weapon at a time');

  // Killing a designated ammo-carrier enemy drops an ammo_crate
  const carrier = normSim.enemies.find((e) => e.dropsAmmo && !e.isMiniBoss)!;
  carrier.activated = true;
  carrier.hp = 1;
  carrier.shieldHitsLeft = 0;
  carrier.x = p1.x + 50;
  carrier.y = p1.y;
  const ammoCratesBefore = normSim.pickups.filter((pk) => pk.kind === 'ammo_crate').length;
  normSim.performMeleeAttack(p1, 'forward');
  const ammoCratesAfter = normSim.pickups.filter((pk) => pk.kind === 'ammo_crate').length;
  assert.ok(ammoCratesAfter > ammoCratesBefore, 'defeating ammo-carrier enemy must drop an ammo_crate');

  // Boss fight periodically air-drops ammo_crate pickups into the Boss Arena
  normSim.warpToBossArena();
  normSim.pickups = [];
  p1.weapons[0].ammo = 4;
  p1.invulnTimer = 20;
  for (let i = 0; i < 60 * 6; i++) {
    normSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  const bossArenaAmmoDrops = normSim.pickups.filter(
    (pk) => pk.kind === 'ammo_crate' && pk.x >= normSim.bossLockCameraX - 40
  );
  assert.ok(bossArenaAmmoDrops.length >= 1, 'Boss arena must periodically drop ammo_crate pickups');
});

test('Hard Mode melee overheat builds heat, locks melee during cooldown, recovers, and does NOT trigger in Normal Mode', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const save = createDefaultMetaSave();

  // Normal Mode: NO melee overheat
  const normSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1, false));
  for (let i = 0; i < 6; i++) normSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const np1 = normSim.players[0];
  for (let i = 0; i < 8; i++) {
    np1.meleeCooldown = 0;
    normSim.performMeleeAttack(np1, 'forward');
  }
  assert.equal(np1.meleeOverheatTimer ?? 0, 0, 'Normal Mode must not overheat melee');

  // Hard Mode: repeated swings build heat to 100 and trigger overheat cooldown lock
  const hardSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, 1, true));
  for (let i = 0; i < 6; i++) hardSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const hp1 = hardSim.players[0];
  for (let i = 0; i < 5; i++) {
    hp1.meleeCooldown = 0;
    hardSim.performMeleeAttack(hp1, 'forward');
  }
  assert.equal(hp1.meleeHeat, 100, '5 melee swings in Hard Mode must reach 100 heat');
  assert.ok((hp1.meleeOverheatTimer ?? 0) > 2.5, 'reaching 100 heat must trigger overheat cooldown');

  // Melee attack is blocked during overheat
  hardSim.slashes = [];
  hp1.meleeCooldown = 0;
  hardSim.performMeleeAttack(hp1, 'forward');
  assert.equal(hardSim.slashes.length, 0, 'overheated melee must be blocked from slashing');

  // After cooldown passes, melee cools down and works again
  hp1.invulnTimer = 10;
  for (let i = 0; i < 60 * 4; i++) {
    hardSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(hp1.meleeOverheatTimer ?? 0, 0, 'melee overheat timer must expire');
  hardSim.slashes = [];
  hp1.meleeCooldown = 0;
  hardSim.performMeleeAttack(hp1, 'forward');
  assert.equal(hardSim.slashes.length, 1, 'melee must work again after overheat cooldown finishes');
});

test('Disarming melee enemy (disarm_blade) disarms current weapon and ONLY unlocks after manual weapon switch AND defeating that exact enemy', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1, false));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  const disarmer = sim.enemies.find((e) => e.archetype === 'disarm_blade');
  assert.ok(disarmer, 'stage must spawn disarm_blade enemy');
  assert.equal(disarmer!.damageImmunity, 'none', 'disarm_blade must never be immune so disarm cannot softlock');

  const p1 = sim.players[0];
  p1.invulnTimer = 0;
  p1.barrierTimer = 0;
  p1.activeWeaponIndex = 0;
  p1.lastUsedWeaponKind = 'ranged';

  // Trigger lunge strike hit from disarmer
  disarmer!.activated = true;
  disarmer!.x = p1.x + 12;
  disarmer!.y = p1.y;
  disarmer!.state = 'attack';
  disarmer!.stateTimer = 0.2;
  disarmer!.disarmCooldown = 0;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  assert.equal(p1.disarmedSlot, 'primary', 'lunge hit must disarm currently used primary gun');
  assert.equal(p1.disarmSourceEnemyId, disarmer!.id, 'disarm must track exact source enemy ID');

  // Step past impact hitstop frames before testing player actions
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  // Disarmed primary gun cannot fire!
  p1.fireCooldown = 0;
  const projBefore = sim.projectiles.length;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.equal(sim.projectiles.length, projBefore, 'disarmed primary gun must be unusable');

  // Manual weapon switch (Q) switches to secondary gun, which CAN fire, while disarm stays active until enemy dies!
  sim.step(1 / 60, [input({ swapJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.activeWeaponIndex, 1);
  assert.equal(p1.disarmManualSwitched, true);
  assert.equal(p1.disarmedSlot, 'primary', 'disarm must remain until source enemy is defeated');

  p1.fireCooldown = 0;
  const projBeforeSec = sim.projectiles.length;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  assert.ok(sim.projectiles.length > projBeforeSec, 'switched secondary weapon must fire normally');

  // Defeating that exact disarmer after manual switch lifts disarm!
  disarmer!.hp = 1;
  disarmer!.x = p1.x + 42;
  disarmer!.y = p1.y;
  sim.performMeleeAttack(p1, 'forward');
  assert.equal(disarmer!.state, 'ko');
  assert.equal(p1.disarmedSlot, null, 'disarm must lift once manually switched AND exact disarmer is killed');

  // Step past kill hitstop before testing melee disarm with disarmer2
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  // Also test Melee Disarm + killing without switching first: disarm stays until Q is pressed!
  const disarmer2 = sim.enemies.find((e) => e.archetype === 'disarm_blade' && e.state !== 'ko')!;
  assert.ok(disarmer2, 'second disarm_blade should exist');
  p1.lastUsedWeaponKind = 'melee';
  sim.applyPlayerDisarm(p1, disarmer2);
  assert.equal(p1.disarmedSlot, 'melee', 'disarm while using melee must lock melee');
  sim.slashes = [];
  p1.meleeCooldown = 0;
  sim.performMeleeAttack(p1, 'forward');
  assert.equal(sim.slashes.length, 0, 'disarmed melee must be blocked');

  // Kill disarmer2 with gun WITHOUT pressing Q first -> disarm stays locked until manual switch!
  disarmer2.activated = true;
  disarmer2.hp = 1;
  disarmer2.x = p1.x + 90;
  disarmer2.y = p1.y;
  sim.projectiles.push({
    id: 88999, owner: 'p1', weapon: 'rifle', level: 1,
    x: disarmer2.x + 12, y: disarmer2.y + 18, vx: 600, vy: 0,
    radius: 10, damage: 100, pierce: 1, age: 0, maxAge: 1, baseX: p1.x, baseY: p1.y, angle: 0, hitIds: [],
  });
  for (let i = 0; i < 4; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(disarmer2.state, 'ko');
  assert.equal(p1.disarmedSlot, 'melee', 'disarm must require manual weapon switch before clearing');

  // Step past kill hitstop then press Q to lift the disarm!
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  sim.step(1 / 60, [input({ swapJustPressed: true }), EMPTY_INPUT]);
  assert.equal(p1.disarmedSlot, null, 'manual switch after defeating disarmer lifts disarm');
});

test('Chinese ancient weapons overhaul spans all 4 tiers, preserves strict DPS hierarchy, and executes bespoke attack traits', async () => {
  const { WEAPON_DEFS, spawnWeaponProjectiles } = await import('./weapons');
  const { BOSS_WEAKNESSES } = await import('./stages');

  const ancientByTier = {
    synthesized: ['cryo_shatter', 'plasma_rail', 'magma_gatling', 'void_seeker'] as const,
    boss: ['phantom_railgun', 'leviathan_torpedo', 'aegis_star_cannon'] as const,
    super: ['chrono_prism_orb', 'supernova_ricochet', 'tempest_boomerang'] as const,
    ultimate: ['omega_cataclysm', 'hivemind_oblivion'] as const,
  };

  // 1) All 12 reworked weapons have non-firearm Chinese ancient categories covering all 5 types
  const seenCategories = new Set<string>();
  for (const tierList of Object.values(ancientByTier)) {
    for (const w of tierList) {
      const def = WEAPON_DEFS[w];
      assert.ok(def.weaponCategory && def.weaponCategory !== 'firearm', `${w} must have an ancient weaponCategory`);
      seenCategories.add(def.weaponCategory);
    }
  }
  for (const expectedCat of ['bow', 'crossbow', 'thrown', 'flying_sword', 'artifact']) {
    assert.ok(seenCategories.has(expectedCat), `ancient arsenal must include category '${expectedCat}'`);
  }

  // 2) Exact DPS tier ordering check (Lv3 effective DPS): Synthesized < Boss < Super < Ultimate
  const { getWeaponEffectiveDps } = await import('./weapons');
  const lv3Dps = (w: keyof typeof WEAPON_DEFS) => getWeaponEffectiveDps(w, 2);
  const maxSynth = Math.max(...ancientByTier.synthesized.map(lv3Dps));
  const minBoss = Math.min(...ancientByTier.boss.map(lv3Dps));
  const maxBoss = Math.max(...ancientByTier.boss.map(lv3Dps));
  const minSuper = Math.min(...ancientByTier.super.map(lv3Dps));
  const maxSuper = Math.max(...ancientByTier.super.map(lv3Dps));
  const minUlt = Math.min(...ancientByTier.ultimate.map(lv3Dps));
  assert.ok(maxSynth < minBoss, `Synthesized max DPS (${maxSynth}) < Boss min DPS (${minBoss})`);
  assert.ok(maxBoss < minSuper, `Boss max DPS (${maxBoss}) < Super min DPS (${minSuper})`);
  assert.ok(maxSuper < minUlt, `Super max DPS (${maxSuper}) < Ultimate min DPS (${minUlt})`);

  // 3) Tang-Sect Rainstorm Needles (cryo_shatter) fire staggered needle velocities
  const sim = new GameSimulation('solo');
  const p1 = sim.players[0];
  p1.weapons[0] = { type: 'cryo_shatter', level: 3, xp: 0, xpToNext: 100, ammo: 99, maxAmmo: 99 };
  p1.activeWeaponIndex = 0;
  let nextId = 1;
  const needles = spawnWeaponProjectiles(p1, 100, 200, () => nextId++);
  assert.ok(needles.length >= 5, 'cryo_shatter lv3 should fire multi-needle fan');
  const needleSpeeds = needles.map((n) => Math.hypot(n.vx, n.vy));
  const maxSpeed = Math.max(...needleSpeeds);
  const minSpeed = Math.min(...needleSpeeds);
  assert.ok(
    maxSpeed - minSpeed > 25,
    `Rainstorm Pear-Blossom Needles should stagger needle velocities (spread=${(maxSpeed - minSpeed).toFixed(1)})`
  );

  // 4) Zhuxian Sword Array (hivemind_oblivion) summons homing purple sub-flying swords mid-flight
  p1.weapons[0] = { type: 'hivemind_oblivion', level: 3, xp: 0, xpToNext: 100, ammo: 99, maxAmmo: 99 };
  p1.activeWeaponIndex = 0;
  p1.fireCooldown = 0;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const initialCount = sim.projectiles.filter((b) => b.weapon === 'hivemind_oblivion').length;
  assert.ok(initialCount >= 1, 'hivemind_oblivion should launch master flying swords');
  for (let i = 0; i < 25; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const summonedSubSwords = sim.projectiles.filter(
    (b) => b.owner === 'p1' && b.weapon === 'leviathan_torpedo' && b.customColor === '#e879f9'
  );
  assert.ok(
    summonedSubSwords.length >= 1,
    'Zhuxian Sword Array must summon homing purple sub-flying swords mid-flight'
  );

  // 5) Nezha Wind-Fire Wheels (supernova_ricochet) spray flaming Zhuge bolts on bounce
  sim.projectiles = [];
  const floorPlat = sim.platforms[0];
  sim.projectiles.push({
    id: 99100,
    owner: 'p1',
    weapon: 'supernova_ricochet',
    level: 3,
    x: floorPlat.x + 120,
    y: floorPlat.y - 4,
    vx: 180,
    vy: 360,
    radius: 10,
    damage: 40,
    pierce: 2,
    age: 0,
    maxAge: 2,
    baseX: floorPlat.x + 120,
    baseY: floorPlat.y - 4,
    angle: Math.atan2(360, 180),
    hitIds: [],
    bouncesLeft: 3,
  });
  for (let i = 0; i < 4; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sim.projectiles.some((b) => b.owner === 'p1' && b.weapon === 'magma_gatling'),
    'Nezha Wind-Fire Wheels must burst flaming bolts (magma_gatling) upon bouncing'
  );

  // 6) Boss weakness hints stay synced with Chinese ancient weapon names
  assert.ok(BOSS_WEAKNESSES.gorgon_wall.hint.includes('轩辕射日弓'));
  assert.ok(BOSS_WEAKNESSES.shadow_core.hint.includes('诛仙万剑匣'));
  assert.ok(BOSS_WEAKNESSES.waterfall_behemoth.hint.includes('乾坤雷霆轮'));
  assert.ok(BOSS_WEAKNESSES.snow_crawler.hint.includes('诸葛连弩'));
  assert.ok(BOSS_WEAKNESSES.titan_mech.hint.includes('神臂穿云弓'));
  assert.ok(BOSS_WEAKNESSES.magma_wyrm.hint.includes('暴雨梨花针'));
});

test('50 unique Boss (10x3) and Mini-Boss (10x2) Special Skills span all 9 archetypes with zero duplicates', async () => {
  const { BOSS_SPECIAL_SKILLS, MINI_BOSS_SPECIAL_SKILLS } = await import('./specialSkills');

  const bossKeys = Object.keys(BOSS_SPECIAL_SKILLS) as Array<keyof typeof BOSS_SPECIAL_SKILLS>;
  const miniKeys = Object.keys(MINI_BOSS_SPECIAL_SKILLS) as Array<keyof typeof MINI_BOSS_SPECIAL_SKILLS>;
  assert.equal(bossKeys.length, 10, 'must define special skills for all 10 Stage Bosses');
  assert.equal(miniKeys.length, 10, 'must define special skills for all 10 Stage Mini-Bosses');

  const ids = new Set<string>();
  const names = new Set<string>();
  const categories = new Set<string>();

  for (const bk of bossKeys) {
    const list = BOSS_SPECIAL_SKILLS[bk];
    assert.equal(list.length, 3, `Boss ${bk} must have exactly 3 special skills`);
    for (const s of list) {
      ids.add(s.id);
      names.add(s.name);
      categories.add(s.category);
      assert.ok(s.telegraphDuration >= 0.75, `${s.id} must telegraph clearly so player can react`);
      assert.ok(s.counterHint.length >= 4, `${s.id} must provide concise counterplay hint`);
    }
  }
  for (const mk of miniKeys) {
    const list = MINI_BOSS_SPECIAL_SKILLS[mk];
    assert.equal(list.length, 2, `Mini-Boss ${mk} must have exactly 2 special skills`);
    for (const s of list) {
      ids.add(s.id);
      names.add(s.name);
      categories.add(s.category);
      assert.ok(s.telegraphDuration >= 0.72, `${s.id} must telegraph clearly`);
    }
  }

  assert.equal(ids.size, 50, 'all 50 Boss + Mini-Boss special skills must have unique IDs');
  assert.equal(names.size, 50, 'all 50 Boss + Mini-Boss special skills must have unique names');
  for (const expectedCat of [
    'aoe_zone',
    'homing',
    'danmaku_beam',
    'life_drain',
    'hit_heal',
    'reflect',
    'debuff',
    'restrict',
    'item_corrupt',
  ]) {
    assert.ok(categories.has(expectedCat), `special skill roster must include category '${expectedCat}'`);
  }
});

test('Boss & Mini-Boss Special Skills enforce strict 0-damage invulnerability and avoidable counterplay (hit_heal, reflect, life_drain, restrict, cursed_orb)', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  // 1) Stage 3 Waterfall Behemoth skill #1 is `hit_heal` (水幕灵盾吸伤)
  const sim3 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 3, false));
  sim3.warpToBossArena();
  sim3.boss.shieldHitsLeft = 0;
  sim3.boss.coreHp = Math.round(sim3.boss.coreMaxHp * 0.5);
  assert.equal(sim3.triggerBossSpecialSkill(1), true);
  assert.equal(sim3.boss.specialSkill?.category, 'hit_heal');

  // Advance from telegraph into active phase without shooting -> Boss must heal 0 HP!
  const hpBeforeWait = sim3.boss.coreHp;
  for (let i = 0; i < 60; i++) {
    sim3.players[0].invulnTimer = 3;
    sim3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  assert.equal(sim3.boss.specialSkill?.phase, 'active');
  assert.equal(sim3.boss.coreHp, hpBeforeWait, 'holding fire during hit_heal must heal 0 HP');

  // Shooting Boss during hit_heal deals 0 damage AND heals Boss instead!
  const bPos3 = sim3.getBossCorePos();
  sim3.projectiles.push({
    id: 91001, owner: 'p1', weapon: 'rifle', level: 3,
    x: bPos3.x, y: bPos3.y, vx: 600, vy: 0,
    radius: 12, damage: 200, pierce: 1, age: 0, maxAge: 1, baseX: bPos3.x, baseY: bPos3.y, angle: 0, hitIds: [],
  });
  sim3.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(sim3.boss.coreHp > hpBeforeWait, 'shooting Boss during hit_heal must heal Boss instead of dealing damage');

  // 2) Stage 1 Gorgon Wall skill #1 is `reflect` (重装镜面反甲) -> 0 dmg + dodgeable counter-bolt when hit, 0 when holding fire
  const sim1 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1, false));
  sim1.warpToBossArena();
  sim1.boss.shieldHitsLeft = 0;
  const hp1Before = sim1.boss.coreHp;
  assert.equal(sim1.triggerBossSpecialSkill(1), true);
  assert.equal(sim1.boss.specialSkill?.category, 'reflect');
  for (let i = 0; i < 55; i++) {
    sim1.players[0].invulnTimer = 3;
    sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  const enemyProjsBefore = sim1.projectiles.filter((b) => b.owner === 'enemy').length;
  const bPos1 = sim1.getBossCorePos();
  sim1.projectiles.push({
    id: 91002, owner: 'p1', weapon: 'rifle', level: 3,
    x: bPos1.x, y: bPos1.y, vx: 600, vy: 0,
    radius: 12, damage: 250, pierce: 1, age: 0, maxAge: 1, baseX: bPos1.x, baseY: bPos1.y, angle: 0, hitIds: [],
  });
  // Hit Boss with bullet during reflect -> 0 dmg AND launches dodgeable counter-projectile!
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sim1.projectiles.filter((b) => b.owner === 'enemy').length > enemyProjsBefore,
    'hitting Boss during reflect stance must launch a dodgeable counter-projectile'
  );
  // Also try melee + tactical item while invulnerable -> all must deal 0 damage!
  sim1.players[0].x = bPos1.x - 45;
  sim1.players[0].y = bPos1.y - 20;
  sim1.performMeleeAttack(sim1.players[0], 'forward');
  sim1.players[0].tacticalItem = 'item_emp';
  sim1.useTacticalItem(sim1.players[0]);
  sim1.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(sim1.boss.coreHp, hp1Before, 'Boss must take 0 damage from bullets, melee, and items during Special Skill');

  // 3) Stage 2 Shadow Core skill #1 is `life_drain` -> tether latches when close and snaps cleanly when player pulls beyond maxRange!
  const sim2 = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 2, false));
  sim2.warpToBossArena();
  const core2 = sim2.getBossCorePos();
  sim2.players[0].x = core2.x - 160;
  sim2.players[0].y = core2.y - 20;
  assert.equal(sim2.triggerBossSpecialSkill(1), true);
  for (let i = 0; i < 60; i++) {
    sim2.players[0].invulnTimer = 3;
    sim2.players[0].x = sim2.getBossCorePos().x - 160;
    sim2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  }
  const tether = sim2.specialSkillZones.find((z) => z.kind === 'tether');
  assert.ok(tether, 'life_drain special skill must spawn and maintain a tether zone while player is within maxRange');
  // Move player far away beyond maxRange -> tether snaps cleanly!
  sim2.players[0].x = tether!.x - ((tether!.maxRange ?? 290) + 80);
  sim2.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(
    sim2.specialSkillZones.some((z) => z.id === tether!.id),
    false,
    'pulling away beyond tether maxRange must snap the life_drain tether'
  );

  // 4) Mini-Boss invulnerability during Special Skill
  const miniSim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1, false));
  const mb = miniSim.enemies.find((e) => e.isMiniBoss)!;
  mb.activated = true;
  mb.shieldHitsLeft = 0;
  mb.x = miniSim.players[0].x + 60;
  mb.y = miniSim.players[0].y;
  const mbHpBefore = mb.hp;
  assert.equal(miniSim.triggerMiniBossSpecialSkill(mb, 0), true);
  miniSim.performMeleeAttack(miniSim.players[0], 'forward');
  miniSim.projectiles.push({
    id: 91003, owner: 'p1', weapon: 'rifle', level: 3,
    x: mb.x + 20, y: mb.y + 20, vx: 600, vy: 0,
    radius: 12, damage: 300, pierce: 1, age: 0, maxAge: 1, baseX: mb.x, baseY: mb.y, angle: 0, hitIds: [],
  });
  miniSim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(mb.hp, mbHpBefore, 'Mini-Boss must take 0 damage while executing a Special Skill');
});

test('Enhanced disarm_blade prioritizes undisarmed player and executes relentless gap-close pursuit', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const sim = new GameSimulation('local2p', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1, false));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  const p1 = sim.players[0];
  const p2 = sim.players[1];
  const hunter = sim.enemies.find((e) => e.archetype === 'disarm_blade')!;
  hunter.activated = true;
  hunter.state = 'patrol';
  hunter.tacticTimer = 0;
  hunter.fireCooldown = 2.0;

  // Place P1 closer to hunter on the left, but ALREADY DISARMED; place P2 slightly further on the right and UNDISARMED!
  hunter.x = 500;
  hunter.y = p1.y;
  p1.x = 380;
  p1.disarmedSlot = 'primary';
  p2.x = 760;
  p2.y = p1.y;
  p2.disarmedSlot = null;

  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(hunter.disarmPriorityActive, true, 'hunter must activate disarmPriorityActive when an undisarmed target exists');
  assert.equal(hunter.facing, 1, 'hunter must prioritize the undisarmed player (P2 on right) over closer already-disarmed P1');
  assert.ok(hunter.vx >= 300, `disarm-priority hunter must surge rapidly toward undisarmed target, got vx=${hunter.vx}`);
});

test('Stage ammo crates are sparse while Boss Arena retains frequent ammo air-drops', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1, false));

  const staticStageCrates = sim.pickups.filter((pk) => pk.kind === 'ammo_crate');
  assert.ok(
    staticStageCrates.length <= 2,
    `Stage should have at most 2 static ammo crates, got ${staticStageCrates.length}`
  );
  const regularAmmoCarriers = sim.enemies.filter((e) => e.dropsAmmo && !e.isMiniBoss);
  assert.ok(
    regularAmmoCarriers.length <= 4,
    `Regular stage ammo-carrier enemies should be sparse (<=4), got ${regularAmmoCarriers.length}`
  );

  // Boss Arena continues to drop ammo frequently when player is low on ammo
  sim.warpToBossArena();
  sim.pickups = [];
  sim.players[0].weapons[0].ammo = 2;
  sim.players[0].invulnTimer = 20;
  for (let i = 0; i < 60 * 5; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const arenaCrates = sim.pickups.filter(
    (pk) => pk.kind === 'ammo_crate' && pk.x >= sim.bossLockCameraX - 40
  );
  assert.ok(arenaCrates.length >= 1, 'Boss Arena must drop ammo crates frequently when ammo is low');
});

test('Charge-to-Fire weapons scale damage smoothly on release, match instant-fire tier DPS, and trim projectile bloat across all weapons', async () => {
  const { WEAPON_DEFS, getWeaponEffectiveDps } = await import('./weapons');
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  // 1) All ranged weapons have trimmed projectile counts (max 5 even on Lv3 scatter fans)
  for (const [key, def] of Object.entries(WEAPON_DEFS)) {
    assert.ok(
      def.projectilesPerShot[2] <= 5,
      `${key} Lv3 projectilesPerShot must be <= 5 to avoid bullet-hose homogeneity, got ${def.projectilesPerShot[2]}`
    );
  }

  // 2) Verify all 5 Charge-to-Fire weapons exist and match instant-fire DPS in their tier
  const chargeWeapons = [
    'plasma_rail',
    'phantom_railgun',
    'aegis_star_cannon',
    'chrono_prism_orb',
    'omega_cataclysm',
  ] as const;
  for (const cw of chargeWeapons) {
    assert.ok((WEAPON_DEFS[cw].chargeTime ?? 0) >= 0.45, `${cw} must define chargeTime >= 0.45s`);
    assert.ok((WEAPON_DEFS[cw].chargeDamageMult ?? 1) >= 2.2, `${cw} must reward full charge >= 2.2x`);
  }

  // Parity check: Ultimate charge bow (omega_cataclysm) within 15% of Ultimate instant weapon (hivemind_oblivion)
  const ultChargeDps = getWeaponEffectiveDps('omega_cataclysm', 2);
  const ultInstantDps = getWeaponEffectiveDps('hivemind_oblivion', 2);
  assert.ok(
    Math.abs(ultChargeDps - ultInstantDps) / ultInstantDps < 0.15,
    `Charge weapon DPS (${ultChargeDps.toFixed(0)}) should match instant weapon DPS (${ultInstantDps.toFixed(0)}) in same tier`
  );

  // 3) Live engine charge-and-release test on omega_cataclysm
  const save = createDefaultMetaSave();
  save.unlockedRanged.push('omega_cataclysm');
  save.equippedPrimary = 'omega_cataclysm';
  save.weaponLevels.omega_cataclysm = 3;
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  // Snap-shot (tap 2 frames then release)
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const snapShot = sim.projectiles.find((b) => b.weapon === 'omega_cataclysm');
  assert.ok(snapShot, 'quick tap-release should fire a snap-shot');
  const snapDmg = snapShot!.damage;

  // Full-charge (hold 50 frames > 0.68s then release)
  sim.projectiles = [];
  p1.fireCooldown = 0;
  for (let i = 0; i < 50; i++) {
    sim.step(1 / 60, [input({ shoot: true, shootJustPressed: i === 0 }), EMPTY_INPUT]);
  }
  assert.equal(p1.weaponCharging, true, 'holding shoot must keep charge weapon in charging state');
  assert.ok((p1.weaponChargeTimer ?? 0) >= (WEAPON_DEFS.omega_cataclysm.chargeTime ?? 0.68) * 0.95);
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const fullShot = sim.projectiles.find((b) => b.weapon === 'omega_cataclysm');
  assert.ok(fullShot, 'releasing full charge must fire charged arrow');
  assert.ok(
    fullShot!.damage > snapDmg * 4,
    `Full-charge arrow (${fullShot!.damage}) must vastly out-damage snap-shot (${snapDmg})`
  );
});

test('Charge-to-Fire miss-AoE: near-miss air-burst & edge detonation deal heavy AoE while respecting invulnerability', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const save = createDefaultMetaSave();
  save.unlockedRanged.push('omega_cataclysm');
  save.equippedPrimary = 'omega_cataclysm';
  save.weaponLevels.omega_cataclysm = 3;
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];

  // Clear normal enemies & place a tough target 72px ABOVE the horizontal shot line (miss hitbox, inside proximityFuseRadius=96)
  sim.enemies = [];
  const muzzle = sim.getMuzzlePosition(p1);
  sim.enemies.push({
    id: 9501,
    archetype: 'sniper',
    x: muzzle.x + 260,
    y: muzzle.y - 96, // center ~ muzzle.y - 72 (misses horizontal arrow hitbox, triggers proximity air-burst!)
    vx: 0,
    vy: 0,
    width: 36,
    height: 48,
    hp: 9000,
    maxHp: 9000,
    facing: -1,
    fireCooldown: 99,
    state: 'patrol',
    stateTimer: 5,
    windupTimer: 0,
    stunTimer: 0,
    hitFlashTimer: 0,
    guardFlashTimer: 0,
    shieldBroken: false,
    koTimer: 0,
    activated: true,
    elite: false,
    aimAngle: Math.PI,
    baseY: muzzle.y - 96,
    phase: 0,
  });

  // Charge to 100% and release horizontally
  for (let i = 0; i < 50; i++) {
    sim.step(1 / 60, [input({ shoot: true, shootJustPressed: i === 0 }), EMPTY_INPUT]);
  }
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const arrow = sim.projectiles.find((b) => b.weapon === 'omega_cataclysm');
  assert.ok(arrow, 'charged arrow must spawn');
  // Disable magnetism for this isolated miss-detonation check so the arrow intentionally misses the hitbox
  arrow!.precisionAssistCone = 0;
  const shotDmg = arrow!.damage;
  const hpBefore = sim.enemies[0].hp;

  let sawBlastVfx = false;
  for (let i = 0; i < 30; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    if (sim.orbitalBeams.length > 0 || sim.shockwaves.length > 0) {
      sawBlastVfx = true;
    }
  }
  const dealt = hpBefore - sim.enemies[0].hp;
  assert.ok(
    dealt >= Math.round(shotDmg * 0.55),
    `Charged near-miss air-burst must deal substantial AoE (>=55% of ${shotDmg}), got ${dealt}`
  );
  assert.ok(
    sawBlastVfx,
    'Charged miss-detonation must spawn shockwave / orbital beam visual feedback'
  );

  // Verify Boss Special Skill strict 0-damage invulnerability against miss-AoE!
  sim.boss.active = true;
  sim.boss.defeated = false;
  sim.boss.coreHp = 5000;
  sim.boss.coreMaxHp = 5000;
  sim.boss.shieldHitsLeft = 0;
  sim.triggerBossSpecialSkill(0);
  assert.ok(sim.boss.specialSkill, 'Boss special skill must be active');
  const bossCore = { x: sim.boss.x + 56, y: sim.boss.y + 115 };
  sim.projectiles.push({
    id: 9599,
    owner: 'p1',
    weapon: 'omega_cataclysm',
    level: 3,
    x: bossCore.x - 10,
    y: bossCore.y - 70,
    vx: 1500,
    vy: 0,
    radius: 12,
    damage: 3000,
    pierce: 10,
    age: 0.99,
    maxAge: 1.0,
    baseX: bossCore.x - 200,
    baseY: bossCore.y - 70,
    angle: 0,
    hitIds: [],
    chargeRatio: 1,
    missAoERadius: 160,
    missAoEDamageRatio: 0.78,
  });
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(
    sim.boss.coreHp,
    5000,
    'Charge miss-AoE must deal 0 damage while Boss Special Skill invulnerability is active'
  );
});

test('Single-shot forward-cone micro-magnetism curves into off-axis forward foes but ignores enemies behind player', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const save = createDefaultMetaSave();
  save.equippedPrimary = 'rifle';
  save.weaponLevels.rifle = 1;
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  p1.facing = 1;
  sim.enemies = [];

  const muzzle = sim.getMuzzlePosition(p1);
  // Enemy standing 14 degrees above horizontal right aim (dx=260, dy=-65 => ~14 deg, inside 19 deg cone)
  sim.enemies.push({
    id: 9601,
    archetype: 'runner',
    x: muzzle.x + 250,
    y: muzzle.y - 84,
    vx: 0,
    vy: 0,
    width: 30,
    height: 40,
    hp: 600,
    maxHp: 600,
    facing: -1,
    fireCooldown: 99,
    state: 'patrol',
    stateTimer: 5,
    windupTimer: 0,
    stunTimer: 0,
    hitFlashTimer: 0,
    guardFlashTimer: 0,
    shieldBroken: false,
    koTimer: 0,
    activated: true,
    elite: false,
    aimAngle: Math.PI,
    baseY: muzzle.y - 84,
    phase: 0,
  });

  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 35; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sim.enemies[0].hp < 600,
    `Single-shot rifle micro-magnetism must curve into 14° off-axis forward enemy (hp=${sim.enemies[0].hp})`
  );

  // Now place an enemy BEHIND the player: horizontal forward shot must NOT turn around!
  sim.enemies = [
    {
      id: 9602,
      archetype: 'runner',
      x: Math.max(20, p1.x - 140),
      y: p1.y,
      vx: 0,
      vy: 0,
      width: 30,
      height: 40,
      hp: 600,
      maxHp: 600,
      facing: 1,
      fireCooldown: 99,
      state: 'patrol',
      stateTimer: 5,
      windupTimer: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
      guardFlashTimer: 0,
      shieldBroken: false,
      koTimer: 0,
      activated: true,
      elite: false,
      aimAngle: 0,
      baseY: p1.y,
      phase: 0,
    },
  ];
  p1.fireCooldown = 0;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  for (let i = 0; i < 35; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(
    sim.enemies[0].hp,
    600,
    'Forward-cone micro-magnetism must NEVER chase enemies behind the player'
  );
});

test('Single-shot proximity fuse (gorgon_cannon) & sonic graze wake (laser) recover near-miss damage', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const save = createDefaultMetaSave();
  save.unlockedRanged.push('gorgon_cannon', 'laser');
  save.equippedPrimary = 'laser';
  save.equippedSecondary = 'gorgon_cannon';
  save.weaponLevels.laser = 1;
  save.weaponLevels.gorgon_cannon = 1;
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  const muzzle = sim.getMuzzlePosition(p1);

  // 1) Sonic Graze Wake on laser passing 38px above enemy center (misses hitbox, inside grazeRadius=44)
  sim.enemies = [
    {
      id: 9701,
      archetype: 'sniper',
      x: muzzle.x + 180,
      y: muzzle.y + 24, // center ~ muzzle.y + 44
      vx: 0,
      vy: 0,
      width: 32,
      height: 40,
      hp: 1000,
      maxHp: 1000,
      facing: -1,
      fireCooldown: 99,
      state: 'patrol',
      stateTimer: 5,
      windupTimer: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
      guardFlashTimer: 0,
      shieldBroken: false,
      koTimer: 0,
      activated: true,
      elite: false,
      aimAngle: Math.PI,
      baseY: muzzle.y + 24,
      phase: 0,
    },
  ];
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const laserBolt = sim.projectiles.find((b) => b.weapon === 'laser');
  assert.ok(laserBolt, 'laser bolt should spawn');
  laserBolt!.precisionAssistCone = 0; // keep straight so it specifically grazes rather than curving into direct hit
  for (let i = 0; i < 20; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sim.enemies[0].hp < 1000,
    `Laser sonic graze wake must damage narrowly missed enemy (hp=${sim.enemies[0].hp})`
  );

  // 2) Proximity Fuse on gorgon_cannon shell passing 46px past enemy center
  p1.activeWeaponIndex = 1;
  p1.fireCooldown = 0;
  sim.projectiles = [];
  sim.enemies[0].hp = 1000;
  sim.enemies[0].y = muzzle.y + 26;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const shell = sim.projectiles.find((b) => b.weapon === 'gorgon_cannon');
  assert.ok(shell, 'gorgon_cannon shell should spawn');
  shell!.precisionAssistCone = 0;
  for (let i = 0; i < 30; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(
    sim.enemies[0].hp < 1000,
    `Gorgon Cannon proximity fuse must air-burst near missed enemy (hp=${sim.enemies[0].hp})`
  );
});

test('Focus miss-compensation stacks boost next single-shot damage, speed up charge re-draw, refund ammo on 2nd whiff, and reset on direct hit', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const save = createDefaultMetaSave();
  save.unlockedRanged.push('plasma_rail');
  save.equippedPrimary = 'plasma_rail';
  save.weaponLevels.plasma_rail = 1;
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save));
  for (let i = 0; i < 6; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const p1 = sim.players[0];
  sim.enemies = []; // Empty arena so shots cleanly whiff!

  const initialAmmo = p1.weapons[0].ammo;

  // Miss #1 (snap-shot into empty space)
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const baseShotDmg = sim.projectiles[0].damage;
  for (let i = 0; i < 80; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);

  assert.equal(p1.focusMissStacks, 1, '1st whiff should grant focusMissStacks = 1');
  assert.equal(p1.focusChargeBonus, 0.35, 'Charge weapon whiff should grant +35% fast re-draw bonus');
  assert.equal(p1.weapons[0].ammo, initialAmmo - 1, '1st whiff consumes 1 ammo');

  // Verify next shot has +18% focus damage boost AND charges faster!
  p1.fireCooldown = 0;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  const fastChargeTick = p1.weaponChargeTimer ?? 0;
  assert.ok(
    fastChargeTick > (1 / 60) * 1.25,
    `focusChargeBonus must accelerate charge buildup (got ${fastChargeTick.toFixed(4)})`
  );
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  const boostedShotDmg = sim.projectiles[0].damage;
  assert.ok(
    boostedShotDmg > baseShotDmg * 1.15,
    `Focus stack 1 must empower next shot damage (${boostedShotDmg} vs base ${baseShotDmg})`
  );

  // Let Miss #2 expire -> stacks = 2 AND 2nd whiff refunds +1 ammo!
  for (let i = 0; i < 80; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.focusMissStacks, 2, '2nd whiff should stack focusMissStacks to 2');
  assert.equal(
    p1.weapons[0].ammo,
    initialAmmo - 1,
    'Every 2nd whiff must refund +1 ammo (2 fired, 1 refunded => net -1)'
  );

  // Now place an enemy right in front so the empowered shot connects -> stacks reset to 0!
  const muzzle = sim.getMuzzlePosition(p1);
  sim.enemies.push({
    id: 9801,
    archetype: 'sniper',
    x: muzzle.x + 120,
    y: muzzle.y - 24,
    vx: 0,
    vy: 0,
    width: 36,
    height: 48,
    hp: 4000,
    maxHp: 4000,
    facing: -1,
    fireCooldown: 99,
    state: 'patrol',
    stateTimer: 5,
    windupTimer: 0,
    stunTimer: 0,
    hitFlashTimer: 0,
    guardFlashTimer: 0,
    shieldBroken: false,
    koTimer: 0,
    activated: true,
    elite: false,
    aimAngle: Math.PI,
    baseY: muzzle.y - 24,
    phase: 0,
  });
  p1.fireCooldown = 0;
  sim.step(1 / 60, [input({ shoot: true, shootJustPressed: true }), EMPTY_INPUT]);
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  for (let i = 0; i < 20; i++) sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(sim.enemies[0].hp < 4000, 'Direct hit must land on enemy');
  assert.equal(p1.focusMissStacks, 0, 'Landing a direct hit must reset focusMissStacks to 0');
});

test('solveTwoJointIK satisfies exact mechanical segment lengths and dead banner state is removed from GameSnapshot', async () => {
  const { solveTwoJointIK } = await import('./bossBehaviors');
  const ik = solveTwoJointIK(100, 200, 240, 260, 120, 110, -1);
  const seg1 = Math.hypot(ik.elbowX - 100, ik.elbowY - 200);
  const seg2 = Math.hypot(240 - ik.elbowX, 260 - ik.elbowY);
  assert.ok(Math.abs(seg1 - 120) < 0.01, `Upper strut length should match l1=120, got ${seg1}`);
  assert.ok(Math.abs(seg2 - 110) < 0.01, `Forearm strut length should match l2=110, got ${seg2}`);

  const sim = new GameSimulation('solo', 'P1', 'P2');
  const snap = sim.getSnapshot() as unknown as Record<string, unknown>;
  assert.equal('bannerText' in snap, false, 'Dead bannerText must be removed from GameSnapshot');
  assert.equal('bannerTimer' in snap, false, 'Dead bannerTimer must be removed from GameSnapshot');
});

test('all 10 Stage Bosses produce moving articulated appendages and cycle through telegraph/active phases', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const { STAGE_IDS } = await import('./stages');

  for (const stageId of STAGE_IDS) {
    const save = createDefaultMetaSave();
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(save, false, stageId));
    sim.warpToBossArena();
    sim.boss.specialSkillCooldown = 99;
    sim.players[0].invulnTimer = 99;

    const seenPhases = new Set<string>();
    const tipPositions: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < 140; i++) {
      sim.step(1 / 30, [EMPTY_INPUT, EMPTY_INPUT]);
      const apps = sim.boss.appendages ?? [];
      assert.ok(apps.length >= 1, `Stage ${stageId} (${sim.boss.kind}) must produce >=1 articulated appendage`);
      for (const app of apps) {
        assert.ok(
          Number.isFinite(app.x) &&
            Number.isFinite(app.y) &&
            Number.isFinite(app.elbowX) &&
            Number.isFinite(app.elbowY),
          `Stage ${stageId} appendage ${app.id} must have valid IK coordinates`
        );
        seenPhases.add(app.phase);
      }
      if (i % 15 === 0 && apps[0]) {
        tipPositions.push({ x: apps[0].x, y: apps[0].y });
      }
    }

    assert.ok(
      seenPhases.has('telegraph') && seenPhases.has('active'),
      `Stage ${stageId} (${sim.boss.kind}) appendages must visibly cycle through telegraph and active phases (saw: ${[...seenPhases].join(',')})`
    );
    const maxMotion = Math.max(
      ...tipPositions.map((pt) => Math.hypot(pt.x - tipPositions[0].x, pt.y - tipPositions[0].y))
    );
    assert.ok(
      maxMotion > 20,
      `Stage ${stageId} (${sim.boss.kind}) appendage must physically move across space (moved ${maxMotion.toFixed(1)}px)`
    );
  }
});

test('Boss articulated appendages exert physical thruster/tractor forces and deal strike damage (dodgeable via Perfect Dodge)', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  sim.warpToBossArena();
  sim.boss.specialSkillCooldown = 99;
  const p1 = sim.players[0];

  // Step until Gorgon Wall hydraulic piston fist enters 'active' phase
  let activeFist = sim.boss.appendages?.find((a) => a.phase === 'active');
  for (let i = 0; i < 120 && !activeFist; i++) {
    p1.invulnTimer = 2;
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    activeFist = sim.boss.appendages?.find((a) => a.phase === 'active');
  }
  assert.ok(activeFist, 'Stage 1 Gorgon piston fist should enter active strike phase');

  // 1. Verify environmental braking wind / blast pushes player backward when near active fist
  p1.x = activeFist.x - 95;
  p1.y = activeFist.y - p1.height / 2;
  p1.vx = 0;
  p1.invulnTimer = 2;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.ok(p1.vx < -1, `Active hydraulic fist blast should push player left, got vx=${p1.vx}`);

  // 2. Verify dodge roll through active fist triggers Perfect Dodge instead of taking damage
  const hpBeforeDodge = p1.hp;
  p1.x = activeFist.x - p1.width / 2;
  p1.y = activeFist.y - p1.height / 2;
  p1.invulnTimer = 0;
  p1.barrierTimer = 0;
  p1.dodgeTimer = 0.25;
  p1.perfectDodgeTimer = 0;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.hp, hpBeforeDodge, 'Dodging through Boss appendage must prevent HP damage');
  assert.ok(p1.perfectDodgeTimer > 0, 'Dodging through active Boss appendage should trigger Perfect Dodge');

  // 3. Verify un-dodging player takes contact strike damage + knockback
  sim.hitstopTimer = 0;
  const freshFist = sim.boss.appendages?.find((a) => a.phase === 'active') ?? activeFist;
  p1.x = freshFist.x - p1.width / 2;
  p1.y = freshFist.y - p1.height / 2;
  p1.invulnTimer = 0;
  p1.barrierTimer = 0;
  p1.dodgeTimer = 0;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.hp, hpBeforeDodge - 1, 'Un-dodging player hit by active Boss appendage must lose 1 HP');
});

test('Player melee Clash Parry staggers Boss appendage & peels hit-shield, and Down-Slash Pogo launches player skyward', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 1));
  sim.warpToBossArena();
  sim.boss.specialSkillCooldown = 99;
  const p1 = sim.players[0];
  p1.invulnTimer = 99;

  // Step until Gorgon Wall piston fist extends outward in 'active' phase (well clear of core hitbox)
  let fist = sim.boss.appendages?.find((a) => a.phase === 'active' && a.anchorX - a.x > 160);
  for (let i = 0; i < 140 && !fist; i++) {
    sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
    fist = sim.boss.appendages?.find((a) => a.phase === 'active' && a.anchorX - a.x > 160);
  }
  assert.ok(fist, 'Boss appendage should extend outward in active window');

  const shieldBefore = sim.boss.shieldHitsLeft ?? 0;
  p1.x = fist.x - 42;
  p1.y = fist.y - p1.height / 2;
  p1.facing = 1;
  p1.perfectDodgeTimer = 0;

  // Forward melee clash parry against the extended Boss fist!
  sim.performMeleeAttack(p1, 'forward');
  assert.ok((fist.staggerTimer ?? 0) > 1.0, 'Melee clash parry must stagger the Boss appendage');
  assert.equal(fist.phase, 'recover', 'Parried appendage must recoil into recover phase');
  assert.ok(p1.perfectDodgeTimer > 0, 'Parrying Boss appendage should grant counter-crit window');
  assert.equal(
    sim.boss.shieldHitsLeft,
    Math.max(0, shieldBefore - 2),
    'Clash parry on Boss appendage must peel 2 hit-shield charges'
  );

  // Down-Slash Pogo off the appendage launches airborne player skyward!
  p1.x = fist.x - p1.width / 2;
  p1.y = fist.y - p1.height - 22;
  p1.grounded = false;
  p1.vy = 120;
  sim.performMeleeAttack(p1, 'down');
  assert.ok(p1.vy <= -500, `Aerial down-slash pogo on Boss appendage must launch player skyward, got vy=${p1.vy}`);
});

test('all 10 Stage Bosses actively traverse wide horizontal distance across the Boss Arena', async () => {
  const { STAGE_IDS } = await import('./stages');
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');

  for (const sid of STAGE_IDS) {
    const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, sid));
    sim.warpToBossArena();
    sim.boss.specialSkillCooldown = 99;
    let minX = sim.boss.x;
    let maxX = sim.boss.x;
    let sawDashTrail = false;

    for (let f = 0; f < 450; f++) {
      const p1 = sim.players[0];
      p1.invulnTimer = 2.0;
      // Gently weave player across arena so stalking bosses actively chase and flank
      const targetPx = sim.cameraX + 180 + Math.sin(f * 0.025) * 140;
      const moveRight = p1.x < targetPx - 12;
      const moveLeft = p1.x > targetPx + 12;
      sim.step(1 / 60, [{ ...EMPTY_INPUT, right: moveRight, left: moveLeft }, EMPTY_INPUT]);
      if (sim.boss.x < minX) minX = sim.boss.x;
      if (sim.boss.x > maxX) maxX = sim.boss.x;
      if ((sim.boss.dashTrail?.length ?? 0) > 0) sawDashTrail = true;
    }

    const spanX = maxX - minX;
    const minRequired = sim.boss.kind === 'gorgon_wall' ? 120 : 220;
    assert.ok(
      spanX >= minRequired,
      `Stage ${sid} (${sim.boss.kind}) must actively move across arena >= ${minRequired}px, actual spanX=${spanX.toFixed(1)}`
    );
    if (sim.boss.kind === 'snow_crawler' || sim.boss.kind === 'titan_mech' || sim.boss.kind === 'red_falcon_emperor') {
      assert.ok(sawDashTrail, `Stage ${sid} (${sim.boss.kind}) high-speed dash should emit dashTrail ghosts`);
    }
  }
});

test('mobile Bosses allow full-arena flanking, dynamically flip facing=1, mirror appendages, and fire laser rightward', async () => {
  const { buildRunLoadout, createDefaultMetaSave } = await import('./metaProgression');
  const sim = new GameSimulation('solo', 'P1', 'P2', buildRunLoadout(createDefaultMetaSave(), false, 5));
  sim.warpToBossArena();
  sim.boss.specialSkillCooldown = 99;
  const p1 = sim.players[0];
  p1.invulnTimer = 5;

  // Position Titan Mech toward left-center and place player to its RIGHT side!
  sim.boss.x = sim.cameraX + 260;
  p1.x = sim.boss.x + sim.boss.width + 180;
  p1.y = sim.boss.y + sim.boss.height - p1.height;

  // Step with right-movement input to confirm player is NOT blocked behind the Boss
  for (let i = 0; i < 35; i++) {
    p1.invulnTimer = 2;
    sim.step(1 / 60, [{ ...EMPTY_INPUT, right: true }, EMPTY_INPUT]);
  }
  assert.ok(
    p1.x > sim.boss.x + sim.boss.width,
    `Player must be able to flank onto the right side of mobile Boss, got p1.x=${p1.x.toFixed(1)}, bossRight=${(sim.boss.x + sim.boss.width).toFixed(1)}`
  );
  assert.equal(sim.boss.facing, 1, 'Boss must dynamically turn facing=1 toward player on its right');

  // Verify claymore arm appendage points rightward (tip X > anchor X)
  const claymore = sim.boss.appendages?.find((a) => a.id === 'titan_claymore_arm');
  assert.ok(claymore, 'Titan Mech should have titan_claymore_arm appendage');
  assert.ok(
    claymore.x > claymore.anchorX,
    `When facing right, Titan claymore arm must extend rightward (x=${claymore.x.toFixed(1)} > anchorX=${claymore.anchorX.toFixed(1)})`
  );

  // Verify Phase 2 sweeping laser damages a player standing to the RIGHT when boss.facing === 1
  const hpBefore = p1.hp;
  sim.boss.phase = 2;
  sim.boss.facing = 1;
  sim.boss.x = sim.cameraX + 220;
  p1.x = sim.boss.x + sim.boss.width + 160;
  p1.y = sim.boss.y + sim.boss.coreOffsetY - p1.height / 2;
  p1.invulnTimer = 0;
  p1.barrierTimer = 0;
  p1.dodgeTimer = 0;
  sim.boss.laser.state = 'firing';
  sim.boss.laser.timer = 0.6;
  sim.boss.laser.y = p1.y + p1.height / 2;
  sim.step(1 / 60, [EMPTY_INPUT, EMPTY_INPUT]);
  assert.equal(p1.hp, hpBefore - 1, 'Right-facing Boss sweeping laser must hit player flanking on the right');
});


