import type { MeleeWeaponType, PlayerState, WeaponType } from '../game/types';
import { getAimVector, MELEE_WEAPON_DEFS, WEAPON_DEFS } from '../game/weapons';

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
  outline = '#090d12'
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-thickness * 0.35, -thickness * 0.5, len + thickness * 0.7, thickness, thickness * 0.45);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRangedWeaponModel(
  ctx: CanvasRenderingContext2D,
  type: WeaponType,
  level: 1 | 2 | 3,
  accent: string,
  recoilTimer: number,
  animTime: number
): void {
  ctx.save();
  const kick = recoilTimer > 0 ? -4.5 : 0;
  ctx.translate(kick, 0);
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 1.9;

  if (type === 'rifle') {
    // Classic M4 Tactical Assault Rifle
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5, -4.5, 25 + level * 2, 8.5);
    ctx.strokeRect(-5, -4.5, 25 + level * 2, 8.5);
    // Carry handle & mag
    ctx.fillStyle = '#334155';
    ctx.fillRect(-1, -8, 12, 3.5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(5, 4, 5, 7);
    ctx.fillStyle = accent;
    ctx.fillRect(4, -2, 14 + level * 2, 2.8);
  } else if (type === 'machine') {
    // Heavy Rapid LMG with Drum Magazine & Perforated Shroud
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6, -5.5, 29 + level * 2, 10);
    ctx.strokeRect(-6, -5.5, 29 + level * 2, 10);
    // Drum mag
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(6, 7.5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(6, -3.5, 16 + level * 2, 3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(21 + level * 2, -2.5, 6, 4.5);
  } else if (type === 'spread' || type === 'inferno_spread') {
    // Wide Twin/Triple-Bore Combat Scattergun
    const isInferno = type === 'inferno_spread';
    ctx.fillStyle = isInferno ? '#7c2d12' : '#450a0a';
    ctx.fillRect(-6, -6, 24 + level * 2, 12);
    ctx.strokeRect(-6, -6, 24 + level * 2, 12);
    // Wide flared muzzle choke
    ctx.fillStyle = isInferno ? '#f97316' : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(16 + level * 2, -6.5);
    ctx.lineTo(25 + level * 2, -9.5);
    ctx.lineTo(25 + level * 2, 9.5);
    ctx.lineTo(16 + level * 2, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cooling vents
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(2, -3.5, 11, 2.5);
    ctx.fillRect(2, 1, 11, 2.5);
  } else if (type === 'laser' || type === 'prism_laser') {
    // Sleek Twin-Rail Plasma / Prismatic Accelerator Cannon
    const isPrism = type === 'prism_laser';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -6.5, 28 + level * 2, 13);
    ctx.strokeRect(-6, -6.5, 28 + level * 2, 13);
    // Split magnetic rails
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(10, -7, 17 + level * 2, 3.5);
    ctx.fillRect(10, 3.5, 17 + level * 2, 3.5);
    // Glowing core conduit
    ctx.fillStyle = isPrism ? '#e879f9' : '#38bdf8';
    ctx.fillRect(1, -2.5, 25 + level * 2, 5);
    if (isPrism) {
      const glow = 0.6 + Math.sin(animTime * 20) * 0.4;
      ctx.fillStyle = `rgba(255, 255, 255, ${glow})`;
      ctx.beginPath();
      ctx.arc(24 + level * 2, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'fire') {
    // Industrial Napalm Flamethrower with Pressurized Tank & Pilot Flame
    ctx.fillStyle = '#334155';
    ctx.fillRect(-5, -5, 26 + level * 2, 9);
    ctx.strokeRect(-5, -5, 26 + level * 2, 9);
    // Underslung red fuel canister
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(1, 3.5, 15, 7, 3);
    ctx.fill();
    ctx.stroke();
    // Igniter pilot flame at nozzle
    const flameH = 4 + Math.sin(animTime * 34) * 2;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(24 + level * 2, -1, flameH, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(24 + level * 2, -1, flameH * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'storm_vulcan') {
    // 6-Barrel Tesla Rotary Gatling Vulcan
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-7, -7, 18, 14);
    ctx.strokeRect(-7, -7, 18, 14);
    // Spinning multi-barrels
    const spin = Math.sin(animTime * 42) * 1.4;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(11, -6 + spin * 0.5, 18 + level * 2, 3);
    ctx.fillRect(11, -1.5, 19 + level * 2, 3);
    ctx.fillRect(11, 3 - spin * 0.5, 18 + level * 2, 3);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, -7);
    ctx.lineTo(16, 7);
    ctx.moveTo(24, -7);
    ctx.lineTo(24, 7);
    ctx.stroke();
  } else if (type === 'gorgon_cannon') {
    // Stage 1 Boss Siege Cannon: heavy fortified barrel with glowing molten core vents
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.roundRect(-8, -8, 28 + level * 2, 16, 3);
    ctx.fill();
    ctx.stroke();
    // Flared siege mortar muzzle
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.moveTo(18 + level * 2, -7.5);
    ctx.lineTo(28 + level * 2, -10);
    ctx.lineTo(28 + level * 2, 10);
    ctx.lineTo(18 + level * 2, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Molten magma ribs
    const pulse = 0.72 + Math.sin(animTime * 16) * 0.25;
    ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
    ctx.fillRect(-2, -4.5, 16, 3);
    ctx.fillRect(-2, 1.5, 16, 3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(21 + level * 2, -5.5, 4, 11);
  } else if (type === 'plasma_rail' || type === 'phantom_railgun' || type === 'omega_cataclysm') {
    // Ancient Chinese Recurve Warbows: 神臂穿云弓 / 落日穿心神弓 / 轩辕射日天弓
    const bowColor =
      type === 'omega_cataclysm' ? '#f59e0b' : type === 'phantom_railgun' ? '#818cf8' : '#10b981';
    const trimColor =
      type === 'omega_cataclysm' ? '#fef08a' : type === 'phantom_railgun' ? '#e0e7ff' : '#a7f3d0';
    const bowH = type === 'omega_cataclysm' ? 19 : 16;
    // Curved recurve bow stave
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -bowH);
    ctx.quadraticCurveTo(22, 0, 6, bowH);
    ctx.stroke();
    ctx.strokeStyle = bowColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Glowing taut bowstring
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6, -bowH);
    ctx.lineTo(-2, 0);
    ctx.lineTo(6, bowH);
    ctx.stroke();
    // Nocked arrow resting across bow grip
    ctx.fillStyle = trimColor;
    ctx.fillRect(-1, -1.2, 24 + level * 2, 2.4);
    ctx.fillStyle = bowColor;
    ctx.beginPath();
    ctx.moveTo(26 + level * 2, 0);
    ctx.lineTo(19 + level * 2, -3.5);
    ctx.lineTo(19 + level * 2, 3.5);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'magma_gatling' || type === 'aegis_star_cannon') {
    // Ancient Chinese Crossbows: 赤焰诸葛连弩 (hopper) & 破军三弓床弩 (heavy siege prod)
    const isSiege = type === 'aegis_star_cannon';
    // Wooden/iron tiller stock
    ctx.fillStyle = isSiege ? '#1e1b4b' : '#7c2d12';
    ctx.fillRect(-7, -3.5, 28 + level * 2, 7);
    ctx.strokeRect(-7, -3.5, 28 + level * 2, 7);
    // Vertical Zhuge bolt hopper or twin siege prod arms
    if (!isSiege) {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(1, -11, 11, 8);
      ctx.strokeRect(1, -11, 11, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(3, -9, 7, 2.5);
    }
    ctx.strokeStyle = isSiege ? '#fbbf24' : '#fb7185';
    ctx.lineWidth = isSiege ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.moveTo(14, -(isSiege ? 13 : 9));
    ctx.quadraticCurveTo(22, 0, 14, isSiege ? 13 : 9);
    ctx.stroke();
    // Loaded glowing crossbow bolt
    ctx.fillStyle = isSiege ? '#c7d2fe' : '#fde047';
    ctx.fillRect(4, -1.3, 21 + level * 2, 2.6);
  } else if (type === 'leviathan_torpedo' || type === 'hivemind_oblivion') {
    // Flying Spirit Sword Case: 青冥御剑飞剑匣 / 诛仙万剑归宗匣
    const isZhuxian = type === 'hivemind_oblivion';
    const swordCol = isZhuxian ? '#d946ef' : '#0ea5e9';
    const glowCol = isZhuxian ? '#f5d0fe' : '#e0f2fe';
    // Compact bronze-jade sword-talisman wrist bracer
    ctx.fillStyle = isZhuxian ? '#3b0764' : '#0c4a6e';
    ctx.beginPath();
    ctx.roundRect(-4, -5, 16, 10, 3);
    ctx.fill();
    ctx.stroke();
    // Hovering miniature flying swords orbiting in front of wrist
    const floatY = Math.sin(animTime * 10) * 2.5;
    for (const dy of [-9, 9]) {
      ctx.save();
      ctx.translate(14, dy + floatY * (dy < 0 ? 1 : -1));
      ctx.fillStyle = glowCol;
      ctx.strokeStyle = swordCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(5, -2.4);
      ctx.lineTo(-7, -1.8);
      ctx.lineTo(-7, 1.8);
      ctx.lineTo(5, 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-8, -3.5, 2, 7);
      ctx.restore();
    }
  } else if (
    type === 'cryo_shatter' ||
    type === 'void_seeker' ||
    type === 'chrono_prism_orb' ||
    type === 'supernova_ricochet' ||
    type === 'tempest_boomerang'
  ) {
    // Tang-Sect Lotus Needle Tube / Shuriken Gauntlet / Bagua Mirror / Wind-Fire & Qiankun Wheels
    if (type === 'cryo_shatter') {
      // 暴雨梨花针筒
      ctx.fillStyle = '#083344';
      ctx.beginPath();
      ctx.roundRect(-3, -5.5, 20, 11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(14, -6.5, 5, 13);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(19, -3.5, 5, 1.4);
      ctx.fillRect(19, 0, 6, 1.4);
      ctx.fillRect(19, 2.5, 5, 1.4);
    } else {
      // Spinning ancient thrown weapon / artifact hovering at hand
      const spinCol =
        type === 'supernova_ricochet'
          ? '#fb923c'
          : type === 'chrono_prism_orb'
            ? '#38bdf8'
            : type === 'tempest_boomerang'
              ? '#a78bfa'
              : '#c084fc';
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-4, -4, 12, 8);
      ctx.strokeRect(-4, -4, 12, 8);
      ctx.save();
      ctx.translate(16, 0);
      ctx.rotate(animTime * (type === 'chrono_prism_orb' ? 4 : 14));
      ctx.strokeStyle = spinCol;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (type === 'frostbite_howitzer') {
    // Stage 4 Boss Cryo Howitzer: rotary frost drum & glacial crystal muzzle fins
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-7, -7, 26 + level * 2, 14, 4);
    ctx.fill();
    ctx.stroke();
    // Cryo canister drum
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(5, 7, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glacial crystal muzzle shroud
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(19 + level * 2, -7.5);
    ctx.lineTo(27 + level * 2, -3.5);
    ctx.lineTo(27 + level * 2, 3.5);
    ctx.lineTo(19 + level * 2, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-1, -3, 18, 6);
  } else if (type === 'crimson_hive') {
    // Stage 6 Boss Bio-Alien Hive Cannon: organic crimson carapace + neon-lime bio-sacs
    ctx.fillStyle = '#4c0519';
    ctx.beginPath();
    ctx.roundRect(-8, -8.5, 29 + level * 2, 17, 7);
    ctx.fill();
    ctx.stroke();
    // Pulsing alien bio-sacs
    const bioPulse = 3.2 + Math.sin(animTime * 18) * 1.1;
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.arc(4, -4, bioPulse, 0, Math.PI * 2);
    ctx.arc(12, 3.5, bioPulse * 0.9, 0, Math.PI * 2);
    ctx.fill();
    // Crimson bio-muzzle tendrils
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(19 + level * 2, -7);
    ctx.lineTo(28 + level * 2, -4);
    ctx.lineTo(23 + level * 2, 0);
    ctx.lineTo(28 + level * 2, 4);
    ctx.lineTo(19 + level * 2, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Homing / Nova Homing Multi-Cell Missile Pod
    const isNova = type === 'nova_homing';
    ctx.fillStyle = isNova ? '#3b0764' : '#14532d';
    ctx.beginPath();
    ctx.roundRect(-7, -8, 27 + level * 2, 16, 4);
    ctx.fill();
    ctx.stroke();
    // Missile cell tips
    ctx.fillStyle = isNova ? '#e879f9' : '#4ade80';
    ctx.beginPath();
    ctx.arc(20 + level * 2, -4, 3.2, 0, Math.PI * 2);
    ctx.arc(20 + level * 2, 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-1, -3, 14, 6);
  }

  // Level 3 overclock trim highlight
  if (level === 3) {
    ctx.fillStyle = accent;
    ctx.fillRect(-3, -7, 8, 2.5);
  }
  ctx.restore();
}

function drawHeldMeleeWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: MeleeWeaponType,
  meleeLevel: 1 | 2 | 3,
  comboStep: 0 | 1 | 2,
  progress: number, // 0..1 of active swing
  animTime: number
): void {
  const def = MELEE_WEAPON_DEFS[weapon];
  const hasGlow = meleeLevel >= 2;
  ctx.save();

  // Dynamic swing arc angle per weapon archetype & combo step!
  let swingAngle = 0;
  if (weapon === 'war_hammer') {
    // Massive overhead-to-ground slam
    swingAngle = -1.6 + progress * 2.55;
  } else if (weapon === 'chainsaw') {
    // Braced forward vibrating saw thrust
    swingAngle = -0.1 + Math.sin(animTime * 65) * 0.08;
  } else if (weapon === 'fusion_greatsword' || weapon === 'titan_breaker') {
    // Heavy cleave alternating high/low/full spin
    swingAngle = comboStep === 1 ? 1.2 - progress * 2.4 : -1.4 + progress * 2.75;
  } else if (weapon === 'abyss_reaper') {
    // Wide sweeping scythe harvest arc
    swingAngle = comboStep === 1 ? 1.1 - progress * 2.35 : -1.3 + progress * 2.6;
  } else if (weapon === 'cryo_halberd') {
    // Sweeping frost polearm cleave
    swingAngle = comboStep === 1 ? 1.15 - progress * 2.4 : -1.35 + progress * 2.65;
  } else if (weapon === 'quantum_whip') {
    // High-speed snapping plasma star-chain lash
    swingAngle = comboStep === 1 ? 0.85 - progress * 2.0 : -1.05 + progress * 2.25;
  } else if (weapon === 'twin_arc_blades') {
    // Fast dual-blade X-scissor strike
    swingAngle = comboStep === 1 ? 0.9 - progress * 2.1 : -1.1 + progress * 2.2;
  } else {
    // Vibro Blade / Plasma Katana crisp iai slash
    swingAngle = comboStep === 1 ? 0.95 - progress * 2.1 : -1.15 + progress * 2.3;
  }

  ctx.rotate(swingAngle);
  ctx.strokeStyle = hasGlow ? def.accentColor : '#090d12';
  ctx.lineWidth = hasGlow && meleeLevel >= 3 ? 2.4 : 2;

  if (weapon === 'war_hammer') {
    // Long steel shaft + heavy warhammer head (cold iron at Lv.1, golden plasma glow at Lv.2+)
    ctx.fillStyle = '#475569';
    ctx.fillRect(-6, -3, 44, 6);
    ctx.strokeRect(-6, -3, 44, 6);
    ctx.fillStyle = hasGlow ? '#f59e0b' : '#64748b';
    ctx.beginPath();
    ctx.roundRect(32, -16, 20, 32, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hasGlow ? '#fef08a' : '#cbd5e1';
    ctx.fillRect(46, -13, 5, 26);
    if (hasGlow) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(29, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weapon === 'chainsaw') {
    // Heavy engine housing + cold steel teeth at Lv.1, glowing plasma saw teeth at Lv.2+
    ctx.fillStyle = hasGlow ? '#991b1b' : '#475569';
    ctx.beginPath();
    ctx.roundRect(-4, -9, 18, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(12, -7, 36, 14, 6);
    ctx.fill();
    ctx.stroke();
    const toothShift = (animTime * 48) % 8;
    ctx.fillStyle = hasGlow ? '#fef08a' : '#cbd5e1';
    for (let tx = 14 + toothShift; tx < 46; tx += 8) {
      ctx.fillRect(tx, -10, 4, 3);
      ctx.fillRect(tx - 3, 7, 4, 3);
    }
  } else if (weapon === 'fusion_greatsword') {
    // Colossal broadsword (cold steel at Lv.1, molten fusion glow at Lv.2+)
    ctx.fillStyle = '#334155';
    ctx.fillRect(-8, -3, 14, 6);
    ctx.fillStyle = hasGlow ? '#f97316' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(6, -11);
    ctx.lineTo(54, -8);
    ctx.lineTo(66, 0);
    ctx.lineTo(54, 8);
    ctx.lineTo(6, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hasGlow ? '#fef9c3' : '#cbd5e1';
    ctx.fillRect(10, -3, 46, 6);
  } else if (weapon === 'twin_arc_blades') {
    // Dual mantis blades (cold steel at Lv.1, violet electric glow at Lv.2+)
    for (const off of [-8, 8]) {
      ctx.fillStyle = hasGlow ? '#c084fc' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(0, off - 3);
      ctx.lineTo(42, off - 5);
      ctx.lineTo(50, off);
      ctx.lineTo(42, off + 4);
      ctx.lineTo(0, off + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hasGlow ? '#ffffff' : '#e2e8f0';
      ctx.fillRect(6, off - 1, 36, 2);
    }
  } else if (weapon === 'abyss_reaper') {
    // Stage 3 Boss War Scythe: long hydraulic polearm + curved emerald-teal abyssal crescent blade
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -2.8, 56, 5.6);
    ctx.strokeRect(-10, -2.8, 56, 5.6);
    // Scythe collar core
    ctx.fillStyle = hasGlow ? '#14b8a6' : '#64748b';
    ctx.beginPath();
    ctx.arc(44, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wicked curved crescent scythe blade
    ctx.fillStyle = hasGlow ? '#14b8a6' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(42, -5);
    ctx.quadraticCurveTo(64, -4, 62, 24);
    ctx.quadraticCurveTo(50, 12, 36, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Inner glowing razor edge
    ctx.strokeStyle = hasGlow ? '#ccfbf1' : '#e2e8f0';
    ctx.lineWidth = hasGlow ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(45, -2);
    ctx.quadraticCurveTo(59, 2, 59, 20);
    ctx.stroke();
  } else if (weapon === 'titan_breaker') {
    // Stage 5 Boss Reactor Claymore: heavy mecha crossguard + colossal solar-gold/crimson plasma blade
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -3.5, 16, 7);
    // Mecha reactor crossguard
    ctx.fillStyle = hasGlow ? '#f43f5e' : '#475569';
    ctx.beginPath();
    ctx.roundRect(4, -15, 10, 30, 3);
    ctx.fill();
    ctx.stroke();
    // Colossal broad claymore body
    ctx.fillStyle = hasGlow ? '#fbbf24' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(14, -12);
    ctx.lineTo(62, -9.5);
    ctx.lineTo(75, 0);
    ctx.lineTo(62, 9.5);
    ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Central solar core channel
    ctx.fillStyle = hasGlow ? '#fef9c3' : '#e2e8f0';
    ctx.fillRect(16, -3.5, 50, 7);
    if (hasGlow) {
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(9, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weapon === 'cryo_halberd') {
    // Cryo Shatter Halberd: reinforced steel shaft + jagged glacier axe blade & spear tip
    ctx.fillStyle = '#334155';
    ctx.fillRect(-10, -2.5, 58, 5);
    ctx.strokeRect(-10, -2.5, 58, 5);
    // Spear tip
    ctx.fillStyle = hasGlow ? '#22d3ee' : '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(46, -4);
    ctx.lineTo(64, 0);
    ctx.lineTo(46, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glacier crescent axe head
    ctx.fillStyle = hasGlow ? '#06b6d4' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(32, -3);
    ctx.lineTo(48, -16);
    ctx.lineTo(54, -4);
    ctx.lineTo(48, 16);
    ctx.lineTo(32, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hasGlow ? '#ecfeff' : '#e2e8f0';
    ctx.fillRect(38, -11, 4, 22);
  } else if (weapon === 'quantum_whip') {
    // Quantum Star-Chain Whip: cyber hilt + crackling segmented photonic whip links
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-6, -3.5, 14, 7);
    ctx.strokeRect(-6, -3.5, 14, 7);
    ctx.strokeStyle = hasGlow ? '#c084fc' : '#94a3b8';
    ctx.lineWidth = hasGlow ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    for (let seg = 1; seg <= 6; seg++) {
      const sx = 8 + seg * 10;
      const sy = Math.sin(animTime * 36 + seg * 1.1) * (hasGlow ? 6.5 : 3.5);
      ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    if (hasGlow) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  } else {
    // Vibro Blade / Plasma Katana: pure brushed cold-steel at Lv.1 (no glow), plasma blade light at Lv.2+
    const len = weapon === 'plasma_katana' ? 54 : 38;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-6, -3, 12, 6);
    ctx.fillStyle = hasGlow ? def.accentColor : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.quadraticCurveTo(len * 0.65, -7, len, -1);
    ctx.lineTo(len - 8, 4);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hasGlow ? '#ffffff' : '#cbd5e1';
    ctx.fillRect(8, -1.5, len - 14, hasGlow ? 2.5 : 1.5);
  }

  ctx.restore();
}

export function drawSkeletalCommando(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  animTime: number
): void {
  const isP1 = p.slot === 1;
  const bandanaColor = isP1 ? '#ef4444' : '#3b82f6';
  const pantsMain = isP1 ? '#1d4ed8' : '#b91c1c';
  const pantsDark = isP1 ? '#1e3a8a' : '#7f1d1d';
  const vestColor = isP1 ? '#365314' : '#334155';
  const vestHighlight = isP1 ? '#4d7c0f' : '#475569';
  const activeSlot = p.weapons[p.activeWeaponIndex];
  const weaponDef = WEAPON_DEFS[activeSlot.type];

  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  const bottomY = p.y + p.height;

  ctx.save();

  // 1. Active Grapple Hook Tether Cable & Anchor Claw (drawn in world coordinates behind player)
  if (p.grapple.active) {
    ctx.save();
    const handX = cx + p.facing * 10;
    const handY = p.y + 20;
    // Outer glowing energy sheath
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(p.grapple.anchorX, p.grapple.anchorY);
    ctx.stroke();

    // Taut steel cable core
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(p.grapple.anchorX, p.grapple.anchorY);
    ctx.stroke();

    // Grapple Anchor Claw at target
    const angle = Math.atan2(p.grapple.anchorY - handY, p.grapple.anchorX - handX);
    ctx.translate(p.grapple.anchorX, p.grapple.anchorY);
    ctx.rotate(angle);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-7, -10);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-7, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Invulnerability shimmer (always clearly visible)
  if (p.invulnTimer > 0 && p.dodgeTimer <= 0) {
    ctx.globalAlpha = Math.sin(animTime * 24) > 0 ? 0.98 : 0.64;
  }

  // Status Auras: Berserk, Barrier, Mobility Surge, Cryo Chill
  if (p.berserkTimer > 0) {
    ctx.save();
    const pulse = 0.4 + Math.sin(animTime * 18) * 0.2;
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse + 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (p.surgeTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 31, animTime * 8, animTime * 8 + Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  }

  if (p.chillTimer > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - 6, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (p.perfectDodgeTimer > 0) {
    ctx.save();
    const pulse = 0.55 + Math.sin(animTime * 22) * 0.25;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, 41, animTime * 10, animTime * 10 + Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  if (p.barrierTimer > 0) {
    ctx.save();
    const pulse = 0.45 + Math.sin(animTime * 12) * 0.2;
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.26})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // Tactical P1 / P2 Callout Tag
  ctx.font = '800 13px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = bandanaColor;
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 3.5;
  ctx.strokeText(isP1 ? 'P1' : 'P2', cx, p.y - 13);
  ctx.fillText(isP1 ? 'P1' : 'P2', cx, p.y - 13);

  // 2. Tactical Dodge Roll with Holographic Ghost Afterimages
  if (p.dodgeTimer > 0) {
    ctx.save();
    for (let g = 3; g >= 1; g--) {
      ctx.fillStyle = isP1
        ? `rgba(56, 189, 248, ${0.15 * (4 - g)})`
        : `rgba(129, 140, 248, ${0.15 * (4 - g)})`;
      ctx.beginPath();
      ctx.arc(cx - p.dodgeDir * g * 16, cy, 16 - g * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(cx, cy);
    ctx.rotate(animTime * 28 * p.dodgeDir);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 1.65);
    ctx.stroke();
    ctx.fillStyle = pantsMain;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bandanaColor;
    ctx.fillRect(-12, -3, 24, 6);
    ctx.restore();
    ctx.restore();
    return;
  }

  // 3. Double-Jump Thruster Somersault Spin (only during double-jump or tight tuck-spin!)
  if (p.jumping && !p.grounded && !p.grapple.active && p.meleeActiveTimer <= 0 && p.doubleJumpAnimTimer > 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.spinAngle);

    // Cyan plasma booster trail ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 1.65);
    ctx.stroke();

    ctx.strokeStyle = bandanaColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 18, Math.PI * 0.4, Math.PI * 1.9);
    ctx.stroke();

    ctx.fillStyle = pantsMain;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = vestColor;
    ctx.beginPath();
    ctx.arc(-4 * p.facing, 1, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#eab38c';
    ctx.beginPath();
    ctx.arc(7 * p.facing, -8, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = bandanaColor;
    ctx.fillRect(-10, -13, 20, 5);
    ctx.restore();
    ctx.restore();
    return;
  }

  // 4. Prone Sniper Pose (articulated elbows & tucked boots)
  if (p.prone) {
    ctx.translate(cx, bottomY);
    ctx.scale(p.scaleX * p.facing, p.scaleY);
    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 26, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated prone leg + boot
    drawLimbSegment(ctx, -6, -9, -18, -7, 8, pantsMain);
    drawLimbSegment(ctx, -18, -7, -28, -9, 7, pantsDark);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-34, -14, 8, 11);

    // Armored torso
    ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : vestColor;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-7, -18, 22, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Head + fluttering bandana
    ctx.fillStyle = '#eab38c';
    ctx.beginPath();
    ctx.arc(19, -16, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#291c14';
    ctx.beginPath();
    ctx.arc(18, -20, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bandanaColor;
    ctx.fillRect(10, -23, 17, 4.5);
    ctx.beginPath();
    ctx.moveTo(10, -20);
    ctx.lineTo(-5, -24 + Math.sin(p.bandanaPhase) * 3.5);
    ctx.lineTo(0, -17);
    ctx.closePath();
    ctx.fill();

    // Bent supporting arm + bespoke weapon
    drawLimbSegment(ctx, 9, -11, 17, -6, 6, '#eab38c');
    drawLimbSegment(ctx, 17, -6, 24, -12, 5.5, '#eab38c');
    ctx.save();
    ctx.translate(22, -13);
    drawRangedWeaponModel(ctx, activeSlot.type, activeSlot.level, weaponDef.accentColor, p.recoilTimer, animTime);
    ctx.restore();
    ctx.restore();
    return;
  }

  // 5. FULL MULTI-JOINT SKELETAL STANDING / RUNNING / AIR-COMBAT / GRAPPLE-ZIP POSE
  ctx.translate(cx, bottomY);
  ctx.scale(p.scaleX, p.scaleY);

  const isRunning = p.grounded && Math.abs(p.vx) > 18;
  const runCycle = p.strideDistance * 0.11;
  const idleBreath = p.grounded && !isRunning ? Math.sin(animTime * 4.2) * 1.4 : 0;
  const runBob = isRunning ? Math.abs(Math.sin(runCycle)) * 3.5 : 0;

  // Dynamic torso tilt (lean forward when sprinting/slashing/grappling, recoil slightly when shooting)
  let torsoLean = 0;
  if (p.grapple.active) {
    torsoLean = 0.28 * p.facing;
  } else if (p.meleeActiveTimer > 0) {
    torsoLean = (p.meleeWeapon === 'war_hammer' ? 0.24 : 0.18) * p.facing;
  } else if (isRunning) {
    torsoLean = 0.14 * p.facing;
  } else if (p.recoilTimer > 0) {
    torsoLean = -0.08 * p.facing;
  }

  // Ground shadow
  if (p.grounded) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pelvis anchor coordinates
  const hipX = 0;
  const hipY = -26 - runBob + idleBreath * 0.5;

  // Compute 2-bone leg kinematics (thigh -> knee -> ankle)
  const computeLeg = (phaseOffset: number) => {
    if (!p.grounded) {
      // Tactical aerial knee tuck!
      const isFront = phaseOffset === 0;
      const kneeX = hipX + p.facing * (isFront ? 10 : -5);
      const kneeY = hipY + (isFront ? 8 : 11);
      const footX = kneeX + p.facing * (isFront ? -4 : -9);
      const footY = kneeY + (isFront ? 11 : 10);
      return { kneeX, kneeY, footX, footY };
    }
    if (!isRunning) {
      // Wide grounded combat stance
      const side = phaseOffset === 0 ? 1 : -1;
      const kneeX = hipX + side * 6 * p.facing;
      const kneeY = hipY + 12;
      const footX = hipX + side * 8 * p.facing;
      const footY = -3;
      return { kneeX, kneeY, footX, footY };
    }
    // Articulated athletic running stride with realistic knee flexion
    const ph = runCycle + phaseOffset;
    const thighA = Math.sin(ph) * 0.72 * p.facing;
    const kneeFlex = Math.max(0.12, -Math.cos(ph) * 0.85 + 0.35) * p.facing;
    const thighLen = 13.5;
    const shinLen = 13;
    const kneeX = hipX + Math.sin(thighA) * thighLen;
    const kneeY = hipY + Math.cos(thighA) * thighLen;
    const shinA = thighA - kneeFlex;
    const footX = kneeX + Math.sin(shinA) * shinLen;
    const footY = Math.min(-2, kneeY + Math.cos(shinA) * shinLen);
    return { kneeX, kneeY, footX, footY };
  };

  const backLeg = computeLeg(Math.PI);
  const frontLeg = computeLeg(0);

  // Draw Back Leg (darker shaded for depth)
  drawLimbSegment(ctx, hipX - 2 * p.facing, hipY, backLeg.kneeX, backLeg.kneeY, 8.5, pantsDark);
  drawLimbSegment(ctx, backLeg.kneeX, backLeg.kneeY, backLeg.footX, backLeg.footY, 7.5, pantsDark);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(backLeg.footX - 4, backLeg.footY - 2, 11 * p.facing, 6.5);

  // Draw Front Leg (lit tactical fatigues + knee pad + heavy boot)
  drawLimbSegment(ctx, hipX + 2 * p.facing, hipY, frontLeg.kneeX, frontLeg.kneeY, 9, pantsMain);
  drawLimbSegment(ctx, frontLeg.kneeX, frontLeg.kneeY, frontLeg.footX, frontLeg.footY, 8, pantsMain);
  // Knee pad armor highlight
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(frontLeg.kneeX + p.facing * 1.5, frontLeg.kneeY, 3.6, 0, Math.PI * 2);
  ctx.fill();
  // Combat boot
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 1.6;
  ctx.fillRect(frontLeg.footX - 4, frontLeg.footY - 2, 12 * p.facing, 6.5);
  ctx.strokeRect(frontLeg.footX - 4, frontLeg.footY - 2, 12 * p.facing, 6.5);

  // Upper Body Skeletal Group (rotates smoothly around pelvis!)
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoLean);

  // Tactical Utility Belt
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 2;
  ctx.fillRect(-11, -3, 22, 6);
  ctx.strokeRect(-11, -3, 22, 6);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(-3, -2, 6, 4);

  // Broad Muscular Chest & Tactical Plate Vest
  ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : vestColor;
  ctx.beginPath();
  ctx.moveTo(-12, -22 + idleBreath);
  ctx.lineTo(12, -22 + idleBreath);
  ctx.lineTo(10, -2);
  ctx.lineTo(-10, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armor chest plate bevel & bandolier ammo strap
  ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : vestHighlight;
  ctx.fillRect(-9, -20 + idleBreath, 18, 7);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-9, -21 + idleBreath);
  ctx.lineTo(8, -4);
  ctx.stroke();

  // Head & Neck Joint
  const headY = -30 + idleBreath;
  ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : '#d69973';
  ctx.fillRect(-3.5, -24 + idleBreath, 7, 5);

  ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : '#eab38c';
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(p.facing * 1, headY, 9.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sculpted Hair Top
  ctx.fillStyle = '#291c14';
  ctx.beginPath();
  ctx.arc(-0.5 * p.facing, headY - 4.2, 9.8, Math.PI, Math.PI * 2);
  ctx.fill();

  // Iconic Commando Bandana + Flowing Physics Ribbons
  ctx.fillStyle = bandanaColor;
  ctx.fillRect(-9.5, headY - 5.5, 19.5, 4.8);
  const tailWave1 = Math.sin(p.bandanaPhase) * 6;
  const tailWave2 = Math.cos(p.bandanaPhase * 1.25) * 4.5;
  ctx.beginPath();
  ctx.moveTo(-9 * p.facing, headY - 3);
  ctx.lineTo(-25 * p.facing, headY - 7 + tailWave1);
  ctx.lineTo(-21 * p.facing, headY + 1 + tailWave2);
  ctx.closePath();
  ctx.fill();

  // Determined Eyebrow + Eye
  ctx.fillStyle = '#090d12';
  ctx.fillRect(p.facing > 0 ? 3 : -6.5, headY - 1.2, 3.6, 2.6);

  // Shoulders & Arms (Either Melee Action Pose OR 8-Directional Weapon Aiming Rig!)
  const shoulderX = p.facing * 2;
  const shoulderY = -16 + idleBreath;

  if (p.meleeActiveTimer > 0) {
    const mdef = MELEE_WEAPON_DEFS[p.meleeWeapon];
    const progress = 1 - Math.max(0, Math.min(1, p.meleeActiveTimer / Math.max(0.05, mdef.activeDuration)));
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.scale(p.facing, 1);

    const dirOffset = p.meleeDir === 'up' ? -Math.PI / 2 : p.meleeDir === 'down' ? Math.PI / 2 : 0;
    ctx.rotate(dirOffset);

    // Muscular swinging arm + shoulder pauldron
    const armAngle =
      p.meleeWeapon === 'war_hammer'
        ? -1.2 + progress * 2.1
        : p.meleeWeapon === 'chainsaw'
          ? 0.05
          : -0.9 + progress * 1.85;
    const elbowX = Math.cos(armAngle) * 10;
    const elbowY = Math.sin(armAngle) * 10;
    const handX = elbowX + Math.cos(armAngle + 0.2) * 10;
    const handY = elbowY + Math.sin(armAngle + 0.2) * 10;

    drawLimbSegment(ctx, 0, 0, elbowX, elbowY, 7, '#eab38c');
    drawLimbSegment(ctx, elbowX, elbowY, handX, handY, 6.2, '#d69973');
    // Armored shoulder guard
    ctx.fillStyle = vestHighlight;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Held Melee Weapon Model
    ctx.translate(handX, handY);
    drawHeldMeleeWeapon(ctx, p.meleeWeapon, p.meleeLevel ?? 1, p.meleeComboStep, progress, animTime);
    ctx.restore();
  } else {
    // 8-Directional Articulated Firing Arm + Bespoke Ranged Gun Model
    const { angle } = getAimVector(p.aimDir);
    const localAngle = angle - torsoLean;
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    const flipArm = Math.cos(localAngle) < -0.1;
    ctx.rotate(localAngle);
    if (flipArm) ctx.scale(1, -1);

    // Stabilizing rear forearm
    drawLimbSegment(ctx, -3, 2.5, 11, 4, 5.8, '#c2845e');
    // Front muscular bicep + forearm
    drawLimbSegment(ctx, 0, -1, 10, 0, 6.8, '#eab38c');
    drawLimbSegment(ctx, 10, 0, 18, 0.5, 6, '#eab38c');
    // Tactical glove
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(17, 1, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Shoulder armor cap
    ctx.fillStyle = vestHighlight;
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bespoke Gun Model for the active weapon!
    ctx.translate(15, -1);
    drawRangedWeaponModel(
      ctx,
      activeSlot.type,
      activeSlot.level,
      weaponDef.accentColor,
      p.recoilTimer,
      animTime
    );

    // Diegetic Charge-to-Fire bowstring / prism convergence glow!
    if (p.weaponCharging && (p.weaponChargeMax ?? 0) > 0) {
      const ratio = Math.max(0, Math.min(1, (p.weaponChargeTimer ?? 0) / (p.weaponChargeMax ?? 0.5)));
      const full = ratio >= 0.96;
      const chargeCol = full ? '#fde047' : weaponDef.accentColor;
      ctx.save();
      ctx.strokeStyle = chargeCol;
      ctx.lineWidth = full ? 2.8 : 2;
      ctx.globalAlpha = 0.55 + ratio * 0.4;
      ctx.beginPath();
      ctx.arc(20, -1, 14 - ratio * 5, -Math.PI * 0.65, -Math.PI * 0.65 + Math.PI * 1.3 * ratio);
      ctx.stroke();

      ctx.fillStyle = full ? '#fef9c3' : chargeCol;
      ctx.globalAlpha = 0.35 + ratio * 0.55;
      ctx.beginPath();
      ctx.arc(20, -1, 2.5 + ratio * 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore(); // End upper body
  ctx.restore(); // End player root
}
