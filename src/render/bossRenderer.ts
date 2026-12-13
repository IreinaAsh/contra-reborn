import type { BossState, BossTurret } from '../game/types';

function drawSharedCoreOverlays(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  coreX: number,
  coreY: number,
  cameraX: number,
  animTime: number
): void {
  if (boss.defeated) return;

  // Stage-Scaled Hit-Count Bullet Shield Octagonal Barrier around Boss Core
  const bossShieldHits = boss.shieldHitsLeft ?? 0;
  if (bossShieldHits > 0) {
    const sFlash = (boss.shieldFlashTimer ?? 0) > 0;
    const r = 74;
    ctx.save();
    ctx.fillStyle = sFlash ? 'rgba(255, 255, 255, 0.32)' : 'rgba(56, 189, 248, 0.16)';
    ctx.strokeStyle = sFlash ? '#ffffff' : '#38bdf8';
    ctx.lineWidth = sFlash ? 4.2 : 3.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + animTime * 0.55;
      const px = coreX + Math.cos(a) * r;
      const py = coreY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner dashed ring
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(coreX, coreY, r - 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp Remaining Shield Hits Counter Badge
    const bw = 64;
    const bx = coreX - bw / 2;
    const by = coreY - r - 18;
    ctx.fillStyle = 'rgba(7, 22, 36, 0.92)';
    ctx.fillRect(bx, by, bw, 15);
    ctx.strokeStyle = sFlash ? '#ffffff' : '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, bw, 15);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`弹幕盾×${bossShieldHits}`, coreX, by + 11);
    ctx.restore();
  }

  // Tactical Boss Aegis Shield Dome (blocks 75% gunfire — break via Parry / Pogo / EMP!)
  if (boss.armorState === 'shielded') {
    const sPulse = 0.45 + Math.sin(animTime * 14) * 0.2;
    ctx.save();
    ctx.fillStyle = `rgba(56, 189, 248, ${sPulse * 0.34})`;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 64, Math.PI * 0.48, Math.PI * 1.52);
    ctx.stroke();
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(coreX, coreY, 72, Math.PI * 0.52, Math.PI * 1.48);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (boss.armorState === 'vulnerable') {
    const vPulse = 0.65 + Math.sin(animTime * 26) * 0.35;
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${vPulse})`;
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(coreX, coreY, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Close-range Repulse Shockwave Telegraph / Burst Ring
  if (boss.repulseState === 'windup') {
    const pct = 1 - Math.max(0, Math.min(1, boss.repulseTimer / 0.68));
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(coreX, coreY, 60 + pct * 175, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (boss.repulseState === 'burst') {
    ctx.save();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 230, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Phase 2 & Phase 3 Sweeping Hyper-Laser Beam (Telegraph + Firing)
  if (boss.laser.state !== 'idle') {
    const laserRight = (boss.facing ?? -1) === 1;
    const beamLeft = laserRight ? coreX : Math.max(cameraX - 40, boss.x - 1150);
    const beamRight = laserRight ? Math.min(cameraX + 1320, boss.x + boss.width + 1150) : coreX;
    const beamW = Math.max(20, beamRight - beamLeft);
    const beamEndX = laserRight ? beamRight : beamLeft;
    const muzzleX = laserRight ? coreX + 6 : coreX - 6;
    const ly = boss.laser.y;
    const outerColor =
      boss.kind === 'shadow_core' || boss.kind === 'leviathan_sub'
        ? '#0ea5e9'
        : boss.kind === 'snow_crawler'
          ? '#38bdf8'
          : boss.kind === 'orbital_dreadnought'
            ? '#6366f1'
            : boss.kind === 'magma_wyrm'
              ? '#ff5500'
              : boss.kind === 'red_falcon_emperor'
                ? '#f43f5e'
                : boss.kind === 'alien_heart'
                  ? '#d946ef'
                  : boss.phase === 3
                    ? '#a855f7'
                    : '#ef4444';
    const midColor =
      boss.kind === 'shadow_core' || boss.kind === 'snow_crawler' || boss.kind === 'leviathan_sub'
        ? '#bae6fd'
        : boss.kind === 'orbital_dreadnought'
          ? '#c7d2fe'
          : boss.kind === 'red_falcon_emperor'
            ? '#fef08a'
            : boss.kind === 'alien_heart'
              ? '#f5d0fe'
              : '#f97316';

    ctx.save();
    if (boss.laser.state === 'telegraph') {
      const blink = 0.3 + Math.sin(animTime * 32) * 0.2;
      ctx.fillStyle = `rgba(244, 63, 94, ${blink * 0.45})`;
      ctx.fillRect(beamLeft, ly - 16, beamW, 32);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.moveTo(coreX, ly);
      ctx.lineTo(beamEndX, ly);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (boss.laser.state === 'firing') {
      const jitter = Math.sin(animTime * 60) * 3;
      ctx.fillStyle = outerColor;
      ctx.fillRect(beamLeft, ly - 24 + jitter, beamW, 48);
      ctx.fillStyle = midColor;
      ctx.fillRect(beamLeft, ly - 13, beamW, 26);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(beamLeft, ly - 5, beamW, 10);

      // Muzzle flare at emitter
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(muzzleX, ly, 24 + Math.sin(animTime * 40) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStandardTurret(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: BossTurret,
  animTime: number,
  accent: string,
  style: 'steel' | 'torpedo' | 'magma_orb' | 'orbital_pylon' | 'astral_sigil' = 'steel'
): void {
  const tx = x + t.offsetX;
  const ty = y + t.offsetY;
  ctx.save();
  if (t.destroyed) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(tx, ty, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    if (t.windupTimer > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(tx, ty, 30 + Math.sin(animTime * 35) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (style === 'magma_orb') {
      // Floating obsidian-molten dragon flame orb
      ctx.translate(tx, ty);
      ctx.rotate(animTime * 2.6);
      ctx.fillStyle = t.hitFlashTimer > 0 ? '#ffffff' : '#451a03';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const r = i % 2 === 0 ? 22 : 16;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.windupTimer > 0 ? '#ffffff' : '#ff5500';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'astral_sigil') {
      // Levitating crimson-gold cosmic Emperor sigil node (no mechanical barrels)
      ctx.translate(tx, ty);
      ctx.rotate(animTime * 3.2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 21);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fillStyle = t.hitFlashTimer > 0 ? '#ffffff' : '#881337';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.windupTimer > 0 ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'orbital_pylon') {
      // Sleek white-indigo aerospace rail-emitter pylon
      ctx.translate(tx, ty);
      ctx.rotate(t.aimAngle);
      ctx.fillStyle = t.hitFlashTimer > 0 ? '#ffffff' : '#e2e8f0';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(6, -16);
      ctx.lineTo(-18, -12);
      ctx.lineTo(-18, 12);
      ctx.lineTo(6, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.windupTimer > 0 ? '#fef08a' : '#818cf8';
      ctx.fillRect(0, -4, 24, 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'torpedo') {
      // Pressurized teal-steel deep-sea torpedo silo pod
      ctx.translate(tx, ty);
      ctx.rotate(t.aimAngle);
      ctx.fillStyle = t.hitFlashTimer > 0 ? '#ffffff' : '#0f4c75';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, -9, 22, 18);
      ctx.strokeRect(6, -9, 22, 18);
      ctx.fillStyle = t.windupTimer > 0 ? '#fef08a' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(-3, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = t.hitFlashTimer > 0 ? '#ffffff' : '#64748b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(tx, ty, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.translate(tx, ty);
      ctx.rotate(t.aimAngle);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(4, -7, 28, 14);
      ctx.strokeRect(4, -7, 28, 14);
      ctx.fillStyle = t.windupTimer > 0 ? '#fef08a' : accent;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ----------------------------------------------------------------------------
// BOSS 1: GORGON DEFENSE WALL MK-II (Stage 1 Jungle Fortress)
// ----------------------------------------------------------------------------
function drawGorgonWall(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;

  // Massive Armored Fortress Wall Hull
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 28, y, boss.width, boss.height);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 28, y, 68, boss.height);

  // Armored stepped battlements
  ctx.fillStyle = '#64748b';
  ctx.fillRect(x + 12, y - 24, 90, 32);
  ctx.fillRect(x + 18, y + 172, 130, 26);

  // Riveted steel armor plate seams
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 28, y, boss.width, boss.height);
  for (let py = y + 58; py < y + boss.height; py += 66) {
    ctx.beginPath();
    ctx.moveTo(x + 28, py);
    ctx.lineTo(x + boss.width, py);
    ctx.stroke();
  }

  // Overdrive conduits
  if (boss.phase >= 2 && !boss.defeated) {
    const conduitColor =
      boss.phase === 3
        ? `rgba(168, 85, 247, ${0.65 + Math.sin(animTime * 22) * 0.35})`
        : `rgba(239, 68, 68, ${0.55 + Math.sin(animTime * 16) * 0.35})`;
    ctx.strokeStyle = conduitColor;
    ctx.lineWidth = boss.phase === 3 ? 5 : 4;
    ctx.beginPath();
    ctx.moveTo(x + 70, y + 195);
    ctx.lineTo(x + 70, y + 275);
    ctx.moveTo(x + 100, y + 205);
    ctx.lineTo(x + 100, y + 320);
    ctx.stroke();
  }

  for (const t of boss.turrets) {
    drawStandardTurret(ctx, x, y, t, animTime, '#f97316');
  }

  // Iconic Lower Pulsing Alien Core + Hydraulic Blast Shutters (animated via boss.gateOpen!)
  const recoilShift = boss.recoil * 9;
  const coreX = x + boss.coreOffsetX + recoilShift;
  const coreY = y + boss.coreOffsetY;
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(coreX, coreY, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated top & bottom steel blast shutters framing the siege core
  const shutterGap = 14 + boss.gateOpen * 32;
  ctx.fillStyle = boss.actionState === 'gate_open' ? '#b45309' : '#475569';
  ctx.fillRect(coreX - 46, coreY - shutterGap - 18, 92, 16);
  ctx.strokeRect(coreX - 46, coreY - shutterGap - 18, 92, 16);
  ctx.fillRect(coreX - 46, coreY + shutterGap + 2, 92, 16);
  ctx.strokeRect(coreX - 46, coreY + shutterGap + 2, 92, 16);

  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * (boss.phase === 3 ? 18 : boss.phase === 2 ? 14 : 7)) * 0.09;
    if (boss.coreWindupTimer > 0) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(coreX, coreY, 54 + Math.sin(animTime * 35) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase === 3 ? '#581c87' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 36 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle =
      boss.coreHitFlashTimer > 0
        ? '#fef08a'
        : boss.phase === 3
          ? '#c084fc'
          : boss.phase === 2
            ? '#ef4444'
            : '#f97316';
    ctx.beginPath();
    ctx.arc(coreX - 3, coreY - 3, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(coreX - 7, coreY - 7, 11 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#090d12';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 34, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ----------------------------------------------------------------------------
// BOSS 2: SHADOW CORE MAINFRAME (Stage 2 Base Core — Cybernetic Iris + 3 Nodes)
// ----------------------------------------------------------------------------
function drawShadowCore(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;

  // Vertical Magnetic Rail Guide Tracks (showing chassis vertical glide axis)
  ctx.fillStyle = '#020617';
  ctx.fillRect(x + 24, boss.baseY - 90, 14, boss.height + 160);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.fillRect(x + 29, boss.baseY - 82, 4, boss.height + 144);

  // Obsidian Cybernetic Server Bulkhead
  const hullGrad = ctx.createLinearGradient(x, y, x + boss.width, y);
  hullGrad.addColorStop(0, '#0f172a');
  hullGrad.addColorStop(0.35, '#1e293b');
  hullGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = hullGrad;
  ctx.fillRect(x + 36 + boss.recoil * 6, y, boss.width - 36, boss.height);

  // Angled upper & lower reactor wings
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.moveTo(x + 36, y);
  ctx.lineTo(x - 10, y + 48);
  ctx.lineTo(x + 36, y + 92);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 36, y + boss.height);
  ctx.lineTo(x - 10, y + boss.height - 48);
  ctx.lineTo(x + 36, y + boss.height - 92);
  ctx.closePath();
  ctx.fill();

  // Glowing cyan/crimson data bus conduits
  const busColor = boss.phase === 3 ? '#c084fc' : boss.phase === 2 ? '#f43f5e' : '#38bdf8';
  ctx.strokeStyle = busColor;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const cy = y + 60 + i * 105;
    ctx.beginPath();
    ctx.moveTo(x + 56, cy);
    ctx.lineTo(x + 150, cy);
    ctx.lineTo(x + 185, cy + (i % 2 === 0 ? 24 : -24));
    ctx.lineTo(x + 280, cy + (i % 2 === 0 ? 24 : -24));
    ctx.stroke();
  }

  // Server rack LEDs
  for (let row = 0; row < 8; row++) {
    const activeLed = (Math.floor(animTime * 6) + row) % 3 === 0;
    ctx.fillStyle = activeLed ? busColor : '#1e293b';
    ctx.fillRect(x + 190, y + 42 + row * 46, 54, 10);
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 190, y + 42 + row * 46, 54, 10);
  }

  // Central Mechanical Iris Eye Core
  ctx.save();
  ctx.translate(coreX, coreY);
  // Outer hexagonal collar
  ctx.fillStyle = '#0b1324';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + animTime * 0.45;
    const rx = Math.cos(ang) * 58;
    const ry = Math.sin(ang) * 58;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!boss.defeated) {
    // Counter-rotating holographic aperture ring
    ctx.save();
    ctx.rotate(-animTime * (boss.phase === 3 ? 3.5 : 1.8));
    ctx.strokeStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : busColor;
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Glowing Cybernetic Pupil
    const pupilPulse = 1 + Math.sin(animTime * 12) * 0.12;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase >= 2 ? '#dc2626' : '#0284c7';
    ctx.beginPath();
    ctx.arc(0, 0, 28 * pupilPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(-5, -4, 11 * pupilPulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3 Hexagonal Relay Turret Nodes + Energy Tether Beams to Core
  for (const t of boss.turrets) {
    const tx = x + t.offsetX;
    const ty = y + t.offsetY;
    if (!t.destroyed && !boss.defeated) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(coreX, coreY);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    drawStandardTurret(ctx, x, y, t, animTime, '#38bdf8');
  }
}

// ----------------------------------------------------------------------------
// BOSS 3: WATERFALL BEHEMOTH (Stage 3 Waterfall — Alien Skull + 2 Articulated Tentacle Arms!)
// ----------------------------------------------------------------------------
function drawWaterfallBehemoth(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;
  const sway = Math.sin(animTime * 2.4) * 6;

  // Massive Biomechanical Stone-and-Crimson Torso rising from cliff
  const bodyGrad = ctx.createLinearGradient(x + 40, y, x + 310, y + boss.height);
  bodyGrad.addColorStop(0, '#4c1d24');
  bodyGrad.addColorStop(0.5, '#2b1926');
  bodyGrad.addColorStop(1, '#141722');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3.5;

  // Armored chest & shoulders silhouette
  ctx.beginPath();
  ctx.moveTo(x + 48, y + 60);
  ctx.quadraticCurveTo(x + 140, y - 10, x + 280, y + 35);
  ctx.lineTo(x + 310, y + boss.height);
  ctx.lineTo(x + 36, y + boss.height);
  ctx.lineTo(x + 28, y + 210);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Metallic Rib Plates across chest
  ctx.fillStyle = '#475569';
  for (let r = 0; r < 4; r++) {
    const ry = y + 230 + r * 54;
    ctx.beginPath();
    ctx.roundRect(x + 62, ry, 185, 28, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Towering Horned Biomechanical Alien Head
  ctx.save();
  ctx.translate(0, sway);
  // Swept steel horns
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(x + 86, y + 52);
  ctx.lineTo(x + 32, y - 18);
  ctx.lineTo(x + 128, y + 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 165, y + 48);
  ctx.lineTo(x + 220, y - 22);
  ctx.lineTo(x + 210, y + 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cranium Dome
  ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : '#7f1d1d';
  ctx.beginPath();
  ctx.ellipse(x + 132, y + 92, 82, 58, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(x + 214, y + 148);
  ctx.lineTo(x + 50, y + 148);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing Predatory Eyes
  const eyeColor = boss.phase === 3 ? '#e879f9' : '#fde047';
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.moveTo(x + 66, y + 98);
  ctx.lineTo(x + 106, y + 108);
  ctx.lineTo(x + 76, y + 118);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 126, y + 106);
  ctx.lineTo(x + 162, y + 98);
  ctx.lineTo(x + 150, y + 116);
  ctx.closePath();
  ctx.fill();

  // Animated Hinged Armored Jaw (snaps dramatically open during hydro_roar / gateOpen!)
  const jawOpen =
    boss.gateOpen * 32 +
    (boss.laser.state !== 'idle' || boss.coreWindupTimer > 0 ? 18 : 6 + Math.sin(animTime * 4) * 4);
  ctx.fillStyle = boss.actionState === 'hydro_roar' ? '#0e7490' : '#1e293b';
  ctx.beginPath();
  ctx.roundRect(x + 52, y + 162 + jawOpen, 134, 42, 10);
  ctx.fill();
  ctx.stroke();
  // Metallic Fangs
  ctx.fillStyle = '#e2e8f0';
  for (let f = 0; f < 5; f++) {
    ctx.beginPath();
    ctx.moveTo(x + 62 + f * 24, y + 148);
    ctx.lineTo(x + 70 + f * 24, y + 164);
    ctx.lineTo(x + 78 + f * 24, y + 148);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Mouth Reactor Core (Weak Point inside roaring jaw)
  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 11) * 0.1;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : '#ea580c';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(coreX - 4, coreY - 2, 16 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two Articulated Multi-Segment Mechanical Tentacle Arms (linked to boss.turrets!)
  boss.turrets.forEach((t, idx) => {
    const shoulderX = x + 135;
    const shoulderY = y + (idx === 0 ? 225 : 325);
    const tipX = x + t.offsetX;
    const tipY = y + t.offsetY;
    const segCount = 5;

    for (let s = 0; s < segCount; s++) {
      const frac = s / segCount;
      const wave = Math.sin(animTime * 4.5 + idx * 2.1 + s * 0.9) * 16;
      const sx = shoulderX + (tipX - shoulderX) * frac;
      const sy = shoulderY + (tipY - shoulderY) * frac + wave * Math.sin(frac * Math.PI);
      const radius = 22 - frac * 6;
      ctx.fillStyle = t.destroyed ? '#1e293b' : s % 2 === 0 ? '#64748b' : '#991b1b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Claw Cannon Emitter at Tip
    drawStandardTurret(ctx, x, y, t, animTime, '#fb7185');
  });
}

// ----------------------------------------------------------------------------
// BOSS 4: SNOW CRAWLER DREADNOUGHT TANK (Stage 4 Snow Field — Mobile Tracked Tank!)
// ----------------------------------------------------------------------------
function drawSnowCrawler(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;

  // Heavy Caterpillar Track Housing (bottom)
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 178, 266, 62, 26);
  ctx.fill();
  ctx.stroke();

  // Animated Spinning Road Wheels & Tread Cleats
  const wheelSpin = animTime * 7 + x * 0.08;
  for (let w = 0; w < 6; w++) {
    const wx = x + 48 + w * 42;
    const wy = y + 209;
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(wx, wy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(wheelSpin) * 14, wy + Math.sin(wheelSpin) * 14);
    ctx.lineTo(wx - Math.cos(wheelSpin) * 14, wy - Math.sin(wheelSpin) * 14);
    ctx.stroke();
    ctx.strokeStyle = '#020617';
  }

  // Front Hydraulic Frost-Plow Ram (superheats icy-bright during ram_windup / tread_charge!)
  const ramCharging = boss.actionState === 'ram_windup' || boss.actionState === 'tread_charge';
  ctx.fillStyle = ramCharging ? '#38bdf8' : '#bae6fd';
  ctx.strokeStyle = ramCharging ? '#fef08a' : '#090d12';
  ctx.lineWidth = ramCharging ? 4 : 3;
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 135);
  ctx.lineTo(x - 28 - boss.gateOpen * 12, y + 215);
  ctx.lineTo(x + 26, y + 228);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (boss.actionState === 'tread_charge') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.moveTo(x + 288, y + 190);
    ctx.lineTo(x + 345 + Math.sin(animTime * 40) * 14, y + 205);
    ctx.lineTo(x + 288, y + 222);
    ctx.closePath();
    ctx.fill();
  }

  // Sloped Composite Polar Armor Hull
  const hullGrad = ctx.createLinearGradient(x, y + 60, x, y + 190);
  hullGrad.addColorStop(0, '#94a3b8');
  hullGrad.addColorStop(0.4, '#475569');
  hullGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 148);
  ctx.lineTo(x + 56, y + 72);
  ctx.lineTo(x + 268, y + 72);
  ctx.lineTo(x + 292, y + 178);
  ctx.lineTo(x + 18, y + 178);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Frost-ice snow crust along top hull ridge
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(x + 62, y + 72, 198, 9);

  // Armored Hazard Stripes
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 210, y + 115, 58, 12);
  ctx.fillRect(x + 210, y + 136, 44, 10);

  // Exposed Central Cryo-Fusion Core Viewport
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(coreX, coreY, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 12) * 0.1;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase >= 2 ? '#f43f5e' : '#0ea5e9';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(coreX - 6, coreY - 5, 11 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main Rotating Cannon Turret + Rear Dorsal Missile Pod
  for (const t of boss.turrets) {
    drawStandardTurret(ctx, x, y, t, animTime, '#38bdf8');
  }
}

// ----------------------------------------------------------------------------
// BOSS 5: TITAN WAR-MECH ARES (Stage 5 Energy Foundry — Towering Bipedal War-Mech!)
// ----------------------------------------------------------------------------
function drawTitanMech(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;
  const breathe = Math.sin(animTime * 4.5) * 4;
  const airborne = y < boss.baseY - 8;

  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3.2;

  const hasArticulatedLimbs = Boolean(boss.appendages && boss.appendages.length > 0);

  // Articulated Heavy Hydraulic Legs & Thruster Boots (fallback only when appendages are inactive)
  if (!hasArticulatedLimbs) {
    const legBend = airborne ? 16 : 0;
    for (const lx of [x + 68, x + 158]) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(lx - 18, y + 215, 36, 62 - legBend * 0.4, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(lx - 22, y + 270 - legBend * 0.4, 44, 68, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(lx - 32, y + 324 - legBend * 0.5, 62, 26, 6);
      ctx.fill();
      ctx.stroke();
      if (airborne && !boss.defeated) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(lx - 14, y + 348 - legBend * 0.5);
        ctx.lineTo(lx, y + 382 + Math.sin(animTime * 50) * 8);
        ctx.lineTo(lx + 14, y + 348 - legBend * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Broad Volcanic-Titanium Chest Carapace
  ctx.save();
  ctx.translate(0, breathe);
  const chestGrad = ctx.createLinearGradient(x + 35, y + 55, x + 225, y + 225);
  chestGrad.addColorStop(0, '#7c2d12');
  chestGrad.addColorStop(0.5, '#334155');
  chestGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = chestGrad;
  ctx.beginPath();
  ctx.moveTo(x + 42, y + 72);
  ctx.lineTo(x + 218, y + 72);
  ctx.lineTo(x + 196, y + 222);
  ctx.lineTo(x + 64, y + 222);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Giant Energy Claymore Arm (fallback only when articulated claymore arm is inactive)
  if (!hasArticulatedLimbs) {
    const bladeSwing =
      boss.actionState === 'claymore_windup'
        ? 0.95 * boss.gateOpen
        : boss.actionState === 'claymore_slash'
          ? -0.95
          : boss.laser.state !== 'idle' || boss.repulseState !== 'idle'
            ? -0.45
            : Math.sin(animTime * 3.2) * 0.12;
    ctx.save();
    ctx.translate(x + 56, y + 135);
    ctx.rotate(bladeSwing);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-52, -16, 56, 32);
    ctx.strokeRect(-52, -16, 56, 32);
    if (!boss.defeated) {
      ctx.fillStyle = boss.phase === 3 ? '#c084fc' : '#f97316';
      ctx.beginPath();
      ctx.moveTo(-48, -12);
      ctx.lineTo(-148, -4);
      ctx.lineTo(-162, 0);
      ctx.lineTo(-148, 8);
      ctx.lineTo(-48, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-140, -3, 92, 6);
    }
    ctx.restore();
  }

  // Armored Mecha Head with Horn Crest & Glowing Cyclops Visor
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(x + 92, y + 18, 76, 56, 12);
  ctx.fill();
  ctx.stroke();
  // V-Fin crest
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(x + 115, y + 22);
  ctx.lineTo(x + 86, y - 6);
  ctx.lineTo(x + 128, y + 18);
  ctx.lineTo(x + 170, y - 6);
  ctx.lineTo(x + 145, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glowing Visor Strip
  ctx.fillStyle = boss.phase === 3 ? '#e879f9' : '#ef4444';
  ctx.fillRect(x + 96, y + 40, 48, 13);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x + 100, y + 43, 18, 7);

  // Chest Arc Reactor Core
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(coreX, coreY, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 14) * 0.1;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase === 3 ? '#a855f7' : '#f97316';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(coreX - 4, coreY - 4, 12 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Twin Shoulder Missile Pods
  for (const t of boss.turrets) {
    drawStandardTurret(ctx, x, y, t, animTime, '#f59e0b');
  }
}

// ----------------------------------------------------------------------------
// BOSS 6: RED FALCON ALIEN HEART (Stage 6 Alien's Lair — Iconic Throbbing Heart + 4 Bio-Tendrils!)
// ----------------------------------------------------------------------------
function drawAlienHeart(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;

  // Biomechanical Hive Wall Flesh Backdrop
  const hiveGrad = ctx.createLinearGradient(x + 20, y, x + 310, y + boss.height);
  hiveGrad.addColorStop(0, '#3b0764');
  hiveGrad.addColorStop(0.5, '#500724');
  hiveGrad.addColorStop(1, '#1c0519');
  ctx.fillStyle = hiveGrad;
  ctx.beginPath();
  ctx.roundRect(x + 48, y, boss.width - 48, boss.height, 28);
  ctx.fill();
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Pulsing Organic Veins & Curved Ivory Chitin Ribcage
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 3;
  for (let v = 0; v < 5; v++) {
    const vy = y + 60 + v * 90;
    ctx.beginPath();
    ctx.moveTo(coreX, coreY);
    ctx.quadraticCurveTo(x + 190, vy + Math.sin(animTime * 4 + v) * 14, x + 295, vy);
    ctx.stroke();
  }

  // Bone Chitin Ribs Framing the Heart
  ctx.fillStyle = '#d6d3d1';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2.6;
  for (let r = 0; r < 4; r++) {
    const ry = y + 95 + r * 86;
    ctx.beginPath();
    ctx.ellipse(x + 215, ry, 54, 15, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 4 Articulated Bio-Tendril Cannon Stalks (connected to boss.turrets!)
  boss.turrets.forEach((t, idx) => {
    const tx = x + t.offsetX;
    const ty = y + t.offsetY;
    const segs = 5;
    for (let s = 0; s < segs; s++) {
      const f = s / segs;
      const wave = Math.sin(animTime * 5 + idx * 1.7 + s * 0.85) * 14;
      const sx = coreX + (tx - coreX) * f;
      const sy = coreY + (ty - coreY) * f + wave * Math.sin(f * Math.PI);
      ctx.fillStyle = t.destroyed ? '#27272a' : s % 2 === 0 ? '#86198f' : '#9f1239';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 18 - f * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawStandardTurret(ctx, x, y, t, animTime, '#e879f9');
  });

  // Iconic Throbbing Anatomical Alien Heart Core
  const heartRate = boss.phase === 3 ? 16 : boss.phase === 2 ? 11 : 7;
  const beat = 1 + Math.pow(Math.max(0, Math.sin(animTime * heartRate)), 3) * 0.16;

  ctx.save();
  ctx.translate(coreX, coreY);
  ctx.scale(beat, beat);

  if (!boss.defeated) {
    // Heart shadow chamber
    ctx.fillStyle = '#1c0519';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    // Muscular twin-lobed Alien Heart silhouette
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase === 3 ? '#a21caf' : '#be123c';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.bezierCurveTo(-56, 20, -58, -42, -16, -46);
    ctx.bezierCurveTo(-4, -48, 0, -34, 4, -26);
    ctx.bezierCurveTo(10, -44, 54, -46, 52, 8);
    ctx.bezierCurveTo(50, 32, 24, 44, 0, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing arterial core chambers
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#fef08a' : '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(-12, -8, 18, 22, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(-16, -14, 8, 0, Math.PI * 2);
    ctx.fill();

    // Neural crown tubes at top of heart
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-14, -42);
    ctx.lineTo(-22, -62);
    ctx.moveTo(12, -40);
    ctx.lineTo(22, -60);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#090d12';
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ----------------------------------------------------------------------------
// BOSS 7: LEVIATHAN DREADNOUGHT SUB (Stage 7 Abyss — Stealth Nuclear Sub + Torpedo Silos)
// ----------------------------------------------------------------------------
function drawLeviathanSub(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x + boss.recoil * 8;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;

  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3.2;

  // Spinning Brass Rear Twin Propellers & Cavitation Bubbles
  const propSpin = Math.sin(animTime * 28);
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(x + boss.width - 14, y + 115, 22, 60);
  ctx.strokeRect(x + boss.width - 14, y + 115, 22, 60);
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(x + boss.width + 10, y + 145, 9, 28 * Math.abs(propSpin) + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rising Armored Conning Tower & Periscope Mast
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.roundRect(x + 125, y + 12, 118, 66, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 136, y + 28, 38, 12);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 178, y - 22, 10, 36);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x + 168, y - 22, 16, 8);

  // Colossal Streamlined Titanium-Teal Submarine Hull
  const hullGrad = ctx.createLinearGradient(x, y + 60, x, y + boss.height);
  hullGrad.addColorStop(0, '#0f4c75');
  hullGrad.addColorStop(0.5, '#1e293b');
  hullGrad.addColorStop(1, '#091220');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(x + 48, y + 72);
  ctx.lineTo(x + boss.width - 28, y + 72);
  ctx.quadraticCurveTo(x + boss.width + 6, y + 145, x + boss.width - 28, y + 232);
  ctx.lineTo(x + 56, y + 236);
  ctx.quadraticCurveTo(x - 16, y + 152, x + 48, y + 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Riveted Dive-Plane Fins & Hydraulic Bow Torpedo Hatch Doors (swing open with gateOpen!)
  const hatchLift = boss.gateOpen * 26;
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 44, y + 84 - hatchLift, 95, 18);
  ctx.strokeRect(x + 44, y + 84 - hatchLift, 95, 18);
  ctx.fillRect(x + 44, y + 194 + hatchLift, 95, 18);
  ctx.strokeRect(x + 44, y + 194 + hatchLift, 95, 18);

  // Glowing Yellow-Cyan Sonar Dome Reactor Core
  ctx.fillStyle = '#082f49';
  ctx.beginPath();
  ctx.arc(coreX, coreY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 11) * 0.1;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase === 3 ? '#f43f5e' : '#0ea5e9';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Sweeping Sonar Radar Needle inside Dome!
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(coreX, coreY);
    ctx.lineTo(coreX + Math.cos(animTime * 5) * 26, coreY + Math.sin(animTime * 5) * 26);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(coreX - 6, coreY - 6, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Water breach foam when submerging or surfacing
  if (boss.actionState === 'submerge_dive' || boss.actionState === 'surface_ambush') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(x + 30 + i * 52, y + 245 + Math.sin(animTime * 20 + i) * 8, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hull Armor Rib Seams & Sweeping Deep-Sea Floodlight Beam
  ctx.save();
  const beamGrad = ctx.createLinearGradient(x + 12, y + 145, x - 260, y + 185);
  beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
  beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 132);
  ctx.lineTo(x - 260, y + 72);
  ctx.lineTo(x - 260, y + 235);
  ctx.lineTo(x + 18, y + 162);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  for (const sx of [165, 225, 275]) {
    ctx.beginPath();
    ctx.moveTo(x + sx, y + 76);
    ctx.lineTo(x + sx, y + 230);
    ctx.stroke();
  }

  for (const t of boss.turrets) {
    drawStandardTurret(ctx, x, y, t, animTime, '#0ea5e9', 'torpedo');
  }
}

// ----------------------------------------------------------------------------
// BOSS 8: INFERNO MAGMA WYRM (Stage 8 Volcano — 7-Segment Articulated Dragon!)
// ----------------------------------------------------------------------------
function drawMagmaWyrm(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  const x = boss.x;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;

  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3;

  // 1. Articulated 7-Segment Serpentine Obsidian-Magma Tail & Body (drawn tail-to-neck!)
  const segs = boss.segments ?? [];
  for (let i = segs.length - 1; i >= 1; i--) {
    const seg = segs[i];
    const r = Math.max(18, 42 - i * 3.8);

    // Sweeping Fiery Mechanical Dragon Wing Fins on segments 2 & 3!
    if (i === 2 || i === 3) {
      const flap = Math.sin(animTime * 7.5 + i) * 26;
      ctx.fillStyle = i === 2 ? 'rgba(255, 85, 0, 0.72)' : 'rgba(250, 204, 21, 0.65)';
      ctx.beginPath();
      ctx.moveTo(seg.x, seg.y - r * 0.6);
      ctx.lineTo(seg.x + 48, seg.y - 92 - flap);
      ctx.lineTo(seg.x + 92, seg.y - 34 - flap * 0.5);
      ctx.lineTo(seg.x + 14, seg.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Obsidian Armored Segment Shell
    ctx.fillStyle = boss.coreHitFlashTimer > 0 && i === 1 ? '#ffffff' : i % 2 === 0 ? '#271412' : '#451a03';
    ctx.beginPath();
    ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing Lava Vein Core Inside Each Segment
    ctx.fillStyle = '#ff5500';
    ctx.beginPath();
    ctx.arc(seg.x, seg.y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Jagged Dorsal Lava Spine
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(seg.x - 10, seg.y - r + 4);
    ctx.lineTo(seg.x + 4, seg.y - r - 20);
    ctx.lineTo(seg.x + 14, seg.y - r + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 2. Colossal Horned Mechanical Dragon Skull at coreX/coreY
  const jawAngle = 0.14 + boss.gateOpen * 0.48;
  ctx.save();
  ctx.translate(coreX, coreY);

  // Swept Curved Molten-Steel Horns
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(10, -28);
  ctx.lineTo(78, -76);
  ctx.lineTo(44, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hinged Lower Lava Jaw
  ctx.save();
  ctx.rotate(-jawAngle);
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.moveTo(22, 14);
  ctx.lineTo(-68, 22);
  ctx.lineTo(-54, 46);
  ctx.lineTo(28, 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Upper Armored Dragon Cranium & Snout
  ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : '#7c2d12';
  ctx.beginPath();
  ctx.moveTo(36, -34);
  ctx.lineTo(-76, -16);
  ctx.lineTo(-82, 10);
  ctx.lineTo(32, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Blazing Dragon Eye & Molten Throat Furnace Core
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.lineTo(-4, -10);
  ctx.lineTo(-22, -4);
  ctx.closePath();
  ctx.fill();

  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 14) * 0.12;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : '#ff5500';
    ctx.beginPath();
    ctx.arc(-8, 12, 26 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-10, 12, 12 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (const t of boss.turrets) {
    drawStandardTurret(ctx, x, y, t, animTime, '#ff5500', 'magma_orb');
  }
}

// ----------------------------------------------------------------------------
// BOSS 9: AEGIS ORBITAL DREADNOUGHT (Stage 9 Space — Warp Cruiser + Railgun Wings)
// ----------------------------------------------------------------------------
function drawOrbitalDreadnought(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  // Holographic Quantum-Warp Afterimage Ghost
  if (boss.afterimageAlpha && boss.afterimageAlpha > 0.02 && boss.afterimageX !== undefined && boss.afterimageY !== undefined) {
    ctx.save();
    ctx.globalAlpha = boss.afterimageAlpha * 0.45;
    ctx.fillStyle = '#818cf8';
    ctx.beginPath();
    ctx.moveTo(boss.afterimageX + 20, boss.afterimageY + 155);
    ctx.lineTo(boss.afterimageX + 160, boss.afterimageY + 25);
    ctx.lineTo(boss.afterimageX + 290, boss.afterimageY + 155);
    ctx.lineTo(boss.afterimageX + 160, boss.afterimageY + 285);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const x = boss.x + boss.recoil * 8;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;
  const wingSpread = boss.gateOpen * 32;

  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3;

  // Twin Articulated Railgun Wing-Pylons (flare open into X-formation during orbital_cast!)
  for (const side of [-1, 1]) {
    ctx.save();
    const wy = coreY + side * (72 + wingSpread);
    const wingGrad = ctx.createLinearGradient(x + 20, wy - 35, x + 280, wy + 35);
    wingGrad.addColorStop(0, '#e2e8f0');
    wingGrad.addColorStop(0.5, '#64748b');
    wingGrad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(x + 18, wy);
    ctx.lineTo(x + 125, wy + side * 46);
    ctx.lineTo(x + 290, wy + side * 26);
    ctx.lineTo(x + 250, wy - side * 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Cobalt Railgun Energy Strips
    ctx.fillStyle = boss.actionState === 'orbital_cast' ? '#fef08a' : '#818cf8';
    ctx.fillRect(x + 36, wy - 4, 185, 8);
    ctx.restore();
  }

  // Central White-Cobalt Diamond Starship Hull
  const hullGrad = ctx.createLinearGradient(x + 30, y + 60, x + 290, y + 250);
  hullGrad.addColorStop(0, '#f8fafc');
  hullGrad.addColorStop(0.45, '#475569');
  hullGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(x + 16, coreY);
  ctx.lineTo(x + 145, y + 68);
  ctx.lineTo(x + 298, coreY);
  ctx.lineTo(x + 145, y + 242);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Counter-Rotating Holographic Star-Shield Rings around Antimatter Core
  ctx.save();
  ctx.translate(coreX, coreY);
  ctx.rotate(animTime * 2.2);
  ctx.strokeStyle = '#818cf8';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-animTime * 4.4);
  ctx.strokeStyle = '#c7d2fe';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Blazing Indigo Antimatter Prism Core
  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 15) * 0.1;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : boss.phase === 3 ? '#f43f5e' : '#6366f1';
    ctx.beginPath();
    ctx.moveTo(0, -32 * pulse);
    ctx.lineTo(32 * pulse, 0);
    ctx.lineTo(0, 32 * pulse);
    ctx.lineTo(-32 * pulse, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (const t of boss.turrets) {
    drawStandardTurret(ctx, x, y, t, animTime, '#818cf8', 'orbital_pylon');
  }
}

// ----------------------------------------------------------------------------
// BOSS 10: RED FALCON EMPEROR (Stage 10 Void — 4-Winged Seraphic Alien-God + Twin Scythes)
// ----------------------------------------------------------------------------
function drawRedFalconEmperor(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  // Dimensional Blink Afterimage Silhouette
  if (boss.afterimageAlpha && boss.afterimageAlpha > 0.02 && boss.afterimageX !== undefined && boss.afterimageY !== undefined) {
    ctx.save();
    ctx.globalAlpha = boss.afterimageAlpha * 0.5;
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(boss.afterimageX + boss.coreOffsetX, boss.afterimageY + boss.coreOffsetY, 72, 130, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const x = boss.x + boss.recoil * 6;
  const y = boss.y;
  const coreX = x + boss.coreOffsetX;
  const coreY = y + boss.coreOffsetY;

  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3;

  // 1. Spinning Sacred Crimson-Gold Astral Halo behind Sovereign
  ctx.save();
  ctx.translate(coreX + 18, coreY - 22);
  ctx.rotate(animTime * (boss.phase === 3 ? 2.4 : 1.1));
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 138, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 124, Math.sin(a) * 124);
    ctx.lineTo(Math.cos(a) * 158, Math.sin(a) * 158);
    ctx.lineTo(Math.cos(a + 0.14) * 134, Math.sin(a + 0.14) * 134);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Four Articulated Seraphic Crimson-Bone Wings (flare dramatically with gateOpen!)
  const wingOpen = 0.25 + boss.gateOpen * 0.55;
  for (const wIdx of [0, 1, 2, 3]) {
    const side = wIdx % 2 === 0 ? -1 : 1;
    const tier = wIdx >= 2 ? 1 : 0;
    const flap = Math.sin(animTime * 4.5 + wIdx * 1.1) * 0.14;
    ctx.save();
    ctx.translate(coreX + 26, coreY + side * (26 + tier * 28));
    ctx.rotate(side * (0.45 + tier * 0.42 + wingOpen * 0.35 + flap));
    const wGrad = ctx.createLinearGradient(0, 0, 165, 0);
    wGrad.addColorStop(0, '#9f1239');
    wGrad.addColorStop(0.55, '#f43f5e');
    wGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(155 - tier * 24, -42);
    ctx.lineTo(185 - tier * 20, 0);
    ctx.lineTo(135 - tier * 18, 28);
    ctx.lineTo(0, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. Armored Crimson-Obsidian Emperor Torso & Crowned Skull Helm
  const torsoGrad = ctx.createLinearGradient(coreX - 48, y + 30, coreX + 64, y + 340);
  torsoGrad.addColorStop(0, '#4c0519');
  torsoGrad.addColorStop(0.5, '#881337');
  torsoGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(coreX, y + 48);
  ctx.lineTo(coreX + 62, y + 140);
  ctx.lineTo(coreX + 36, y + 332);
  ctx.lineTo(coreX - 36, y + 332);
  ctx.lineTo(coreX - 56, y + 140);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden Crowned Alien-Emperor Helm
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.ellipse(coreX, y + 72, 38, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Sovereign Crown Spikes
  ctx.fillStyle = '#facc15';
  for (const ox of [-28, 0, 28]) {
    ctx.beginPath();
    ctx.moveTo(coreX + ox - 10, y + 38);
    ctx.lineTo(coreX + ox, y + (ox === 0 ? -4 : 10));
    ctx.lineTo(coreX + ox + 10, y + 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Glowing Golden Sovereign Eyes
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(coreX - 24, y + 66, 16, 7);
  ctx.fillRect(coreX + 6, y + 66, 16, 7);

  // 4. Blazing Void Singularity Heart Core
  if (!boss.defeated) {
    const pulse = 1 + Math.sin(animTime * 16) * 0.14;
    ctx.fillStyle = boss.coreHitFlashTimer > 0 ? '#ffffff' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 42 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d12';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Floating Twin Plasma-Scythe Gauntlets + Sacred Astral Sigil Nodes
  boss.turrets.forEach((t, idx) => {
    if (!t.destroyed && idx < 2) {
      const tx = x + t.offsetX;
      const ty = y + t.offsetY;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(idx === 0 ? -0.35 - boss.gateOpen * 0.6 : 0.35 + boss.gateOpen * 0.6);
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(-48, -36, -86, 12);
      ctx.quadraticCurveTo(-42, -10, 10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawStandardTurret(ctx, x, y, t, animTime, '#f43f5e', 'astral_sigil');
  });
}

function drawHydraulicSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  bodyColor: string,
  accentColor: string,
  organic = false
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  if (organic) {
    // Segmented bio-spine / dragon tail plates
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = thickness + 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    const nodes = Math.max(2, Math.floor(len / 28));
    for (let i = 1; i < nodes; i++) {
      const nx = (len * i) / nodes;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(nx, 0, thickness * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Main armored strut
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.6;
    ctx.fillRect(0, -thickness * 0.5, len, thickness);
    ctx.strokeRect(0, -thickness * 0.5, len, thickness);

    // Metallic bevel highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(3, -thickness * 0.38, Math.max(0, len - 6), thickness * 0.24);

    // Parallel chrome hydraulic piston rod
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(len * 0.14, thickness * 0.42, len * 0.72, 3.5);
    ctx.fillStyle = accentColor;
    ctx.fillRect(len * 0.22, -2, len * 0.56, 4);
  }
  ctx.restore();
}

function drawBossLocomotionEffects(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  if (boss.defeated) return;

  // 1. Gorgon Wall Motorized Heavy Siege Rail Track & Friction Sparks
  if (boss.kind === 'gorgon_wall') {
    const railLeft = boss.baseX - 295;
    const railRight = boss.baseX + boss.width + 18;
    const railY = boss.y + boss.height - 6;
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2;
    ctx.fillRect(railLeft, railY, railRight - railLeft, 10);
    ctx.strokeRect(railLeft, railY, railRight - railLeft, 10);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(railLeft, railY + 2, railRight - railLeft, 3);
    // Steel rail sleepers / cross-ties
    ctx.fillStyle = '#334155';
    for (let rx = railLeft + 10; rx < railRight - 10; rx += 32) {
      ctx.fillRect(rx, railY + 7, 10, 6);
    }
    // Armored siege bogie wheels underneath fortress
    const wheelOffsets = [34, 96, 158];
    const spin = boss.x * 0.06;
    for (const wo of wheelOffsets) {
      const wx = boss.x + wo;
      const wy = railY - 2;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(wx, wy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(spin) * 8, wy + Math.sin(spin) * 8);
      ctx.lineTo(wx - Math.cos(spin) * 8, wy - Math.sin(spin) * 8);
      ctx.stroke();
      ctx.strokeStyle = '#090d12';
    }
    // Rail sparks while actively rolling
    if (Math.abs(boss.vx) > 22) {
      ctx.fillStyle = '#fbbf24';
      const sparkDir = boss.vx < 0 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        const phase = ((animTime * 9 + i * 0.27) % 1);
        const sx = boss.x + 36 + i * 42 + sparkDir * phase * 26;
        const sy = railY - 1 - Math.sin(phase * Math.PI) * 12;
        ctx.globalAlpha = (1 - phase) * 0.7;
        ctx.fillRect(sx, sy, 5, 2.5);
      }
    }
    ctx.restore();
  }

  // 2. High-Speed Boss Dash Afterimage Trails (low-glare translucent silhouettes + velocity lines)
  if (boss.dashTrail && boss.dashTrail.length > 0) {
    const accent =
      boss.kind === 'snow_crawler' || boss.kind === 'shadow_core' || boss.kind === 'leviathan_sub'
        ? '#38bdf8'
        : boss.kind === 'waterfall_behemoth'
          ? '#22d3ee'
          : boss.kind === 'titan_mech' || boss.kind === 'magma_wyrm'
            ? '#f97316'
            : boss.kind === 'orbital_dreadnought'
              ? '#818cf8'
              : boss.kind === 'alien_heart'
                ? '#c084fc'
                : boss.kind === 'red_falcon_emperor'
                  ? '#f43f5e'
                  : '#f59e0b';

    ctx.save();
    for (const tr of boss.dashTrail) {
      const a = Math.min(0.22, tr.alpha * 0.55);
      if (a <= 0.02) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      const padX = 12;
      const padTop = boss.kind === 'snow_crawler' || boss.kind === 'leviathan_sub' ? 58 : 14;
      const padBot = 12;
      ctx.beginPath();
      ctx.roundRect(
        tr.x + padX,
        tr.y + padTop,
        Math.max(24, boss.width - padX * 2),
        Math.max(24, boss.height - padTop - padBot),
        14
      );
      ctx.fill();
      ctx.stroke();

      // Twin crisp slipstream streaks behind the afterimage
      const streakDir = (boss.facing ?? -1) === 1 ? -1 : 1;
      const sx = streakDir === 1 ? tr.x + boss.width : tr.x;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, tr.y + padTop + (boss.height - padTop - padBot) * 0.3);
      ctx.lineTo(sx + streakDir * 44, tr.y + padTop + (boss.height - padTop - padBot) * 0.3);
      ctx.moveTo(sx, tr.y + padTop + (boss.height - padTop - padBot) * 0.72);
      ctx.lineTo(sx + streakDir * 44, tr.y + padTop + (boss.height - padTop - padBot) * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBossThrusterPlumes(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  if (boss.defeated) return;
  const intensity = boss.thrusterIntensity ?? 0;
  if (intensity <= 0.32) return;

  const flicker = 0.85 + Math.sin(animTime * 42) * 0.15;
  const plumeLen = (26 + intensity * 48) * flicker;
  const flipped = (boss.facing ?? -1) === 1 && boss.kind !== 'gorgon_wall' && boss.kind !== 'magma_wyrm';
  let nozzles: Array<{ x: number; y: number; angle: number; color: string }> = [];

  switch (boss.kind) {
    case 'gorgon_wall':
      if (boss.vx >= -30) return;
      nozzles = [
        { x: boss.x + boss.width - 4, y: boss.y + boss.height - 86, angle: 0, color: '#f97316' },
        { x: boss.x + boss.width - 4, y: boss.y + boss.height - 42, angle: 0, color: '#fbbf24' },
      ];
      break;
    case 'snow_crawler':
      nozzles = [
        { x: boss.x + boss.width - 8, y: boss.y + 128, angle: 0, color: '#38bdf8' },
        { x: boss.x + boss.width - 8, y: boss.y + 168, angle: 0, color: '#bae6fd' },
      ];
      break;
    case 'titan_mech':
      nozzles = [
        { x: boss.x + boss.width - 18, y: boss.y + 94, angle: 0, color: '#f97316' },
        { x: boss.x + boss.width - 18, y: boss.y + 132, angle: 0, color: '#fbbf24' },
      ];
      break;
    case 'leviathan_sub':
      nozzles = [
        { x: boss.x + boss.width - 6, y: boss.y + 112, angle: 0, color: '#0ea5e9' },
        { x: boss.x + boss.width - 6, y: boss.y + 154, angle: 0, color: '#38bdf8' },
      ];
      break;
    case 'orbital_dreadnought':
      nozzles = [
        { x: boss.x + boss.width - 10, y: boss.y + boss.coreOffsetY - 62, angle: 0, color: '#818cf8' },
        { x: boss.x + boss.width - 10, y: boss.y + boss.coreOffsetY + 62, angle: 0, color: '#c084fc' },
      ];
      break;
    case 'red_falcon_emperor':
      nozzles = [
        { x: boss.x + boss.coreOffsetX + 46, y: boss.y + boss.coreOffsetY - 48, angle: -0.2, color: '#f43f5e' },
        { x: boss.x + boss.coreOffsetX + 46, y: boss.y + boss.coreOffsetY + 48, angle: 0.2, color: '#fb7185' },
      ];
      break;
    default:
      nozzles = [
        { x: boss.x + boss.width - 14, y: boss.y + boss.coreOffsetY, angle: 0, color: '#fbbf24' },
      ];
      break;
  }

  ctx.save();
  for (const nz of nozzles) {
    const nx = flipped ? boss.x + boss.width - (nz.x - boss.x) : nz.x;
    const na = flipped ? Math.PI - nz.angle : nz.angle;
    ctx.save();
    ctx.translate(nx, nz.y);
    ctx.rotate(na);
    ctx.fillStyle = nz.color;
    ctx.globalAlpha = 0.26 + intensity * 0.28;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(plumeLen, 0);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(plumeLen * 0.56, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBossAppendages(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  animTime: number
): void {
  if (boss.defeated || !boss.appendages || boss.appendages.length === 0) return;

  for (const app of boss.appendages) {
    const ex = app.elbowX ?? (app.anchorX + app.x) * 0.5;
    const ey = app.elbowY ?? (app.anchorY + app.y) * 0.5;
    const staggered = (app.staggerTimer ?? 0) > 0;
    const organic = app.kind === 'bio_tendril' || app.kind === 'dragon_tail';

    // 1. Low-glare Environmental Force Streamlines (Wind / Tractor Pull / Hydro Jet / Thermal Updraft)
    const fVx = app.forceVx ?? 0;
    const fVy = app.forceVy ?? 0;
    if (!staggered && (fVx !== 0 || fVy !== 0)) {
      const fMag = Math.hypot(fVx, fVy) || 1;
      const ux = fVx / fMag;
      const uy = fVy / fMag;
      const px = -uy;
      const py = ux;
      const rad = Math.min(220, (app.forceRadius ?? 210) * 0.78);
      ctx.save();
      ctx.strokeStyle = app.color;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 2.2;
      for (let i = -2; i <= 2; i++) {
        const flow = ((animTime * 2.6 + i * 0.23) % 1 + 1) % 1;
        const startDist = -rad * 0.5 + flow * rad;
        const sx = app.x + px * i * 24 + ux * startDist;
        const sy = app.y + py * i * 24 + uy * startDist;
        const tx = sx + ux * 36;
        const ty = sy + uy * 36;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Magnetic ceiling rail track for Shadow Core gantry claw
    if (app.kind === 'magnetic_claw') {
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.5;
      ctx.fillRect(app.anchorX - 110, app.anchorY - 12, 220, 14);
      ctx.strokeRect(app.anchorX - 110, app.anchorY - 12, 220, 14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(app.anchorX - 24, app.anchorY - 10, 48, 12);
      ctx.restore();
    }

    // 3. Telegraph Strike Caution Vector
    if (app.phase === 'telegraph' && !staggered) {
      const pulse = 0.45 + Math.sin(animTime * 22) * 0.35;
      ctx.save();
      ctx.strokeStyle = app.color;
      ctx.globalAlpha = pulse * 0.72;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(app.x, app.y);
      const dirX = app.kind === 'magnetic_claw' ? 0 : (boss.facing ?? -1);
      const dirY = app.kind === 'magnetic_claw' ? 1 : 0;
      ctx.lineTo(app.x + dirX * 150, app.y + dirY * 150);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(app.x, app.y, app.radius + 10 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Two-Joint Articulated Limb Struts (or Telescopic Linear Ram for piston_fist)
    const bodyCol =
      app.kind === 'bio_tendril'
        ? '#4d7c0f'
        : app.kind === 'dragon_tail'
          ? '#7c2d12'
          : app.kind === 'scythe_arm'
            ? '#4c0519'
            : app.kind === 'wing_thruster'
              ? '#312e81'
              : '#334155';
    if (app.kind === 'piston_fist') {
      // Telescopic heavy siege piston cylinder directly from fortress port to fist!
      const midX = (app.anchorX + app.x) * 0.5;
      const midY = (app.anchorY + app.y) * 0.5;
      drawHydraulicSegment(ctx, app.anchorX, app.anchorY, midX, midY, 22, '#334155', app.color, false);
      drawHydraulicSegment(ctx, midX, midY, app.x, app.y, 13, '#64748b', '#facc15', false);
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2.6;
      ctx.fillRect(app.anchorX - 10, app.anchorY - 22, 24, 44);
      ctx.strokeRect(app.anchorX - 10, app.anchorY - 22, 24, 44);
      ctx.restore();
    } else {
      drawHydraulicSegment(ctx, app.anchorX, app.anchorY, ex, ey, organic ? 15 : 18, bodyCol, app.color, organic);
      drawHydraulicSegment(ctx, ex, ey, app.x, app.y, organic ? 12 : 14, '#475569', app.color, organic);

      // Riveted Anchor & Elbow Joint Hubs
      ctx.save();
      for (const [jx, jy, jr] of [
        [app.anchorX, app.anchorY, 11],
        [ex, ey, 10],
      ]) {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#090d12';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(jx, jy, jr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = staggered ? '#facc15' : app.color;
        ctx.beginPath();
        ctx.arc(jx, jy, jr * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Bespoke End-Effector Weapon / Claw / Fist / Scythe / Plow / Boot
    ctx.save();
    ctx.translate(app.x, app.y);
    const drawAngle = app.kind === 'piston_fist' ? Math.PI : app.kind === 'mech_limb' && app.id !== 'titan_claymore_arm' ? 0 : app.angle;
    ctx.rotate(drawAngle);
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.6;

    if (app.kind === 'piston_fist') {
      // Armored Siege Pile-Driver Iron Fist
      ctx.fillStyle = app.phase === 'active' ? '#f97316' : '#475569';
      ctx.fillRect(-20, -24, 44, 48);
      ctx.strokeRect(-20, -24, 44, 48);
      // Hazard yellow-black stripes
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, -21, 8, 42);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2, -21, 6, 42);
      // Armored knuckle studs
      ctx.fillStyle = '#e2e8f0';
      for (let k = -15; k <= 15; k += 10) {
        ctx.fillRect(20, k - 4, 8, 8);
        ctx.strokeRect(20, k - 4, 8, 8);
      }
    } else if (app.kind === 'magnetic_claw' || app.kind === 'hydro_tentacle') {
      // Twin Articulated Electro-Pincer / Cliff-Breaker Claws
      const jawOpen = app.phase === 'active' ? 0.2 : 0.58;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.rotate(s * jawOpen);
        ctx.fillStyle = app.phase === 'active' ? app.color : '#64748b';
        ctx.beginPath();
        ctx.moveTo(4, s * 4);
        ctx.lineTo(32, s * 16);
        ctx.lineTo(42, s * 4);
        ctx.lineTo(18, s * 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (app.kind === 'plow_thruster' || app.kind === 'hydro_vortex') {
      // Serrated Frost-Plow / Abyssal Ram Prow
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-14, -28);
      ctx.lineTo(34, 0);
      ctx.lineTo(-14, 28);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = app.color;
      ctx.beginPath();
      ctx.moveTo(-2, -16);
      ctx.lineTo(28, 0);
      ctx.lineTo(-2, 16);
      ctx.closePath();
      ctx.fill();
    } else if (app.kind === 'mech_limb') {
      if (app.id === 'titan_claymore_arm') {
        // Massive Articulated Molten Plasma Claymore Blade
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-10, -14, 20, 28);
        ctx.strokeRect(-10, -14, 20, 28);
        ctx.fillStyle = app.phase === 'active' ? '#fbbf24' : '#f97316';
        ctx.beginPath();
        ctx.moveTo(10, -12);
        ctx.lineTo(74, -4);
        ctx.lineTo(86, 0);
        ctx.lineTo(74, 4);
        ctx.lineTo(10, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(14, -2.5, 58, 5);
      } else {
        // Heavy Armored Mech Boot + Downward Jet-Boot Thruster Flame!
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-28, -10, 56, 22);
        ctx.strokeRect(-28, -10, 56, 22);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-18, 4, 36, 5);
        if (boss.y < boss.baseY - 4 || (boss.thrusterIntensity ?? 0) > 0.7) {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(-14, 12);
          ctx.lineTo(0, 44 + Math.sin(animTime * 48) * 7);
          ctx.lineTo(14, 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(-6, 12);
          ctx.lineTo(0, 28);
          ctx.lineTo(6, 12);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (app.kind === 'scythe_arm') {
      // Curved Crimson-Gold Seraphic Scythe Blade
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.quadraticCurveTo(44, -44, 72, 10);
      ctx.quadraticCurveTo(36, -12, -6, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (app.kind === 'wing_thruster') {
      // Vector-Thrust Plasma Wing Lance
      ctx.fillStyle = '#4338ca';
      ctx.beginPath();
      ctx.moveTo(-16, -18);
      ctx.lineTo(54, 0);
      ctx.lineTo(-16, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c7d2fe';
      ctx.fillRect(-6, -3, 46, 6);
    } else {
      // Bio-Tendril Stinger / Molten Dragon Tail Blade
      ctx.fillStyle = app.color;
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(38, 0);
      ctx.lineTo(-10, 14);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Active blade/strike kinetic aura ring
    if (app.phase === 'active' && !staggered) {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(10, 0, app.radius * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Electric Stagger Sparks when Player Successfully Parries the Appendage!
    if (staggered) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      for (let s = 0; s < 3; s++) {
        const a = animTime * 18 + s * 2.1;
        ctx.beginPath();
        ctx.moveTo(app.x + Math.cos(a) * 10, app.y + Math.sin(a) * 10);
        ctx.lineTo(app.x + Math.cos(a + 0.5) * 28, app.y + Math.sin(a + 0.5) * 28);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

export function drawBossModel(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  cameraX: number,
  animTime: number
): void {
  ctx.save();
  drawBossLocomotionEffects(ctx, boss, animTime);
  drawBossThrusterPlumes(ctx, boss, animTime);

  const mirrorHull =
    (boss.facing ?? -1) === 1 &&
    boss.kind !== 'gorgon_wall' &&
    boss.kind !== 'magma_wyrm';

  ctx.save();
  if (mirrorHull) {
    const centerX = boss.x + boss.width * 0.5;
    ctx.translate(centerX, 0);
    ctx.scale(-1, 1);
    ctx.translate(-centerX, 0);
  }
  switch (boss.kind) {
    case 'gorgon_wall':
      drawGorgonWall(ctx, boss, animTime);
      break;
    case 'shadow_core':
      drawShadowCore(ctx, boss, animTime);
      break;
    case 'waterfall_behemoth':
      drawWaterfallBehemoth(ctx, boss, animTime);
      break;
    case 'snow_crawler':
      drawSnowCrawler(ctx, boss, animTime);
      break;
    case 'titan_mech':
      drawTitanMech(ctx, boss, animTime);
      break;
    case 'alien_heart':
      drawAlienHeart(ctx, boss, animTime);
      break;
    case 'leviathan_sub':
      drawLeviathanSub(ctx, boss, animTime);
      break;
    case 'magma_wyrm':
      drawMagmaWyrm(ctx, boss, animTime);
      break;
    case 'orbital_dreadnought':
      drawOrbitalDreadnought(ctx, boss, animTime);
      break;
    case 'red_falcon_emperor':
      drawRedFalconEmperor(ctx, boss, animTime);
      break;
  }
  ctx.restore();

  drawBossAppendages(ctx, boss, animTime);

  const coreX = mirrorHull
    ? boss.x + boss.width - boss.coreOffsetX
    : boss.x + boss.coreOffsetX;
  const coreY = boss.y + boss.coreOffsetY;
  drawSharedCoreOverlays(ctx, boss, coreX, coreY, cameraX, animTime);
  ctx.restore();
}
