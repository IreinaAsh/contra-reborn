import type {
  EnemyState,
  PlayerState,
  Projectile,
} from './types';
import { WATER_Y } from './stages';

export interface MiniBossBehaviorContext {
  dt: number;
  time: number;
  cameraX: number;
  viewWidth: number;
  worldWidth: number;
  alivePlayers: PlayerState[];
  surfaces: Array<{ x: number; y: number; width: number; oneWay: boolean }>;
  stageCadenceMult: number;
  stageMoveMult: number;
  stageProjSpeedMult: number;
  eliteDamage: number;
  allocId: () => number;
  pushProjectile: (p: Projectile) => void;
  spawnShockwave: (x: number, y: number, radius: number, color: string, duration: number) => void;
  spawnFireZone: (x: number, y: number, width: number, duration: number) => void;
  spawnCryoZone?: (x: number, y: number, width: number, duration: number) => void;
  addShake: (amount: number) => void;
  checkBodyContact: (e: EnemyState, players: PlayerState[], dmg: number) => void;
  resolveGround: (
    e: EnemyState,
    prevBottom: number,
    surfaces: Array<{ x: number; y: number; width: number; oneWay: boolean }>,
    allowFall: boolean
  ) => void;
}

function makeEnemyProj(
  allocId: () => number,
  weapon: Projectile['weapon'],
  x: number,
  y: number,
  angle: number,
  speed: number,
  radius: number,
  damage: number,
  maxAge = 2.6,
  customColor?: string,
  extra: Partial<Projectile> = {}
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
    parryable: true,
    customColor,
    ...extra,
  };
}

function isGroundMiniBoss(kind: EnemyState['miniBossKind']): boolean {
  return (
    kind === 'cataract_crab' ||
    kind === 'glacial_mammoth' ||
    kind === 'forge_warden' ||
    kind === 'xeno_ravager' ||
    kind === 'obsidian_knight'
  );
}

/**
 * Executes bespoke movement, telegraphing, Phase-2 Enrage (<= 50% HP with shield regen),
 * and high-pressure 3-pattern signature attacks for all 10 Stage Mini-Bosses.
 */
export function stepMiniBossBehavior(
  e: EnemyState,
  target: PlayerState | null,
  ctx: MiniBossBehaviorContext
): void {
  const { dt, stageCadenceMult, stageMoveMult, stageProjSpeedMult, alivePlayers } = ctx;
  const cx = e.x + e.width / 2;
  const cy = e.y + e.height / 2;
  const tx = target ? target.x + target.width / 2 : cx - 220;
  const ty = target ? target.y + target.height / 2 : cy;
  const dx = tx - cx;
  const dy = ty - cy;
  const aim = Math.atan2(dy, dx);
  const dmg = ctx.eliteDamage;
  const anchorX = e.baseX ?? e.x;
  const minArenaX = Math.max(ctx.cameraX + 36, anchorX - 360);
  const maxArenaX = Math.min(ctx.worldWidth - e.width - 36, anchorX + 240);

  if ((e.shieldFlashTimer ?? 0) > 0) {
    e.shieldFlashTimer = Math.max(0, (e.shieldFlashTimer ?? 0) - dt);
  }

  // === PHASE-2 ENRAGE TRANSITION (<= 50% HP): Shockwave Burst + Hit-Count Shield Regen + Faster Cadence ===
  if (!e.miniBossEnraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
    e.miniBossEnraged = true;
    const regenHits = Math.max(5, Math.round((e.shieldHitsMax ?? 10) * 0.6));
    e.shieldHitsLeft = Math.max(e.shieldHitsLeft ?? 0, regenHits);
    e.shieldFlashTimer = 0.25;
    e.shieldBroken = false;
    e.fireCooldown = Math.min(e.fireCooldown, 0.35);
    ctx.addShake(0.44);
    ctx.spawnShockwave(cx, cy, 138, '#ef4444', 0.38);
    ctx.spawnShockwave(cx, cy, 92, '#fbbf24', 0.26);
    // Radial enrage pressure burst (parryable so skilled players can counter immediately!)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6 + e.phase;
      ctx.pushProjectile(
        makeEnemyProj(
          ctx.allocId,
          'enemy_orb',
          cx,
          cy,
          a,
          320 * stageProjSpeedMult,
          9,
          dmg,
          2.2,
          '#fb7185'
        )
      );
    }
  }

  const enraged = Boolean(e.miniBossEnraged);
  const cadence = stageCadenceMult * (enraged ? 0.74 : 0.92);
  const moveMult = stageMoveMult * (enraged ? 1.24 : 1.08);
  const projSpeed = stageProjSpeedMult * (enraged ? 1.14 : 1.04);
  const recoverMult = enraged ? 0.76 : 0.92;

  if (e.state !== 'attack') {
    e.facing = dx >= 0 ? 1 : -1;
  }
  e.aimAngle = aim;
  e.phase += dt * (enraged ? 1.22 : 1.0);
  const actionIdx = e.miniBossActionIndex ?? 0;

  // Recover window after each signature attack (brief counter-punish opening)
  if (e.state === 'recover') {
    e.miniBossTelegraphKind = undefined;
    e.stateTimer -= dt;
    e.vx *= Math.pow(0.08, dt);
    if (isGroundMiniBoss(e.miniBossKind)) {
      const prevBottom = e.y + e.height;
      e.vy = Math.min(820, e.vy + 1680 * dt);
      e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
      e.y += e.vy * dt;
      ctx.resolveGround(e, prevBottom, ctx.surfaces, false);
    }
    if (e.stateTimer <= 0) {
      e.state = 'patrol';
      e.miniBossActionIndex = (actionIdx + 1) % 3;
    }
    ctx.checkBodyContact(e, alivePlayers, dmg);
    return;
  }

  switch (e.miniBossKind) {
    // Stage 1: Jungle Armored Gunship — aggressive strafe + flak spread + incendiary mortar carpet + dive pass
    case 'jungle_gunship': {
      const targetHoverX = Math.max(
        minArenaX,
        Math.min(maxArenaX, anchorX + Math.sin(e.phase * 1.65) * 215 - 60)
      );
      if (e.state === 'attack' && actionIdx === 2) {
        // Low-altitude strafing dive run!
        e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
        e.y = Math.min(430, e.baseY + 86);
      } else {
        e.x += (targetHoverX - e.x) * Math.min(1, dt * 4.5);
        e.y = e.baseY + Math.sin(e.phase * 3.2) * 34;
      }

      if (e.state === 'windup') {
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 2 ? 'dash' : 'barrage';
        e.miniBossTelegraphX = actionIdx === 2 ? tx : cx;
        e.miniBossTelegraphY = actionIdx === 2 ? Math.min(430, e.baseY + 86) : cy + 16;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            e.stateTimer = 0.28;
            const spreadCount = enraged ? 2 : 1;
            for (let i = -spreadCount; i <= spreadCount; i++) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_orb', cx, cy + 12, aim + i * 0.16, 390 * projSpeed, 8, dmg, 2.4, '#bef264')
              );
            }
          } else if (actionIdx === 1) {
            e.stateTimer = 0.32;
            const offsets = enraged ? [-200, -100, 0, 100, 200] : [-150, 0, 150];
            for (const vxOff of offsets) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_mortar', cx, cy + 20, Math.PI / 2, 130, 10, dmg, 2.5, '#f59e0b', {
                  vx: vxOff + (dx > 0 ? 75 : -75),
                  vy: -205,
                  explosiveRadius: 58,
                  leavesFireZone: enraged,
                })
              );
            }
          } else {
            // High-speed dive strafe unleashing 5-7 rapid flak rounds
            e.vx = (dx >= 0 ? 1 : -1) * 410 * moveMult;
            e.stateTimer = 0.48;
            const fan = enraged ? 3 : 2;
            for (let i = -fan; i <= fan; i++) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_orb', cx, cy + 16, aim + i * 0.12, 420 * projSpeed, 7, dmg, 2.3, '#84cc16')
              );
            }
          }
          ctx.addShake(0.18);
          ctx.spawnShockwave(cx, cy + 14, 58, '#84cc16', 0.24);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.56 * recoverMult;
          e.vx = 0;
          e.fireCooldown = 1.25 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 720) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.38 : 0.46;
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 2: Holographic Prism Sentinel — node blink teleport + rotating prism cross + tri-lance beam volley
    case 'prism_sentinel': {
      e.y = e.baseY + Math.sin(e.phase * 3.3) * 28;
      if (e.state === 'windup') {
        e.windupTimer -= dt;
        if (actionIdx === 1) {
          const destX = dx >= 0 ? Math.max(minArenaX + 40, tx - 175) : Math.min(maxArenaX - 40, tx + 175);
          e.miniBossTelegraphKind = 'blink';
          e.miniBossTelegraphX = destX + e.width / 2;
          e.miniBossTelegraphY = cy;
        } else {
          e.miniBossTelegraphKind = 'beam';
          e.miniBossTelegraphX = tx;
          e.miniBossTelegraphY = ty;
        }
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          e.stateTimer = 0.34;
          if (actionIdx === 0) {
            // Rotating 4-way (8-way enraged) prism starburst
            const rays = enraged ? 8 : 4;
            const baseRot = e.phase * 1.15;
            for (let i = 0; i < rays; i++) {
              const a = baseRot + (i * Math.PI * 2) / rays;
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_orb', cx, cy, a, 405 * projSpeed, 8, dmg, 2.5, '#38bdf8')
              );
            }
            ctx.spawnShockwave(cx, cy, 66, '#38bdf8', 0.25);
          } else if (actionIdx === 1) {
            // Blink ambush + triple precision laser lance
            ctx.spawnShockwave(cx, cy, 56, '#38bdf8', 0.24);
            e.x = Math.max(
              minArenaX + 30,
              Math.min(maxArenaX - 30, (e.miniBossTelegraphX ?? cx) - e.width / 2)
            );
            const ncx = e.x + e.width / 2;
            const ncy = e.y + e.height / 2;
            const newAim = Math.atan2(ty - ncy, tx - ncx);
            ctx.spawnShockwave(ncx, ncy, 68, '#e879f9', 0.28);
            const fan = enraged ? [-0.22, -0.11, 0, 0.11, 0.22] : [-0.15, 0, 0.15];
            for (const off of fan) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_beam', ncx, ncy, newAim + off, 490 * projSpeed, 8, dmg, 2.2, '#38bdf8')
              );
            }
          } else {
            // Twin homing prism shards + high-speed central beam
            for (const off of [-0.42, 0.42]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_homing', cx, cy, aim + off, 300 * projSpeed, 9, dmg, 2.7, '#e879f9')
              );
            }
            for (const off of enraged ? [-0.08, 0, 0.08] : [0]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_beam', cx, cy, aim + off, 515 * projSpeed, 9, dmg, 2.1, '#7dd3fc')
              );
            }
            ctx.spawnShockwave(cx, cy, 62, '#e879f9', 0.24);
          }
          ctx.addShake(0.18);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.58 * recoverMult;
          e.fireCooldown = 1.18 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 720) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.36 : 0.44;
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 3: Cataract Crab Walker — heavy cliff slam + hydro crescent barrage + twin boulder artillery
    case 'cataract_crab': {
      const prevBottom = e.y + e.height;
      const wasAirborne = e.vy > 140;
      e.vy = Math.min(820, e.vy + 1680 * dt);
      if (e.state === 'windup') {
        e.vx *= Math.pow(0.06, dt);
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 0 ? 'slam' : 'barrage';
        e.miniBossTelegraphX = actionIdx === 0 ? Math.max(minArenaX + 40, Math.min(maxArenaX - 40, tx)) : cx;
        e.miniBossTelegraphY = actionIdx === 0 ? Math.min(WATER_Y - 12, e.y + e.height) : cy;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            // High-arc crushing cliff leap toward player
            e.vy = enraged ? -720 : -670;
            e.vx = Math.max(-420, Math.min(420, (tx - cx) * 1.15));
            e.stateTimer = 0.72;
          } else if (actionIdx === 1) {
            // Pressurized hydro arc fan
            e.stateTimer = 0.34;
            const half = enraged ? 3 : 2;
            for (let i = -half; i <= half; i++) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_water', cx, cy - 8, aim + i * 0.14, 415 * projSpeed, 9, dmg, 2.3, '#2dd4bf')
              );
            }
            ctx.spawnShockwave(cx, cy, 58, '#14b8a6', 0.24);
          } else {
            // Twin boulder artillery + forward water jet
            e.stateTimer = 0.36;
            const arcs = enraged ? [170, 260, 350] : [190, 300];
            for (const spd of arcs) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_mortar', cx, cy - 18, aim, 260, 11, dmg, 2.5, '#94a3b8', {
                  vx: e.facing * spd,
                  vy: -390,
                  explosiveRadius: 56,
                })
              );
            }
            ctx.pushProjectile(
              makeEnemyProj(ctx.allocId, 'enemy_water', cx, cy - 4, aim, 460 * projSpeed, 10, dmg, 2.1, '#5eead4')
            );
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && Math.abs(e.vy) <= 10) {
          e.state = 'recover';
          e.stateTimer = 0.58 * recoverMult;
          e.fireCooldown = 1.2 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.vx = Math.abs(dx) > 125 ? e.facing * 150 * moveMult : 0;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 680) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.38 : 0.46;
        }
      }
      e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
      e.y += e.vy * dt;
      ctx.resolveGround(e, prevBottom, ctx.surfaces, false);
      if (wasAirborne && e.vy === 0) {
        ctx.addShake(0.34);
        ctx.spawnShockwave(cx, e.y + e.height, 118, '#14b8a6', 0.3);
        const dirs = enraged ? [-1, 1] : [-1, 1];
        for (const dir of dirs) {
          ctx.pushProjectile(
            makeEnemyProj(ctx.allocId, 'enemy_water', cx, e.y + e.height - 14, dir > 0 ? 0 : Math.PI, 390 * projSpeed, 10, dmg, 1.9, '#2dd4bf')
          );
          if (enraged) {
            ctx.pushProjectile(
              makeEnemyProj(ctx.allocId, 'enemy_water', cx, e.y + e.height - 18, dir > 0 ? -0.26 : Math.PI + 0.26, 360 * projSpeed, 8, dmg, 1.9, '#5eead4')
            );
          }
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 4: Glacial Mammoth Tank — armored frost stampede + falling icicle storm + freezing cryo wave
    case 'glacial_mammoth': {
      const prevBottom = e.y + e.height;
      e.vy = Math.min(820, e.vy + 1680 * dt);
      if (e.state === 'windup') {
        e.vx *= Math.pow(0.05, dt);
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 0 ? 'dash' : 'barrage';
        e.miniBossTelegraphX = actionIdx === 0 ? cx + e.facing * 280 : tx;
        e.miniBossTelegraphY = actionIdx === 0 ? cy : Math.max(95, ty - 220);
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            // Heavy armored frost charge + ground cryo shockwave
            e.vx = e.facing * (enraged ? 520 : 455) * moveMult;
            e.stateTimer = 0.56;
            ctx.addShake(0.28);
            ctx.spawnShockwave(cx, e.y + e.height, 102, '#7dd3fc', 0.3);
            ctx.spawnCryoZone?.(cx - 65, e.y + e.height - 6, 130, 3.2);
          } else if (actionIdx === 1) {
            // Overhead falling icicle storm tracking player
            e.stateTimer = 0.34;
            const half = enraged ? 3 : 2;
            for (let i = -half; i <= half; i++) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_cryo', tx + i * 74, Math.max(85, ty - 270), Math.PI / 2, 375 * projSpeed, 9, dmg, 2.3, '#bae6fd')
              );
            }
            ctx.spawnShockwave(cx, cy - 22, 68, '#bae6fd', 0.25);
          } else {
            // Aimed cryo fan + ground frost shockwave
            e.stateTimer = 0.36;
            const fan = enraged ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.2, 0, 0.2];
            for (const off of fan) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_cryo', cx, cy - 8, aim + off, 410 * projSpeed, 9, dmg, 2.4, '#38bdf8', {
                  leavesCryoZone: off === 0,
                })
              );
            }
            ctx.spawnShockwave(cx, cy, 62, '#38bdf8', 0.24);
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.62 * recoverMult;
          e.vx = 0;
          e.fireCooldown = 1.22 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.vx = Math.abs(dx) > 150 ? e.facing * 125 * moveMult : 0;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 680) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.38 : 0.46;
        }
      }
      e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
      e.y += e.vy * dt;
      ctx.resolveGround(e, prevBottom, ctx.surfaces, false);
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 5: Foundry Forge Warden — hammer leap slam + molten radial ring + sweeping fire wave
    case 'forge_warden': {
      const prevBottom = e.y + e.height;
      const wasAirborne = e.vy > 140;
      e.vy = Math.min(820, e.vy + 1680 * dt);
      if (e.state === 'windup') {
        e.vx *= Math.pow(0.06, dt);
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 0 ? 'slam' : 'barrage';
        e.miniBossTelegraphX = actionIdx === 0 ? Math.max(minArenaX + 40, Math.min(maxArenaX - 40, tx)) : cx;
        e.miniBossTelegraphY = actionIdx === 0 ? Math.min(WATER_Y - 12, e.y + e.height) : cy;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            e.vy = enraged ? -730 : -680;
            e.vx = Math.max(-420, Math.min(420, (tx - cx) * 1.15));
            e.stateTimer = 0.74;
          } else if (actionIdx === 1) {
            e.stateTimer = 0.34;
            const ringCount = enraged ? 8 : 6;
            for (let i = 0; i < ringCount; i++) {
              const a = (i * Math.PI * 2) / ringCount + e.phase;
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_flame', cx, cy, a, 365 * projSpeed, 9, dmg, 2.4, '#f97316', {
                  leavesFireZone: i % 2 === 0,
                })
              );
            }
            ctx.spawnShockwave(cx, cy, 72, '#f97316', 0.26);
          } else {
            // Aimed furnace salvo + twin mortar slag shells
            e.stateTimer = 0.36;
            for (const off of enraged ? [-0.24, -0.12, 0, 0.12, 0.24] : [-0.16, 0, 0.16]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_flame', cx, cy - 6, aim + off, 430 * projSpeed, 9, dmg, 2.2, '#fb923c')
              );
            }
            ctx.pushProjectile(
              makeEnemyProj(ctx.allocId, 'enemy_mortar', cx, cy - 16, aim, 260, 10, dmg, 2.4, '#f97316', {
                vx: e.facing * 240,
                vy: -360,
                explosiveRadius: 56,
                leavesFireZone: true,
              })
            );
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && Math.abs(e.vy) <= 10) {
          e.state = 'recover';
          e.stateTimer = 0.58 * recoverMult;
          e.fireCooldown = 1.18 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.vx = Math.abs(dx) > 120 ? e.facing * 145 * moveMult : 0;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 680) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.36 : 0.44;
        }
      }
      e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
      e.y += e.vy * dt;
      ctx.resolveGround(e, prevBottom, ctx.surfaces, false);
      if (wasAirborne && e.vy === 0) {
        ctx.addShake(0.38);
        ctx.spawnShockwave(cx, e.y + e.height, 130, '#f97316', 0.32);
        ctx.spawnFireZone(cx - 85, e.y + e.height - 6, 170, 3.8);
        for (const dir of [-1, 1]) {
          ctx.pushProjectile(
            makeEnemyProj(ctx.allocId, 'enemy_flame', cx, e.y + e.height - 16, dir > 0 ? 0 : Math.PI, 390 * projSpeed, 10, dmg, 1.9, '#fb923c')
          );
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 6: Xeno Acid Ravager — agile predatory lunge + acid mortar carpet + homing bio-spore swarm
    case 'xeno_ravager': {
      const prevBottom = e.y + e.height;
      e.vy = Math.min(820, e.vy + 1680 * dt);
      if (e.state === 'windup') {
        e.vx *= Math.pow(0.06, dt);
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 0 ? 'dash' : 'barrage';
        e.miniBossTelegraphX = actionIdx === 0 ? cx + e.facing * 260 : cx;
        e.miniBossTelegraphY = cy;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            e.vx = e.facing * (enraged ? 540 : 480) * moveMult;
            e.vy = -365;
            e.stateTimer = 0.48;
            for (const off of enraged ? [-0.24, -0.08, 0.08, 0.24] : [-0.16, 0, 0.16]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_acid', cx, cy, aim + off, 430 * projSpeed, 8, dmg, 2.3, '#a3e635')
              );
            }
            ctx.spawnShockwave(cx, cy, 62, '#a3e635', 0.24);
          } else if (actionIdx === 1) {
            e.stateTimer = 0.34;
            const offsets = enraged ? [-210, -70, 70, 210] : [-160, 0, 160];
            for (const vxOff of offsets) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_mortar', cx, cy - 16, -Math.PI / 2, 220, 9, dmg, 2.4, '#a3e635', {
                  vx: e.facing * 175 + vxOff,
                  vy: -390,
                  explosiveRadius: 54,
                })
              );
            }
          } else {
            // Bio-spore homing cluster + venomous needle burst
            e.stateTimer = 0.34;
            const homingOffs = enraged ? [-0.5, 0, 0.5] : [-0.32, 0.32];
            for (const off of homingOffs) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_homing', cx, cy - 14, aim + off, 300 * projSpeed, 9, dmg, 2.8, '#c084fc')
              );
            }
            ctx.spawnShockwave(cx, cy, 60, '#c084fc', 0.24);
          }
          ctx.addShake(0.2);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.54 * recoverMult;
          e.fireCooldown = 1.12 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.vx = Math.abs(dx) > 115 ? e.facing * 180 * moveMult : 0;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 680) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.34 : 0.4;
        }
      }
      e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
      e.y += e.vy * dt;
      ctx.resolveGround(e, prevBottom, ctx.surfaces, false);
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 7: Abyssal Kraken Mech — 360° sonar spiral + depth homing torpedoes + twin hydro-lance burst
    case 'abyssal_kraken': {
      e.x = Math.max(
        minArenaX,
        Math.min(maxArenaX, anchorX + Math.cos(e.phase * 1.45) * 185 - 55)
      );
      e.y = e.baseY + Math.sin(e.phase * 2.4) * 60;
      if (e.state === 'windup') {
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 2 ? 'beam' : 'barrage';
        e.miniBossTelegraphX = tx;
        e.miniBossTelegraphY = ty;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          e.stateTimer = 0.34;
          if (actionIdx === 0) {
            // 8-way (10-way enraged) sonar ring
            const spokes = enraged ? 10 : 8;
            for (let i = 0; i < spokes; i++) {
              const a = (i * Math.PI * 2) / spokes + e.phase * 0.7;
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_water', cx, cy, a, 365 * projSpeed, 8, dmg, 2.6, '#38bdf8')
              );
            }
          } else if (actionIdx === 1) {
            // Depth homing torpedo salvo
            const offs = enraged ? [-0.52, 0, 0.52] : [-0.36, 0.36];
            for (const off of offs) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_homing', cx, cy, aim + off, 305 * projSpeed, 9, dmg, 2.9, '#0ea5e9')
              );
            }
          } else {
            // High-pressure hydro lance triple-beam burst
            for (const off of enraged ? [-0.2, -0.1, 0, 0.1, 0.2] : [-0.14, 0, 0.14]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_water', cx, cy, aim + off, 475 * projSpeed, 10, dmg, 2.2, '#7dd3fc')
              );
            }
          }
          ctx.addShake(0.2);
          ctx.spawnShockwave(cx, cy, 68, '#0ea5e9', 0.26);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.54 * recoverMult;
          e.fireCooldown = 1.12 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 720) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.34 : 0.42;
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 8: Obsidian Magma Knight — flame dash slash + leaping cleave + crescent sword-wave eruption
    case 'obsidian_knight': {
      const prevBottom = e.y + e.height;
      const wasAirborne = e.vy > 140;
      e.vy = Math.min(820, e.vy + 1680 * dt);
      if (e.state === 'windup') {
        e.vx *= Math.pow(0.05, dt);
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 0 ? 'dash' : actionIdx === 1 ? 'slam' : 'barrage';
        e.miniBossTelegraphX = actionIdx === 0 ? cx + e.facing * 290 : tx;
        e.miniBossTelegraphY = actionIdx === 1 ? Math.min(WATER_Y - 12, e.y + e.height) : cy;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            // Blazing dash-slash across arena leaving inferno trail
            e.vx = e.facing * (enraged ? 600 : 535) * moveMult;
            e.stateTimer = 0.44;
            ctx.spawnFireZone(cx - 60, e.y + e.height - 6, 125, 3.4);
            for (const off of enraged ? [-0.22, -0.11, 0, 0.11, 0.22] : [-0.14, 0, 0.14]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_slash', cx, cy, (e.facing > 0 ? 0 : Math.PI) + off, 495 * projSpeed, 12, dmg, 1.8, '#fb7185')
              );
            }
          } else if (actionIdx === 1) {
            // Leaping flame-pillar slam toward player
            e.vy = -660;
            e.vx = Math.max(-440, Math.min(440, (tx - cx) * 1.2));
            e.stateTimer = 0.68;
          } else {
            // Triple/Quintuple magma crescent waves + fiery ground eruption under player
            e.stateTimer = 0.34;
            for (const off of enraged ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.2, 0, 0.2]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_slash', cx, cy - 6, aim + off, 460 * projSpeed, 11, dmg, 2.0, '#ff5500', {
                  leavesFireZone: off === 0,
                })
              );
            }
            ctx.spawnFireZone(tx - 60, Math.min(WATER_Y - 24, ty + 20), 120, 3.2);
          }
          ctx.addShake(0.24);
          ctx.spawnShockwave(cx, cy, 70, '#fb7185', 0.25);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && Math.abs(e.vy) <= 10) {
          e.state = 'recover';
          e.stateTimer = 0.52 * recoverMult;
          e.vx = 0;
          e.fireCooldown = 1.08 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.vx = Math.abs(dx) > 120 ? e.facing * 195 * moveMult : 0;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 680) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.32 : 0.38;
        }
      }
      e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
      e.y += e.vy * dt;
      ctx.resolveGround(e, prevBottom, ctx.surfaces, false);
      if (wasAirborne && e.vy === 0) {
        ctx.addShake(0.34);
        ctx.spawnShockwave(cx, e.y + e.height, 120, '#ff5500', 0.3);
        ctx.spawnFireZone(cx - 80, e.y + e.height - 6, 160, 3.4);
        for (const dir of [-1, 1]) {
          ctx.pushProjectile(
            makeEnemyProj(ctx.allocId, 'boss_slash', cx, e.y + e.height - 20, dir > 0 ? 0 : Math.PI, 440 * projSpeed, 11, dmg, 1.8, '#fb7185')
          );
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 9: Orbital Interceptor Ace — supersonic figure-8 + rail fan + homing plasma missiles + strafe swoop
    case 'orbital_interceptor': {
      if (e.state === 'attack' && actionIdx === 2) {
        e.x = Math.max(minArenaX, Math.min(maxArenaX, e.x + e.vx * dt));
        e.y = Math.min(410, e.baseY + 100);
      } else {
        e.x = Math.max(
          minArenaX,
          Math.min(maxArenaX, anchorX + Math.sin(e.phase * 2.0) * 240 - 65)
        );
        e.y = e.baseY + Math.sin(e.phase * 4.0) * 54;
      }

      if (e.state === 'windup') {
        e.windupTimer -= dt;
        e.miniBossTelegraphKind = actionIdx === 2 ? 'dash' : actionIdx === 0 ? 'beam' : 'barrage';
        e.miniBossTelegraphX = tx;
        e.miniBossTelegraphY = actionIdx === 2 ? Math.min(410, e.baseY + 100) : ty;
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          if (actionIdx === 0) {
            e.stateTimer = 0.32;
            const half = enraged ? 3 : 2;
            for (let i = -half; i <= half; i++) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_beam', cx, cy + 8, aim + i * 0.12, 515 * projSpeed, 8, dmg, 2.1, '#818cf8')
              );
            }
          } else if (actionIdx === 1) {
            e.stateTimer = 0.32;
            const offs = enraged ? [-0.55, -0.18, 0.18, 0.55] : [-0.42, 0, 0.42];
            for (const off of offs) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_homing', cx, cy + 8, aim + off, 330 * projSpeed, 9, dmg, 2.7, '#c084fc')
              );
            }
          } else {
            // Supersonic low-altitude carpet run
            e.vx = (dx >= 0 ? 1 : -1) * 510 * moveMult;
            e.stateTimer = 0.46;
            for (const off of [-0.3, -0.1, 0.1, 0.3]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_beam', cx, cy + 12, Math.PI / 2 + off, 460 * projSpeed, 8, dmg, 1.9, '#a5b4fc')
              );
            }
          }
          ctx.addShake(0.22);
          ctx.spawnShockwave(cx, cy, 66, '#818cf8', 0.24);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.5 * recoverMult;
          e.vx = 0;
          e.fireCooldown = 1.04 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 740) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.3 : 0.36;
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }

    // Stage 10: Void Rift Arbiter — shadow flank blink + void scythe fan + crimson singularity storm + homing judgment
    case 'void_arbiter':
    default: {
      e.y = e.baseY + Math.sin(e.phase * 3.0) * 46;
      if (e.state === 'windup') {
        e.windupTimer -= dt;
        if (actionIdx === 0) {
          const blinkX = Math.max(
            minArenaX,
            Math.min(maxArenaX, tx + (dx >= 0 ? -160 : 160))
          );
          e.miniBossTelegraphKind = 'blink';
          e.miniBossTelegraphX = blinkX + e.width / 2;
          e.miniBossTelegraphY = cy;
        } else {
          e.miniBossTelegraphKind = actionIdx === 2 ? 'beam' : 'barrage';
          e.miniBossTelegraphX = tx;
          e.miniBossTelegraphY = ty;
        }
        if (e.windupTimer <= 0) {
          e.miniBossTelegraphKind = undefined;
          e.state = 'attack';
          e.stateTimer = 0.34;
          if (actionIdx === 0) {
            ctx.spawnShockwave(cx, cy, 58, '#f43f5e', 0.24);
            e.x = Math.max(
              minArenaX,
              Math.min(maxArenaX, (e.miniBossTelegraphX ?? cx) - e.width / 2)
            );
            const ncx = e.x + e.width / 2;
            const ncy = e.y + e.height / 2;
            const newAim = Math.atan2(ty - ncy, tx - ncx);
            ctx.spawnShockwave(ncx, ncy, 74, '#f43f5e', 0.28);
            const fan = enraged ? [-0.26, -0.13, 0, 0.13, 0.26] : [-0.16, 0, 0.16];
            for (const off of fan) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_slash', ncx, ncy, newAim + off, 500 * projSpeed, 12, dmg, 2.0, '#f43f5e')
              );
            }
          } else if (actionIdx === 1) {
            // 8-way (12-way enraged) crimson singularity orb ring
            const spokes = enraged ? 12 : 8;
            for (let i = 0; i < spokes; i++) {
              const a = (i * Math.PI * 2) / spokes + e.phase;
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'enemy_void', cx, cy, a, 385 * projSpeed, 9, dmg, 2.6, '#f43f5e')
              );
            }
            ctx.spawnShockwave(cx, cy, 76, '#f43f5e', 0.26);
          } else {
            // Homing judgment seekers + triple void-lance barrage
            const homingOffs = enraged ? [-0.45, 0.45] : [0];
            for (const off of homingOffs) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_homing', cx, cy, aim + off, 335 * projSpeed, 10, dmg, 2.8, '#facc15')
              );
            }
            for (const off of [-0.14, 0, 0.14]) {
              ctx.pushProjectile(
                makeEnemyProj(ctx.allocId, 'boss_beam', cx, cy, aim + off, 520 * projSpeed, 9, dmg, 2.1, '#f43f5e')
              );
            }
            ctx.spawnShockwave(cx, cy, 68, '#facc15', 0.25);
          }
          ctx.addShake(0.24);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.5 * recoverMult;
          e.fireCooldown = 1.0 * cadence;
        }
      } else {
        e.miniBossTelegraphKind = undefined;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && target && Math.abs(dx) < 740) {
          e.state = 'windup';
          e.windupTimer = enraged ? 0.3 : 0.36;
        }
      }
      ctx.checkBodyContact(e, alivePlayers, dmg);
      return;
    }
  }
}
