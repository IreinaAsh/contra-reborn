import { LOGICAL_HEIGHT, WATER_Y } from '../game/stages';
import type {
  BridgeSegment,
  Checkpoint,
  EnemyState,
  GameEvent,
  GameSnapshot,
  HazardZone,
  LightningArc,
  MeleeSlashArc,
  OrbitalBeamVfx,
  PickupEntity,
  Platform,
  PlayerState,
  Projectile,
  ShockwaveRing,
  SpecialSkillRuntime,
  SpecialSkillZone,
  StageTheme,
  StageVentHazard,
} from '../game/types';
import {
  isScrollPickup,
  isTacticalItemPickup,
  MELEE_WEAPON_DEFS,
  PICKUP_META,
  WEAPON_DEFS,
} from '../game/weapons';
import { MINI_BOSS_SPECS } from '../game/stageExtensions';
import { loadBackgroundImages, type LoadedGameImages } from './assets';
import { drawBossModel } from './bossRenderer';
import { drawSkeletalCommando } from './commandoRenderer';
import { ParticlePool } from './particlePool';

const SKY_PALETTES: Record<StageTheme, [string, string, string]> = {
  jungle: ['#0c1926', '#162c3a', '#1d3b42'],
  base: ['#070d18', '#0f1f38', '#172544'],
  waterfall: ['#081a2b', '#0c3552', '#164e63'],
  snow: ['#0b192c', '#1e3a5f', '#33597a'],
  energy: ['#1a0808', '#3b110d', '#5c1d10'],
  alien: ['#11071e', '#260b3d', '#3b114d'],
  abyss: ['#020c1b', '#062844', '#0b4163'],
  volcano: ['#1c0604', '#451208', '#7c200d'],
  orbital: ['#030414', '#0c1033', '#161b4d'],
  void: ['#14030c', '#2e061d', '#4c0b29'],
};

const FOG_COLORS: Record<StageTheme, string> = {
  jungle: 'rgba(13, 25, 34, 0.42)',
  base: 'rgba(13, 25, 34, 0.42)',
  waterfall: 'rgba(13, 25, 34, 0.42)',
  snow: 'rgba(186, 230, 253, 0.2)',
  energy: 'rgba(124, 45, 18, 0.45)',
  alien: 'rgba(59, 7, 100, 0.48)',
  abyss: 'rgba(8, 47, 73, 0.46)',
  volcano: 'rgba(124, 45, 18, 0.45)',
  orbital: 'rgba(30, 27, 75, 0.44)',
  void: 'rgba(136, 19, 55, 0.46)',
};

const WATER_PALETTES: Record<StageTheme, { top: string; deep: string; crest: string }> = {
  jungle: {
    top: 'rgba(11, 74, 102, 0.88)',
    deep: 'rgba(8, 47, 73, 0.85)',
    crest: 'rgba(186, 230, 253, 0.55)',
  },
  base: {
    top: 'rgba(15, 23, 42, 0.92)',
    deep: 'rgba(6, 12, 24, 0.96)',
    crest: 'rgba(56, 189, 248, 0.58)',
  },
  waterfall: {
    top: 'rgba(14, 116, 144, 0.88)',
    deep: 'rgba(8, 51, 68, 0.9)',
    crest: 'rgba(224, 242, 254, 0.78)',
  },
  snow: {
    top: 'rgba(12, 74, 110, 0.88)',
    deep: 'rgba(15, 23, 42, 0.92)',
    crest: 'rgba(186, 230, 253, 0.82)',
  },
  energy: {
    top: 'rgba(234, 88, 12, 0.9)',
    deep: 'rgba(154, 52, 18, 0.95)',
    crest: 'rgba(254, 240, 138, 0.85)',
  },
  alien: {
    top: 'rgba(101, 163, 13, 0.86)',
    deep: 'rgba(59, 7, 100, 0.94)',
    crest: 'rgba(217, 249, 157, 0.82)',
  },
  abyss: {
    top: 'rgba(3, 105, 161, 0.9)',
    deep: 'rgba(2, 20, 42, 0.96)',
    crest: 'rgba(125, 211, 252, 0.85)',
  },
  volcano: {
    top: 'rgba(255, 85, 0, 0.94)',
    deep: 'rgba(124, 20, 10, 0.98)',
    crest: 'rgba(254, 240, 138, 0.92)',
  },
  orbital: {
    top: 'rgba(30, 27, 75, 0.88)',
    deep: 'rgba(5, 6, 22, 0.96)',
    crest: 'rgba(129, 140, 248, 0.82)',
  },
  void: {
    top: 'rgba(159, 18, 57, 0.9)',
    deep: 'rgba(28, 3, 16, 0.98)',
    crest: 'rgba(250, 204, 21, 0.86)',
  },
};

export class HdContraRenderer {
  private images: LoadedGameImages;
  public particles: ParticlePool;
  private animTime = 0;
  private backdropTileCache = new Map<HTMLImageElement, HTMLCanvasElement>();
  private gradientCacheCtx: CanvasRenderingContext2D | null = null;
  private skyGradCache = new Map<StageTheme, CanvasGradient>();
  private fogGradCache = new Map<StageTheme, CanvasGradient>();
  private waterfallGradCache = new Map<number, CanvasGradient>();
  private widthGradCache = new Map<string, CanvasGradient>();

  constructor() {
    this.images = loadBackgroundImages();
    this.particles = new ParticlePool();
  }

  private ensureGradientCacheCtx(ctx: CanvasRenderingContext2D): void {
    if (this.gradientCacheCtx !== ctx) {
      this.gradientCacheCtx = ctx;
      this.skyGradCache.clear();
      this.fogGradCache.clear();
      this.waterfallGradCache.clear();
      this.widthGradCache.clear();
    }
  }

  public consumeEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shoot') {
        const def = ev.weapon ? WEAPON_DEFS[ev.weapon] : WEAPON_DEFS.rifle;
        this.particles.spawnMuzzle(ev.x, ev.y, def.accentColor, 1);
      } else if (ev.type === 'melee_slash') {
        if ((ev.level ?? 1) >= 2) {
          const mdef = ev.meleeWeapon ? MELEE_WEAPON_DEFS[ev.meleeWeapon] : MELEE_WEAPON_DEFS.vibro_blade;
          this.particles.spawnHitSparks(ev.x, ev.y, mdef.accentColor, (ev.level ?? 2) >= 3 ? 10 : 6);
        }
      } else if (ev.type === 'parry') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#22d3ee', 16);
        this.particles.spawnFloatingText(ev.x, ev.y - 22, ev.label || '完美弹反!', '#22d3ee');
      } else if (ev.type === 'dodge') {
        this.particles.spawnDust(ev.x, ev.y, 6);
      } else if (ev.type === 'double_jump') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#38bdf8', 10);
      } else if (ev.type === 'grapple_latch') {
        this.particles.spawnHitSparks(ev.x, ev.y, ev.heavy ? '#c084fc' : '#38bdf8', 12);
      } else if (ev.type === 'shield_shatter') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#38bdf8', 18);
        this.particles.spawnFloatingText(ev.x, ev.y - 24, ev.label || '护盾击碎!', '#fbbf24');
      } else if (ev.type === 'hit') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#fbbf24', 6);
      } else if (ev.type === 'shield_deflect') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#38bdf8', 9);
      } else if (ev.type === 'enemy_ko') {
        this.particles.spawnExplosion(ev.x, ev.y, !!ev.heavy);
      } else if (ev.type === 'explosion' || ev.type === 'bridge_boom' || ev.type === 'boss_defeat') {
        this.particles.spawnExplosion(ev.x, ev.y, true);
      } else if (ev.type === 'bridge_warn') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#f97316', 8);
      } else if (ev.type === 'jump' || ev.type === 'land') {
        this.particles.spawnDust(ev.x, ev.y, ev.type === 'land' ? 7 : 4);
      } else if (ev.type === 'pickup') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#fde047', 12);
      } else if (ev.type === 'cell_pickup') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#22d3ee', 8);
      } else if (ev.type === 'levelup') {
        this.particles.spawnExplosion(ev.x, ev.y, false);
        this.particles.spawnFloatingText(ev.x, ev.y - 24, ev.label || 'WEAPON UP!', '#38bdf8');
      } else if (ev.type === 'boss_phase') {
        this.particles.spawnExplosion(ev.x, ev.y, true);
        if (ev.label) this.particles.spawnFloatingText(ev.x, ev.y - 40, ev.label, '#f43f5e');
      } else if (ev.type === 'boss_laser') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#f43f5e', 14);
      } else if (ev.type === 'perfect_dodge') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#22d3ee', 14);
        this.particles.spawnFloatingText(ev.x, ev.y - 26, ev.label || '完美闪避!', '#facc15');
      } else if (ev.type === 'pogo_bounce') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#38bdf8', 12);
        this.particles.spawnFloatingText(ev.x, ev.y - 20, ev.label || '下劈弹跳!', '#38bdf8');
      } else if (ev.type === 'tactical_item') {
        this.particles.spawnExplosion(ev.x, ev.y, true);
        if (ev.label) this.particles.spawnFloatingText(ev.x, ev.y - 28, ev.label, '#facc15');
      } else if (ev.type === 'scroll_pickup') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#fde047', 16);
      } else if (ev.type === 'boss_shield_break') {
        this.particles.spawnExplosion(ev.x, ev.y, true);
        this.particles.spawnFloatingText(ev.x, ev.y - 36, ev.label || '护盾击碎!', '#facc15');
      } else if (ev.type === 'boss_repulse') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#fb7185', 18);
      } else if (ev.type === 'checkpoint') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#10b981', 20);
        this.particles.spawnFloatingText(ev.x, ev.y - 26, ev.label || '检查点激活!', '#34d399');
      } else if (ev.type === 'player_hurt') {
        this.particles.spawnHitSparks(ev.x, ev.y, '#ef4444', 14);
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
    snapshot: GameSnapshot,
    platforms: Platform[],
    dt: number
  ): number {
    this.animTime += dt;
    this.particles.update(dt);

    const scale = canvasHeight / LOGICAL_HEIGHT;
    const viewWidth = Math.max(960, Math.min(1440, canvasWidth / scale));
    // Snap camera translation to the device-pixel grid to eliminate scrolling subpixel shimmer
    const camX = Math.round(snapshot.cameraX * scale) / scale;

    this.ensureGradientCacheCtx(ctx);

    ctx.save();
    ctx.scale(scale, scale);

    // Camera shake offset (decaying trauma^2)
    const shakeAmp = snapshot.shakeTrauma * snapshot.shakeTrauma * 14;
    const shakeX = shakeAmp > 0.2 ? (Math.random() - 0.5) * 2 * shakeAmp : 0;
    const shakeY = shakeAmp > 0.2 ? (Math.random() - 0.5) * 2 * shakeAmp : 0;

    // 1. Multi-plane HD Parallax Backdrop (10 Stage Themes)
    this.drawParallaxBackdrop(ctx, viewWidth, camX, snapshot.stageTheme);

    // 2. World-space layers
    ctx.save();
    ctx.translate(-camX + shakeX, shakeY);

    // Distant landmarks (waterfalls, cyber corridors, snow peaks, furnaces, alien hive)
    this.drawWorldLandmarks(ctx, camX, viewWidth, snapshot.stageTheme);

    // Platforms & Ground
    for (const plat of platforms) {
      if (plat.x + plat.width < camX - 80 || plat.x > camX + viewWidth + 80) {
        continue;
      }
      this.drawPlatform(ctx, plat, camX, viewWidth);
    }

    // Destructible Bridges
    for (const seg of snapshot.bridges) {
      if (seg.x + seg.width < camX - 60 || seg.x > camX + viewWidth + 60) {
        continue;
      }
      this.drawBridgeSegment(ctx, seg);
    }

    // Tactical Death Checkpoints
    for (const cp of snapshot.checkpoints) {
      if (cp.x < camX - 80 || cp.x > camX + viewWidth + 80) {
        continue;
      }
      this.drawCheckpoint(ctx, cp, cp.index === snapshot.activeCheckpointIndex);
    }

    // Stage Environmental Vent Hazards (Laser Gates, Flame Jets, Ice Spikes, Acid Geysers)
    for (const vent of snapshot.vents) {
      if (vent.x + vent.width < camX - 60 || vent.x > camX + viewWidth + 60) {
        continue;
      }
      this.drawStageVent(ctx, vent);
    }

    // Incendiary / Cryo Hazard Zones
    for (const hz of snapshot.hazards) {
      if (hz.x + hz.width < camX - 60 || hz.x > camX + viewWidth + 60) {
        continue;
      }
      this.drawHazardZone(ctx, hz);
    }

    // Stage Boss (10 Bespoke Multi-Part 2D HD Boss Models)
    if (snapshot.boss.x < camX + viewWidth + 180) {
      drawBossModel(ctx, snapshot.boss, camX, this.animTime);
      if (snapshot.boss.active && !snapshot.boss.defeated && snapshot.boss.specialSkill) {
        this.drawSpecialSkillActorOverlay(
          ctx,
          snapshot.boss.specialSkill,
          snapshot.boss.x + snapshot.boss.coreOffsetX,
          snapshot.boss.y + snapshot.boss.coreOffsetY,
          78,
          snapshot.boss.y - 24
        );
      }
    }

    // Boss & Mini-Boss Special Skill Arena Zones (pillars, sweep beams, tethers, restrict fields, cursed traps)
    if (snapshot.specialSkillZones && snapshot.specialSkillZones.length > 0) {
      for (const z of snapshot.specialSkillZones) {
        this.drawSpecialSkillZone(ctx, z);
      }
    }

    // Pickups (viewport-culled)
    const pkLeft = camX - 60;
    const pkRight = camX + viewWidth + 60;
    for (const pk of snapshot.pickups) {
      if (pk.x < pkLeft || pk.x > pkRight) continue;
      this.drawPickup(ctx, pk);
    }

    // Enemies
    for (const e of snapshot.enemies) {
      if (!e.activated) continue;
      if (e.x + e.width < camX - 80 || e.x > camX + viewWidth + 80) {
        continue;
      }
      this.drawEnemy(ctx, e);
      if (e.state !== 'ko') {
        this.drawEnemyTacticalOverlay(ctx, e, snapshot.players);
      }
    }

    // Players (P2 then P1 so P1 slightly foregrounds on overlap)
    for (const idx of [1, 0] as const) {
      const p = snapshot.players[idx];
      if (!p.active || p.dead) continue;
      this.drawPlayer(ctx, p);
      this.drawPlayerStatusOverlay(ctx, p);
    }

    // Glowing Melee Slash Arcs
    for (const sl of snapshot.slashes) {
      this.drawMeleeSlash(ctx, sl);
    }

    // Expanding Energy Shockwave Rings
    for (const sw of snapshot.shockwaves) {
      this.drawShockwaveRing(ctx, sw);
    }

    // Jagged Chain Lightning Arcs
    for (const arc of snapshot.lightningArcs) {
      this.drawLightningArc(ctx, arc);
    }

    // Orbital Ion Strike Beams (Single-use map weapon VFX)
    for (const ob of snapshot.orbitalBeams) {
      this.drawOrbitalBeam(ctx, ob);
    }

    // Projectiles (two-pass viewport-culled: player fire underneath, enemy bullets ALWAYS crisp on top)
    const projLeft = camX - 110;
    const projRight = camX + viewWidth + 110;
    for (const b of snapshot.projectiles) {
      if (b.owner === 'enemy' || b.x < projLeft || b.x > projRight) continue;
      this.drawProjectile(ctx, b);
    }
    for (const b of snapshot.projectiles) {
      if (b.owner !== 'enemy' || b.x < projLeft || b.x > projRight) continue;
      this.drawProjectile(ctx, b);
    }

    // Particles & Floating callouts (viewport-culled)
    this.particles.render(ctx, camX, viewWidth);

    // Foreground Themed Abyss Pool (River / Reactor / Glacier / Magma / Acid)
    this.drawWaterLayer(ctx, camX, viewWidth, snapshot.stageTheme);

    ctx.restore();

    // Subtle atmospheric lighting vignette & low-HP peripheral cue
    this.drawAtmosphereOverlay(ctx, viewWidth, snapshot);

    ctx.restore();
    return viewWidth;
  }

  private drawParallaxBackdrop(
    ctx: CanvasRenderingContext2D,
    viewWidth: number,
    cameraX: number,
    theme: StageTheme
  ): void {
    let skyGrad = this.skyGradCache.get(theme);
    if (!skyGrad) {
      const [topC, midC, botC] = SKY_PALETTES[theme];
      skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      skyGrad.addColorStop(0, topC);
      skyGrad.addColorStop(0.55, midC);
      skyGrad.addColorStop(1, botC);
      this.skyGradCache.set(theme, skyGrad);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, viewWidth, LOGICAL_HEIGHT);

    if (theme === 'jungle') {
      const fortressBlend = Math.max(0, Math.min(1, (cameraX - 3100) / 1100));
      if (this.images.jungleSkyBg && fortressBlend < 1) {
        ctx.save();
        ctx.globalAlpha = 1 - fortressBlend;
        this.drawTiledBackdropImage(ctx, this.images.jungleSkyBg, viewWidth, cameraX * 0.14);
        ctx.restore();
      }
      if (this.images.fortressBg && fortressBlend > 0) {
        ctx.save();
        ctx.globalAlpha = fortressBlend;
        this.drawTiledBackdropImage(ctx, this.images.fortressBg, viewWidth, cameraX * 0.16);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(7, 12, 20, 0.28)';
      ctx.fillRect(0, 0, viewWidth, LOGICAL_HEIGHT);

      if (fortressBlend > 0.15) {
        ctx.save();
        ctx.globalAlpha = fortressBlend * 0.14;
        for (let i = 0; i < 3; i++) {
          const bx =
            (((i * 440 - cameraX * 0.25) % (viewWidth + 400)) + viewWidth + 400) %
              (viewWidth + 400) -
            200;
          const sway = Math.sin(this.animTime * (0.7 + i * 0.25) + i * 2) * 160;
          ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
          ctx.beginPath();
          ctx.moveTo(bx - 16, LOGICAL_HEIGHT);
          ctx.lineTo(bx + 16, LOGICAL_HEIGHT);
          ctx.lineTo(bx + sway + 115, 0);
          ctx.lineTo(bx + sway - 115, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (theme === 'base') {
      // Stage 2: High-Tech Armored Base Interior with distant fortress texture & reactor struts
      if (this.images.fortressBg) {
        ctx.save();
        ctx.globalAlpha = 0.26;
        this.drawTiledBackdropImage(ctx, this.images.fortressBg, viewWidth, cameraX * 0.12);
        ctx.restore();
      }
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2;
      const gridOff = -(cameraX * 0.18) % 90;
      for (let gx = gridOff; gx < viewWidth + 90; gx += 90) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_HEIGHT);
        ctx.stroke();
      }
      for (let gy = 70; gy < LOGICAL_HEIGHT; gy += 90) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(viewWidth, gy);
        ctx.stroke();
      }
      // Glowing security corridor perspective pillars
      const pillOff = -(cameraX * 0.28) % 260;
      for (let px = pillOff - 260; px < viewWidth + 260; px += 260) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(px, 0, 56, LOGICAL_HEIGHT);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillRect(px + 24, 30, 8, LOGICAL_HEIGHT - 80);
      }
      ctx.restore();
    } else if (theme === 'waterfall') {
      // Stage 3: Towering Misty Canyon Cliffs + Distant Twin Cascades
      if (this.images.jungleSkyBg) {
        ctx.save();
        ctx.globalAlpha = 0.32;
        this.drawTiledBackdropImage(ctx, this.images.jungleSkyBg, viewWidth, cameraX * 0.1);
        ctx.restore();
      }
      ctx.save();
      const cliffOff = -(cameraX * 0.2) % 380;
      for (let cx = cliffOff - 380; cx < viewWidth + 380; cx += 380) {
        ctx.fillStyle = 'rgba(12, 34, 48, 0.78)';
        ctx.beginPath();
        ctx.moveTo(cx, LOGICAL_HEIGHT);
        ctx.lineTo(cx + 35, 90);
        ctx.lineTo(cx + 150, 60);
        ctx.lineTo(cx + 210, LOGICAL_HEIGHT);
        ctx.closePath();
        ctx.fill();

        // Distant background waterfall ribbon
        ctx.fillStyle = 'rgba(125, 211, 252, 0.26)';
        ctx.fillRect(cx + 235, 40, 84, LOGICAL_HEIGHT);
      }
      ctx.restore();
    } else if (theme === 'snow') {
      // Stage 4: Polar Aurora Sky + Jagged Glacial Peaks + Falling Blizzard Snowflakes
      ctx.save();
      // Subtle arctic aurora ribbons (cached gradient)
      const vwKey = Math.round(viewWidth);
      const auroraKey = `aurora:${vwKey}`;
      let auroraGrad = this.widthGradCache.get(auroraKey);
      if (!auroraGrad) {
        auroraGrad = ctx.createLinearGradient(0, 20, viewWidth, 210);
        auroraGrad.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
        auroraGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.18)');
        auroraGrad.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
        this.widthGradCache.set(auroraKey, auroraGrad);
      }
      ctx.fillStyle = auroraGrad;
      ctx.beginPath();
      ctx.moveTo(0, 145);
      for (let x = 0; x <= viewWidth; x += 80) {
        ctx.lineTo(x, 110 + Math.sin(x * 0.008 + this.animTime * 0.8) * 35);
      }
      ctx.lineTo(viewWidth, 220);
      ctx.lineTo(0, 220);
      ctx.closePath();
      ctx.fill();

      // Distant jagged snow-capped mountain range
      const mtnOff = -(cameraX * 0.16) % 420;
      for (let mx = mtnOff - 420; mx < viewWidth + 420; mx += 420) {
        ctx.fillStyle = '#1e3550';
        ctx.beginPath();
        ctx.moveTo(mx, LOGICAL_HEIGHT);
        ctx.lineTo(mx + 140, 140);
        ctx.lineTo(mx + 255, 290);
        ctx.lineTo(mx + 350, 175);
        ctx.lineTo(mx + 440, LOGICAL_HEIGHT);
        ctx.closePath();
        ctx.fill();
        // Snow cap highlights
        ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
        ctx.beginPath();
        ctx.moveTo(mx + 140, 140);
        ctx.lineTo(mx + 108, 205);
        ctx.lineTo(mx + 140, 192);
        ctx.lineTo(mx + 174, 208);
        ctx.closePath();
        ctx.fill();
      }
      // Drifting blizzard snowflakes (single batched path)
      ctx.fillStyle = 'rgba(240, 249, 255, 0.72)';
      ctx.beginPath();
      for (let i = 0; i < 42; i++) {
        const sx =
          (((i * 97 - this.animTime * (65 + (i % 4) * 28) - cameraX * 0.3) % (viewWidth + 40)) +
            viewWidth +
            40) %
            (viewWidth + 40) -
          20;
        const sy = ((i * 53 + this.animTime * (55 + (i % 5) * 18)) % (LOGICAL_HEIGHT + 20)) - 10;
        const r = 1.5 + (i % 3) * 0.8;
        ctx.moveTo(sx + r, sy);
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    } else if (theme === 'energy') {
      // Stage 5: High-Energy Industrial Foundry with Molten Furnaces & Rising Sparks
      if (this.images.fortressBg) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        this.drawTiledBackdropImage(ctx, this.images.fortressBg, viewWidth, cameraX * 0.14);
        ctx.restore();
      }
      ctx.save();
      const colOff = -(cameraX * 0.24) % 320;
      for (let fx = colOff - 320; fx < viewWidth + 320; fx += 320) {
        // Massive molten slag pipes & furnace arches
        ctx.fillStyle = 'rgba(28, 12, 10, 0.82)';
        ctx.fillRect(fx, 0, 74, LOGICAL_HEIGHT);
        const glow = 0.45 + Math.sin(this.animTime * 4 + fx) * 0.2;
        ctx.fillStyle = `rgba(249, 115, 22, ${glow})`;
        ctx.fillRect(fx + 26, 60, 22, LOGICAL_HEIGHT - 120);
      }
      // Rising foundry embers (batched by color)
      for (let parity = 0; parity < 2; parity++) {
        ctx.fillStyle = parity === 0 ? 'rgba(251, 146, 60, 0.8)' : 'rgba(254, 240, 138, 0.75)';
        ctx.beginPath();
        for (let i = parity; i < 34; i += 2) {
          const ex = (((i * 113 - cameraX * 0.25) % viewWidth) + viewWidth) % viewWidth;
          const ey =
            LOGICAL_HEIGHT -
            (((i * 67 + this.animTime * (75 + (i % 4) * 24)) % (LOGICAL_HEIGHT + 40)) - 20);
          const r = 1.6 + (i % 3) * 0.7;
          ctx.moveTo(ex + r, ey);
          ctx.arc(ex, ey, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'alien') {
      // Stage 6: Red Falcon Alien Hive Cavern with Biomechanical Ribs & Spores
      ctx.save();
      const ribOff = -(cameraX * 0.22) % 240;
      ctx.strokeStyle = 'rgba(126, 34, 206, 0.48)';
      ctx.lineWidth = 22;
      ctx.beginPath();
      for (let rx = ribOff - 240; rx < viewWidth + 240; rx += 240) {
        ctx.moveTo(rx + 20, 0);
        ctx.quadraticCurveTo(rx + 125, LOGICAL_HEIGHT * 0.5, rx + 20, LOGICAL_HEIGHT);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let rx = ribOff - 240; rx < viewWidth + 240; rx += 240) {
        ctx.moveTo(rx + 28, 0);
        ctx.quadraticCurveTo(rx + 128, LOGICAL_HEIGHT * 0.5, rx + 28, LOGICAL_HEIGHT);
      }
      ctx.stroke();

      // Floating glowing alien bio-spores (batched by color)
      for (let parity = 0; parity < 2; parity++) {
        ctx.fillStyle = parity === 0 ? 'rgba(232, 121, 249, 0.6)' : 'rgba(132, 204, 22, 0.55)';
        ctx.beginPath();
        for (let i = parity; i < 30; i += 2) {
          const sx =
            (((i * 109 + Math.sin(this.animTime + i) * 35 - cameraX * 0.2) % viewWidth) + viewWidth) %
            viewWidth;
          const sy =
            LOGICAL_HEIGHT -
            (((i * 71 + this.animTime * (28 + (i % 3) * 14)) % LOGICAL_HEIGHT) + 10);
          const r = 2 + (i % 3);
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'abyss') {
      // Stage 7: Underwater Abyssal Trench + Sunbeams + Rising Bioluminescent Bubbles
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const rx =
          (((i * 380 - cameraX * 0.14) % (viewWidth + 320)) + viewWidth + 320) % (viewWidth + 320) - 160;
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + 120, 0);
        ctx.lineTo(rx + 260, LOGICAL_HEIGHT);
        ctx.lineTo(rx + 90, LOGICAL_HEIGHT);
        ctx.closePath();
      }
      ctx.fill();
      // Distant submerged steel bulkheads & sonar arches
      const archOff = -(cameraX * 0.2) % 360;
      for (let ax = archOff - 360; ax < viewWidth + 360; ax += 360) {
        ctx.fillStyle = 'rgba(4, 24, 43, 0.72)';
        ctx.fillRect(ax, 80, 62, LOGICAL_HEIGHT);
        ctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
        ctx.fillRect(ax + 24, 110, 12, 240);
      }
      // Rising underwater bubbles (single batched stroke)
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const bx = (((i * 89 - cameraX * 0.24 + Math.sin(this.animTime * 2 + i) * 14) % viewWidth) + viewWidth) % viewWidth;
        const by = LOGICAL_HEIGHT - (((i * 73 + this.animTime * (45 + (i % 4) * 18)) % (LOGICAL_HEIGHT + 30)) - 15);
        const r = 2 + (i % 4) * 1.3;
        ctx.moveTo(bx + r, by);
        ctx.arc(bx, by, r, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    } else if (theme === 'volcano') {
      // Stage 8: Erupting Magma Caldera Peaks + Glowing Lava Falls + Rising Ash Embers
      ctx.save();
      const peakOff = -(cameraX * 0.16) % 440;
      for (let vx = peakOff - 440; vx < viewWidth + 440; vx += 440) {
        ctx.fillStyle = '#290d0a';
        ctx.beginPath();
        ctx.moveTo(vx, LOGICAL_HEIGHT);
        ctx.lineTo(vx + 150, 115);
        ctx.lineTo(vx + 220, 115);
        ctx.lineTo(vx + 390, LOGICAL_HEIGHT);
        ctx.closePath();
        ctx.fill();
        // Distant glowing lava cascade down caldera wall
        ctx.fillStyle = 'rgba(255, 85, 0, 0.48)';
        ctx.fillRect(vx + 174, 118, 22, LOGICAL_HEIGHT - 118);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.52)';
        ctx.fillRect(vx + 181, 118, 8, LOGICAL_HEIGHT - 118);
      }
      for (let parity = 0; parity < 2; parity++) {
        ctx.fillStyle = parity === 0 ? 'rgba(255, 85, 0, 0.85)' : 'rgba(253, 224, 71, 0.85)';
        ctx.beginPath();
        for (let i = parity; i < 40; i += 2) {
          const ex = (((i * 101 - cameraX * 0.28) % viewWidth) + viewWidth) % viewWidth;
          const ey = LOGICAL_HEIGHT - (((i * 61 + this.animTime * (85 + (i % 4) * 26)) % (LOGICAL_HEIGHT + 30)) - 15);
          const r = 1.8 + (i % 3);
          ctx.moveTo(ex + r, ey);
          ctx.arc(ex, ey, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'orbital') {
      // Stage 9: Deep Space Starfield + Glowing Blue Earth Curvature Horizon + Orbital Hull Trusses
      ctx.save();
      for (let i = 0; i < 72; i++) {
        const sx = (((i * 137 - cameraX * (0.04 + (i % 3) * 0.03)) % viewWidth) + viewWidth) % viewWidth;
        const sy = (i * 83) % (LOGICAL_HEIGHT * 0.72);
        const tw = 0.45 + Math.sin(this.animTime * 4 + i) * 0.4;
        ctx.fillStyle = `rgba(224, 231, 255, ${tw})`;
        ctx.fillRect(sx, sy, (i % 3) + 1.2, (i % 3) + 1.2);
      }
      // Glowing Earth Horizon Arc in distant background (cached gradient)
      const earthKey = `earth:${Math.round(viewWidth)}`;
      let earthGrad = this.widthGradCache.get(earthKey);
      if (!earthGrad) {
        earthGrad = ctx.createRadialGradient(viewWidth * 0.55, LOGICAL_HEIGHT + 340, 320, viewWidth * 0.55, LOGICAL_HEIGHT + 340, 620);
        earthGrad.addColorStop(0, '#0284c7');
        earthGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.36)');
        earthGrad.addColorStop(1, 'rgba(99, 102, 241, 0)');
        this.widthGradCache.set(earthKey, earthGrad);
      }
      ctx.fillStyle = earthGrad;
      ctx.beginPath();
      ctx.arc(viewWidth * 0.55, LOGICAL_HEIGHT + 340, 620, Math.PI, Math.PI * 2);
      ctx.fill();
      // Distant Starship Rib Frames
      const trussOff = -(cameraX * 0.22) % 340;
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.26)';
      ctx.lineWidth = 4;
      for (let tx = trussOff - 340; tx < viewWidth + 340; tx += 340) {
        ctx.strokeRect(tx, 24, 140, LOGICAL_HEIGHT - 60);
      }
      ctx.restore();
    } else if (theme === 'void') {
      // Stage 10: Fractured Crimson-Gold Astral Dimension + Giant Floating Monoliths & Runes
      ctx.save();
      // Pulsing Crimson Rift Horizon (cached gradient)
      const riftKey = `rift:${Math.round(viewWidth)}`;
      let riftGrad = this.widthGradCache.get(riftKey);
      if (!riftGrad) {
        riftGrad = ctx.createRadialGradient(viewWidth * 0.65, 220, 20, viewWidth * 0.65, 220, 420);
        riftGrad.addColorStop(0, 'rgba(244, 63, 94, 0.42)');
        riftGrad.addColorStop(0.5, 'rgba(136, 19, 55, 0.18)');
        riftGrad.addColorStop(1, 'rgba(20, 3, 12, 0)');
        this.widthGradCache.set(riftKey, riftGrad);
      }
      ctx.fillStyle = riftGrad;
      ctx.fillRect(0, 0, viewWidth, LOGICAL_HEIGHT);
      // Floating Fractured Astral Pillars
      const monoOff = -(cameraX * 0.18) % 300;
      for (let mx = monoOff - 300; mx < viewWidth + 300; mx += 300) {
        const floatY = Math.sin(this.animTime * 1.6 + mx * 0.01) * 18;
        ctx.fillStyle = 'rgba(30, 8, 28, 0.85)';
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 2;
        ctx.fillRect(mx + 40, 95 + floatY, 44, 240);
        ctx.strokeRect(mx + 40, 95 + floatY, 44, 240);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.6)';
        ctx.fillRect(mx + 58, 125 + floatY, 8, 160);
      }
      // Drifting Golden-Crimson Astral Sparks (batched by color)
      for (let parity = 0; parity < 2; parity++) {
        ctx.fillStyle = parity === 0 ? 'rgba(244, 63, 94, 0.78)' : 'rgba(254, 240, 138, 0.78)';
        ctx.beginPath();
        for (let i = parity; i < 36; i += 2) {
          const vx = (((i * 119 - cameraX * 0.22) % viewWidth) + viewWidth) % viewWidth;
          const vy = (((i * 77 + Math.sin(this.animTime * 2 + i) * 30) % LOGICAL_HEIGHT) + LOGICAL_HEIGHT) % LOGICAL_HEIGHT;
          ctx.moveTo(vx + 2.2, vy);
          ctx.arc(vx, vy, 2.2, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    }

    // Soft atmospheric valley fog band near bottom behind platforms (cached gradient)
    let fogGrad = this.fogGradCache.get(theme);
    if (!fogGrad) {
      fogGrad = ctx.createLinearGradient(0, 440, 0, LOGICAL_HEIGHT);
      fogGrad.addColorStop(0, 'rgba(9, 17, 26, 0)');
      fogGrad.addColorStop(0.65, FOG_COLORS[theme]);
      fogGrad.addColorStop(1, 'rgba(9, 17, 26, 0.78)');
      this.fogGradCache.set(theme, fogGrad);
    }
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 440, viewWidth, LOGICAL_HEIGHT - 440);
  }

  private getPreScaledBackdropTile(img: HTMLImageElement): HTMLCanvasElement | HTMLImageElement {
    const cached = this.backdropTileCache.get(img);
    if (cached) return cached;
    if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      return img;
    }
    if (typeof document === 'undefined') {
      return img;
    }
    const drawH = LOGICAL_HEIGHT;
    const drawW = Math.max(1, Math.round((img.naturalWidth / img.naturalHeight) * drawH));
    const offscreen = document.createElement('canvas');
    offscreen.width = drawW;
    offscreen.height = drawH;
    const offCtx = offscreen.getContext('2d', { alpha: false });
    if (!offCtx) return img;
    offCtx.imageSmoothingEnabled = true;
    offCtx.imageSmoothingQuality = 'high';
    offCtx.drawImage(img, 0, 0, drawW, drawH);
    this.backdropTileCache.set(img, offscreen);
    return offscreen;
  }

  private drawTiledBackdropImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    viewWidth: number,
    scrollX: number
  ): void {
    const source = this.getPreScaledBackdropTile(img);
    const drawH = LOGICAL_HEIGHT;
    const drawW =
      source instanceof HTMLCanvasElement
        ? source.width
        : Math.max(1, Math.round((source.width / Math.max(1, source.height)) * drawH));
    const offset = -(((scrollX % drawW) + drawW) % drawW);
    for (let x = offset; x < viewWidth; x += drawW) {
      ctx.drawImage(source, Math.floor(x), 0, drawW + 1, drawH);
    }
  }

  private drawWorldLandmarks(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    viewWidth: number,
    theme: StageTheme
  ): void {
    if (theme === 'jungle') {
      // Midground dark-silhouette jungle palms & rocky pillars
      if (cameraX < 2500) {
        ctx.save();
        for (let tx = 140; tx < 2200; tx += 340) {
          if (tx < cameraX - 180 || tx > cameraX + viewWidth + 180) continue;
          ctx.strokeStyle = 'rgba(16, 30, 26, 0.72)';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(tx, WATER_Y);
          ctx.quadraticCurveTo(tx + 22, 460, tx - 10, 240);
          ctx.stroke();

          ctx.fillStyle = 'rgba(20, 44, 34, 0.75)';
          for (let f = -2; f <= 2; f++) {
            ctx.beginPath();
            ctx.ellipse(tx - 10 + f * 32, 232 + Math.abs(f) * 14, 46, 11, f * 0.34, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Iconic animated HD Jungle Waterfall (x = 1510..1900)
      this.drawAnimatedWaterfall(ctx, 1510, 390, 130, cameraX, viewWidth);

      // Organic drooping tropical vines
      if (cameraX < 2150) {
        ctx.save();
        for (let vx = 210; vx < 2050; vx += 310) {
          if (vx < cameraX - 90 || vx > cameraX + viewWidth + 90) continue;
          const sway = Math.sin(this.animTime * 1.4 + vx * 0.01) * 18;
          const len = 105 + (vx % 75);
          ctx.strokeStyle = '#1b4332';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(vx, 0);
          ctx.quadraticCurveTo(vx + sway * 0.5, len * 0.55, vx + sway, len);
          ctx.stroke();

          for (let step = 0.35; step <= 1; step += 0.22) {
            const lx = vx + sway * step;
            const ly = len * step;
            const side = Math.round(step * 10) % 2 === 0 ? 1 : -1;
            ctx.fillStyle = step > 0.7 ? '#2d6a4f' : '#1b4332';
            ctx.beginPath();
            ctx.ellipse(lx + side * 7, ly, 9, 4, side * 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Steel truss support arches under Bridge 1 & Bridge 2
      for (const bx of [2210, 3090]) {
        if (bx + 560 < cameraX - 60 || bx > cameraX + viewWidth + 60) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(bx + 270, 590, 270, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (theme === 'waterfall') {
      // Stage 3: Multiple colossal roaring waterfalls cascading down the canyon!
      for (const [wx, ww] of [
        [780, 320],
        [2050, 420],
        [3520, 380],
        [4920, 460],
      ]) {
        this.drawAnimatedWaterfall(ctx, wx, ww, 40, cameraX, viewWidth);
      }
      return;
    }

    if (theme === 'base') {
      // Stage 2: Base bulkhead arches & glowing data screens
      ctx.save();
      for (let bx = 320; bx < 6000; bx += 480) {
        if (bx + 240 < cameraX || bx > cameraX + viewWidth + 120) continue;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.fillRect(bx, 110, 180, 110);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, 110, 180, 110);
        const pulse = 0.4 + Math.sin(this.animTime * 5 + bx) * 0.25;
        ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
        ctx.fillRect(bx + 14, 132, 90, 10);
        ctx.fillRect(bx + 14, 152, 136, 8);
        ctx.fillRect(bx + 14, 170, 62, 8);
      }
      ctx.restore();
      return;
    }

    if (theme === 'snow') {
      // Stage 4: Frozen pine silhouettes & radar towers
      ctx.save();
      for (let px = 260; px < 6200; px += 410) {
        if (px < cameraX - 160 || px > cameraX + viewWidth + 160) continue;
        ctx.fillStyle = 'rgba(30, 58, 95, 0.72)';
        ctx.beginPath();
        ctx.moveTo(px, 280);
        ctx.lineTo(px - 52, WATER_Y);
        ctx.lineTo(px + 52, WATER_Y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
        ctx.beginPath();
        ctx.moveTo(px, 280);
        ctx.lineTo(px - 24, 360);
        ctx.lineTo(px + 24, 360);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (theme === 'energy') {
      // Stage 5: Overhead iron crane beams & glowing plasma conduits
      ctx.save();
      for (let cx = 240; cx < 6300; cx += 520) {
        if (cx + 220 < cameraX || cx > cameraX + viewWidth + 140) continue;
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, WATER_Y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.beginPath();
        ctx.arc(cx, 180 + Math.sin(this.animTime * 3 + cx) * 14, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (theme === 'alien') {
      // Stage 6: Pulsating Alien Egg Clusters & Bio-Tendrils hanging from ceiling
      ctx.save();
      for (let ax = 280; ax < 6400; ax += 390) {
        if (ax < cameraX - 140 || ax > cameraX + viewWidth + 140) continue;
        const pulse = 1 + Math.sin(this.animTime * 4 + ax) * 0.08;
        ctx.fillStyle = 'rgba(74, 4, 78, 0.72)';
        ctx.strokeStyle = 'rgba(217, 70, 239, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ax, 120, 28 * pulse, 44 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(163, 230, 53, 0.42)';
        ctx.beginPath();
        ctx.arc(ax, 126, 12 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawAnimatedWaterfall(
    ctx: CanvasRenderingContext2D,
    wfX: number,
    wfW: number,
    topY: number,
    cameraX: number,
    viewWidth: number
  ): void {
    if (wfX + wfW <= cameraX - 100 || wfX >= cameraX + viewWidth + 100) return;
    let grad = this.waterfallGradCache.get(topY);
    if (!grad) {
      grad = ctx.createLinearGradient(0, topY, 0, WATER_Y);
      grad.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.48)');
      grad.addColorStop(1, 'rgba(14, 116, 144, 0.72)');
      this.waterfallGradCache.set(topY, grad);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(wfX, topY, wfW, WATER_Y - topY);

    ctx.save();
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.56)';
    ctx.lineWidth = 5;
    const ribbonCount = Math.max(8, Math.floor(wfW / 32));
    const visL = cameraX - 32;
    const visR = cameraX + viewWidth + 32;
    ctx.beginPath();
    for (let i = 0; i < ribbonCount; i++) {
      const rx = wfX + 18 + i * 32;
      if (rx < visL || rx > visR) continue;
      const speed = 260 + (i % 3) * 75;
      const offset = (this.animTime * speed + i * 97) % 520;
      for (let y = topY + offset - 520; y < WATER_Y; y += 130) {
        const y0 = Math.max(topY, y);
        const y1 = Math.min(WATER_Y, y + 72);
        if (y1 <= y0) continue;
        ctx.moveTo(rx, y0);
        ctx.lineTo(rx, y1);
      }
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(224, 242, 254, 0.26)';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const mx = wfX + 35 + i * (wfW / 7) + Math.sin(this.animTime * 2 + i) * 14;
      const my = WATER_Y - 6 + Math.cos(this.animTime * 2.6 + i) * 5;
      ctx.moveTo(mx + 46, my);
      ctx.arc(mx, my, 46, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawStageVent(ctx: CanvasRenderingContext2D, vent: StageVentHazard): void {
    const cx = vent.x + vent.width / 2;
    const baseY = vent.y + vent.height;
    ctx.save();

    // Emitter Nozzle / Base Pedestal
    ctx.fillStyle =
      vent.kind === 'acid_geyser'
        ? '#581c87'
        : vent.kind === 'ice_spike'
          ? '#0e7490'
          : '#334155';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2;
    ctx.fillRect(vent.x - 4, baseY - 12, vent.width + 8, 14);
    ctx.strokeRect(vent.x - 4, baseY - 12, vent.width + 8, 14);

    if (vent.telegraph) {
      const blink = 0.45 + Math.sin(this.animTime * 32) * 0.35;
      const warnColor =
        vent.kind === 'laser_gate'
          ? `rgba(244, 63, 94, ${blink})`
          : vent.kind === 'flame_jet'
            ? `rgba(249, 115, 22, ${blink})`
            : vent.kind === 'ice_spike'
              ? `rgba(56, 189, 248, ${blink})`
              : `rgba(163, 230, 53, ${blink})`;
      ctx.strokeStyle = warnColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 12);
      ctx.lineTo(cx, vent.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = warnColor;
      ctx.beginPath();
      ctx.arc(cx, baseY - 12, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (vent.active) {
      if (vent.kind === 'laser_gate') {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.fillRect(vent.x - 4, vent.y, vent.width + 8, vent.height);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx - 5, vent.y, 10, vent.height);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(cx - 2, vent.y, 4, vent.height);
      } else if (vent.kind === 'flame_jet') {
        const flicker = Math.sin(this.animTime * 48 + vent.x * 0.05) * 6;
        const grad = ctx.createLinearGradient(cx, baseY, cx, vent.y);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f97316');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0.25)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(vent.x, baseY - 10);
        ctx.quadraticCurveTo(cx + flicker, vent.y + vent.height * 0.4, cx, vent.y);
        ctx.quadraticCurveTo(cx - flicker, vent.y + vent.height * 0.4, vent.x + vent.width, baseY - 10);
        ctx.closePath();
        ctx.fill();
      } else if (vent.kind === 'ice_spike') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(vent.x, baseY - 10);
        ctx.lineTo(cx, vent.y);
        ctx.lineTo(vent.x + vent.width, baseY - 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // acid_geyser
        const grad = ctx.createLinearGradient(cx, baseY, cx, vent.y);
        grad.addColorStop(0, '#bef264');
        grad.addColorStop(0.55, '#84cc16');
        grad.addColorStop(1, 'rgba(132, 204, 22, 0.25)');
        ctx.fillStyle = grad;
        ctx.fillRect(vent.x + 2, vent.y, vent.width - 4, vent.height - 10);
        ctx.fillStyle = '#ecfccb';
        ctx.beginPath();
        ctx.arc(cx, vent.y + 8, vent.width * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawCheckpoint(ctx: CanvasRenderingContext2D, cp: Checkpoint, isCurrent: boolean): void {
    const x = cp.x;
    const baseY = cp.y;
    const active = cp.activated;
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 5.2 + cp.index);

    ctx.save();

    // Vertical holographic light beam when activated
    if (active) {
      const beamGrad = ctx.createLinearGradient(x, baseY - 12, x, baseY - 135);
      beamGrad.addColorStop(0, isCurrent ? 'rgba(16, 185, 129, 0.34)' : 'rgba(56, 189, 248, 0.2)');
      beamGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(x - 16, baseY - 135, 32, 125);
    }

    // Armored pedestal base
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 20, baseY);
    ctx.lineTo(x - 14, baseY - 12);
    ctx.lineTo(x + 14, baseY - 12);
    ctx.lineTo(x + 20, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central tactical mast
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 4, baseY - 62, 8, 50);
    ctx.strokeRect(x - 4, baseY - 62, 8, 50);

    // Side stabilizer fins
    ctx.fillStyle = active ? '#059669' : '#475569';
    ctx.fillRect(x - 12, baseY - 52, 8, 5);
    ctx.fillRect(x + 4, baseY - 52, 8, 5);

    // Floating holographic diamond crystal
    const crystalY = baseY - 76 + Math.sin(this.animTime * 3.4 + cp.index) * 3.5;
    if (active) {
      ctx.fillStyle = isCurrent
        ? `rgba(52, 211, 153, ${0.28 + pulse * 0.24})`
        : `rgba(56, 189, 248, ${0.22 + pulse * 0.18})`;
      ctx.beginPath();
      ctx.arc(x, crystalY, 17 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = active ? (isCurrent ? '#34d399' : '#38bdf8') : '#64748b';
    ctx.strokeStyle = active ? '#ecfdf5' : '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, crystalY - 13);
    ctx.lineTo(x + 10, crystalY);
    ctx.lineTo(x, crystalY + 13);
    ctx.lineTo(x - 10, crystalY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp CP label plate
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#a7f3d0' : '#94a3b8';
    ctx.fillText(`CP${cp.index}`, x, baseY - 96);

    ctx.restore();
  }

  private drawPlatform(
    ctx: CanvasRenderingContext2D,
    p: Platform,
    cameraX: number,
    viewWidth: number
  ): void {
    // Collapsed crumble deck: render faint warning wireframe + respawn bar only
    if (p.surface === 'crumble' && p.crumbleState === 'collapsed') {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.strokeRect(p.x + 1, p.y + 1, p.width - 2, Math.min(14, p.height - 2));
      const pct = Math.max(0, Math.min(1, 1 - (p.crumbleTimer ?? 0) / 3.0));
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.fillRect(p.x + 6, p.y + 5, (p.width - 12) * pct, 3);
      ctx.restore();
      return;
    }

    // Intangible phase deck: translucent holographic blueprint only
    if (p.surface === 'phase_deck' && p.phaseSolid === false) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(p.x + 1, p.y + 1, p.width - 2, p.height - 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(p.x + 2, p.y + 2, p.width - 4, p.height - 4);
      ctx.restore();
      return;
    }

    ctx.save();
    if (p.surface === 'crumble' && p.crumbleState === 'shaking') {
      ctx.translate(
        Math.sin(this.animTime * 68) * 3.4,
        Math.cos(this.animTime * 54) * 1.4
      );
    } else if (p.surface === 'phase_deck' && p.phaseWarning) {
      ctx.globalAlpha = 0.42 + 0.52 * Math.abs(Math.sin(this.animTime * 26));
    }

    const visL = Math.max(p.x, cameraX - 64);
    const visR = Math.min(p.x + p.width, cameraX + viewWidth + 64);
    const alignedStart = (origin: number, step: number): number => {
      if (origin >= visL) return origin;
      return origin + Math.floor((visL - origin) / step) * step;
    };

    if (p.style === 'jungle_earth' || p.style === 'cliff_rock') {
      ctx.fillStyle = '#251c16';
      ctx.beginPath();
      ctx.roundRect(p.x, p.y + 6, p.width, p.height - 6, [0, 0, 6, 6]);
      ctx.fill();
      ctx.fillStyle = '#3b2b20';
      ctx.fillRect(p.x + 2, p.y + 10, p.width - 4, Math.min(18, p.height - 12));

      const rockEnd = Math.min(p.x + p.width - 30, visR);
      ctx.fillStyle = '#31231a';
      for (let rx = alignedStart(p.x + 10, 58); rx < rockEnd; rx += 58) {
        const w = 34 + ((rx * 7) % 18);
        const h = Math.min(p.height - 20, 14 + ((rx * 13) % 16));
        ctx.fillRect(rx, p.y + 14, w, h);
      }
      ctx.fillStyle = 'rgba(217, 179, 130, 0.12)';
      for (let rx = alignedStart(p.x + 10, 58); rx < rockEnd; rx += 58) {
        const w = 34 + ((rx * 7) % 18);
        ctx.fillRect(rx, p.y + 14, w, 3);
      }

      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.roundRect(p.x - 3, p.y - 1, p.width + 6, 13, 4);
      ctx.fill();
      ctx.fillStyle = '#1f7a3e';
      ctx.fillRect(p.x - 1, p.y, p.width + 2, 8);
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 3);

      const grassEnd = Math.min(p.x + p.width - 14, visR);
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      for (let gx = alignedStart(p.x + 8, 26); gx < grassEnd; gx += 26) {
        const droop = 5 + ((gx * 11) % 7);
        ctx.moveTo(gx + 6 + droop, p.y + 11);
        ctx.arc(gx + 6, p.y + 11, droop, 0, Math.PI);
      }
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'base_metal') {
      // Stage 2: Sleek Cyber Base Armor Deck with Cyan LED Trim
      ctx.fillStyle = '#111c2d';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#253954';
      ctx.fillRect(p.x, p.y, p.width, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(p.x, p.y, p.width, 3);
      ctx.strokeStyle = '#0a121f';
      ctx.lineWidth = 2;
      const seamEnd = Math.min(p.x + p.width - 16, visR);
      ctx.beginPath();
      for (let sx = alignedStart(p.x + 32, 56); sx < seamEnd; sx += 56) {
        ctx.moveTo(sx, p.y + 10);
        ctx.lineTo(sx, p.y + p.height);
      }
      ctx.stroke();
      ctx.strokeStyle = '#090d12';
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'waterfall_rock') {
      // Stage 3: Wet Mossy Slate Canyon Rock with Cyan Mist Rim
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.x + 2, p.y + 8, p.width - 4, Math.min(18, p.height - 8));
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(p.x - 2, p.y, p.width + 4, 9);
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 3);
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'snow_ice') {
      // Stage 4: Frozen Permafrost Rock capped with Glossy Snow & Icicles
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(p.x, p.y + 6, p.width, p.height - 6);
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(p.x - 2, p.y - 1, p.width + 4, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(p.x, p.y, p.width, 6);
      const icicleEnd = Math.min(p.x + p.width - 12, visR);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      for (let ix = alignedStart(p.x + 12, 28); ix < icicleEnd; ix += 28) {
        ctx.moveTo(ix, p.y + 11);
        ctx.lineTo(ix + 5, p.y + 20 + ((ix * 7) % 8));
        ctx.lineTo(ix + 10, p.y + 11);
        ctx.closePath();
      }
      ctx.fill();
      ctx.strokeStyle = '#0c1c30';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'energy_grate') {
      // Stage 5: Volcanic Foundry Grate with Amber Warning Stripes
      ctx.fillStyle = '#271412';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(p.x, p.y, p.width, 9);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(p.x, p.y, p.width, 3);
      ctx.fillStyle = '#fbbf24';
      const grateEnd = Math.min(p.x + p.width - 14, visR);
      for (let gx = alignedStart(p.x + 10, 28); gx < grateEnd; gx += 28) {
        ctx.fillRect(gx, p.y + 5, 12, 4);
      }
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'alien_bio') {
      // Stage 6: Organic Chitin Hive Bone-Deck with Glowing Bio-Veins
      ctx.fillStyle = '#2e1042';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#581c87';
      ctx.fillRect(p.x, p.y, p.width, 10);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 3);
      const bioEnd = Math.min(p.x + p.width - 18, visR);
      ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
      ctx.beginPath();
      for (let bx = alignedStart(p.x + 14, 34); bx < bioEnd; bx += 34) {
        ctx.moveTo(bx + 4, p.y + 14);
        ctx.arc(bx, p.y + 14, 4, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = '#150520';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'abyss_hull') {
      // Stage 7: Pressurized Nuclear Submarine Hull Deck with Sonar Cyan Trim
      ctx.fillStyle = '#082032';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(p.x, p.y, p.width, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(p.x, p.y, p.width, 3);
      const rivetEnd = Math.min(p.x + p.width - 14, visR);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      for (let rx = alignedStart(p.x + 18, 42); rx < rivetEnd; rx += 42) {
        ctx.moveTo(rx + 2.5, p.y + 15);
        ctx.arc(rx, p.y + 15, 2.5, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'volcano_basalt') {
      // Stage 8: Scorched Obsidian Basalt Crag with Glowing Magma Fissure Rim
      ctx.fillStyle = '#1c0f0e';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(p.x, p.y, p.width, 10);
      ctx.fillStyle = '#ff5500';
      ctx.fillRect(p.x, p.y, p.width, 3.5);
      ctx.fillStyle = '#fde047';
      const fissEnd = Math.min(p.x + p.width - 18, visR);
      for (let fx = alignedStart(p.x + 20, 46); fx < fissEnd; fx += 46) {
        ctx.fillRect(fx, p.y + 6, 14, 3);
      }
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'orbital_deck') {
      // Stage 9: Gleaming White-Cobalt Starship Deck with Indigo Mag-Trim
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x, p.y, p.width, 9);
      ctx.fillStyle = '#818cf8';
      ctx.fillRect(p.x, p.y, p.width, 3);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else if (p.style === 'void_monolith') {
      // Stage 10: Crimson-Gold Astral Sanctuary Monolith Slab
      ctx.fillStyle = '#1f0614';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#881337';
      ctx.fillRect(p.x, p.y, p.width, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(p.x, p.y, p.width, 3);
      ctx.fillStyle = '#f43f5e';
      const voidEnd = Math.min(p.x + p.width - 16, visR);
      for (let vx = alignedStart(p.x + 24, 44); vx < voidEnd; vx += 44) {
        ctx.fillRect(vx, p.y + 13, 10, 4);
      }
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    } else {
      // Heavy Gunmetal Steel Fortress Deck / Bridge Anchor
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#475569';
      ctx.fillRect(p.x, p.y, p.width, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(p.x, p.y, p.width, 3);
      const seamEnd = Math.min(p.x + p.width - 18, visR);
      const seamStart = alignedStart(p.x + 28, 52);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let sx = seamStart; sx < seamEnd; sx += 52) {
        ctx.moveTo(sx, p.y + 9);
        ctx.lineTo(sx, p.y + p.height);
      }
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      for (let sx = seamStart; sx < seamEnd; sx += 52) {
        ctx.moveTo(sx + 12, p.y + 14);
        ctx.arc(sx + 10, p.y + 14, 2, 0, Math.PI * 2);
      }
      ctx.fill();

      if (p.style === 'bridge_anchor') {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(p.x, p.y + 7, p.width, 5);
        ctx.fillStyle = '#0f172a';
        const hazardEnd = Math.min(p.x + p.width - 8, visR);
        for (let hx = alignedStart(p.x, 18); hx < hazardEnd; hx += 18) {
          ctx.fillRect(hx, p.y + 7, 8, 5);
        }
      }
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.width, p.height);
    }

    // ── Interactive Terrain Signifiers: Moving Platforms, Ice, Conveyors, Bio-Bounce Pads ──
    if (p.moveAxis && p.moveAmp && p.baseX !== undefined && p.baseY !== undefined) {
      // Guide rail track showing travel path
      ctx.save();
      ctx.strokeStyle = p.style === 'alien_bio' ? 'rgba(163, 230, 53, 0.32)' : 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      if (p.moveAxis === 'y') {
        const railX = p.x + p.width / 2;
        ctx.moveTo(railX, p.baseY - p.moveAmp + p.height / 2);
        ctx.lineTo(railX, p.baseY + p.moveAmp + p.height / 2);
      } else {
        const railY = p.y + p.height / 2;
        ctx.moveTo(p.baseX - p.moveAmp + p.width / 2, railY);
        ctx.lineTo(p.baseX + p.moveAmp + p.width / 2, railY);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Under-deck thruster pods & animated plasma flame jets
      const thrustPulse = 0.65 + 0.35 * Math.sin(this.animTime * 22);
      const podColor = p.style === 'alien_bio' ? '#a3e635' : p.moveAxis === 'y' ? '#f59e0b' : '#22d3ee';
      for (const offset of [18, p.width - 18]) {
        const px = p.x + offset;
        const py = p.y + p.height;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(px - 7, py - 2, 14, 7);
        ctx.fillStyle = podColor;
        ctx.beginPath();
        ctx.moveTo(px - 5, py + 5);
        ctx.lineTo(px + 5, py + 5);
        ctx.lineTo(px, py + 11 + thrustPulse * 7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    if (p.surface === 'ice') {
      // Glossy slippery ice-glaze surface with layered bands + batched crystal glints
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(p.x + 1, p.y, p.width - 2, 3);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(p.x + 1, p.y + 3, p.width - 2, 5);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fillRect(p.x + 1, p.y + 8, p.width - 2, 3);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      const glintShift = (this.animTime * 28) % 36;
      const glintEnd = Math.min(p.x + p.width - 14, visR);
      ctx.beginPath();
      for (let gx = alignedStart(p.x + 8 + glintShift, 36); gx < glintEnd; gx += 36) {
        ctx.moveTo(gx, p.y + 10);
        ctx.lineTo(gx + 8, p.y + 1);
      }
      ctx.stroke();
    } else if (p.surface === 'conveyor_left' || p.surface === 'conveyor_right') {
      // Industrial motorized conveyor belt with batched scrolling chevrons (no ctx.clip overhead)
      const dir = p.surface === 'conveyor_right' ? 1 : -1;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(p.x + 8, p.y, Math.max(8, p.width - 16), 11);
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(p.x + 8, p.y, Math.max(8, p.width - 16), 3);

      const scroll = ((this.animTime * 95 * dir) % 24 + 24) % 24;
      const beltLeft = Math.max(p.x + 14, visL);
      const beltRight = Math.min(p.x + p.width - 14, visR);
      let cxStart = p.x + scroll;
      if (cxStart < beltLeft) {
        cxStart += Math.ceil((beltLeft - cxStart) / 24) * 24;
      }
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let cx = cxStart; cx <= beltRight; cx += 24) {
        ctx.moveTo(cx - dir * 4, p.y + 2.5);
        ctx.lineTo(cx + dir * 3, p.y + 6);
        ctx.lineTo(cx - dir * 4, p.y + 9.5);
      }
      ctx.stroke();

      // Spinning end rollers
      const spin = this.animTime * 7 * dir;
      const cosS = Math.cos(spin) * 4.5;
      const sinS = Math.sin(spin) * 4.5;
      for (const rx of [p.x + 8, p.x + p.width - 8]) {
        if (rx < visL - 12 || rx > visR + 12) continue;
        const ry = p.y + 6;
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rx - cosS, ry - sinS);
        ctx.lineTo(rx + cosS, ry + sinS);
        ctx.stroke();
      }
    } else if (p.surface === 'bounce') {
      // Stage 6 Organic Bio-Membrane Launch Cushion with glowing veins & upward pulse
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 6.5);
      const lift = 3 + pulse * 3.5;
      // Elastic glowing lime dome
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.moveTo(p.x + 4, p.y + 4);
      ctx.quadraticCurveTo(p.x + p.width / 2, p.y - 10 - lift, p.x + p.width - 4, p.y + 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.moveTo(p.x + 10, p.y + 2);
      ctx.quadraticCurveTo(p.x + p.width / 2, p.y - 7 - lift, p.x + p.width - 10, p.y + 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + 5, p.y + 3);
      ctx.quadraticCurveTo(p.x + p.width / 2, p.y - 9 - lift, p.x + p.width - 5, p.y + 3);
      ctx.stroke();

      // Upward energy chevron shimmer
      const rise = (this.animTime * 34) % 18;
      ctx.strokeStyle = `rgba(190, 242, 100, ${0.85 - rise / 22})`;
      ctx.lineWidth = 2.2;
      const midX = p.x + p.width / 2;
      ctx.beginPath();
      ctx.moveTo(midX - 9, p.y - 6 - rise);
      ctx.lineTo(midX, p.y - 14 - rise);
      ctx.lineTo(midX + 9, p.y - 6 - rise);
      ctx.stroke();
      ctx.restore();
    } else if (p.surface === 'crumble') {
      // Fractured Cracked Stone / Unstable Grate Overlay
      const shaking = p.crumbleState === 'shaking';
      ctx.fillStyle = shaking ? 'rgba(245, 158, 11, 0.36)' : 'rgba(180, 83, 9, 0.22)';
      ctx.fillRect(p.x + 1, p.y, p.width - 2, 7);
      ctx.strokeStyle = shaking ? '#fde047' : '#fbbf24';
      ctx.lineWidth = shaking ? 2.4 : 1.6;
      const crackEnd = Math.min(p.x + p.width - 12, visR);
      ctx.beginPath();
      for (let cx = alignedStart(p.x + 14, 30); cx < crackEnd; cx += 30) {
        ctx.moveTo(cx, p.y + 1);
        ctx.lineTo(cx + 6, p.y + 8);
        ctx.lineTo(cx - 2, p.y + Math.min(p.height - 2, 16));
      }
      ctx.stroke();
    } else if (p.surface === 'updraft') {
      // High-visibility vertical updraft vent & rising wind column
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 8);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(p.x + 6, p.y + 2, p.width - 12, 3);
      const colH = 220;
      ctx.fillStyle = 'rgba(103, 232, 249, 0.09)';
      ctx.fillRect(p.x + 4, p.y - colH, p.width - 8, colH);
      const rise = (this.animTime * 165) % 44;
      const ventEnd = Math.min(p.x + p.width - 10, visR);
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.62)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let vx = alignedStart(p.x + 14, 28); vx < ventEnd; vx += 28) {
        for (let h = rise; h < colH - 12; h += 44) {
          const y0 = p.y - h;
          ctx.moveTo(vx, y0);
          ctx.lineTo(vx, y0 - 16);
          ctx.moveTo(vx - 4, y0 - 11);
          ctx.lineTo(vx, y0 - 16);
          ctx.lineTo(vx + 4, y0 - 11);
        }
      }
      ctx.stroke();
    } else if (p.surface === 'speed_pad') {
      // Tactical Sprint Accelerator Strip with double scrolling chevrons
      ctx.fillStyle = '#082f49';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 10);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 2.5);
      const scroll = (this.animTime * 150) % 28;
      const padL = Math.max(p.x + 8, visL);
      const padR = Math.min(p.x + p.width - 10, visR);
      let sx = p.x + scroll;
      if (sx < padL) sx += Math.ceil((padL - sx) / 28) * 28;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let cx = sx; cx <= padR; cx += 28) {
        ctx.moveTo(cx - 5, p.y + 3);
        ctx.lineTo(cx + 1, p.y + 6);
        ctx.lineTo(cx - 5, p.y + 9);
        ctx.moveTo(cx + 2, p.y + 3);
        ctx.lineTo(cx + 8, p.y + 6);
        ctx.lineTo(cx + 2, p.y + 9);
      }
      ctx.stroke();
    } else if (p.surface === 'hazard_deck') {
      // Periodic Thermal / Electric Surge Deck with clear warning & active arc states
      ctx.fillStyle = '#1f1215';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 9);
      const stripeEnd = Math.min(p.x + p.width - 6, visR);
      ctx.fillStyle = p.hazardActive ? '#ef4444' : p.hazardWarning ? '#f59e0b' : '#52525b';
      for (let hx = alignedStart(p.x + 6, 22); hx < stripeEnd; hx += 22) {
        ctx.fillRect(hx, p.y + 2, 11, 5);
      }
      if (p.hazardWarning) {
        const blink = 0.45 + 0.5 * Math.sin(this.animTime * 30);
        ctx.fillStyle = `rgba(251, 191, 36, ${blink * 0.42})`;
        ctx.fillRect(p.x + 2, p.y - 10, p.width - 4, 10);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x + 4, p.y - 2);
        ctx.lineTo(p.x + p.width - 4, p.y - 2);
        ctx.stroke();
      } else if (p.hazardActive) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
        ctx.fillRect(p.x + 2, p.y - 22, p.width - 4, 22);
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        const arcEnd = Math.min(p.x + p.width - 8, visR);
        let first = true;
        for (let ax = alignedStart(p.x + 6, 16); ax <= arcEnd; ax += 16) {
          const ay = p.y - 6 - Math.abs(Math.sin(this.animTime * 28 + ax * 0.14)) * 16;
          if (first) {
            ctx.moveTo(ax, ay);
            first = false;
          } else {
            ctx.lineTo(ax, ay);
          }
        }
        ctx.stroke();
      }
    } else if (p.surface === 'low_gravity') {
      // Anti-Gravity Violet Emitter Deck + Floating Diamonds
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(p.x + 2, p.y, p.width - 4, 8);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(p.x + 4, p.y + 1, p.width - 8, 3);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.08)';
      ctx.fillRect(p.x + 2, p.y - 130, p.width - 4, 130);
      const drift = (this.animTime * 42) % 36;
      const gEnd = Math.min(p.x + p.width - 10, visR);
      ctx.fillStyle = 'rgba(233, 213, 255, 0.65)';
      ctx.beginPath();
      for (let gx = alignedStart(p.x + 14, 34); gx < gEnd; gx += 34) {
        for (let dy = drift; dy < 116; dy += 36) {
          const y0 = p.y - 8 - dy;
          ctx.moveTo(gx, y0 - 4);
          ctx.lineTo(gx + 3.5, y0);
          ctx.lineTo(gx, y0 + 4);
          ctx.lineTo(gx - 3.5, y0);
          ctx.closePath();
        }
      }
      ctx.fill();
    } else if (p.surface === 'phase_deck') {
      // Holographic Cyan-Magenta Phase Deck Overlay
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(p.x + 1, p.y, p.width - 2, 7);
      ctx.strokeStyle = p.phaseWarning ? '#f472b6' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 1, p.y + 1, p.width - 2, p.height - 2);
      const phEnd = Math.min(p.x + p.width - 10, visR);
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let px = alignedStart(p.x + 10, 26); px < phEnd; px += 26) {
        ctx.moveTo(px, p.y + p.height - 2);
        ctx.lineTo(px + 10, p.y + 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBridgeSegment(ctx: CanvasRenderingContext2D, seg: BridgeSegment): void {
    if (seg.state === 'destroyed') {
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(seg.x + 8, seg.y + 8);
      ctx.lineTo(seg.x + 16, seg.y + 38);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    const isWarn = seg.state === 'warning';
    const shake = isWarn ? Math.sin(this.animTime * 48) * 2.5 : 0;
    const y = seg.y + shake;

    // Steel suspension deck
    ctx.fillStyle = isWarn ? '#7c2d12' : '#334155';
    ctx.fillRect(seg.x, y, seg.width - 2, seg.height);
    ctx.fillStyle = isWarn ? '#fb923c' : '#94a3b8';
    ctx.fillRect(seg.x, y, seg.width - 2, 5);

    // Truss diagonal X-bracing
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(seg.x + 4, y + 6);
    ctx.lineTo(seg.x + seg.width - 6, y + seg.height - 2);
    ctx.moveTo(seg.x + seg.width - 6, y + 6);
    ctx.lineTo(seg.x + 4, y + seg.height - 2);
    ctx.stroke();

    // Blinking C4 detonation beacon under bridge segment
    const pulse = Math.sin(this.animTime * (isWarn ? 28 : 6)) > 0;
    ctx.fillStyle = isWarn ? (pulse ? '#fef08a' : '#ef4444') : '#dc2626';
    ctx.beginPath();
    ctx.arc(seg.x + seg.width / 2, y + seg.height + 2, isWarn ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2;
    ctx.strokeRect(seg.x, y, seg.width - 2, seg.height);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState): void {
    drawSkeletalCommando(ctx, p, this.animTime);
  }

  private drawShockwaveRing(ctx: CanvasRenderingContext2D, sw: ShockwaveRing): void {
    const t = Math.max(0, Math.min(1, sw.age / Math.max(0.01, sw.maxAge)));
    const radius = Math.max(6, sw.maxRadius * (0.28 + 0.72 * Math.pow(t, 0.65)));
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1.5, (1 - t) * 7);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, (1 - t) * 2.5);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, radius * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawLightningArc(ctx: CanvasRenderingContext2D, arc: LightningArc): void {
    const t = Math.max(0, Math.min(1, arc.age / Math.max(0.01, arc.maxAge)));
    ctx.save();
    ctx.globalAlpha = 1 - t;
    const dx = arc.x2 - arc.x1;
    const dy = arc.y2 - arc.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segments = 6;

    const buildPath = () => {
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      for (let i = 1; i < segments; i++) {
        const frac = i / segments;
        const jitter = Math.sin(arc.id * 17 + i * 9 + this.animTime * 90) * 12;
        ctx.lineTo(arc.x1 + dx * frac + nx * jitter, arc.y1 + dy * frac + ny * jitter);
      }
      ctx.lineTo(arc.x2, arc.y2);
    };

    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    buildPath();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    buildPath();
    ctx.stroke();
    ctx.restore();
  }

  private drawOrbitalBeam(ctx: CanvasRenderingContext2D, ob: OrbitalBeamVfx): void {
    const t = Math.max(0, Math.min(1, ob.age / Math.max(0.01, ob.maxAge)));
    const fade = 1 - t * t;
    const width = ob.width * (0.75 + Math.sin(this.animTime * 55) * 0.12) * (1 - t * 0.35);

    ctx.save();
    ctx.globalAlpha = fade;
    // Outer ionized plasma sheath
    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.fillRect(ob.x - width * 0.85, 0, width * 1.7, WATER_Y + 40);

    // Mid core beam
    ctx.fillStyle = ob.color;
    ctx.fillRect(ob.x - width * 0.45, 0, width * 0.9, WATER_Y + 40);

    // Incandescent white center
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ob.x - width * 0.18, 0, width * 0.36, WATER_Y + 40);

    // Ground impact flare
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.beginPath();
    ctx.ellipse(ob.x, WATER_Y - 12, width * 1.15, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawMeleeSlash(ctx: CanvasRenderingContext2D, sl: MeleeSlashArc): void {
    // Initial Lv.1 melee weapons have NO glowing blade light (刀光) until upgraded with materials or wave count in the Forge!
    if (!sl.hasGlow) return;

    const def = MELEE_WEAPON_DEFS[sl.weapon];
    const primary = def.accentColor || sl.color;
    const secondary = def.glowSecondaryColor || '#ffffff';
    const t = Math.max(0, Math.min(1, sl.age / Math.max(0.01, sl.maxAge)));
    const alpha = 1 - t * t;
    const isFinisher = sl.comboStep === 2;
    const isMax = sl.level >= 3;
    const extraWaves = Math.min(5, Math.max(0, (sl.waveCount ?? 1) - 1));

    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.scale(sl.facing, 1);
    if (sl.dir === 'up') {
      ctx.rotate(-Math.PI / 2);
    } else if (sl.dir === 'down') {
      ctx.rotate(Math.PI / 2);
    }
    ctx.globalAlpha = alpha;

    // Extra concentric outer crescent rings when 刀光数量 has been upgraded
    if (extraWaves > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i <= extraWaves; i++) {
        const ringR = sl.radius * (0.94 + t * 0.28) + i * 11;
        ctx.globalAlpha = alpha * Math.max(0.24, 0.72 - i * 0.1);
        ctx.strokeStyle = i % 2 === 1 ? primary : secondary;
        ctx.lineWidth = Math.max(2, 4.4 - i * 0.45);
        ctx.beginPath();
        ctx.arc(4 + i * 3, 0, ringR, -1.05 - i * 0.08, 1.05 + i * 0.08, false);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (sl.weapon === 'war_hammer') {
      // Golden-Amber Overhead Seismic Slam Arc + Radiating Shock Rays
      const outerR = sl.radius * (0.85 + t * 0.26);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.72;
      ctx.beginPath();
      ctx.arc(10, 6, outerR, -1.65, 0.65, false);
      ctx.arc(0, 6, outerR * 0.42, 0.65, -1.65, true);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 7 : 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(10, 6, outerR - 2, -1.45, 0.52, false);
      ctx.stroke();

      // Radiating seismic shock spikes
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const a = -1.2 + i * 0.52;
        ctx.beginPath();
        ctx.moveTo(10 + Math.cos(a) * (outerR * 0.68), 6 + Math.sin(a) * (outerR * 0.68));
        ctx.lineTo(10 + Math.cos(a) * (outerR + 12), 6 + Math.sin(a) * (outerR + 12));
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (sl.weapon === 'chainsaw') {
      // Roaring Crimson-Orange Serrated Flame-Saw Arc + Heated Spark Teeth
      const r = sl.radius * (0.9 + t * 0.12);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.72;
      ctx.beginPath();
      ctx.moveTo(8, -16);
      for (let i = 0; i < 8; i++) {
        const a = -0.78 + (i / 7) * 1.56;
        const rad = r + (i % 2 === 0 ? 12 : -6);
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.lineTo(8, 16);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 4.5 : 3.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sl.weapon === 'cryo_halberd') {
      // Crystalline Glacier Halberd Sweep with Ice Shards
      const outerR = sl.radius * (0.9 + t * 0.24);
      const startA = isFinisher ? -1.6 : -1.35;
      const endA = isFinisher ? 1.55 : 1.3;
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.78;
      ctx.beginPath();
      ctx.arc(4, 0, outerR, startA, endA, false);
      ctx.arc(-outerR * 0.16, 0, outerR * 0.48, endA, startA, true);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 6 : 4;
      ctx.beginPath();
      ctx.arc(4, 0, outerR - 3, startA + 0.08, endA - 0.08, false);
      ctx.stroke();
      // Angular frost crystal shards along outer arc
      ctx.fillStyle = '#ecfeff';
      for (let i = -2; i <= 2; i++) {
        const ang = i * 0.42;
        const px = 4 + Math.cos(ang) * (outerR + 4);
        const py = Math.sin(ang) * (outerR + 4);
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(ang) * 9, py + Math.sin(ang) * 9);
        ctx.lineTo(px - Math.sin(ang) * 4, py + Math.cos(ang) * 4);
        ctx.lineTo(px + Math.sin(ang) * 4, py - Math.cos(ang) * 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (sl.weapon === 'quantum_whip') {
      // Extended Multi-Node Starlight Whip Lash Arc
      const outerR = sl.radius * (0.92 + t * 0.26);
      ctx.strokeStyle = primary;
      ctx.lineWidth = isFinisher ? 9 : 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.94, -1.25, 1.25, false);
      ctx.stroke();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.82, -1.1, 1.1, false);
      ctx.stroke();
      // Star nodes along the whip arc
      ctx.fillStyle = '#ffffff';
      for (let i = -3; i <= 3; i++) {
        const ang = i * 0.36;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * outerR * 0.94, Math.sin(ang) * outerR * 0.94, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (sl.weapon === 'twin_arc_blades') {
      // Crossing X-Scissor Violet-Cyan Electric Lightning Crescents
      const outerR = sl.radius * (0.88 + t * 0.22);
      for (const tilt of [-0.36, 0.36]) {
        ctx.save();
        ctx.rotate(tilt);
        ctx.strokeStyle = tilt < 0 ? primary : secondary;
        ctx.lineWidth = isFinisher ? 11 : 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, outerR * 0.88, -1.18, 1.18, false);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (sl.weapon === 'abyss_reaper') {
      // Stage 3 Boss Scythe: Sweeping Emerald-Teal Dual-Layered Tidal Crescent + Vortex Rim
      const startA = isFinisher ? -1.62 : -1.38;
      const endA = isFinisher ? 1.54 : 1.32;
      const outerR = sl.radius * (0.9 + t * 0.24);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.78;
      ctx.beginPath();
      ctx.arc(4, 0, outerR, startA, endA, false);
      ctx.arc(-outerR * 0.14, 0, outerR * 0.42, endA, startA, true);
      ctx.closePath();
      ctx.fill();

      // Secondary aqua tidal ribbon inside the arc
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 7 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(4, 0, outerR * 0.84, startA + 0.15, endA - 0.15, false);
      ctx.stroke();

      // Crisp white abyssal razor edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(4, 0, outerR - 2, startA + 0.08, endA - 0.08, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sl.weapon === 'titan_breaker') {
      // Stage 5 Boss Claymore: Colossal Solar-Gold & Volcanic-Crimson Reactor Beam Cleave
      const startA = isFinisher ? -1.68 : -1.42;
      const endA = isFinisher ? 1.6 : 1.38;
      const outerR = sl.radius * (0.92 + t * 0.25);

      // Outer crimson reactor halo
      ctx.fillStyle = secondary;
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 8, startA, endA, false);
      ctx.arc(-outerR * 0.18, 0, outerR * 0.34, endA, startA, true);
      ctx.closePath();
      ctx.fill();

      // Inner blazing solar-gold plasma blade
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 2, startA + 0.08, endA - 0.08, false);
      ctx.arc(-outerR * 0.12, 0, outerR * 0.48, endA - 0.08, startA + 0.08, true);
      ctx.closePath();
      ctx.fill();

      // Incandescent white leading edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isMax ? 6.5 : 4.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 4, startA + 0.12, endA - 0.12, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sl.weapon === 'wyrm_inferno_blade') {
      // Stage 8 Boss Blade: Roaring Volcanic Crimson-Gold Dragon Flame Cleave
      const startA = isFinisher ? -1.72 : -1.48;
      const endA = isFinisher ? 1.66 : 1.42;
      const outerR = sl.radius * (0.94 + t * 0.26);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.88;
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 6, startA, endA, false);
      ctx.arc(-outerR * 0.18, 0, outerR * 0.34, endA, startA, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 8 : 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.88, startA + 0.1, endA - 0.1, false);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 2, startA + 0.14, endA - 0.14, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sl.weapon === 'falcon_god_scythe') {
      // Stage 10 Boss Ultimate Scythe: Divine Crimson-Gold Double Astral Crescent
      const startA = isFinisher ? -1.82 : -1.56;
      const endA = isFinisher ? 1.78 : 1.52;
      const outerR = sl.radius * (0.96 + t * 0.28);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 8, startA, endA, false);
      ctx.arc(-outerR * 0.15, 0, outerR * 0.38, endA, startA, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 7.5 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.86, startA + 0.08, endA - 0.08, false);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 4, startA + 0.12, endA - 0.12, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sl.weapon === 'fusion_greatsword') {
      // Molten Orange-Gold Double-Layered Magma Cleave
      const startA = isFinisher ? -1.55 : -1.32;
      const endA = isFinisher ? 1.48 : 1.26;
      const outerR = sl.radius * (0.88 + t * 0.25);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA, endA, false);
      ctx.arc(-outerR * 0.16, 0, outerR * 0.36, endA, startA, true);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = secondary;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.88, startA + 0.14, endA - 0.14, false);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 2, startA + 0.18, endA - 0.18, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sl.weapon === 'plasma_katana') {
      // Sleek Sweeping Electric Cyan-Teal Iai Ribbon + Plasma Streak
      const startA = isFinisher ? -1.52 : sl.comboStep === 1 ? -1.3 : -1.16;
      const endA = isFinisher ? 1.48 : sl.comboStep === 1 ? 1.24 : 1.14;
      const outerR = sl.radius * (0.9 + t * 0.24);
      ctx.fillStyle = primary;
      ctx.globalAlpha = alpha * 0.82;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA, endA, false);
      ctx.arc(-outerR * 0.14, 0, outerR * 0.56, endA, startA, true);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = secondary;
      ctx.lineWidth = isMax ? 6 : 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 3, startA + 0.08, endA - 0.08, false);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA + 0.2, endA - 0.12, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Vibro Blade: High-Frequency Sky-Blue Sonic Crescent + Harmonic Ripple Arc
    const startA = isFinisher ? -1.44 : sl.comboStep === 1 ? -1.22 : -1.08;
    const endA = isFinisher ? 1.4 : sl.comboStep === 1 ? 1.16 : 1.06;
    const outerR = sl.radius * (0.86 + t * 0.24);
    const innerR = outerR * (isFinisher ? 0.46 : 0.58);

    ctx.fillStyle = primary;
    ctx.globalAlpha = alpha * 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, startA, endA, false);
    ctx.arc(-outerR * 0.16, 0, innerR, endA, startA, true);
    ctx.closePath();
    ctx.fill();

    // High-frequency sonic ripple arc
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.78, startA + 0.18, endA - 0.18, false);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isFinisher ? 4.5 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, outerR - 2, startA + 0.14, endA - 0.14, false);
    ctx.stroke();

    ctx.restore();
  }

  private drawHazardZone(ctx: CanvasRenderingContext2D, hz: HazardZone): void {
    const fade = Math.min(1, (hz.maxAge - hz.age) * 1.4);
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, fade);

    if (hz.kind === 'cryo') {
      // Freezing Cryo Ice Crust & Crystalline Frost Spikes
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.fillRect(hz.x, hz.y - 6, hz.width, 8);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(hz.x, hz.y - 6, hz.width, 2.5);

      const spikes = Math.max(5, Math.floor(hz.width / 16));
      for (let i = 0; i < spikes; i++) {
        const sx = hz.x + 8 + i * (hz.width / spikes);
        const sh = 12 + ((i * 7) % 10);
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - 6, hz.y - 2);
        ctx.lineTo(sx, hz.y - sh);
        ctx.lineTo(sx + 6, hz.y - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Scorched molten ember strip on deck
    ctx.fillStyle = 'rgba(234, 88, 12, 0.72)';
    ctx.fillRect(hz.x, hz.y - 6, hz.width, 8);

    const tongues = Math.max(4, Math.floor(hz.width / 16));
    for (let i = 0; i < tongues; i++) {
      const fx = hz.x + 8 + i * (hz.width / tongues);
      const sway = Math.sin(this.animTime * 16 + i * 2.1 + hz.id) * 5;
      const fh = 16 + ((i * 11) % 10) + Math.sin(this.animTime * 22 + i * 3) * 5;

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(fx - 9, hz.y);
      ctx.quadraticCurveTo(fx + sway, hz.y - fh, fx + 9, hz.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(fx - 4.5, hz.y);
      ctx.quadraticCurveTo(fx + sway * 0.6, hz.y - fh * 0.58, fx + 4.5, hz.y);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState): void {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    const flash = e.hitFlashTimer > 0;

    ctx.save();
    if (e.state === 'ko') {
      ctx.globalAlpha = Math.max(0, e.koTimer / 0.36);
      ctx.translate(cx, cy);
      ctx.rotate((0.36 - e.koTimer) * 9 * -e.facing);
      ctx.translate(-cx, -cy);
    }

    // Elite Golden-Crimson Aura & Crown Indicator
    if (e.elite && e.state !== 'ko') {
      ctx.save();
      const pulse = 0.45 + Math.sin(this.animTime * 10) * 0.2;
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse + 0.25})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, e.width * 0.72, e.height * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Windup telegraph visual BEFORE active shot or dash slam
    if (e.state === 'windup' && e.windupTimer > 0) {
      ctx.save();
      if (e.archetype === 'sniper') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx + Math.cos(e.aimAngle) * 420, cy - 6 + Math.sin(e.aimAngle) * 420);
        ctx.stroke();
      } else if (e.archetype === 'berserker_mech') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + e.facing * 230, cy);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 13px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('! 冲锋 !', cx, e.y - 16);
      } else {
        const pulse = 10 + Math.sin(this.animTime * 40) * 5;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 22 + pulse * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Stun or Recover weakpoint opening indicator (encourages punishing enemy openings!)
    if (e.state === 'stunned' && e.stunTimer > 0) {
      ctx.save();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 3; i++) {
        const a = this.animTime * 9 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 14, e.y - 12 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (e.state === 'recover' && e.stateTimer > 0) {
      ctx.save();
      const pulse = 0.55 + Math.sin(this.animTime * 22) * 0.3;
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(e.width, e.height) * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('破绽!', cx, e.y - 14);
      ctx.restore();
    }

    // Bespoke Mini-Boss models + overhead nameplate & HP bar for all 10 stage Mini-Bosses
    if (e.isMiniBoss && e.miniBossKind) {
      this.drawMiniBoss(ctx, e, flash);
      ctx.restore();
      return;
    } else if (e.state === 'guard' && e.archetype === 'shield_trooper') {
      ctx.save();
      const gx = e.facing > 0 ? e.x + e.width + 6 : e.x - 6;
      ctx.strokeStyle = (e.guardFlashTimer ?? 0) > 0 ? '#ffffff' : '#38bdf8';
      ctx.lineWidth = (e.guardFlashTimer ?? 0) > 0 ? 5 : 3.2;
      ctx.beginPath();
      ctx.arc(gx, cy, e.height * 0.52, e.facing > 0 ? -0.9 : Math.PI - 0.9, e.facing > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Fleeing Treasure Scout (high-value golden cell runner with stage-scaled hit-count shield & escape bar)
    if (e.archetype === 'treasure_scout') {
      const shieldHits = e.shieldHitsLeft ?? 0;
      const fleeLeft = Math.max(0, e.fleeTimer ?? 0);
      const fleeMax = Math.max(1, e.fleeMaxTimer ?? 14);
      const fleePct = Math.min(1, fleeLeft / fleeMax);
      const stride = Math.sin(this.animTime * 19 + e.id) * 6;
      const dir = e.facing;

      // Overhead escape countdown & HP bar
      if (e.state !== 'ko') {
        const bw = 54;
        ctx.fillStyle = '#090d12';
        ctx.fillRect(cx - bw / 2 - 1, e.y - 24, bw + 2, 6);
        ctx.fillStyle = fleeLeft < 4 ? '#f43f5e' : '#f59e0b';
        ctx.fillRect(cx - bw / 2, e.y - 23, bw * fleePct, 4);

        const hpPct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
        ctx.fillStyle = '#090d12';
        ctx.fillRect(cx - bw / 2 - 1, e.y - 16, bw + 2, 5);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(cx - bw / 2, e.y - 15, bw * hpPct, 3);

        ctx.fillStyle = shieldHits > 0 ? '#67e8f9' : '#fde047';
        ctx.font = '800 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          shieldHits > 0
            ? `逃跑侦察兵 · 盾×${shieldHits} · ${fleeLeft.toFixed(1)}s`
            : `逃跑侦察兵 · ${fleeLeft.toFixed(1)}s`,
          cx,
          e.y - 29
        );
      }

      ctx.save();
      ctx.translate(cx, cy + 2);
      ctx.scale(dir, 1);

      // Oversized Glowing Cell Jackpot Backpack
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -17, 16, 26, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-19, -13, 10, 18);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(-17, -10, 4, 12);

      // Running Legs
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 10);
      ctx.lineTo(-4 - stride, 22);
      ctx.moveTo(4, 10);
      ctx.lineTo(6 + stride, 22);
      ctx.stroke();

      // Golden-Amber Recon Armor Torso
      ctx.fillStyle = flash ? '#ffffff' : '#d97706';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-9, -12, 20, 23, 5);
      ctx.fill();
      ctx.stroke();

      // Chest gold chevron
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-3, -7, 10, 4);

      // Sleek Recon Helmet & Cyan Visor
      ctx.fillStyle = flash ? '#ffffff' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(3, -18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(4, -21, 8, 5);
      ctx.fillStyle = '#cffafe';
      ctx.fillRect(6, -20, 5, 2);

      // Antenna beacon
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2, -25);
      ctx.lineTo(-7, -33);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(-7, -33, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Polygonal Hit-Count Energy Shield Dome
      if (shieldHits > 0 && e.state !== 'ko') {
        const shieldFlash = (e.shieldFlashTimer ?? 0) > 0;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.animTime * 1.4);
        ctx.fillStyle = shieldFlash ? 'rgba(255, 255, 255, 0.28)' : 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = shieldFlash ? '#ffffff' : '#38bdf8';
        ctx.lineWidth = shieldFlash ? 3.2 : 2.2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const r = 34;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    // Compact overhead HP bar for Elites, Heavy Mechs, Mortars, or damaged tough troopers
    if (
      e.state !== 'ko' &&
      e.archetype !== 'falcon_capsule' &&
      (e.elite || e.archetype === 'berserker_mech' || e.archetype === 'mortar_bomber' || e.hp < e.maxHp)
    ) {
      const bw = e.archetype === 'berserker_mech' ? 54 : 36;
      const pct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      ctx.fillStyle = '#090d12';
      ctx.fillRect(cx - bw / 2 - 1, e.y - 10, bw + 2, 6);
      ctx.fillStyle = e.elite ? '#fbbf24' : '#ef4444';
      ctx.fillRect(cx - bw / 2, e.y - 9, bw * pct, 4);
    }

    if (e.archetype === 'falcon_capsule') {
      // Classic Contra Beveled Winged Red Falcon Power-Up Pod
      ctx.translate(cx, cy);
      const wingFlap = Math.sin(this.animTime * 12) * 4;
      // Engine thruster trail
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.beginPath();
      ctx.ellipse(26, 2, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Metallic swept wings
      ctx.fillStyle = flash ? '#ffffff' : '#b91c1c';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-28, 0 + wingFlap);
      ctx.lineTo(-10, -14);
      ctx.lineTo(10, -14);
      ctx.lineTo(28, 0 + wingFlap);
      ctx.lineTo(16, 13);
      ctx.lineTo(-16, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top metallic bevel highlight
      ctx.fillStyle = '#f87171';
      ctx.fillRect(-10, -11, 20, 4);

      // Glowing gold falcon core emblem
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 1, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 1, 7.5, 0, Math.PI * 2);
      ctx.fill();

      if (e.dropPickup) {
        ctx.fillStyle = '#090d12';
        ctx.font = '800 13px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(PICKUP_META[e.dropPickup].code, 0, 1.5);
      }
      ctx.restore();
      return;
    }

    if (e.archetype === 'wall_pod') {
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(e.x, e.y, e.width, e.height, 6);
      ctx.fill();
      ctx.stroke();
      const pulse = 0.6 + Math.sin(this.animTime * 8) * 0.4;
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (e.archetype === 'turret') {
      ctx.fillStyle = flash ? '#ffffff' : '#475569';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(e.aimAngle);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(4, -5, 22, 10);
      ctx.strokeRect(4, -5, 22, 10);
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    if (e.archetype === 'hover_drone') {
      ctx.translate(cx, cy);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.lineTo(0, 26 + Math.sin(this.animTime * 35) * 5);
      ctx.lineTo(10, 14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-12, -16);
      ctx.lineTo(12, -16);
      ctx.lineTo(24, 0);
      ctx.lineTo(14, 14);
      ctx.lineTo(-14, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#ef4444';
      ctx.beginPath();
      ctx.arc(e.facing * 6, -2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (e.archetype === 'berserker_mech') {
      // Heavy Armored Crimson-Steel Berserker War Mech
      const stomp = Math.abs(e.vx) > 20 ? Math.sin(this.animTime * 16) : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heavy Piston Legs
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * 11, e.y + e.height - 26);
        ctx.rotate(side * stomp * 0.45);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-7, 0, 14, 24);
        ctx.strokeRect(-7, 0, 14, 24);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-8, 18, 18 * e.facing, 8);
        ctx.restore();
      }

      // Massive Armored Chassis + Shoulder Pauldrons
      ctx.fillStyle = flash ? '#ffffff' : e.state === 'attack' ? '#dc2626' : '#7f1d1d';
      ctx.beginPath();
      ctx.roundRect(cx - 24, e.y + 8, 48, 38, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 28, e.y + 4, 16, 16);
      ctx.strokeRect(cx - 28, e.y + 4, 16, 16);
      ctx.fillRect(cx + 12, e.y + 4, 16, 16);
      ctx.strokeRect(cx + 12, e.y + 4, 16, 16);

      // Glowing Cyclops Visor Slit
      ctx.fillStyle = '#090d12';
      ctx.fillRect(cx - 14, e.y + 15, 28, 9);
      ctx.fillStyle = e.state === 'windup' || e.state === 'attack' ? '#fef08a' : '#ef4444';
      ctx.fillRect(cx + (e.facing > 0 ? 0 : -12), e.y + 17, 12, 5);

      // Hydraulic Ram Fist
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx + e.facing * 18 - 8, e.y + 26, 16, 16);
      ctx.strokeRect(cx + e.facing * 18 - 8, e.y + 26, 16, 16);

      ctx.restore();
      return;
    }

    if (e.archetype === 'laser_sentinel') {
      // Orbital Beam Telegraph & Firing Beam
      if (e.beamTargetX !== undefined && e.beamTargetY !== undefined) {
        ctx.save();
        if (e.state === 'windup') {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(e.beamTargetX, e.beamTargetY);
          ctx.stroke();
        } else if (e.state === 'attack') {
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
          ctx.lineWidth = 18;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(e.beamTargetX, e.beamTargetY);
          ctx.stroke();

          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 9;
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Floating Octahedral Sentinel Chassis + Orbiting Energy Ring
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 9, Math.sin(this.animTime * 2) * 0.25, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : '#1e1b4b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(19, 0);
      ctx.lineTo(0, 23);
      ctx.lineTo(-19, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Focusing Prism Eye
      ctx.fillStyle = e.state === 'attack' ? '#ffffff' : e.state === 'windup' ? '#fef08a' : '#e879f9';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (e.archetype === 'bomber_jet') {
      // Swept-Wing Heavy Armored Strike Jet
      ctx.translate(cx, cy);
      ctx.scale(e.facing, 1);

      // Twin Afterburner Flame Plumes
      const flame = 12 + Math.sin(this.animTime * 45) * 5;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-36, -3);
      ctx.lineTo(-36 - flame, 2);
      ctx.lineTo(-36, 7);
      ctx.closePath();
      ctx.fill();

      // Swept Tail & Fuselage
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(38, 2);
      ctx.lineTo(14, -10);
      ctx.lineTo(-28, -8);
      ctx.lineTo(-38, -16);
      ctx.lineTo(-35, 8);
      ctx.lineTo(20, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson strike stripe & armored cockpit canopy
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-20, -2, 34, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(16, -5, 11, 4.5, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Underbelly bomb bay glow
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-6, 9, 14, 4);
      ctx.restore();
      return;
    }

    if (e.archetype === 'disarm_blade') {
      // Tactical Cyber-Duelist (缴械猎刃兵) with Magnetic Disarm Gauntlets & Crimson-Violet Blade
      const stride = Math.sin(this.animTime * 20);
      const isWindup = e.state === 'windup';
      const isLunge = e.state === 'attack';

      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 15, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Telegraph violet-crimson warning ring during windup
      if (isWindup) {
        const pulse = 0.55 + Math.sin(this.animTime * 34) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // High-speed lunge afterimage crescent
      if (isLunge) {
        ctx.save();
        ctx.fillStyle = 'rgba(192, 132, 252, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cx - e.facing * 20, cy, 26, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * 4.5, e.y + e.height - 21);
        ctx.rotate(isLunge ? -e.facing * 0.45 : side * stride * 0.58);
        ctx.fillStyle = '#17112b';
        ctx.fillRect(-4, 0, 8, 20);
        ctx.strokeRect(-4, 0, 8, 20);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(-3, 14, 6, 4);
        ctx.restore();
      }

      // Armored cyber-duelist torso + violet magnetic chest core
      ctx.fillStyle = flash ? '#ffffff' : '#2e1065';
      ctx.beginPath();
      ctx.roundRect(cx - 12, e.y + 13, 24, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isWindup || isLunge ? '#f43f5e' : '#c084fc';
      ctx.fillRect(cx - 5, e.y + 18, 10, 5);

      // Flowing neon-crimson cape
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.moveTo(cx - e.facing * 7, e.y + 15);
      ctx.lineTo(cx - e.facing * 28, e.y + 22 + Math.sin(this.animTime * 16) * 4);
      ctx.lineTo(cx - e.facing * 18, e.y + 34);
      ctx.closePath();
      ctx.fill();

      // Horned cyber helmet + glowing crimson visor
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, e.y + 9, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -9), e.y + 6.5, 8, 4);

      // Twin Magnetized Disarm Energy Blade
      ctx.save();
      ctx.translate(cx + e.facing * 10, e.y + 24);
      ctx.rotate(isLunge ? 0.1 * e.facing : isWindup ? -0.9 * e.facing : -0.25 * e.facing);
      ctx.strokeStyle = isLunge ? '#f43f5e' : '#d8b4fe';
      ctx.lineWidth = isLunge ? 4.4 : 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.facing * (isLunge ? 38 : 26), isLunge ? -4 : -10);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(e.facing * 4, -1);
      ctx.lineTo(e.facing * (isLunge ? 34 : 23), isLunge ? -4 : -9);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'assassin_ninja') {
      // Stealth Cyber-Shinobi with Violet Scarf & Twin Plasma Blades
      ctx.globalAlpha *= e.stealthAlpha ?? 1;
      const stride = Math.sin(this.animTime * 18);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      // Agile legs
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * 4, e.y + e.height - 20);
        ctx.rotate(side * stride * 0.55);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-3.5, 0, 7, 19);
        ctx.strokeRect(-3.5, 0, 7, 19);
        ctx.restore();
      }
      // Sleek obsidian stealth torso
      ctx.fillStyle = flash ? '#ffffff' : '#1e1b4b';
      ctx.beginPath();
      ctx.roundRect(cx - 10, e.y + 14, 20, 20, 4);
      ctx.fill();
      ctx.stroke();

      // Flowing magenta scarf
      ctx.fillStyle = '#d946ef';
      ctx.beginPath();
      ctx.moveTo(cx - e.facing * 6, e.y + 16);
      ctx.lineTo(cx - e.facing * 26, e.y + 11 + Math.sin(this.animTime * 15) * 5);
      ctx.lineTo(cx - e.facing * 20, e.y + 20);
      ctx.closePath();
      ctx.fill();

      // Hooded ninja mask + glowing slit visor
      ctx.fillStyle = '#090d12';
      ctx.beginPath();
      ctx.arc(cx, e.y + 9, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0abfc';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -8), e.y + 7, 7, 3.5);

      // Glowing dual ninja blade
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + e.facing * 6, e.y + 23);
      ctx.lineTo(cx + e.facing * 28, e.y + 13);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (e.archetype === 'cryo_trooper') {
      // Heavy Frost-Armored Cryo Trooper with Liquid-Nitrogen Tank & Cryo Cannon
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 15, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      // Pressurized Cyan Cryo Tank on Back
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.roundRect(cx - e.facing * 17 - 5, e.y + 13, 10, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(cx - e.facing * 17 - 3, e.y + 16, 4, 14);

      // Legs
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(cx - 10, e.y + e.height - 20, 8, 20);
      ctx.fillRect(cx + 2, e.y + e.height - 20, 8, 20);

      // White-Cobalt Thermal Armor Torso
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(cx - 13, e.y + 14, 26, 23, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 11, e.y + 17, 22, 6);

      // Insulated Helmet + Cyan Visor
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(cx, e.y + 9, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -9), e.y + 6, 8, 4.5);

      // Wide Cryo Emitter Cannon
      ctx.save();
      ctx.translate(cx + e.facing * 4, e.y + 24);
      ctx.scale(e.facing, 1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2, -4.5, 22, 9);
      ctx.strokeRect(-2, -4.5, 22, 9);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(16, -6, 6, 12);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'mortar_bomber') {
      // Heavy Grenadier with Shoulder-Mounted Incendiary Mortar Tube
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 12, e.y + e.height - 20, 9, 20);
      ctx.fillRect(cx + 3, e.y + e.height - 20, 9, 20);

      // Heavy Bomb-Disposal Vest
      ctx.fillStyle = flash ? '#ffffff' : '#9a3412';
      ctx.beginPath();
      ctx.roundRect(cx - 14, e.y + 14, 28, 24, 5);
      ctx.fill();
      ctx.stroke();

      // Helmet
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(cx, e.y + 10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -9), e.y + 7, 8, 4);

      // Angled Heavy Mortar Tube on Shoulder
      ctx.save();
      ctx.translate(cx + e.facing * 4, e.y + 18);
      ctx.rotate(e.facing > 0 ? -0.78 : Math.PI + 0.78);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-6, -6, 30, 12);
      ctx.strokeRect(-6, -6, 30, 12);
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#f97316';
      ctx.fillRect(20, -4, 5, 8);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'jungle_stalker') {
      // Stage 1 Exclusive: Hooded Emerald-Camo Guerrilla Stalker with Venom Dart-Gauntlet
      const crouch = e.state === 'windup' ? 4 : Math.abs(Math.sin(this.animTime * 11)) * 2.5;
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      // Agile crouched legs
      ctx.fillStyle = '#14532d';
      ctx.fillRect(cx - 12, e.y + e.height - 17, 8, 17);
      ctx.strokeRect(cx - 12, e.y + e.height - 17, 8, 17);
      ctx.fillRect(cx + 4, e.y + e.height - 17, 8, 17);
      ctx.strokeRect(cx + 4, e.y + e.height - 17, 8, 17);

      // Ghillie Camo Cloak Torso
      ctx.fillStyle = flash ? '#ffffff' : '#166534';
      ctx.beginPath();
      ctx.moveTo(cx - 16, e.y + 34 + crouch);
      ctx.lineTo(cx - 11, e.y + 12 + crouch);
      ctx.lineTo(cx + 11, e.y + 12 + crouch);
      ctx.lineTo(cx + 16, e.y + 34 + crouch);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Jagged Leaf Fringe Accent
      ctx.fillStyle = '#4d7c0f';
      for (let lx = -12; lx <= 8; lx += 8) {
        ctx.beginPath();
        ctx.moveTo(cx + lx, e.y + 18 + crouch);
        ctx.lineTo(cx + lx + 4, e.y + 27 + crouch);
        ctx.lineTo(cx + lx + 8, e.y + 18 + crouch);
        ctx.closePath();
        ctx.fill();
      }

      // Hooded Predator Head + Glowing Venom-Lime Visor
      ctx.fillStyle = flash ? '#ffffff' : '#14532d';
      ctx.beginPath();
      ctx.moveTo(cx - 11, e.y + 14 + crouch);
      ctx.quadraticCurveTo(cx, e.y - 2 + crouch, cx + 11, e.y + 14 + crouch);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#a3e635';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -9), e.y + 7 + crouch, 8, 3.8);

      // Wrist Venom-Dart Tube
      ctx.save();
      ctx.translate(cx + e.facing * 5, e.y + 22 + crouch);
      ctx.scale(e.facing, 1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, -3, 21, 5.5);
      ctx.strokeRect(0, -3, 21, 5.5);
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(17, -2, 5, 3.5);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'cyber_spider') {
      // Stage 2 Exclusive: Articulated 4-Legged Quantum Arachnid Security Drone
      const step = Math.sin(this.animTime * 15);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 20, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 4 Articulated Mechanical Spider Legs
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const pair of [0, 1]) {
          const swing = (pair === 0 ? step : -step) * 5;
          const kneeX = cx + side * (16 + pair * 6);
          const kneeY = e.y + 8 + (pair === 0 ? -4 : 2) + swing * 0.4;
          const footX = cx + side * (22 + pair * 6) + swing * 0.5;
          const footY = e.y + e.height - 1;
          ctx.strokeStyle = '#090d12';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(cx + side * 8, e.y + 18);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();

          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx + side * 8, e.y + 18);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();
        }
      }

      // Armored Hexagonal Chassis
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.beginPath();
      ctx.moveTo(cx - 17, e.y + 16);
      ctx.lineTo(cx - 10, e.y + 6);
      ctx.lineTo(cx + 10, e.y + 6);
      ctx.lineTo(cx + 17, e.y + 16);
      ctx.lineTo(cx + 12, e.y + 26);
      ctx.lineTo(cx - 12, e.y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cyan Circuit Trim + Rear Mine Dispenser Glow
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(cx - 9, e.y + 9, 18, 3);
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 8, e.y + 17, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + e.facing * 9.5, e.y + 16, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    if (e.archetype === 'hydro_serpent') {
      // Stage 3 Exclusive: Undulating Segmented Aqua-Cobalt Armored Sea-Serpent Mech
      const wave = this.animTime * 9;
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;

      // Trailing Sinuous Armored Coils
      for (let seg = 3; seg >= 1; seg--) {
        const sx = cx - e.facing * (seg * 13);
        const sy = cy + Math.sin(wave - seg * 1.1) * 8;
        const r = 13 - seg * 2;
        ctx.fillStyle = flash ? '#ffffff' : seg % 2 === 0 ? '#0369a1' : '#0284c7';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.arc(sx, sy - r * 0.35, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }

      // Finned Serpent Mech Head
      ctx.save();
      ctx.translate(cx, cy + Math.sin(wave) * 3);
      ctx.scale(e.facing, 1);

      // Dorsal Hydro-Fin Crest
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(-22, -22);
      ctx.lineTo(-2, -16);
      ctx.lineTo(8, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored Jaw & Head Plate
      ctx.fillStyle = flash ? '#ffffff' : '#0c4a6e';
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(14, -12);
      ctx.lineTo(22, -2);
      ctx.lineTo(16, 10);
      ctx.lineTo(-14, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing Cyan Optic Eye & Hydro-Lance Nozzle
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(6, -4, 5, 3, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(16, -1, 8, 6);
      ctx.strokeRect(16, -1, 8, 6);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'frost_yeti') {
      // Stage 4 Exclusive: Hulking Armored Polar Yeti War-Beast with Ice Crystal Pauldrons
      const stomping = Math.sin(this.animTime * 9) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 25, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;

      // Massive Furred Legs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - 19, e.y + e.height - 23 + stomping * 0.4, 14, 23);
      ctx.strokeRect(cx - 19, e.y + e.height - 23 + stomping * 0.4, 14, 23);
      ctx.fillRect(cx + 5, e.y + e.height - 23 - stomping * 0.4, 14, 23);
      ctx.strokeRect(cx + 5, e.y + e.height - 23 - stomping * 0.4, 14, 23);

      // Broad Hulking Torso
      ctx.fillStyle = flash ? '#ffffff' : '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(cx - 24, e.y + 12, 48, 36, 10);
      ctx.fill();
      ctx.stroke();

      // Glowing Cryo-Core Chest Harness
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 16, e.y + 22, 32, 10);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(cx, e.y + 27, 6, 0, Math.PI * 2);
      ctx.fill();

      // Jagged Crystalline Ice Shoulder Pauldrons
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(cx + side * 14, e.y + 16);
        ctx.lineTo(cx + side * 26, e.y + 2);
        ctx.lineTo(cx + side * 30, e.y + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Horned Polar Head + Piercing Frost Eyes
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cx, e.y + 11, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(cx - 9, e.y + 7, 18, 7);
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#22d3ee';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -7), e.y + 9, 6, 3.5);

      // Heavy Ice-Clad Clawed Gauntlets
      ctx.fillStyle = '#7dd3fc';
      const armSwing = e.state === 'windup' ? -10 : stomping;
      ctx.beginPath();
      ctx.roundRect(cx + e.facing * 14 - 8, e.y + 26 + armSwing, 16, 18, 4);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      return;
    }

    if (e.archetype === 'pyro_juggernaut') {
      // Stage 5 Exclusive: Heavy Furnace-Armored Juggernaut with Back Fuel Tanks & Twin Flamethrower
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 22, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;

      // Pressurized Twin Orange Napalm Tanks on Back
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(cx - e.facing * 20 - 6, e.y + 11, 12, 28, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - e.facing * 20 - 4, e.y + 16, 8, 4);
      ctx.fillRect(cx - e.facing * 20 - 4, e.y + 26, 8, 4);

      // Heavy Armored Legs
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 15, e.y + e.height - 21, 11, 21);
      ctx.strokeRect(cx - 15, e.y + e.height - 21, 11, 21);
      ctx.fillRect(cx + 4, e.y + e.height - 21, 11, 21);
      ctx.strokeRect(cx + 4, e.y + e.height - 21, 11, 21);

      // Broad Scorched Crimson Furnace Armor
      ctx.fillStyle = flash ? '#ffffff' : '#7f1d1d';
      ctx.beginPath();
      ctx.roundRect(cx - 18, e.y + 13, 36, 29, 6);
      ctx.fill();
      ctx.stroke();

      // Glowing Furnace Chest Grate
      ctx.fillStyle = '#090d12';
      ctx.fillRect(cx - 10, e.y + 19, 20, 12);
      ctx.fillStyle = '#f97316';
      for (let gx = -7; gx <= 5; gx += 6) {
        ctx.fillRect(cx + gx, e.y + 21, 3.5, 8);
      }

      // Heavy Welded Foundry Helmet
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(cx - 11, e.y + 2, 22, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#fb923c';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -10), e.y + 7, 9, 4);

      // Heavy Twin-Nozzle Flamethrower Cannon + Live Pilot Flame
      ctx.save();
      ctx.translate(cx + e.facing * 6, e.y + 27);
      ctx.scale(e.facing, 1);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-4, -5, 28, 10);
      ctx.strokeRect(-4, -5, 28, 10);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(19, -6, 6, 12);
      const flameFlicker = 5 + Math.sin(this.animTime * 28) * 3;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(25, -3);
      ctx.lineTo(25 + flameFlicker + 4, 0);
      ctx.lineTo(25, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'xeno_spitter') {
      // Stage 6 Exclusive: Quadrupedal Obsidian-Violet Xenomorph Acid Spitter
      const lunge = Math.sin(this.animTime * 13) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 19, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy + 2);
      ctx.scale(e.facing, 1);
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;

      // Curving Barbed Bio-Tail
      ctx.strokeStyle = '#581c87';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.quadraticCurveTo(-28, -4, -22, -18 + lunge);
      ctx.stroke();
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.moveTo(-22, -18 + lunge);
      ctx.lineTo(-14, -22 + lunge);
      ctx.lineTo(-19, -12 + lunge);
      ctx.closePath();
      ctx.fill();

      // Quadrupedal Chitin Limbs
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(-14, 6, 6, 12);
      ctx.strokeRect(-14, 6, 6, 12);
      ctx.fillRect(6, 6, 6, 12);
      ctx.strokeRect(6, 6, 6, 12);

      // Ribbed Xenomorph Torso
      ctx.fillStyle = flash ? '#ffffff' : '#4c1d95';
      ctx.beginPath();
      ctx.ellipse(-2, 4, 15, 9, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swept Elongated Alien Skull + Dripping Lime Acid Mandibles
      ctx.fillStyle = flash ? '#ffffff' : '#2e1065';
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.quadraticCurveTo(6, -16, 18, -3);
      ctx.lineTo(13, 6);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing Acid Sac & Mandibles
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#a3e635';
      ctx.beginPath();
      ctx.arc(14, 1, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(4, -7, 6, 2.5);
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'alien_broodmother') {
      // Stage 6 Exclusive: Floating Pulsating Organic Hive-Sac Broodmother with Bio-Tendrils
      const pulse = 1 + Math.sin(this.animTime * 5.2) * 0.06;
      const hover = Math.sin(this.animTime * 3.5) * 4;
      ctx.save();
      ctx.translate(cx, cy + hover);
      ctx.scale(pulse, 2 - pulse);

      // Waving Underside Bio-Tendrils
      ctx.strokeStyle = '#a21caf';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (let t = -2; t <= 2; t++) {
        const tx = t * 9;
        const sway = Math.sin(this.animTime * 6 + t * 1.3) * 7;
        ctx.beginPath();
        ctx.moveTo(tx, 16);
        ctx.quadraticCurveTo(tx + sway, 27, tx - sway * 0.5, 36);
        ctx.stroke();
      }

      // Bulbous Crimson-Violet Organic Hive Sac
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.6;
      ctx.fillStyle = flash ? '#ffffff' : '#581c87';
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Armored Chitin Crown Plate
      ctx.fillStyle = '#831843';
      ctx.beginPath();
      ctx.ellipse(0, -10, 22, 11, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Translucent Glowing Lime Egg-Pods Inside Abdomen
      for (const [ex, ey, er] of [
        [-11, 5, 6],
        [0, 8, 7.5],
        [11, 5, 6],
      ] as const) {
        ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#84cc16';
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ecfccb';
        ctx.beginPath();
        ctx.arc(ex - 2, ey - 2, er * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Luminous Bio-Eye Cluster
      for (const [ox, oy] of [
        [-8, -6],
        [0, -9],
        [8, -6],
      ] as const) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090d12';
        ctx.beginPath();
        ctx.arc(ox + e.facing * 1, oy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
      return;
    }

    if (e.archetype === 'abyss_diver') {
      // Stage 7 Exclusive: Deep-Sea Armored Hydro-Diver Commando with Twin Torpedo Harpoon & Thrusters
      const bob = Math.sin(this.animTime * 6 + e.id) * 3;
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(e.facing, 1);
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;

      // Pressurized Hydro-Jetpack & Bubble Wake
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(-20, -14, 11, 24);
      ctx.strokeRect(-20, -14, 11, 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(-22, 12, 4 + Math.sin(this.animTime * 20) * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Deep-Sea Titanium Dive Suit Body
      ctx.fillStyle = flash ? '#ffffff' : '#0c4a6e';
      ctx.beginPath();
      ctx.roundRect(-12, -12, 24, 28, 6);
      ctx.fill();
      ctx.stroke();
      // Swim Fins
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-14, 16, 10, 7);
      ctx.fillRect(2, 16, 10, 7);
      // Spherical Brass-Blue Diving Helmet + Glowing Yellow Visor
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.beginPath();
      ctx.arc(2, -16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#22d3ee';
      ctx.beginPath();
      ctx.arc(6, -16, 6, 0, Math.PI * 2);
      ctx.fill();
      // Twin Harpoon Torpedo Launcher
      ctx.fillStyle = '#475569';
      ctx.fillRect(6, -4, 22, 8);
      ctx.strokeRect(6, -4, 22, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(24, -3, 6, 6);
      ctx.restore();
      ctx.restore();
      return;
    }

    if (e.archetype === 'magma_golem') {
      // Stage 8 Exclusive: Hulking Obsidian-Magma Volcanic Titan with Lava Cracks
      const stomp = Math.sin(this.animTime * 8 + e.id) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, e.y + e.height, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.5;
      // Heavy Basalt Legs
      ctx.fillStyle = '#291512';
      ctx.fillRect(cx - 20, e.y + e.height - 24 + stomp * 0.4, 15, 24);
      ctx.strokeRect(cx - 20, e.y + e.height - 24 + stomp * 0.4, 15, 24);
      ctx.fillRect(cx + 5, e.y + e.height - 24 - stomp * 0.4, 15, 24);
      ctx.strokeRect(cx + 5, e.y + e.height - 24 - stomp * 0.4, 15, 24);
      // Obsidian Rock Torso
      ctx.fillStyle = flash ? '#ffffff' : '#1c0f0e';
      ctx.beginPath();
      ctx.roundRect(cx - 25, e.y + 10, 50, 38, 8);
      ctx.fill();
      ctx.stroke();
      // Glowing Molten Lava Core Fissures
      ctx.fillStyle = '#ff5500';
      ctx.beginPath();
      ctx.arc(cx, e.y + 28, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, e.y + 28, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Jagged Magma Shoulder Spikes & Glowing Head
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(cx - 12, e.y + 2, 24, 14);
      ctx.strokeRect(cx - 12, e.y + 2, 24, 14);
      ctx.fillStyle = e.state === 'windup' ? '#ffffff' : '#fef08a';
      ctx.fillRect(cx + (e.facing > 0 ? 1 : -9), e.y + 6, 8, 4);
      // Giant Magma Fist
      ctx.fillStyle = '#ff5500';
      ctx.beginPath();
      ctx.roundRect(cx + e.facing * 16 - 9, e.y + 25 + stomp, 18, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (e.archetype === 'orbital_valkyrie') {
      // Stage 9 Exclusive: Sleek White-Indigo Zero-G Space Striker with Swept Plasma Wings
      const hover = Math.sin(this.animTime * 9 + e.id) * 4;
      ctx.save();
      ctx.translate(cx, cy + hover);
      ctx.scale(e.facing, 1);
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      // Swept Indigo Plasma Thruster Wings
      ctx.fillStyle = '#6366f1';
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-26, -24);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-26, 22);
      ctx.lineTo(-4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Ceramic-White Aerospace Exo-Armor
      ctx.fillStyle = flash ? '#ffffff' : '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(-10, -14, 22, 30, 6);
      ctx.fill();
      ctx.stroke();
      // Sleek Visored Aero-Helmet
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(2, -18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#818cf8';
      ctx.fillRect(4, -20, 8, 4);
      // Long Orbital Rail-Lance Rifle
      ctx.fillStyle = '#334155';
      ctx.fillRect(6, -3, 24, 6);
      ctx.fillStyle = '#c7d2fe';
      ctx.fillRect(14, -1.5, 18, 3);
      ctx.restore();
      ctx.restore();
      return;
    }

    if (e.archetype === 'void_archon') {
      // Stage 10 Exclusive: Levitating Crimson-Gold Astral Archon with Spinning Halo
      const floatY = Math.sin(this.animTime * 5.5 + e.id) * 5;
      ctx.save();
      ctx.translate(cx, cy + floatY);
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      // Spinning Sacred Gold Ring
      ctx.save();
      ctx.rotate(this.animTime * 3.5);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, -4, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // Floating Robed Crimson-Obsidian Archon Body
      ctx.fillStyle = flash ? '#ffffff' : '#4c0519';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(18, 8);
      ctx.lineTo(10, 26);
      ctx.lineTo(-10, 26);
      ctx.lineTo(-18, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crowned Mask & Glowing Void Core
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(0, -14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.state === 'windup' ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    // Articulated HD Humanoid Troopers: Runner, Sniper, Shield Trooper
    const stride = e.archetype === 'runner' ? Math.sin(this.animTime * 14) : 0;
    const suitMain =
      e.archetype === 'runner'
        ? '#b91c1c'
        : e.archetype === 'sniper'
          ? '#3f6212'
          : '#334155';
    const suitHighlight =
      e.archetype === 'runner'
        ? '#ef4444'
        : e.archetype === 'sniper'
          ? '#65a30d'
          : '#64748b';

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, e.y + e.height, 14, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated legs + combat boots
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * 4, e.y + e.height - 22);
      ctx.rotate(side * stride * 0.52);
      ctx.fillStyle = side < 0 ? '#1e293b' : '#334155';
      ctx.fillRect(-4, 0, 8, 16);
      ctx.strokeRect(-4, 0, 8, 16);
      ctx.fillStyle = '#090d12';
      ctx.fillRect(-4, 14, 10 * e.facing, 7);
      ctx.restore();
    }

    // Tactical Armored Torso + Shoulder Pauldron
    ctx.fillStyle = flash ? '#ffffff' : suitMain;
    ctx.beginPath();
    ctx.roundRect(cx - 12, e.y + 15, 24, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : suitHighlight;
    ctx.fillRect(cx - 10, e.y + 16, 20, 5);
    // Belt buckle
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 12, e.y + 32, 24, 4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(cx - 2, e.y + 32, 5, 4);

    // Armored Combat Helmet + Tactical Visor Gleam
    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, e.y + 10, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Helmet brim
    ctx.fillStyle = suitHighlight;
    ctx.fillRect(cx - 9, e.y + 3, 18, 4);
    // Glowing tactical visor
    ctx.fillStyle = e.archetype === 'sniper' ? '#ef4444' : '#fbbf24';
    ctx.fillRect(cx + (e.facing > 0 ? 1 : -8), e.y + 8, 8, 4);

    // Armed weapon silhouette
    ctx.save();
    ctx.translate(cx, e.y + 24);
    ctx.rotate(e.archetype === 'sniper' ? e.aimAngle : e.facing > 0 ? 0 : Math.PI);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2, -3, e.archetype === 'sniper' ? 28 : 19, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(4, -2, 10, 2.5);
    ctx.restore();

    // Heavy Ballistic Shield for shield_trooper (hidden once shattered by heavy melee!)
    if (e.archetype === 'shield_trooper' && !e.shieldBroken) {
      const sx = e.facing > 0 ? e.x + e.width - 7 : e.x - 4;
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;
      ctx.fillRect(sx, e.y + 6, 12, e.height - 8);
      ctx.strokeRect(sx, e.y + 6, 12, e.height - 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx + 3, e.y + 14, 6, 12);
    }

    ctx.restore();
  }

  private drawMiniBoss(
    ctx: CanvasRenderingContext2D,
    e: EnemyState,
    flash: boolean
  ): void {
    const kind = e.miniBossKind!;
    const spec = MINI_BOSS_SPECS[kind];
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    const accent = flash ? '#ffffff' : spec?.accentColor ?? '#f59e0b';
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 9 + e.id);
    const bob = spec?.flying ? Math.sin(this.animTime * 5 + e.id) * 4 : 0;
    const enraged = Boolean(e.miniBossEnraged);

    // World-space attack telegraph VFX (crisp dashed warning cues, zero shadowBlur)
    if (e.state === 'windup' && e.miniBossTelegraphKind) {
      const tx = e.miniBossTelegraphX ?? cx + e.facing * 220;
      const ty = e.miniBossTelegraphY ?? cy;
      ctx.save();
      if (e.miniBossTelegraphKind === 'dash') {
        ctx.strokeStyle = enraged ? '#fb7185' : '#f59e0b';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 7]);
        ctx.beginPath();
        ctx.moveTo(cx, cy + bob);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        // Charge warning chevron at target
        ctx.fillStyle = enraged ? 'rgba(244, 63, 94, 0.35)' : 'rgba(245, 158, 11, 0.3)';
        ctx.beginPath();
        ctx.arc(tx, ty, 16 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.miniBossTelegraphKind === 'slam') {
        // Landing impact reticle on arena floor
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.ellipse(tx, ty - 4, 48 + pulse * 10, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.ellipse(tx, ty - 4, 44, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.miniBossTelegraphKind === 'beam') {
        // Converging lock-on laser sight line
        ctx.strokeStyle = enraged ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, cy + bob);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.miniBossTelegraphKind === 'blink') {
        // Warp destination crosshairs
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(tx, ty, 24 + pulse * 8, 0, Math.PI * 2);
        ctx.moveTo(tx - 32, ty);
        ctx.lineTo(tx + 32, ty);
        ctx.moveTo(tx, ty - 32);
        ctx.lineTo(tx, ty + 32);
        ctx.stroke();
      } else {
        // Contracting energy charge ring for heavy barrage
        const chargeR = Math.max(22, 68 - pulse * 26);
        ctx.strokeStyle = enraged ? '#f43f5e' : '#fbbf24';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy + bob, chargeR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy + bob);

    // Command halo + Phase-2 Enrage crimson-gold pressure aura (zero shadowBlur)
    ctx.strokeStyle = enraged ? '#ef4444' : accent;
    ctx.globalAlpha = (enraged ? 0.55 : 0.32) + pulse * 0.3;
    ctx.lineWidth = enraged ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.width * 0.64, e.height * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (enraged) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 0, e.width * 0.72 + pulse * 4, e.height * 0.68 + pulse * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.scale(e.facing, 1);

    const hullDark = flash ? '#fde68a' : '#182230';
    const hullMid = flash ? '#ffffff' : '#334155';
    const outline = '#090d12';

    switch (kind) {
      case 'jungle_gunship': {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-44, -28, 88, 4);
        ctx.fillStyle = accent;
        ctx.fillRect(-34 + Math.sin(this.animTime * 45) * 16, -30, 36, 3);
        ctx.fillStyle = flash ? '#ffffff' : '#2e4a2b';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-42, -6);
        ctx.lineTo(-18, -18);
        ctx.lineTo(30, -14);
        ctx.lineTo(46, 2);
        ctx.lineTo(28, 16);
        ctx.lineTo(-34, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(8, -12);
        ctx.lineTo(32, -8);
        ctx.lineTo(38, 2);
        ctx.lineTo(12, 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(10, 12, 26, 8);
        ctx.fillStyle = accent;
        ctx.fillRect(28, 13, 12, 5);
        break;
      }
      case 'prism_sentinel': {
        const spin = this.animTime * 2.2;
        ctx.fillStyle = flash ? '#ffffff' : '#0f2744';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(26, 0);
        ctx.lineTo(0, 34);
        ctx.lineTo(-26, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, 0, 9 + pulse * 3, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 4; i++) {
          const a = spin + (i * Math.PI) / 2;
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(Math.cos(a) * 32 - 4, Math.sin(a) * 28 - 4, 8, 8);
        }
        break;
      }
      case 'cataract_crab': {
        ctx.fillStyle = flash ? '#ffffff' : '#115e59';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 36, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 5;
        for (const lx of [-24, -8, 10, 24]) {
          ctx.beginPath();
          ctx.moveTo(lx, 12);
          ctx.lineTo(lx * 1.25, 30);
          ctx.stroke();
        }
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(36, -6, 13, 0.4, Math.PI * 1.75);
        ctx.lineTo(36, -6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-10, -24, 24, 9);
        break;
      }
      case 'glacial_mammoth': {
        ctx.fillStyle = flash ? '#ffffff' : '#1e3a5f';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-40, -28, 76, 48, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(28, 8);
        ctx.quadraticCurveTo(50, 14, 48, -14);
        ctx.lineTo(40, -10);
        ctx.quadraticCurveTo(40, 6, 26, 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(-16, -38, 32, 12);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-34, 18, 18, 18);
        ctx.fillRect(10, 18, 18, 18);
        break;
      }
      case 'forge_warden': {
        ctx.fillStyle = flash ? '#ffffff' : '#3f1d14';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.6;
        ctx.fillRect(-26, -34, 52, 54);
        ctx.strokeRect(-26, -34, 52, 54);
        ctx.fillStyle = accent;
        ctx.fillRect(-16, -24, 32, 12);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-8, -6, 16, 14);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(20, -34, 7, 56);
        ctx.fillStyle = accent;
        ctx.fillRect(10, -44, 30, 18);
        ctx.strokeRect(10, -44, 30, 18);
        break;
      }
      case 'xeno_ravager': {
        ctx.fillStyle = flash ? '#ffffff' : '#3b0764';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 6, 34, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-26, 2);
        ctx.bezierCurveTo(-48, -28, -14, -44, 14, -26);
        ctx.stroke();
        ctx.fillStyle = '#d9f99d';
        ctx.beginPath();
        ctx.arc(16, -26, 7 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(20, -2, 8, 5);
        break;
      }
      case 'abyssal_kraken': {
        ctx.fillStyle = flash ? '#ffffff' : '#0c4a6e';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -8, 28, Math.PI, 0);
        ctx.lineTo(28, 12);
        ctx.lineTo(-28, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(8, -6, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 5;
        for (let i = -1.5; i <= 1.5; i += 1) {
          const sway = Math.sin(this.animTime * 7 + i * 1.4) * 10;
          ctx.beginPath();
          ctx.moveTo(i * 14, 12);
          ctx.quadraticCurveTo(i * 18 + sway, 24, i * 14 - sway * 0.6, 36);
          ctx.stroke();
        }
        break;
      }
      case 'obsidian_knight': {
        ctx.fillStyle = flash ? '#ffffff' : '#1c1917';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.2;
        ctx.fillRect(-20, -30, 40, 58);
        ctx.strokeRect(-20, -30, 40, 58);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, -24, 16, 6);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(18, -8);
        ctx.lineTo(54, -22);
        ctx.lineTo(48, -6);
        ctx.lineTo(18, 4);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'orbital_interceptor': {
        ctx.fillStyle = flash ? '#ffffff' : hullMid;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(46, 0);
        ctx.lineTo(6, -12);
        ctx.lineTo(-34, -28);
        ctx.lineTo(-22, -6);
        ctx.lineTo(-42, 0);
        ctx.lineTo(-22, 6);
        ctx.lineTo(-34, 28);
        ctx.lineTo(6, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(10, -5, 18, 10);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-48 - pulse * 10, -5, 12 + pulse * 10, 10);
        break;
      }
      case 'void_arbiter':
      default: {
        ctx.fillStyle = flash ? '#ffffff' : hullDark;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.rotate(this.animTime * 2.5);
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 42, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.rotate(-this.animTime * 2.1);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 8 + pulse * 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    ctx.restore();

    // Stage-Scaled Hit-Count Bullet Shield Dome around Mini-Boss
    const mbShieldHits = e.shieldHitsLeft ?? 0;
    if (mbShieldHits > 0 && e.state !== 'ko') {
      const shieldFlash = (e.shieldFlashTimer ?? 0) > 0;
      const rx = e.width * 0.68 + 6;
      const ry = e.height * 0.64 + 6;
      ctx.save();
      ctx.fillStyle = shieldFlash
        ? 'rgba(255, 255, 255, 0.34)'
        : 'rgba(56, 189, 248, 0.16)';
      ctx.strokeStyle = shieldFlash ? '#ffffff' : '#38bdf8';
      ctx.lineWidth = shieldFlash ? 3.4 : 2.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + this.animTime * 0.7;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Overhead Mini-Boss Crown Badge + Compact HP Bar + Shield Counter
    if (e.state !== 'ko') {
      const barW = Math.max(76, e.width + 14);
      const barY = -e.height / 2 - 22;
      ctx.fillStyle = 'rgba(9, 13, 18, 0.88)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, 8);
      const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      ctx.fillStyle = enraged ? '#ef4444' : spec?.accentColor ?? '#f59e0b';
      ctx.fillRect(-barW / 2, barY, barW * hpRatio, 6);
      ctx.strokeStyle = enraged ? '#f43f5e' : '#fbbf24';
      ctx.lineWidth = 1;
      ctx.strokeRect(-barW / 2 - 1, barY - 1, barW + 2, 8);

      ctx.fillStyle = enraged ? '#fecdd3' : '#fef3c7';
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const titleText = enraged
        ? `狂暴 · ${e.miniBossName ?? spec?.name ?? '小BOSS'}`
        : (e.miniBossName ?? spec?.name ?? '小BOSS');
      ctx.fillText(titleText, 0, barY - 4);

      if (mbShieldHits > 0) {
        const badgeW = 48;
        const badgeY = barY - 26;
        ctx.fillStyle = 'rgba(7, 25, 38, 0.92)';
        ctx.fillRect(-badgeW / 2, badgeY, badgeW, 13);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-badgeW / 2, badgeY, badgeW, 13);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.fillText(`盾×${mbShieldHits}`, 0, badgeY + 10);
      }
    }

    ctx.restore();
  }

  private drawEnemyTacticalOverlay(
    ctx: CanvasRenderingContext2D,
    e: EnemyState,
    players: [PlayerState, PlayerState]
  ): void {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    const shieldHits = e.shieldHitsLeft ?? 0;

    // 1. Hex Energy Shield Dome for regular Hard Mode enemies (Scouts & Mini-Bosses render their own larger domes)
    if (shieldHits > 0 && !e.isTreasureScout && !e.isMiniBoss) {
      const shieldFlash = (e.shieldFlashTimer ?? 0) > 0;
      const rx = Math.max(22, e.width * 0.68);
      const ry = Math.max(24, e.height * 0.6);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = shieldFlash
        ? 'rgba(255, 255, 255, 0.28)'
        : 'rgba(56, 189, 248, 0.12)';
      ctx.strokeStyle = shieldFlash ? '#ffffff' : 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = shieldFlash ? 2.6 : 1.7;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + this.animTime * 0.9;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Compact Overhead Tactical Badges (Shield Hits + Melee/Ranged Immunity + Ammo Carrier + Disarm Target)
    const tags: Array<{ text: string; bg: string; border: string; color: string }> = [];
    if (shieldHits > 0 && !e.isTreasureScout && !e.isMiniBoss) {
      tags.push({
        text: `盾×${shieldHits}`,
        bg: 'rgba(7, 25, 38, 0.9)',
        border: '#38bdf8',
        color: '#e0f2fe',
      });
    }
    if (e.damageImmunity === 'melee') {
      tags.push({
        text: '免近',
        bg: 'rgba(67, 20, 7, 0.92)',
        border: '#fb923c',
        color: '#fed7aa',
      });
    } else if (e.damageImmunity === 'ranged') {
      tags.push({
        text: '免远',
        bg: 'rgba(8, 47, 73, 0.92)',
        border: '#22d3ee',
        color: '#cffafe',
      });
    }
    if (e.dropsAmmo && !e.isMiniBoss && e.archetype !== 'disarm_blade') {
      tags.push({
        text: '弹',
        bg: 'rgba(5, 46, 22, 0.9)',
        border: '#4ade80',
        color: '#bbf7d0',
      });
    }

    const disarmedPlayer = players.find(
      (p) => p.active && !p.dead && p.disarmSourceEnemyId === e.id && p.disarmedSlot
    );
    if (disarmedPlayer) {
      tags.push({
        text: '缴械者',
        bg: 'rgba(59, 7, 100, 0.95)',
        border: '#e879f9',
        color: '#fae8ff',
      });
      // Faint magnetic tether linking the disarmed player to this exact enemy
      ctx.save();
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(disarmedPlayer.x + disarmedPlayer.width / 2, disarmedPlayer.y + 18);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.restore();
    } else if (e.archetype === 'disarm_blade') {
      if (e.disarmPriorityActive) {
        // Crimson-violet hunter lock-on aura while pursuing an undisarmed player
        ctx.save();
        const pulse = 0.5 + 0.3 * Math.sin(this.animTime * 14 + e.id);
        ctx.strokeStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(e.width, e.height) * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      tags.push({
        text: e.disarmPriorityActive ? '猎械!' : '缴械',
        bg: e.disarmPriorityActive ? 'rgba(136, 19, 55, 0.94)' : 'rgba(59, 7, 100, 0.88)',
        border: e.disarmPriorityActive ? '#fb7185' : '#c084fc',
        color: e.disarmPriorityActive ? '#ffe4e6' : '#f3e8ff',
      });
    }

    if (e.isMiniBoss && e.specialSkill) {
      this.drawSpecialSkillActorOverlay(
        ctx,
        e.specialSkill,
        cx,
        cy,
        Math.max(e.width, e.height) * 0.68,
        e.y - 72
      );
    }

    if (tags.length > 0) {
      ctx.save();
      ctx.font = '800 9px "JetBrains Mono", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const widths = tags.map((t) => Math.max(18, ctx.measureText(t.text).width + 8));
      const totalW = widths.reduce((a, b) => a + b, 0) + (tags.length - 1) * 3;
      let cursorX = cx - totalW / 2;
      const baseY = e.isMiniBoss ? e.y - 54 : e.y - 21;
      for (let i = 0; i < tags.length; i++) {
        const t = tags[i];
        const tw = widths[i];
        ctx.fillStyle = t.bg;
        ctx.fillRect(cursorX, baseY - 6, tw, 12);
        ctx.strokeStyle = t.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(cursorX, baseY - 6, tw, 12);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, cursorX + tw / 2, baseY + 0.5);
        cursorX += tw + 3;
      }
      ctx.restore();
    }
  }

  private drawSpecialSkillActorOverlay(
    ctx: CanvasRenderingContext2D,
    skill: SpecialSkillRuntime,
    cx: number,
    cy: number,
    auraRadius: number,
    labelY: number
  ): void {
    ctx.save();
    const isActive = skill.phase === 'active';
    const pulse = 0.55 + 0.35 * Math.sin(this.animTime * (isActive ? 12 : 18));

    // Distinct diegetic invulnerable barrier by category
    if (skill.category === 'hit_heal') {
      // Emerald absorb dome (clear "HOLD FIRE" cue!)
      ctx.fillStyle = `rgba(16, 185, 129, ${isActive ? 0.16 : 0.08})`;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (skill.category === 'reflect') {
      // Golden-violet octagonal mirror prism (clear "REFLECT" cue!)
      ctx.fillStyle = `rgba(251, 191, 36, ${isActive ? 0.14 : 0.07})`;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = this.animTime * 1.4 + (i / 8) * Math.PI * 2;
        const px = cx + Math.cos(a) * auraRadius;
        const py = cy + Math.sin(a) * auraRadius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = skill.accentColor;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = isActive ? 2.6 : 1.8;
      ctx.setLineDash(isActive ? [] : [8, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Compact diegetic Special Skill cast bar & counter hint above Boss / Mini-Boss
    const title = `★ ${skill.name} · 无敌 · ${skill.counterHint}`;
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(title).width;
    const boxW = Math.max(150, textW + 20);
    const boxH = 22;
    const bx = cx - boxW / 2;
    const by = Math.max(46, labelY);

    ctx.fillStyle = 'rgba(7, 11, 20, 0.9)';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = skill.accentColor;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, boxW, boxH);

    // Thin progress bar along bottom edge of badge
    const ratio = Math.max(0, Math.min(1, skill.timer / Math.max(0.1, skill.duration)));
    ctx.fillStyle = skill.accentColor;
    ctx.fillRect(bx + 2, by + boxH - 4, (boxW - 4) * ratio, 2.5);

    ctx.fillStyle = isActive ? '#f8fafc' : '#fde68a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, cx, by + 9.5);
    ctx.restore();
  }

  private drawSpecialSkillZone(ctx: CanvasRenderingContext2D, z: SpecialSkillZone): void {
    ctx.save();
    const blink = 0.5 + 0.5 * Math.sin(this.animTime * 18);

    if (z.kind === 'pillar') {
      if (z.telegraph) {
        // Clear warning lane with crisp dashed edges so safe corridors stand out!
        ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
        ctx.fillRect(z.x - z.width / 2, 0, z.width, 600);
        ctx.strokeStyle = z.color;
        ctx.globalAlpha = 0.55 + blink * 0.35;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(z.x - z.width / 2, 0, z.width, 600);
      } else if (z.active) {
        const grad = ctx.createLinearGradient(z.x - z.width / 2, 0, z.x + z.width / 2, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.25, z.color);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.75, z.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = grad;
        ctx.fillRect(z.x - z.width / 2, 0, z.width, 600);
      }
    } else if (z.kind === 'restrict_field') {
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fillStyle = z.active ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.08)';
      ctx.fill();
      ctx.strokeStyle = z.color;
      ctx.lineWidth = z.active ? 2.4 : 1.6;
      ctx.setLineDash(z.active ? [] : [7, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (z.label) {
        ctx.fillStyle = '#fef2f2';
        ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(z.label, z.x, z.y - z.radius + 14);
      }
    } else if (z.kind === 'beam_sweep') {
      const ang = z.angle ?? Math.PI;
      const ex = z.x + Math.cos(ang) * z.height;
      const ey = z.y + Math.sin(ang) * z.height;
      ctx.beginPath();
      ctx.moveTo(z.x, z.y);
      ctx.lineTo(ex, ey);
      if (z.telegraph) {
        ctx.strokeStyle = z.color;
        ctx.globalAlpha = 0.45 + blink * 0.35;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 8]);
        ctx.stroke();
      } else if (z.active) {
        ctx.strokeStyle = z.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
    } else if (z.kind === 'tether') {
      const tx = z.targetX ?? z.x - 160;
      const ty = z.targetY ?? z.y;
      // Draw snap-distance boundary circle softly around owner so player knows exact break distance
      if (z.maxRange) {
        ctx.strokeStyle = z.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.maxRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = z.active ? 0.9 : 0.45;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = z.active ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(z.x, z.y);
      const midX = (z.x + tx) / 2;
      const midY = (z.y + ty) / 2 + Math.sin(this.animTime * 16) * 12;
      ctx.quadraticCurveTo(midX, midY, tx, ty);
      ctx.stroke();
      ctx.strokeStyle = '#fdf4ff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (z.kind === 'debuff_wave') {
      const alpha = Math.max(0.15, 1 - z.age / Math.max(0.1, z.maxAge));
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (z.kind === 'cursed_orb') {
      const bobY = z.y + Math.sin(this.animTime * 7 + z.id) * 5;
      ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(z.x, bobY, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crisp X danger glyph so player clearly distinguishes trap from real pickup!
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(z.x - 7, bobY - 7);
      ctx.lineTo(z.x + 7, bobY + 7);
      ctx.moveTo(z.x + 7, bobY - 7);
      ctx.lineTo(z.x - 7, bobY + 7);
      ctx.stroke();
      if (z.label) {
        ctx.fillStyle = '#fecaca';
        ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(z.label, z.x, bobY - z.radius - 6);
      }
    }

    ctx.restore();
  }

  private drawPlayerStatusOverlay(ctx: CanvasRenderingContext2D, p: PlayerState): void {
    const cx = p.x + p.width / 2;
    const topY = p.y - 16;
    const statusTags: Array<{ text: string; bg: string; border: string; color: string }> = [];

    if (p.disarmedSlot) {
      statusTags.push({
        text: '已缴械!',
        bg: 'rgba(59, 7, 100, 0.92)',
        border: '#e879f9',
        color: '#fae8ff',
      });
    } else if ((p.meleeOverheatTimer ?? 0) > 0) {
      statusTags.push({
        text: '近战过热',
        bg: 'rgba(124, 45, 18, 0.92)',
        border: '#fb923c',
        color: '#ffedd5',
      });
    }
    if ((p.gravityLockTimer ?? 0) > 0) {
      statusTags.push({
        text: '禁跃',
        bg: 'rgba(127, 29, 29, 0.92)',
        border: '#ef4444',
        color: '#fee2e2',
      });
    }
    if ((p.itemSealTimer ?? 0) > 0) {
      statusTags.push({
        text: '封道具',
        bg: 'rgba(30, 58, 138, 0.92)',
        border: '#60a5fa',
        color: '#dbeafe',
      });
    }
    if ((p.weaponJamTimer ?? 0) > 0) {
      statusTags.push({
        text: '卡弹',
        bg: 'rgba(88, 28, 135, 0.92)',
        border: '#c084fc',
        color: '#f3e8ff',
      });
    }
    if ((p.burnMarkTimer ?? 0) > 0) {
      statusTags.push({
        text: '灼印',
        bg: 'rgba(154, 52, 18, 0.92)',
        border: '#f97316',
        color: '#ffedd5',
      });
    }
    if ((p.focusMissStacks ?? 0) > 0) {
      const stacks = Math.min(3, p.focusMissStacks ?? 0);
      statusTags.push({
        text: `专注×${stacks}`,
        bg: 'rgba(15, 23, 42, 0.9)',
        border: stacks >= 3 ? '#f59e0b' : '#38bdf8',
        color: stacks >= 3 ? '#fef08a' : '#bae6fd',
      });
    }

    if (statusTags.length === 0) return;

    ctx.save();
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const widths = statusTags.map((t) => Math.max(26, ctx.measureText(t.text).width + 10));
    const totalW = widths.reduce((a, b) => a + b, 0) + (statusTags.length - 1) * 3;
    let cursorX = cx - totalW / 2;
    for (let i = 0; i < statusTags.length; i++) {
      const t = statusTags[i];
      const tw = widths[i];
      ctx.fillStyle = t.bg;
      ctx.fillRect(cursorX, topY - 12, tw, 13);
      ctx.strokeStyle = t.border;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(cursorX, topY - 12, tw, 13);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, cursorX + tw / 2, topY - 5.5);
      cursorX += tw + 3;
    }
    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, pk: PickupEntity): void {
    const meta = PICKUP_META[pk.kind];
    const bob = Math.sin(this.animTime * 7 + pk.id) * 4;
    const x = pk.x;
    const y = pk.y + bob;

    ctx.save();
    if (pk.kind === 'cell_orb') {
      // Iconic Dead Cells Glowing Cyan Energy Cell Orb
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#06b6d4';
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 9, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (pk.kind === 'ammo_crate') {
      // Tactical Emerald Military Ammo Supply Crate
      const pulse = 0.28 + Math.sin(this.animTime * 8 + pk.id) * 0.14;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#14532d';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(x - 16, y - 12, 32, 24, 4);
      ctx.fill();
      ctx.stroke();

      // Golden metallic bullet icon stripe
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 11, y - 8, 22, 3);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('弹药', x, y + 4);
      ctx.restore();
      return;
    }

    if (isTacticalItemPickup(pk.kind)) {
      // Single-use Map Ordnance Crate with Pulsing Tactical Beacon
      const pulse = 0.4 + Math.sin(this.animTime * 9 + pk.id) * 0.22;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Vertical tactical beam hint
      ctx.strokeStyle = meta.color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y - 44);
      ctx.lineTo(x, y + 14);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = meta.bg;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(x - 20, y - 16, 40, 32, 6);
      ctx.fill();
      ctx.stroke();

      // Corner hazard rivets
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x - 16, y - 13, 4, 4);
      ctx.fillRect(x + 12, y - 13, 4, 4);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.code, x, y + 1);

      ctx.fillStyle = '#fef08a';
      ctx.font = '800 10px "Barlow Condensed", sans-serif';
      ctx.fillText('[C] 一次性', x, y - 24);
      ctx.restore();
      return;
    }

    if (isScrollPickup(pk.kind)) {
      // Roguelite Power Scroll Relic (Brutality / Tactics / Survival)
      const glow = 0.42 + Math.sin(this.animTime * 11 + pk.id) * 0.2;
      ctx.globalAlpha = glow;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = meta.bg;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x - 13, y - 18, 26, 36, 5);
      ctx.fill();
      ctx.stroke();

      // Gold scroll end-caps
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 16, y - 20, 32, 4);
      ctx.fillRect(x - 16, y + 16, 32, 4);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.code, x, y + 1);
      ctx.restore();
      return;
    }

    if (pk.kind === 'mat_boss_core') {
      // Faceted Golden-Crimson Boss Core Star Crystal (领主星核)
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.rotate(this.animTime * 2.2 + pk.id);
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 17 : 8.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#090d12';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.code, x, y + 0.5);
      ctx.restore();
      return;
    }

    if (pk.kind.startsWith('mat_')) {
      // Hexagonal Rare Synthesis Material Core
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = meta.bg;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const hx = x + Math.cos(a) * 15;
        const hy = y + Math.sin(a) * 15;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.code, x, y + 1);
      ctx.restore();
      return;
    }

    ctx.globalAlpha = 0.25;
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Iconic Winged Military Crest Emblem
    ctx.fillStyle = meta.bg;
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x - 18, y - 14, 36, 28, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.code, x, y + 1);

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, b: Projectile): void {
    ctx.save();
    // =========================================================================
    // ENEMY PROJECTILES (rendered on top pass with crisp dark contrast halo so
    // player weapons NEVER obscure incoming danger!)
    // =========================================================================
    if (b.owner === 'enemy') {
      if (b.weapon === 'boss_homing') {
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 2.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_shuriken') {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const r = i % 2 === 0 ? 11 : 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_cryo') {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(0, -7);
        ctx.lineTo(-10, 0);
        ctx.lineTo(0, 7);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(1, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_bomb') {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 7.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(2, -5.2, 5.5, 10.4);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-7.5, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_acid') {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(b.radius + 4.5, 0);
        ctx.quadraticCurveTo(0, -b.radius - 2.5, -b.radius - 5, 0);
        ctx.quadraticCurveTo(0, b.radius + 2.5, b.radius + 4.5, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#a3e635';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(1.5, -1, b.radius * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_mine') {
        const armed = b.age > 0.35;
        const blink = Math.sin(this.animTime * 18) > 0;
        if (armed) {
          ctx.strokeStyle = blink ? 'rgba(244, 63, 94, 0.5)' : 'rgba(250, 204, 21, 0.32)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(b.x, b.y, 62, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.translate(b.x, b.y);
        ctx.rotate(this.animTime * 2.8);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          const r = i % 2 === 0 ? b.radius + 4 : b.radius - 1;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = blink ? '#ff2e55' : '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_water') {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(0, -6.5);
        ctx.lineTo(-14, 0);
        ctx.lineTo(0, 6.5);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-5, -1.8, 14, 3.6);
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_flame') {
        const flick = 1 + Math.sin(this.animTime * 32 + b.id) * 0.12;
        ctx.translate(b.x, b.y);
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 3;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(0, 0, (b.radius + 2.5) * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.65 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (b.weapon === 'enemy_void') {
        ctx.translate(b.x, b.y);
        ctx.rotate(this.animTime * 9 + b.id);
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const r = i % 2 === 0 ? b.radius + 4.5 : b.radius * 0.48;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#ff2e55';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (b.weapon === 'boss_slash') {
        const slashCol = b.customColor ?? '#f97316';
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 8, -1.25, 1.25, false);
        ctx.arc(-b.radius * 0.45, 0, b.radius * 0.65, 1.25, -1.25, true);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = slashCol;
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(2, 0, b.radius + 6, -1.05, 1.05, false);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Standard enemy / boss orb: bold obsidian contrast ring + vivid crimson/amber shell + crisp white core
      const color =
        b.weapon === 'boss_beam'
          ? '#ff2e55'
          : b.weapon === 'enemy_mortar'
            ? '#fb923c'
            : '#f43f5e';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(2.2, b.radius * 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // =========================================================================
    // PLAYER PROJECTILES — Machined metallic silhouettes, crisp tapered wakes,
    // low-alpha accents (<= 0.16), zero plastic circles & zero light pollution!
    // =========================================================================

    // Subtle supersonic shockwave envelope on Charged shots indicating wider graze & miss-AoE blast!
    if ((b.chargeRatio ?? 0) >= 0.35) {
      const cRatio = b.chargeRatio ?? 0.5;
      const auraColor = b.customColor ?? '#fbbf24';
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalAlpha = 0.16 + cRatio * 0.1;
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 7 + cRatio * 6, -1.15, 1.15);
      ctx.stroke();
      ctx.globalAlpha = 0.1;
      ctx.beginPath();
      ctx.moveTo(b.radius + 9, 0);
      ctx.lineTo(-b.radius * 2.2, -(b.radius + 9));
      ctx.moveTo(b.radius + 9, 0);
      ctx.lineTo(-b.radius * 2.2, b.radius + 9);
      ctx.stroke();
      ctx.restore();
    }

    // Reflected Crit Parry Bolt
    if (b.weapon === 'parry_bolt') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-26, 0);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(0, -5.5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(0, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.arc(2, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Flying Melee Energy Wave (razor-clean beveled crescent, low-glare)
    if (b.weapon === 'melee_wave') {
      const mDef = b.sourceMelee ? MELEE_WEAPON_DEFS[b.sourceMelee] : null;
      const wavePrimary =
        b.customColor ??
        mDef?.accentColor ??
        (b.chainLightning ? '#c084fc' : b.explosiveRadius ? '#fb923c' : '#22d3ee');
      const waveSecondary = mDef?.glowSecondaryColor ?? '#f8fafc';
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = wavePrimary;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 1.55, -1.16, 1.16, false);
      ctx.arc(-8, 0, b.radius * 0.84, 1.16, -1.16, true);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.88;
      ctx.fillStyle = wavePrimary;
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 1.36, -1.08, 1.08, false);
      ctx.arc(-8, 0, b.radius * 0.92, 1.08, -1.08, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = waveSecondary;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0.5, 0, b.radius * 1.32, -0.88, 0.88, false);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // === SUPER WEAPONS [S1 - S4] ===
    if (b.weapon === 'chrono_prism_orb') {
      // [S1] 太极八卦玄冰镜 — Rotating Octagonal Bronze-Jade Bagua Mirror with Taiji Yin-Yang Core
      ctx.translate(b.x, b.y);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.rotate(this.animTime * 4.2 + b.id);
      const octR = b.radius + 2;
      // Octagonal bronze-cyan Bagua frame
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = Math.cos(a) * octR;
        const py = Math.sin(a) * octR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden-bronze inner Bagua trim ring + 8 trigram ticks
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (octR - 4.2), Math.sin(a) * (octR - 4.2));
        ctx.lineTo(Math.cos(a) * (octR - 1.4), Math.sin(a) * (octR - 1.4));
        ctx.stroke();
      }

      // Taiji Yin-Yang core
      const tr = b.radius * 0.56;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2);
      ctx.arc(0, tr * 0.5, tr * 0.5, Math.PI / 2, -Math.PI / 2, true);
      ctx.arc(0, -tr * 0.5, tr * 0.5, Math.PI / 2, -Math.PI / 2, false);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.arc(0, 0, tr, Math.PI / 2, (3 * Math.PI) / 2);
      ctx.arc(0, -tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, true);
      ctx.arc(0, tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, false);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.arc(0, -tr * 0.5, tr * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, tr * 0.5, tr * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    if (b.weapon === 'supernova_ricochet') {
      // [S2] 哪吒烈焰风火轮 — Spinning Golden-Crimson Toothed Wind-Fire Wheel
      ctx.translate(b.x, b.y);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-b.vx * 0.026, -b.vy * 0.026);
      ctx.stroke();

      ctx.rotate(this.animTime * 16 + b.id);
      const r = b.radius + 1;
      // 6 swept golden-crimson flame wheel teeth
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(r - 2, -2.6);
        ctx.lineTo(r + 6.5, -0.5);
        ctx.lineTo(r + 1.5, 4.2);
        ctx.lineTo(r - 3, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Hollow brass wheel rim
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      // Wheel spokes & blazing hub
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(a) * r * 0.72, -Math.sin(a) * r * 0.72);
        ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'tempest_boomerang') {
      // [S3] 乾坤雷霆日月轮 — Hollow Gold-Violet Qiankun Sun-Moon Chakram with Crescent Outer Blades
      ctx.translate(b.x, b.y);
      ctx.rotate(this.animTime * 22 + b.id);
      const r = b.radius + 1;
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 4 Crescent Sun-Moon Blades around the Qiankun ring
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(r - 1, -3.5);
        ctx.quadraticCurveTo(r + 6.5, -2.5, r + 4.5, 4.5);
        ctx.lineTo(r - 1.5, 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Hollow Qiankun brass-violet inner ring
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#e0e7ff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.weapon === 'singularity_mortar') {
      // [S4] Pitch-Black Micro Event-Horizon Core with Crisp Emerald Accretion Arc
      ctx.translate(b.x, b.y);
      ctx.rotate(this.animTime * 6 + b.id);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 6, 0, Math.PI * 2);
      ctx.stroke();

      // Event Horizon Abyss Center
      ctx.fillStyle = '#020617';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp Thin Accretion Crescent
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 3.5, -0.7, 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 3.5, Math.PI - 0.7, Math.PI + 1.3);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // === ULTIMATE WEAPONS [U1 - U3] ===
    if (b.weapon === 'omega_cataclysm') {
      // [U1] 轩辕射日天弓 — Imperial Golden-Crimson Xuanyuan Sun-Slaying Sky-Arrow
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      // Crisp golden wind-trail
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.26)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-46, 0);
      ctx.stroke();

      // Slender gilded arrow shaft
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-20, -1.6, 32, 3.2);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1;
      ctx.strokeRect(-20, -1.6, 32, 3.2);

      // Barbed imperial gold-obsidian arrowhead
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(6, -6.8);
      ctx.lineTo(10, 0);
      ctx.lineTo(6, 6.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(10, -2.4);
      ctx.lineTo(10, 2.4);
      ctx.closePath();
      ctx.fill();

      // Phoenix-crimson feather fletching at tail
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-12, -1.5);
      ctx.lineTo(-24, -6.5);
      ctx.lineTo(-19, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 1.5);
      ctx.lineTo(-24, 6.5);
      ctx.lineTo(-19, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.weapon === 'zero_point_leviathan') {
      // [U2] Deep-Navy & Glacial-Cyan Double-Helix Cryo Micro-Torpedo
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.24)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-30, 0);
      ctx.stroke();

      ctx.fillStyle = '#0c4a6e';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(5, -5.5);
      ctx.lineTo(-12, -4);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-12, 4);
      ctx.lineTo(5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crystalline Nose Cone
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(7, -2.5);
      ctx.lineTo(7, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'hivemind_oblivion') {
      // [U3] 诛仙万剑归宗匣 — Imperial Purple-Gold Zhuxian Master Flying Sword (古汉剑)
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      // Subtle spirit sword wake ribbon
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.26)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(-24, Math.sin(this.animTime * 28 + b.id) * 4, -36, 0);
      ctx.stroke();

      // Double-edged diamond-tip Zhuxian blade
      ctx.fillStyle = '#f5d0fe';
      ctx.strokeStyle = '#c026d3';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(13, -4.4);
      ctx.lineTo(-10, -3.4);
      ctx.lineTo(-10, 3.4);
      ctx.lineTo(13, 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Central golden sword spine (剑脊)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-9, 0);
      ctx.stroke();

      // Winged golden crossguard (剑格) + hilt (剑柄)
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#4a044e';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-9, -7.5);
      ctx.lineTo(-12.5, -5.5);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-12.5, 5.5);
      ctx.lineTo(-9, 7.5);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(-18, -2, 7, 4);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-19, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const def = WEAPON_DEFS[b.weapon as keyof typeof WEAPON_DEFS] ?? WEAPON_DEFS.rifle;

    // === BOSS SPECIAL WEAPONS (crisp machined & ancient forms, low-glare) ===
    if (b.weapon === 'gorgon_cannon') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, b.radius * 1.55, b.radius * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(2, 0, b.radius * 0.85, b.radius * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(4, 0, b.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'phantom_railgun') {
      // [B2] 落日穿心神弓 — Celestial Indigo-Gold Sun-Piercing Star-Arrow
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const shaftLen = 30 + b.level * 6;
      // Sleek indigo wind-wake
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.24)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-shaftLen - 16, 0);
      ctx.stroke();

      // Slender glowing indigo-white arrow shaft
      ctx.fillStyle = '#e0e7ff';
      ctx.fillRect(-shaftLen, -1.4, shaftLen + 10, 2.8);
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1;
      ctx.strokeRect(-shaftLen, -1.4, shaftLen + 10, 2.8);

      // Crescent-barbed sun-piercing arrowhead
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(5, -5.8);
      ctx.lineTo(8, 0);
      ctx.lineTo(5, 5.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(9, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Twin indigo-gold tail feathers
      ctx.fillStyle = '#818cf8';
      ctx.beginPath();
      ctx.moveTo(-shaftLen + 8, -1.4);
      ctx.lineTo(-shaftLen - 4, -5.8);
      ctx.lineTo(-shaftLen, -1.4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-shaftLen + 8, 1.4);
      ctx.lineTo(-shaftLen - 4, 5.8);
      ctx.lineTo(-shaftLen, 1.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'frostbite_howitzer') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = '#0c4a6e';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.radius + 6, 0);
      ctx.lineTo(1, -(b.radius + 1.5));
      ctx.lineTo(-(b.radius + 4), -3);
      ctx.lineTo(-(b.radius + 4), 3);
      ctx.lineTo(1, b.radius + 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(b.radius + 2, 0);
      ctx.lineTo(0, -2.8);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'crimson_hive') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = '#4c0519';
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-4, -5.5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-4, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(2, 0, Math.max(2, b.radius * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'leviathan_torpedo') {
      // [B7] 青冥御剑飞剑匣 (& 诛仙子飞剑 when customColor is violet) — Double-Edged Chinese Spirit Sword
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const isZhuxianSub = b.customColor === '#e879f9';
      const scale = isZhuxianSub ? 0.78 : 1;
      ctx.scale(scale, scale);
      const edgeColor = isZhuxianSub ? '#d946ef' : '#0ea5e9';
      const bladeFill = isZhuxianSub ? '#fae8ff' : '#e0f2fe';
      const tasselColor = isZhuxianSub ? '#fbbf24' : '#38bdf8';

      // Flowing sword tassel (剑穗)
      ctx.strokeStyle = tasselColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(-21, Math.sin(this.animTime * 26 + b.id) * 4.5, -28, 0);
      ctx.stroke();

      // Slender Chinese Jian double-edged blade
      ctx.fillStyle = bladeFill;
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(10, -3.8);
      ctx.lineTo(-8, -2.8);
      ctx.lineTo(-8, 2.8);
      ctx.lineTo(10, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bronze-gold sword crossguard (剑格) + grip
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-10, -5.8, 2.8, 11.6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-15, -1.6, 5, 3.2);
      ctx.restore();
      return;
    }

    if (b.weapon === 'aegis_star_cannon') {
      // [B9] 破军三弓床弩 — Heavy Siege Crossbow Spear-Bolt with Stabilizer Vanes
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const len = 34 + b.level * 7;
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-len - 12, 0);
      ctx.stroke();

      // Heavy reinforced iron-gold siege bolt shaft
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-len, -2.4, len + 8, 4.8);
      ctx.strokeRect(-len, -2.4, len + 8, 4.8);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-len + 6, -0.9, len - 2, 1.8);

      // Broad armor-piercing siege spearhead
      ctx.fillStyle = '#c7d2fe';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(6, -6.5);
      ctx.lineTo(9, 0);
      ctx.lineTo(6, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Heavy bronze stabilizer vanes
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-len + 10, -2.4);
      ctx.lineTo(-len - 3, -6.8);
      ctx.lineTo(-len, -2.4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-len + 10, 2.4);
      ctx.lineTo(-len - 3, 6.8);
      ctx.lineTo(-len, 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // === SYNTHESIZED ANCIENT WEAPONS ===
    if (b.weapon === 'cryo_shatter') {
      // [SL] 寒霜暴雨梨花针 — Razor-Thin Tang-Sect Silver Frost Needle
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      // Hairline frost-silk trail
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-22, 0);
      ctx.stroke();

      // Slender elongated silver-cyan needle body
      ctx.fillStyle = '#ecfeff';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(b.radius + 9, 0);
      ctx.lineTo(1, -2.6);
      ctx.lineTo(-(b.radius + 6), 0);
      ctx.lineTo(1, 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle pear-blossom frost ring glint near needle eye
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(-4, 0, 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.weapon === 'plasma_rail') {
      // [RL] 神臂穿云强弓 — High-Velocity Jade-Gold Shenbi War-Arrow
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const len = 28 + b.level * 6;
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.24)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-len - 12, 0);
      ctx.stroke();

      // Jade-bamboo arrow shaft
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(-len, -1.3, len + 8, 2.6);
      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-len, -1.3, len + 8, 2.6);

      // Razor emerald barbed arrowhead
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(4, -4.8);
      ctx.lineTo(7, 0);
      ctx.lineTo(4, 4.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp white feather fletching
      ctx.fillStyle = '#ecfdf5';
      ctx.beginPath();
      ctx.moveTo(-len + 7, -1.3);
      ctx.lineTo(-len - 3, -5);
      ctx.lineTo(-len + 1, -1.3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-len + 7, 1.3);
      ctx.lineTo(-len - 3, 5);
      ctx.lineTo(-len + 1, 1.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'magma_gatling') {
      // [MF] 赤焰诸葛连弩 — Rapid Flaming Feathered Crossbow Bolt
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.26)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-18, 0);
      ctx.stroke();

      // Lacquered dark-bronze crossbow bolt shaft
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-10, -1.3, 16, 2.6);
      // Sharp crimson-bronze triangular bolt head
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(b.radius + 7, 0);
      ctx.lineTo(3, -3.8);
      ctx.lineTo(5, 0);
      ctx.lineTo(3, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Flaming crimson bolt fletching
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(-5, -1.3);
      ctx.lineTo(-12, -4.4);
      ctx.lineTo(-9, -1.3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-5, 1.3);
      ctx.lineTo(-12, 4.4);
      ctx.lineTo(-9, 1.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'void_seeker') {
      // [SH] 玄影雷光手里剑 — Rapidly Spinning 4-Point Cross Thunder Shuriken
      ctx.translate(b.x, b.y);
      ctx.rotate(this.animTime * 28 + b.id);
      const r = b.radius + 3.5;
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const tipX = Math.cos(a) * r;
        const tipY = Math.sin(a) * r;
        const midA = a + Math.PI / 4;
        const inX = Math.cos(midA) * (r * 0.34);
        const inY = Math.sin(midA) * (r * 0.34);
        if (i === 0) ctx.moveTo(tipX, tipY);
        else ctx.lineTo(tipX, tipY);
        ctx.lineTo(inX, inY);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hollow metallic center ring (古镖钱孔/手里剑环心)
      ctx.fillStyle = '#f3e8ff';
      ctx.strokeStyle = '#6b21a8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.weapon === 'laser' || b.weapon === 'prism_laser') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const isPrism = b.weapon === 'prism_laser';
      const len = (isPrism ? 38 : 30) + b.level * 8;
      const thick = (isPrism ? 3.2 : 2.5) + b.level * 0.7;
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = isPrism ? '#c084fc' : def.accentColor;
      ctx.fillRect(-len - 2, -thick * 1.9, len + 8, thick * 3.8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = isPrism ? '#3b0764' : '#083344';
      ctx.fillRect(-len, -thick * 1.15, len + 4, thick * 2.3);
      ctx.fillStyle = isPrism ? '#c084fc' : def.accentColor;
      ctx.fillRect(-len + 2, -thick * 0.65, len + 1, thick * 1.3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-len + 5, -thick * 0.25, len - 3, thick * 0.5);
      ctx.restore();
      return;
    }

    if (b.weapon === 'homing' || b.weapon === 'nova_homing') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      const isNova = b.weapon === 'nova_homing';
      ctx.strokeStyle = isNova ? 'rgba(250, 204, 21, 0.28)' : 'rgba(74, 222, 128, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-20, 0);
      ctx.stroke();

      ctx.fillStyle = isNova ? '#14532d' : '#1e293b';
      ctx.strokeStyle = isNova ? '#facc15' : '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(1, -1.2, 6, 2.4);
      ctx.restore();
      return;
    }

    if (b.weapon === 'fire' || b.weapon === 'inferno_spread') {
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.24)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-16, 0);
      ctx.stroke();

      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(b.radius + 4, 0);
      ctx.lineTo(-2, -(b.radius * 0.72));
      ctx.lineTo(-(b.radius + 2), 0);
      ctx.lineTo(-2, b.radius * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(1, 0, Math.max(1.8, b.radius * 0.36), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Standard Ballistic Tracer Rounds (Rifle / Machine / Spread / Storm Vulcan):
    // Machined metallic jacket + slim tapered wake + bright tracer tip (never plastic blobs!)
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    const accent = b.weapon === 'storm_vulcan' ? '#38bdf8' : def.accentColor;
    const tailLen = b.weapon === 'spread' ? 12 : 18;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = Math.max(2, b.radius * 0.85);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(-tailLen, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(b.radius + 3.5, 0);
    ctx.lineTo(-1, -Math.max(2.6, b.radius * 0.62));
    ctx.lineTo(-b.radius - 2, -Math.max(1.6, b.radius * 0.36));
    ctx.lineTo(-b.radius - 2, Math.max(1.6, b.radius * 0.36));
    ctx.lineTo(-1, Math.max(2.6, b.radius * 0.62));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-1, -1.2, b.radius + 2.2, 2.4);
    ctx.restore();
  }

  private drawWaterLayer(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    viewWidth: number,
    theme: StageTheme
  ): void {
    const pal = WATER_PALETTES[theme];

    ctx.save();
    ctx.fillStyle = pal.top;
    ctx.fillRect(cameraX - 40, WATER_Y, viewWidth + 80, LOGICAL_HEIGHT - WATER_Y + 20);
    ctx.fillStyle = pal.deep;
    ctx.fillRect(cameraX - 40, WATER_Y + 20, viewWidth + 80, LOGICAL_HEIGHT - WATER_Y);

    ctx.strokeStyle = pal.crest;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const startX = Math.floor(cameraX / 32) * 32 - 32;
    for (let x = startX; x <= cameraX + viewWidth + 64; x += 32) {
      const wy = WATER_Y + Math.sin(x * 0.045 + this.animTime * 4.5) * 3.5;
      if (x === startX) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawAtmosphereOverlay(
    ctx: CanvasRenderingContext2D,
    viewWidth: number,
    snapshot: GameSnapshot
  ): void {
    const lowHp = snapshot.players.some((p) => p.active && !p.dead && p.hp === 1);
    if (lowHp) {
      const pulse = 0.14 + Math.sin(this.animTime * 8) * 0.07;
      ctx.strokeStyle = `rgba(220, 38, 38, ${pulse * 2.2})`;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, viewWidth, LOGICAL_HEIGHT);
    }
  }
}
