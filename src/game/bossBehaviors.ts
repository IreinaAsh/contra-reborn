import type { BossSpec } from './stages';
import type {
  BossAppendage,
  BossState,
  EnemyArchetype,
  GameEvent,
  PickupKind,
  PlayerState,
  Projectile,
  StageId,
} from './types';

export interface BossBehaviorContext {
  boss: BossState;
  bossSpec: BossSpec;
  stageId: StageId;
  cameraX: number;
  viewWidth: number;
  alivePlayers: PlayerState[];
  target: PlayerState | null;
  allocId: () => number;
  pushProjectile: (p: Projectile) => void;
  spawnShockwave: (x: number, y: number, maxRadius: number, color: string, maxAge?: number) => void;
  spawnOrbitalHazard: (x: number, width: number, color: string) => void;
  spawnFireZone: (x: number, y: number, width: number, duration?: number) => void;
  spawnGuardEnemy: (
    archetype: EnemyArchetype,
    x: number,
    y: number,
    elite?: boolean,
    dropPickup?: PickupKind
  ) => void;
  damagePlayer: (p: PlayerState, amount: number, fromProjectile: boolean) => void;
  triggerPerfectDodge: (p: PlayerState, x: number, y: number) => void;
  addShake: (amount: number) => void;
  emit: (event: GameEvent) => void;
  computeLeadAimAngle: (sx: number, sy: number, target: PlayerState, speed: number) => number;
}

/**
 * Pure 2-joint analytical inverse kinematics solver for Boss mechanical arms, legs, claws & scythes.
 */
export function solveTwoJointIK(
  ax: number,
  ay: number,
  tx: number,
  ty: number,
  l1: number,
  l2: number,
  bendSign: 1 | -1 = -1
): { elbowX: number; elbowY: number } {
  const dx = tx - ax;
  const dy = ty - ay;
  const rawDist = Math.hypot(dx, dy) || 1;
  const maxReach = Math.max(8, l1 + l2 - 2);
  const minReach = Math.abs(l1 - l2) + 2;
  const d = Math.max(minReach, Math.min(maxReach, rawDist));
  const cosAngle = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const baseAngle = Math.atan2(dy, dx);
  const jointAngle = baseAngle + bendSign * Math.acos(cosAngle);
  return {
    elbowX: ax + Math.cos(jointAngle) * l1,
    elbowY: ay + Math.sin(jointAngle) * l1,
  };
}

function updateBossAppendagesKinetic(ctx: BossBehaviorContext, dt: number): void {
  const { boss, target } = ctx;
  const prevById = new Map<string, BossAppendage>();
  for (const prev of boss.appendages ?? []) {
    prevById.set(prev.id, prev);
  }

  const nextList: BossAppendage[] = [];
  const pushApp = (
    spec: Omit<BossAppendage, 'staggerTimer' | 'elbowX' | 'elbowY'> & {
      l1?: number;
      l2?: number;
      bendSign?: 1 | -1;
    }
  ): void => {
    const prev = prevById.get(spec.id);
    const staggerTimer = Math.max(0, (prev?.staggerTimer ?? 0) - dt);
    const isStaggered = staggerTimer > 0;

    // When parried/staggered, recoil the limb visibly back toward its chassis anchor!
    const effX = isStaggered ? spec.anchorX + (spec.x - spec.anchorX) * 0.35 : spec.x;
    const effY = isStaggered ? spec.anchorY + (spec.y - spec.anchorY) * 0.35 - 14 : spec.y;
    const effPhase = isStaggered ? 'recover' : spec.phase;

    const l1 = spec.l1 ?? 110;
    const l2 = spec.l2 ?? 105;
    const ik = solveTwoJointIK(spec.anchorX, spec.anchorY, effX, effY, l1, l2, spec.bendSign ?? -1);

    nextList.push({
      id: spec.id,
      kind: spec.kind,
      x: effX,
      y: effY,
      anchorX: spec.anchorX,
      anchorY: spec.anchorY,
      elbowX: ik.elbowX,
      elbowY: ik.elbowY,
      angle: Math.atan2(effY - ik.elbowY, effX - ik.elbowX),
      radius: spec.radius,
      phase: effPhase,
      progress: spec.progress,
      parryable: spec.parryable,
      pogoable: spec.pogoable,
      staggerTimer,
      forceVx: isStaggered ? 0 : spec.forceVx,
      forceVy: isStaggered ? 0 : spec.forceVy,
      forceRadius: spec.forceRadius,
      color: spec.color,
      label: spec.label,
    });
  };

  const t = boss.animPhase;
  const phaseMult = boss.phase === 3 ? 1.32 : boss.phase === 2 ? 1.15 : 1.0;
  const dir: -1 | 1 = boss.facing ?? -1;
  const sideAnchorX = (leftOffset: number): number =>
    dir === -1 ? boss.x + leftOffset : boss.x + boss.width - leftOffset;
  const px = target ? target.x + target.width / 2 : ctx.cameraX + 320;
  const py = target ? target.y + target.height / 2 : 510;
  let thruster = 0.25;

  switch (boss.kind) {
    // 1. GORGON WALL: Heavy Hydraulic Siege Piston Fist + Braking Steam Blast
    case 'gorgon_wall': {
      const cyc = (t * 0.95 * phaseMult) % 3.6;
      const anchorX = boss.x + 12;
      const anchorY = boss.y + 392;
      let phase: BossAppendage['phase'] = 'idle';
      let ext = 52 + Math.sin(t * 3.5) * 10;
      let progress = 0;
      let fVx = 0;
      if (cyc < 0.72) {
        phase = 'telegraph';
        progress = cyc / 0.72;
        ext = 34 - progress * 12;
        thruster = 0.55 + progress * 0.35;
      } else if (cyc < 1.32) {
        phase = 'active';
        progress = (cyc - 0.72) / 0.6;
        ext = 44 + Math.sin(Math.min(1, progress * 1.4) * (Math.PI / 2)) * 310;
        fVx = -230;
        thruster = 1.0;
      } else if (cyc < 2.0) {
        phase = 'recover';
        progress = (cyc - 1.32) / 0.68;
        ext = 354 * (1 - progress) + 52 * progress;
        thruster = 0.45;
      }
      pushApp({
        id: 'gorgon_piston_fist',
        kind: 'piston_fist',
        anchorX,
        anchorY,
        x: anchorX - ext,
        y: anchorY + Math.sin(t * 5) * 4,
        angle: Math.PI,
        radius: 30,
        phase,
        progress,
        parryable: true,
        pogoable: true,
        forceVx: fVx,
        forceVy: 0,
        forceRadius: 230,
        color: '#f97316',
        label: '液压铁拳',
        l1: 185,
        l2: 185,
        bendSign: -1,
      });
      break;
    }

    // 2. SHADOW CORE: Magnetic Gantry Claw + Cyan Tractor Pull Beam
    case 'shadow_core': {
      const cyc = (t * 0.92 * phaseMult) % 3.8;
      const railX = Math.max(
        ctx.cameraX + 120,
        Math.min(ctx.cameraX + ctx.viewWidth - 120, px + Math.sin(t * 1.6) * 75)
      );
      const anchorX = railX;
      const anchorY = 128;
      let phase: BossAppendage['phase'] = 'idle';
      let dropY = 230 + Math.sin(t * 2.8) * 24;
      let progress = 0;
      let fVx = 0;
      let fVy = 0;
      const pullDir = boss.x + boss.width * 0.5 >= px ? 1 : -1;
      const targetDropY = Math.max(350, Math.min(525, py));
      if (cyc < 0.85) {
        phase = 'telegraph';
        progress = cyc / 0.85;
        dropY = 210 + progress * 48;
        fVx = pullDir * 215; // Magnetic tractor pull toward boss!
        fVy = -70;
        thruster = 0.85;
      } else if (cyc < 1.55) {
        phase = 'active';
        progress = (cyc - 0.85) / 0.7;
        dropY = 258 + Math.sin(progress * Math.PI) * (targetDropY - 258);
        fVx = pullDir * 160;
        thruster = 1.0;
      } else if (cyc < 2.2) {
        phase = 'recover';
        progress = (cyc - 1.55) / 0.65;
        dropY = 258 - progress * 28;
        thruster = 0.35;
      }
      pushApp({
        id: 'shadow_mag_claw',
        kind: 'magnetic_claw',
        anchorX,
        anchorY,
        x: anchorX - Math.sin(t * 3.2) * 26,
        y: dropY,
        angle: Math.PI / 2,
        radius: 28,
        phase,
        progress,
        parryable: true,
        pogoable: true,
        forceVx: fVx,
        forceVy: fVy,
        forceRadius: 245,
        color: '#38bdf8',
        label: '磁轨抓手',
        l1: 195,
        l2: 195,
        bendSign: 1,
      });
      break;
    }

    // 3. WATERFALL BEHEMOTH: Twin Articulated Cliff-Breaker Mechanical Claws + Hydro Push
    case 'waterfall_behemoth': {
      const cyc = (t * 1.02 * phaseMult) % 3.6;
      const whipActive = boss.actionState === 'tentacle_whip' || boss.actionState === 'hydro_roar';
      thruster = whipActive ? 0.95 : 0.4;
      for (let i = 0; i < 2; i++) {
        const localCyc = (cyc + i * 1.8) % 3.6;
        const anchorX = sideAnchorX(i === 0 ? 34 : 52);
        const anchorY = boss.y + (i === 0 ? 225 : 355);
        let phase: BossAppendage['phase'] = 'idle';
        let reach = 82 + Math.sin(t * 3.2 + i * 2) * 24;
        let tipY = anchorY + (i === 0 ? -18 : 38);
        let progress = 0;
        let fVx = 0;
        if (localCyc < 0.72) {
          phase = 'telegraph';
          progress = localCyc / 0.72;
          reach = 56;
          tipY = anchorY - 48 * progress;
        } else if (localCyc < 1.38) {
          phase = 'active';
          progress = (localCyc - 0.72) / 0.66;
          reach = 95 + Math.sin(progress * Math.PI) * 235;
          tipY = anchorY + (i === 0 ? 55 : 95) * Math.sin(progress * Math.PI);
          fVx = dir * 195;
        } else if (localCyc < 1.95) {
          phase = 'recover';
          progress = (localCyc - 1.38) / 0.57;
          reach = 110 * (1 - progress) + 75 * progress;
        }
        pushApp({
          id: i === 0 ? 'waterfall_claw_upper' : 'waterfall_claw_lower',
          kind: 'hydro_tentacle',
          anchorX,
          anchorY,
          x: anchorX + dir * reach,
          y: tipY,
          angle: dir === -1 ? Math.PI : 0,
          radius: 26,
          phase,
          progress,
          parryable: true,
          pogoable: true,
          forceVx: fVx,
          forceVy: 0,
          forceRadius: 215,
          color: '#06b6d4',
          label: '裂岩巨爪',
          l1: 170,
          l2: 170,
          bendSign: i === 0 ? -1 : 1,
        });
      }
      break;
    }

    // 4. SNOW CRAWLER TANK: Hydraulic Frost-Plow Ram + Cryo Afterburner Braking Gale
    case 'snow_crawler': {
      const isWindup = boss.actionState === 'ram_windup';
      const isCharge = boss.actionState === 'tread_charge';
      const isReverse = boss.actionState === 'ram_reverse';
      const cyc = (t * 1.0 * phaseMult) % 3.2;
      const plowPhase: BossAppendage['phase'] = isCharge
        ? 'active'
        : isWindup
          ? 'telegraph'
          : isReverse
            ? 'recover'
            : cyc < 0.7
              ? 'telegraph'
              : cyc < 1.35
                ? 'active'
                : 'idle';
      const ext =
        plowPhase === 'active'
          ? 128
          : plowPhase === 'telegraph'
            ? 56
            : 78 + Math.sin(t * 4) * 10;
      thruster = isCharge ? 1.0 : isWindup ? 0.8 : isReverse ? 0.9 : 0.45;
      const anchorX = sideAnchorX(48);

      pushApp({
        id: 'snow_frost_plow',
        kind: 'plow_thruster',
        anchorX,
        anchorY: boss.y + 178,
        x: anchorX + dir * ext,
        y: boss.y + 188,
        angle: dir === -1 ? Math.PI : 0,
        radius: 34,
        phase: plowPhase,
        progress: plowPhase === 'active' ? 1 : 0.5,
        parryable: true,
        pogoable: true,
        forceVx: isCharge ? dir * 275 : isReverse ? -dir * 185 : plowPhase === 'active' ? dir * 190 : 0,
        forceVy: 0,
        forceRadius: 265,
        color: '#38bdf8',
        label: '破冰撞角',
        l1: 82,
        l2: 82,
        bendSign: -1,
      });
      break;
    }

    // 5. TITAN WAR-MECH ARES: Dual IK Hydraulic Legs + Molten Claymore Arm Cleave
    case 'titan_mech': {
      const airborne = boss.y < boss.baseY - 4 || boss.vy < 0;
      const windup = boss.actionState === 'claymore_windup';
      const slash = boss.actionState === 'claymore_slash';
      const marching = Math.abs(boss.vx) > 25 && !airborne;
      thruster = airborne ? 1.0 : slash ? 0.92 : windup ? 0.65 : marching ? 0.5 : 0.3;

      // Left & Right articulated IK hydraulic legs (stride faster when marching!)
      const strideFreq = marching ? 8.5 : 4.2;
      const strideAmp = marching ? 38 : 20;
      for (let i = 0; i < 2; i++) {
        const hipX = boss.x + (i === 0 ? 78 : 162);
        const hipY = boss.y + 216;
        const stride = airborne
          ? (i === 0 ? -20 : 20)
          : Math.sin(t * strideFreq + i * Math.PI) * strideAmp;
        const footY = airborne
          ? hipY + 108 + (i === 0 ? -12 : 8)
          : boss.y + 334 - Math.max(0, Math.sin(t * strideFreq + i * Math.PI)) * (marching ? 28 : 16);
        pushApp({
          id: i === 0 ? 'titan_leg_l' : 'titan_leg_r',
          kind: 'mech_limb',
          anchorX: hipX,
          anchorY: hipY,
          x: hipX + stride,
          y: footY,
          angle: Math.PI / 2,
          radius: 26,
          phase: airborne && boss.vy > 180 ? 'active' : 'idle',
          progress: airborne ? 1 : 0,
          parryable: false,
          pogoable: true,
          forceVx: airborne && boss.vy > 180 ? dir * 140 : 0,
          forceVy: 0,
          forceRadius: 180,
          color: '#fbbf24',
          label: '液压战足',
          l1: 74,
          l2: 74,
          bendSign: dir === -1 ? 1 : -1,
        });
      }

      // Articulated 2-joint Molten Claymore Arm
      const cyc = (t * 0.95 * phaseMult) % 3.4;
      const armPhase: BossAppendage['phase'] = slash
        ? 'active'
        : windup
          ? 'telegraph'
          : cyc < 0.72
            ? 'telegraph'
            : cyc < 1.32
              ? 'active'
              : 'idle';
      const shoulderX = sideAnchorX(54);
      const shoulderY = boss.y + 118;
      const armX =
        armPhase === 'active'
          ? shoulderX + dir * 195
          : armPhase === 'telegraph'
            ? shoulderX + dir * 78
            : shoulderX + dir * (108 - Math.sin(t * 3) * 16);
      const armY =
        armPhase === 'active'
          ? shoulderY + 66
          : armPhase === 'telegraph'
            ? shoulderY - 86
            : shoulderY + 24 + Math.cos(t * 3) * 14;
      pushApp({
        id: 'titan_claymore_arm',
        kind: 'mech_limb',
        anchorX: shoulderX,
        anchorY: shoulderY,
        x: armX,
        y: armY,
        angle: dir === -1 ? Math.PI : 0,
        radius: 30,
        phase: armPhase,
        progress: armPhase === 'active' ? 1 : 0.5,
        parryable: true,
        pogoable: true,
        forceVx: armPhase === 'active' ? dir * 220 : 0,
        forceVy: 0,
        forceRadius: 235,
        color: '#f97316',
        label: '熔岩巨剑臂',
        l1: 112,
        l2: 112,
        bendSign: dir === -1 ? -1 : 1,
      });
      break;
    }

    // 6. ALIEN HEART: Twin Elastic Bio-Tendril Whips + Hive Suction Pulse
    case 'alien_heart': {
      const cyc = (t * 1.0 * phaseMult) % 3.4;
      thruster = boss.actionState === 'acid_deluge' ? 0.95 : 0.45;
      for (let i = 0; i < 2; i++) {
        const localCyc = (cyc + i * 1.7) % 3.4;
        const anchorX = sideAnchorX(36);
        const anchorY = boss.y + (i === 0 ? 155 : 270);
        let phase: BossAppendage['phase'] = 'idle';
        let reach = 88 + Math.sin(t * 3.8 + i * 2.2) * 26;
        let tipY = anchorY + Math.cos(t * 3.1 + i) * 32;
        let progress = 0;
        let fVx = 0;
        if (localCyc < 0.72) {
          phase = 'telegraph';
          progress = localCyc / 0.72;
          reach = 48;
          tipY = anchorY + (i === 0 ? -52 : 52) * progress;
          fVx = -dir * 185; // Organic hive suction toward boss!
        } else if (localCyc < 1.38) {
          phase = 'active';
          progress = (localCyc - 0.72) / 0.66;
          reach = 95 + Math.sin(progress * Math.PI) * 245;
          tipY = anchorY + Math.sin(progress * Math.PI * 2) * 48;
          fVx = -dir * 165;
        } else if (localCyc < 1.95) {
          phase = 'recover';
          progress = (localCyc - 1.38) / 0.57;
          reach = 95;
        }
        pushApp({
          id: i === 0 ? 'alien_whip_high' : 'alien_whip_low',
          kind: 'bio_tendril',
          anchorX,
          anchorY,
          x: anchorX + dir * reach,
          y: tipY,
          angle: dir === -1 ? Math.PI : 0,
          radius: 25,
          phase,
          progress,
          parryable: true,
          pogoable: true,
          forceVx: fVx,
          forceVy: 0,
          forceRadius: 240,
          color: '#a3e635',
          label: '生物鞭须',
          l1: 175,
          l2: 175,
          bendSign: i === 0 ? -1 : 1,
        });
      }
      break;
    }

    // 7. LEVIATHAN SUB: Extendable Bow Ram + Stern Abyssal Turbine Suction/Push Current
    case 'leviathan_sub': {
      const diving = boss.actionState === 'submerge_dive';
      const breaching = boss.actionState === 'surface_ambush';
      const cyc = (t * 0.95 * phaseMult) % 3.5;
      const bowPhase: BossAppendage['phase'] = breaching
        ? 'active'
        : diving
          ? 'telegraph'
          : cyc < 0.75
            ? 'telegraph'
            : cyc < 1.4
              ? 'active'
              : 'idle';
      thruster = breaching ? 1.0 : diving ? 0.85 : 0.55;
      const ext = bowPhase === 'active' ? 168 : bowPhase === 'telegraph' ? 68 : 96;
      const currentVx = diving ? -dir * 235 : breaching ? dir * 295 : bowPhase === 'active' ? dir * 210 : -dir * 120;
      const anchorX = sideAnchorX(28);

      pushApp({
        id: 'leviathan_bow_ram',
        kind: 'hydro_vortex',
        anchorX,
        anchorY: boss.y + 132,
        x: anchorX + dir * ext,
        y: boss.y + 132 + Math.sin(t * 4.4) * 10,
        angle: dir === -1 ? Math.PI : 0,
        radius: 30,
        phase: bowPhase,
        progress: bowPhase === 'active' ? 1 : 0.5,
        parryable: true,
        pogoable: true,
        forceVx: currentVx,
        forceVy: diving ? 80 : breaching ? -95 : 0,
        forceRadius: 290,
        color: '#0ea5e9',
        label: '涡轮撞角',
        l1: 105,
        l2: 105,
        bendSign: -1,
      });
      break;
    }

    // 8. MAGMA WYRM: Articulated Molten Tail Whip + Thermal Updraft/Downdraft Wings
    case 'magma_wyrm': {
      const diving = boss.actionState === 'dive_swoop';
      const windup = boss.actionState === 'swoop_windup';
      const cyc = (t * 1.05 * phaseMult) % 3.2;
      const segs = boss.segments;
      const tailBase = segs && segs.length >= 4 ? segs[3] : { x: boss.x + 120, y: boss.y + 120 };
      const tailPhase: BossAppendage['phase'] = diving
        ? 'active'
        : windup
          ? 'telegraph'
          : cyc < 0.7
            ? 'telegraph'
            : cyc < 1.35
              ? 'active'
              : 'idle';
      thruster = diving ? 1.0 : windup ? 0.85 : 0.6;
      const reach = tailPhase === 'active' ? 235 : tailPhase === 'telegraph' ? 75 : 128;

      pushApp({
        id: 'wyrm_molten_tail',
        kind: 'dragon_tail',
        anchorX: tailBase.x,
        anchorY: tailBase.y,
        x: tailBase.x + dir * reach,
        y: Math.min(545, tailBase.y + (tailPhase === 'active' ? 95 : Math.sin(t * 4) * 44)),
        angle: dir === -1 ? Math.PI : 0,
        radius: 28,
        phase: tailPhase,
        progress: tailPhase === 'active' ? 1 : 0.5,
        parryable: true,
        pogoable: true,
        forceVx: diving ? dir * 170 : 0,
        forceVy: diving || windup ? 190 : -225, // Thermal updraft while coiling, downdraft on swoop!
        forceRadius: 290,
        color: '#ff5500',
        label: '熔岩龙尾',
        l1: 155,
        l2: 155,
        bendSign: 1,
      });
      break;
    }

    // 9. ORBITAL DREADNOUGHT: Twin Folding Vector-Thrust Rail Wings + Anti-Grav Brake Pulse
    case 'orbital_dreadnought': {
      const casting = boss.actionState === 'orbital_cast';
      const warping = boss.actionState === 'warp_dash';
      const cyc = (t * 1.0 * phaseMult) % 3.4;
      thruster = warping ? 1.0 : casting ? 0.9 : 0.55;
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const anchorX = sideAnchorX(84);
        const anchorY = boss.y + boss.coreOffsetY + side * 72;
        const phase: BossAppendage['phase'] = warping
          ? 'active'
          : casting
            ? 'telegraph'
            : cyc < 0.72
              ? 'telegraph'
              : cyc < 1.35
                ? 'active'
                : 'idle';
        const forward = phase === 'active' ? 225 : phase === 'telegraph' ? 68 : 112;
        const spreadY = phase === 'active' ? side * 38 : side * 102;
        pushApp({
          id: i === 0 ? 'orbital_wing_upper' : 'orbital_wing_lower',
          kind: 'wing_thruster',
          anchorX,
          anchorY,
          x: anchorX + dir * forward,
          y: anchorY + spreadY + Math.sin(t * 4.5 + i) * 14,
          angle: dir === -1 ? Math.PI : 0,
          radius: 26,
          phase,
          progress: phase === 'active' ? 1 : 0.5,
          parryable: true,
          pogoable: true,
          forceVx: phase === 'active' ? dir * 245 : 0,
          forceVy: phase === 'active' ? -115 : 0,
          forceRadius: 265,
          color: '#818cf8',
          label: '矢量刃翼',
          l1: 145,
          l2: 145,
          bendSign: side === -1 ? -1 : 1,
        });
      }
      break;
    }

    // 10. EMPEROR RED FALCON: Twin Articulated Seraphic Scythe Arms (X-Pincer Cross-Slash) + Void Pull
    case 'red_falcon_emperor': {
      const windup = boss.actionState === 'scythe_windup';
      const slashing = boss.actionState === 'scythe_slash';
      const nova = boss.actionState === 'supernova_spiral';
      const cyc = (t * 1.08 * phaseMult) % 3.2;
      thruster = slashing || nova ? 1.0 : windup ? 0.85 : 0.6;
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const anchorX = sideAnchorX(boss.coreOffsetX - 18);
        const anchorY = boss.y + boss.coreOffsetY + side * 66;
        const phase: BossAppendage['phase'] = slashing
          ? 'active'
          : windup
            ? 'telegraph'
            : cyc < 0.72
              ? 'telegraph'
              : cyc < 1.35
                ? 'active'
                : 'idle';
        const forward = phase === 'active' ? 248 : phase === 'telegraph' ? 74 : 118;
        const tipOffsetY = phase === 'active' ? -side * 22 : phase === 'telegraph' ? side * 96 : side * 52;
        pushApp({
          id: i === 0 ? 'falcon_scythe_upper' : 'falcon_scythe_lower',
          kind: 'scythe_arm',
          anchorX,
          anchorY,
          x: anchorX + dir * forward,
          y: anchorY + tipOffsetY,
          angle: dir === -1 ? Math.PI : 0,
          radius: 28,
          phase,
          progress: phase === 'active' ? 1 : 0.5,
          parryable: true,
          pogoable: true,
          forceVx: nova || phase === 'telegraph' ? -dir * 195 : phase === 'active' ? dir * 160 : 0,
          forceVy: 0,
          forceRadius: 270,
          color: '#f43f5e',
          label: '炽天使死神镰',
          l1: 158,
          l2: 158,
          bendSign: side === -1 ? -1 : 1,
        });
      }
      break;
    }
  }

  boss.appendages = nextList;
  boss.thrusterIntensity = thruster;

  // Resolve Boss Appendage -> Player physical forces (wind/current/tractor/thermal) & active limb strikes
  for (const app of nextList) {
    if ((app.staggerTimer ?? 0) > 0) continue;

    // 1. Environmental Propulsion / Braking Wind / Tractor Pull / Thermal Updraft
    const fRadius = app.forceRadius ?? 220;
    const fVx = app.forceVx ?? 0;
    const fVy = app.forceVy ?? 0;
    if (fVx !== 0 || fVy !== 0) {
      for (const p of ctx.alivePlayers) {
        const pCx = p.x + p.width / 2;
        const pCy = p.y + p.height / 2;
        const dist = Math.hypot(pCx - app.x, pCy - app.y);
        if (dist <= fRadius) {
          const falloff = Math.max(0.32, 1 - dist / (fRadius * 1.15));
          const dodgeDamp = p.dodgeTimer > 0 ? 0.25 : 1.0;
          p.vx += fVx * falloff * dodgeDamp * dt * 2.2;
          if (fVy !== 0) {
            p.vy += fVy * falloff * dodgeDamp * dt * 2.2;
          }
          // Keep player comfortably inside active Boss arena bounds
          const minArenaX = ctx.cameraX + 24;
          const maxArenaX =
            boss.kind === 'gorgon_wall'
              ? Math.max(minArenaX + 80, boss.x - p.width - 18)
              : ctx.cameraX + ctx.viewWidth - p.width - 18;
          p.x = Math.max(minArenaX, Math.min(maxArenaX, p.x));
        }
      }
    }

    // 2. Active Articulated Limb Strike Collision vs Player
    if (app.phase === 'active') {
      const knockVx = dir * 340;
      hitPlayersNearCircle(ctx, app.x, app.y, app.radius + 14, false, knockVx, -230);
    }
  }
}

export function getPhase3GuardArchetype(kind: BossState['kind']): EnemyArchetype {
  switch (kind) {
    case 'gorgon_wall':
      return 'jungle_stalker';
    case 'shadow_core':
      return 'cyber_spider';
    case 'waterfall_behemoth':
      return 'hydro_serpent';
    case 'snow_crawler':
      return 'frost_yeti';
    case 'titan_mech':
      return 'pyro_juggernaut';
    case 'alien_heart':
      return 'xeno_spitter';
    case 'leviathan_sub':
      return 'abyss_diver';
    case 'magma_wyrm':
      return 'magma_golem';
    case 'orbital_dreadnought':
      return 'orbital_valkyrie';
    case 'red_falcon_emperor':
      return 'void_archon';
  }
}

function hitPlayersNearCircle(
  ctx: BossBehaviorContext,
  cx: number,
  cy: number,
  radius: number,
  requireGrounded = false,
  knockVx = -320,
  knockVy = -220
): void {
  for (const p of ctx.alivePlayers) {
    if (requireGrounded && !p.grounded) continue;
    const px = p.x + p.width / 2;
    const py = p.y + p.height / 2;
    if (Math.hypot(px - cx, py - cy) < radius) {
      if (p.dodgeTimer > 0) {
        ctx.triggerPerfectDodge(p, px, py);
        continue;
      }
      if (p.invulnTimer > 0 || p.barrierTimer > 0) continue;
      ctx.damagePlayer(p, 1, false);
      p.vx = knockVx;
      p.vy = knockVy;
    }
  }
}

function updateWyrmSegments(boss: BossState): void {
  const headX = boss.x + boss.coreOffsetX;
  const headY = boss.y + boss.coreOffsetY;
  if (!boss.segments || boss.segments.length !== 7) {
    boss.segments = Array.from({ length: 7 }, (_, i) => ({
      x: headX + i * 38,
      y: headY + Math.sin(i * 0.8) * 18,
    }));
    return;
  }
  boss.segments[0].x = headX;
  boss.segments[0].y = headY;
  const segLen = 36;
  for (let i = 1; i < boss.segments.length; i++) {
    const prev = boss.segments[i - 1];
    const cur = boss.segments[i];
    const waveY = Math.sin(boss.animPhase * 6.5 - i * 0.85) * 4.2;
    const dx = cur.x - prev.x;
    const dy = cur.y + waveY * 0.25 - prev.y;
    const dist = Math.hypot(dx, dy) || 1;
    cur.x = prev.x + (dx / dist) * segLen;
    cur.y = prev.y + (dy / dist) * segLen;
  }
}

/**
 * Steps each Boss's unique Movement, Action State Machine, and Signature Attacks.
 * Called every tick by GameSimulation.updateBoss().
 */
export function stepBossUniqueBehavior(ctx: BossBehaviorContext, dt: number): void {
  const { boss, target } = ctx;
  const speedScale = boss.phase === 3 ? 1.48 : boss.phase === 2 ? 1.22 : 1.0;
  const prevX = boss.x;
  const prevY = boss.y;

  // Active Boss Arena horizontal roaming bounds (allows true cross-map pressure!)
  const arenaLeft = ctx.cameraX + 42;
  const arenaRight = Math.max(arenaLeft + 260, Math.min(boss.baseX + 18, ctx.cameraX + ctx.viewWidth - boss.width - 14));
  const arenaMidX = (arenaLeft + arenaRight) * 0.5;
  const playerCx = target ? target.x + target.width * 0.5 : arenaLeft + 220;
  const playerCy = target ? target.y + target.height * 0.5 : 510;
  const bossCx = boss.x + boss.width * 0.5;

  // Dynamic facing toward player for roaming Bosses (Gorgon Wall stays fortified facing left)
  if (boss.kind === 'gorgon_wall') {
    boss.facing = -1;
  } else if (
    boss.actionState !== 'tread_charge' &&
    boss.actionState !== 'dive_swoop' &&
    boss.actionState !== 'claymore_slash'
  ) {
    if (playerCx > bossCx + 42) boss.facing = 1;
    else if (playerCx < bossCx - 42) boss.facing = -1;
    else if (!boss.facing) boss.facing = -1;
  }
  const dir: -1 | 1 = boss.facing ?? -1;

  // Smooth decay for recoil, teleport afterimage & kinetic motion trail
  boss.recoil = Math.max(0, boss.recoil - dt * 3.8);
  if (boss.afterimageAlpha && boss.afterimageAlpha > 0) {
    boss.afterimageAlpha = Math.max(0, boss.afterimageAlpha - dt * 1.9);
  }
  if (boss.dashTrail && boss.dashTrail.length > 0) {
    boss.dashTrail = boss.dashTrail
      .map((tr) => ({ ...tr, alpha: tr.alpha - dt * 3.1 }))
      .filter((tr) => tr.alpha > 0.04);
  }

  const coreX = boss.x + boss.coreOffsetX;
  const coreY = boss.y + boss.coreOffsetY;

  switch (boss.kind) {
    // ------------------------------------------------------------------
    // STAGE 1: GORGON DEFENSE WALL MK-II — Motorized Siege Rail Advance + Artillery
    // ------------------------------------------------------------------
    case 'gorgon_wall': {
      boss.moveTimer += dt * 0.95 * speedScale;
      boss.actionCooldown -= dt;
      // Heavy fortress rolls aggressively forward along steel siege rails to compress arena space!
      const siegeLimitLeft = Math.max(ctx.cameraX + 460, boss.baseX - (boss.phase === 3 ? 280 : 230));
      if (boss.actionState === 'gate_open') {
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 2.8);
        // Grind forward toward the player while opening siege gate!
        boss.x += (siegeLimitLeft - boss.x) * Math.min(1, dt * 2.4 * speedScale);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.recoil = 1;
          ctx.addShake(0.36);
          ctx.spawnShockwave(coreX, coreY, 95, '#ea580c', 0.28);
          const count = boss.phase === 3 ? 4 : boss.phase === 2 ? 3 : 2;
          for (let i = 0; i < count; i++) {
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: i === 0 ? 'enemy_flame' : 'enemy_mortar',
              level: boss.phase,
              x: coreX - 24,
              y: coreY - 12 + i * 8,
              vx: -250 - i * 115,
              vy: -310 - i * 55,
              radius: 11,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 3.2,
              baseX: coreX,
              baseY: coreY,
              angle: Math.PI,
              hitIds: [],
              parryable: true,
              leavesFireZone: true,
            });
          }
          boss.actionState = 'gate_slam';
          boss.actionTimer = 0.65;
        }
      } else if (boss.actionState === 'gate_slam') {
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 3.6);
        // Braking recoil back along the siege rail
        boss.x += (boss.baseX - 45 - boss.x) * Math.min(1, dt * 1.9);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.1 : 2.9;
        }
      } else {
        boss.gateOpen = Math.max(0.25, boss.gateOpen - dt * 1.4);
        // Continuous ominous armored siege rail oscillation across 210px!
        const patrolX = boss.baseX - 115 + Math.sin(boss.moveTimer) * 105;
        boss.x += (Math.max(siegeLimitLeft, patrolX) - boss.x) * Math.min(1, dt * 2.6);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'gate_open';
          boss.actionTimer = 0.72;
          ctx.spawnShockwave(coreX, coreY, 76, '#fbbf24', 0.26);
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 2: SHADOW CORE MAINFRAME — Full-Arena Mag-Rail Cruise + Cross-Map Sweeps
    // ------------------------------------------------------------------
    case 'shadow_core': {
      boss.moveTimer += dt * 1.45 * speedScale;
      boss.actionCooldown -= dt;

      // 3 Hexagonal Relay Nodes physically orbit around the central cyber iris!
      const orbitR = boss.phase === 3 ? 132 : 114;
      boss.turrets.forEach((t, idx) => {
        const ang = boss.animPhase * (1.35 * speedScale) + (idx * Math.PI * 2) / 3;
        t.offsetX = boss.coreOffsetX + Math.cos(ang) * orbitR * 0.78;
        t.offsetY = boss.coreOffsetY + Math.sin(ang) * orbitR;
      });

      if (boss.actionState === 'mag_sweep') {
        // High-speed Mag-Rail cross-arena dash sweeping toward target flank!
        const destX = boss.actionTargetX ?? arenaLeft + 60;
        const destY = Math.max(105, Math.min(265, playerCy - 140));
        boss.x += (destX - boss.x) * Math.min(1, dt * 5.2 * speedScale);
        boss.y += (destY - boss.y) * Math.min(1, dt * 4.5);
        hitPlayersNearCircle(ctx, boss.x + boss.coreOffsetX, boss.y + boss.coreOffsetY, 66, false, dir * 360, -240);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0 || Math.abs(boss.x - destX) < 26) {
          boss.actionState = 'minefield_drop';
          boss.actionTimer = 0.5;
          ctx.spawnShockwave(boss.x + boss.coreOffsetX, boss.y + boss.coreOffsetY, 115, '#38bdf8', 0.3);
        }
      } else if (boss.actionState === 'minefield_drop') {
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 3.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          const mines = boss.phase === 3 ? 3 : 2;
          for (let m = 0; m < mines; m++) {
            const mx = coreX + dir * (165 + m * 155) + Math.sin(boss.animPhase + m) * 40;
            const my = 315 + ((m * 115 + Math.round(boss.animPhase * 40)) % 180);
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'enemy_mine',
              level: boss.phase,
              x: coreX + dir * 28,
              y: coreY,
              vx: (mx - coreX) * 1.25,
              vy: (my - coreY) * 1.25,
              radius: 12,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 5.5,
              baseX: coreX,
              baseY: coreY,
              angle: dir === -1 ? Math.PI : 0,
              hitIds: [],
              parryable: true,
            });
          }
          ctx.spawnShockwave(coreX, coreY, 105, '#38bdf8', 0.3);
          boss.recoil = 0.8;
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.4 : 3.2;
        }
      } else {
        // Actively cruises across full arena X & Y rails to shadow the player!
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 2.5);
        const orbitX = arenaMidX + Math.sin(boss.moveTimer * 0.72) * (arenaRight - arenaLeft) * 0.44;
        const desiredY = boss.baseY - 38 + Math.sin(boss.moveTimer * 1.2) * 76;
        boss.x += (orbitX - boss.x) * Math.min(1, dt * 3.0);
        boss.y += (desiredY - boss.y) * Math.min(1, dt * 3.2);
        if (boss.actionCooldown <= 0) {
          // Cross to opposite side of arena from current position!
          boss.actionTargetX = boss.x > arenaMidX ? arenaLeft + 45 : arenaRight - 30;
          boss.actionState = 'mag_sweep';
          boss.actionTimer = 0.95;
          ctx.spawnShockwave(coreX, coreY, 85, '#38bdf8', 0.25);
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 3: WATERFALL BEHEMOTH — Amphibious Hydro-Surge Pursuit + Claw Blitz
    // ------------------------------------------------------------------
    case 'waterfall_behemoth': {
      const whipMult = boss.actionState === 'tentacle_whip' ? 2.6 : 1.0;
      boss.moveTimer += dt * 1.35 * speedScale;
      boss.turrets.forEach((t, idx) => {
        const baseYOff = idx === 0 ? 245 : 365;
        t.offsetY = baseYOff + Math.sin(boss.animPhase * 2.6 * whipMult + idx * 1.9) * (38 * whipMult * 0.72);
        t.offsetX =
          (idx === 0 ? 12 : 48) +
          Math.cos(boss.animPhase * 2.1 * whipMult + idx) * (boss.actionState === 'tentacle_whip' ? 68 : 22);
      });

      boss.actionCooldown -= dt;
      if (boss.actionState === 'hydro_roar') {
        // Surge far forward across the arena toward the player on hydro jets!
        const surgeX = Math.max(arenaLeft + 110, Math.min(arenaRight - 140, playerCx + 115));
        boss.x += (surgeX - boss.x) * Math.min(1, dt * 5.8 * speedScale);
        boss.y += (boss.baseY - 22 - boss.y) * Math.min(1, dt * 4.5);
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 4.5);
        hitPlayersNearCircle(ctx, boss.x + 65, boss.y + 195, 76, false, dir * 370, -240);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          const baseAng = target
            ? ctx.computeLeadAimAngle(coreX, coreY, target, 490)
            : dir === -1 ? Math.PI : 0;
          const fan = boss.phase === 3 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];
          for (const off of fan) {
            const a = baseAng + off;
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'enemy_water',
              level: boss.phase,
              x: coreX + dir * 28,
              y: coreY + 4,
              vx: Math.cos(a) * 495,
              vy: Math.sin(a) * 495,
              radius: 10.5,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 2.6,
              baseX: coreX,
              baseY: coreY,
              angle: a,
              hitIds: [],
              parryable: true,
            });
          }
          ctx.addShake(0.42);
          ctx.spawnShockwave(coreX + dir * 24, coreY, 138, '#06b6d4', 0.3);
          boss.recoil = 1;
          boss.actionState = 'tentacle_whip';
          boss.actionTimer = 1.25;
        }
      } else if (boss.actionState === 'tentacle_whip') {
        // Keep pressuring mid-arena while whipping twin claws before pulling back!
        const holdX = Math.max(arenaLeft + 180, boss.baseX - 240);
        boss.x += (holdX - boss.x) * Math.min(1, dt * 3.0);
        boss.y += (boss.baseY + Math.sin(boss.animPhase * 5) * 18 - boss.y) * Math.min(1, dt * 4);
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 2.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.0 : 2.8;
        }
      } else {
        // Actively prowl in and out of the waterfall across 320px!
        const patrolX = Math.max(arenaLeft + 160, boss.baseX - 180 + Math.sin(boss.moveTimer * 0.85) * 165);
        boss.x += (patrolX - boss.x) * Math.min(1, dt * 3.4);
        boss.y += (boss.baseY + Math.cos(boss.moveTimer) * 26 - boss.y) * Math.min(1, dt * 3.4);
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 2);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'hydro_roar';
          boss.actionTimer = 0.68;
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 4: SNOW CRAWLER TANK — Full Cross-Arena Bidirectional Blitz Charges!
    // ------------------------------------------------------------------
    case 'snow_crawler': {
      boss.actionCooldown -= dt;
      if (boss.actionState === 'ram_windup') {
        boss.vx = 0;
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 4);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          // Lock charge direction toward player (can charge LEFT or RIGHT across full map!)
          const chargeDir: -1 | 1 = playerCx >= bossCx ? 1 : -1;
          boss.facing = chargeDir;
          boss.actionState = 'tread_charge';
          boss.actionTimer = 1.25;
          boss.vx = chargeDir * (boss.phase === 3 ? 620 : 510);
          ctx.addShake(0.42);
          ctx.spawnShockwave(boss.x + (chargeDir === -1 ? 24 : boss.width - 24), boss.y + 185, 118, '#38bdf8', 0.28);
        }
      } else if (boss.actionState === 'tread_charge') {
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
        boss.actionTimer -= dt;
        const plowX = (boss.facing ?? -1) === -1 ? boss.x + 18 : boss.x + boss.width - 18;
        hitPlayersNearCircle(ctx, plowX, boss.y + 180, 78, false, (boss.facing ?? -1) * 480, -290);
        const hitWall = (boss.vx < 0 && boss.x <= arenaLeft + 8) || (boss.vx > 0 && boss.x >= arenaRight - 8);
        if (boss.actionTimer <= 0 || hitWall) {
          const cDir = boss.facing ?? -1;
          boss.vx = 0;
          ctx.addShake(0.45);
          ctx.spawnShockwave(plowX, boss.y + 185, 140, '#bae6fd', 0.32);
          for (const off of [-0.3, -0.1, 0.1, 0.3]) {
            const a = (cDir === -1 ? Math.PI : 0) + off;
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'enemy_cryo',
              level: boss.phase,
              x: plowX,
              y: boss.y + 130,
              vx: Math.cos(a) * 400,
              vy: Math.sin(a) * 400 - 70,
              radius: 10,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 2.5,
              baseX: boss.x,
              baseY: boss.y,
              angle: a,
              hitIds: [],
              parryable: true,
              leavesCryoZone: true,
            });
          }
          boss.actionState = 'ram_reverse';
          boss.actionTimer = 0.85;
        }
      } else if (boss.actionState === 'ram_reverse') {
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 3);
        // Brake & reposition slightly away from corner so next charge has full runway
        const driftBack = boss.x < arenaMidX ? arenaLeft + 120 : arenaRight - 90;
        boss.vx = (driftBack - boss.x) * 2.4;
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.4 : 3.3;
        }
      } else {
        // Relentlessly stalks player across the full snowfield!
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 2.5);
        boss.moveTimer += dt * (boss.phase === 3 ? 1.65 : boss.phase === 2 ? 1.35 : 1.05);
        const stalkX = Math.max(
          arenaLeft + 24,
          Math.min(arenaRight - 10, playerCx - dir * 210 + Math.sin(boss.moveTimer) * 145)
        );
        boss.vx = Math.max(-290, Math.min(290, (stalkX - boss.x) * 2.6));
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'ram_windup';
          boss.actionTimer = 0.65;
          ctx.spawnShockwave(boss.x + boss.width * 0.5, boss.y + 185, 95, '#38bdf8', 0.32);
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 5: TITAN WAR-MECH ARES — Relentless March + Targeted Leap Slams + Lunge Cleave!
    // ------------------------------------------------------------------
    case 'titan_mech': {
      boss.moveTimer -= dt;
      boss.actionCooldown -= dt;

      // Active airborne leap-slam trajectory (keeps compatibility with existing jump test!)
      if (boss.y < boss.baseY || boss.vy < 0) {
        boss.actionState = 'jet_leap_slam';
        boss.vy += 1280 * dt;
        boss.y += boss.vy * dt;
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
        if (boss.y >= boss.baseY) {
          boss.y = boss.baseY;
          boss.vy = 0;
          boss.vx = 0;
          boss.actionState = 'idle';
          ctx.addShake(0.62);
          ctx.spawnShockwave(boss.x + boss.width / 2, boss.y + boss.height - 8, 280, '#f97316', 0.36);
          ctx.spawnFireZone(boss.x - 95, boss.y + boss.height - 6, 165, 3.6);
          ctx.spawnFireZone(boss.x + boss.width - 55, boss.y + boss.height - 6, 145, 3.6);
          hitPlayersNearCircle(ctx, boss.x + boss.width / 2, boss.y + boss.height - 8, 255, true, dir * 390, -250);
        }
      } else if (boss.actionState === 'claymore_windup') {
        boss.vx = 0;
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 3.8);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          // Explosive Jet-Dash Molten Claymore Lunge across the arena!
          const slashDir: -1 | 1 = playerCx >= bossCx ? 1 : -1;
          boss.facing = slashDir;
          boss.actionState = 'claymore_slash';
          boss.actionTimer = 0.52;
          boss.vx = slashDir * (boss.phase === 3 ? 520 : 420);
          boss.recoil = 1;
          ctx.addShake(0.48);
          const muzzleX = slashDir === -1 ? boss.x - 14 : boss.x + boss.width + 14;
          ctx.spawnShockwave(muzzleX, boss.y + 155, 148, '#fbbf24', 0.28);
          const waves = boss.phase === 3 ? [-0.14, 0, 0.14] : [0];
          for (const wOff of waves) {
            const ang = (slashDir === -1 ? Math.PI : 0) + wOff;
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'boss_slash',
              level: boss.phase,
              x: muzzleX,
              y: boss.y + 165,
              vx: Math.cos(ang) * 535,
              vy: Math.sin(ang) * 535,
              radius: 26,
              damage: 1,
              pierce: 4,
              age: 0,
              maxAge: 2.2,
              baseX: boss.x,
              baseY: boss.y + 165,
              angle: ang,
              hitIds: [],
              parryable: true,
              leavesFireZone: true,
              customColor: boss.phase === 3 ? '#c084fc' : '#f97316',
            });
          }
        }
      } else if (boss.actionState === 'claymore_slash') {
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
        boss.vx *= Math.max(0, 1 - dt * 2.8);
        hitPlayersNearCircle(ctx, boss.x + boss.width * 0.5 + (boss.facing ?? -1) * 75, boss.y + 185, 76, false, (boss.facing ?? -1) * 420, -250);
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 4.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.vx = 0;
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.1 : 2.9;
        }
      } else if (boss.moveTimer <= 0) {
        // Targeted Jet-Boot Leap Slam straight toward the player's current position!
        boss.moveTimer = boss.phase === 3 ? 2.6 : 3.6;
        boss.vy = -560;
        const desiredX = Math.max(arenaLeft + 10, Math.min(arenaRight - 10, playerCx - boss.width * 0.5));
        boss.vx = Math.max(-520, Math.min(520, (desiredX - boss.x) * 1.35));
        boss.actionState = 'jet_leap_slam';
        ctx.spawnShockwave(boss.x + boss.width / 2, boss.y + boss.height - 6, 110, '#fbbf24', 0.26);
      } else if (boss.actionCooldown <= 0) {
        boss.actionState = 'claymore_windup';
        boss.actionTimer = 0.58;
      } else {
        // Relentless armored mech stride closing distance to player!
        const distToPlayer = playerCx - bossCx;
        const chaseSpeed = boss.phase === 3 ? 225 : boss.phase === 2 ? 190 : 160;
        if (Math.abs(distToPlayer) > 175) {
          boss.vx = Math.sign(distToPlayer) * chaseSpeed;
        } else {
          boss.vx *= Math.max(0, 1 - dt * 6);
        }
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 6: RED FALCON ALIEN HEART — Free-Roaming Predatory Hive Hover & Swoop!
    // ------------------------------------------------------------------
    case 'alien_heart': {
      boss.moveTimer += dt * 1.15 * speedScale;
      boss.actionCooldown -= dt;

      boss.turrets.forEach((t, idx) => {
        const baseOff = ctx.bossSpec.turrets[idx];
        if (baseOff) {
          const amp = boss.actionState === 'acid_deluge' ? 1.8 : 1.0;
          t.offsetX = baseOff.offsetX + Math.sin(boss.animPhase * 2.8 * amp + idx * 1.6) * (20 * amp);
          t.offsetY = baseOff.offsetY + Math.cos(boss.animPhase * 2.3 * amp + idx * 1.3) * (24 * amp);
        }
      });

      if (boss.actionState === 'acid_deluge') {
        // Swoop aggressively above the player to rain acid across the chamber!
        const swoopX = Math.max(arenaLeft + 40, Math.min(arenaRight - 20, playerCx - boss.width * 0.5 + dir * 85));
        const swoopY = Math.max(105, boss.baseY - 75);
        boss.x += (swoopX - boss.x) * Math.min(1, dt * 4.2 * speedScale);
        boss.y += (swoopY - boss.y) * Math.min(1, dt * 4.2);
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 3.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          const drops = boss.phase === 3 ? 6 : 4;
          for (let d = 0; d < drops; d++) {
            const spreadVx = (d - (drops - 1) * 0.5) * 145 + dir * 90;
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'enemy_acid',
              level: boss.phase,
              x: coreX,
              y: coreY - 20,
              vx: spreadVx,
              vy: -340 - (d % 2) * 85,
              radius: 10,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 2.8,
              baseX: coreX,
              baseY: coreY,
              angle: Math.PI / 2,
              hitIds: [],
              parryable: true,
            });
          }
          ctx.spawnShockwave(coreX, coreY, 145, '#a3e635', 0.32);
          boss.recoil = 0.9;
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.4 : 3.2;
        }
      } else {
        // Wide predatory orbital roaming across the ENTIRE hive chamber!
        const roamX = arenaMidX + Math.cos(boss.moveTimer * 0.8) * (arenaRight - arenaLeft) * 0.44;
        const roamY = boss.baseY - 30 + Math.sin(boss.moveTimer * 1.4) * 78;
        boss.x += (roamX - boss.x) * Math.min(1, dt * 3.2);
        boss.y += (roamY - boss.y) * Math.min(1, dt * 3.2);
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 2.4);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'acid_deluge';
          boss.actionTimer = 0.7;
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 7: LEVIATHAN DREADNOUGHT SUB — Full-Arena Wolfpack Ambush + Breach Rush!
    // ------------------------------------------------------------------
    case 'leviathan_sub': {
      boss.actionCooldown -= dt;
      if (boss.actionState === 'submerge_dive') {
        boss.y += (boss.baseY + 215 - boss.y) * Math.min(1, dt * 4.4);
        boss.gateOpen = Math.max(0, boss.gateOpen - dt * 3);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          // Track beneath the player's current X and ambush-breach near their flank!
          const flankX = Math.max(
            arenaLeft + 20,
            Math.min(arenaRight - 10, playerCx + (playerCx < arenaMidX ? 120 : -boss.width - 120))
          );
          boss.actionTargetX = flankX;
          boss.x = flankX;
          boss.facing = playerCx >= boss.x + boss.width * 0.5 ? 1 : -1;
          boss.actionState = 'surface_ambush';
          boss.actionTimer = 0.85;
          ctx.addShake(0.5);
          ctx.spawnShockwave(boss.x + boss.width / 2, boss.baseY + 210, 225, '#0ea5e9', 0.36);
        }
      } else if (boss.actionState === 'surface_ambush') {
        boss.y += (boss.baseY - 30 - boss.y) * Math.min(1, dt * 6.8);
        // Lunge horizontally toward player on breach!
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + dir * 210 * dt));
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 4);
        hitPlayersNearCircle(ctx, boss.x + boss.width * 0.5, boss.y + 135, 86, false, dir * 360, -260);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          const torps = boss.phase === 3 ? 3 : 2;
          for (let i = 0; i < torps; i++) {
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'boss_homing',
              level: boss.phase,
              x: coreX + dir * 20,
              y: coreY - 22 + i * 28,
              vx: dir * (290 + i * 40),
              vy: (i - 1) * 85,
              radius: 11,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 3.8,
              baseX: coreX,
              baseY: coreY,
              angle: dir === -1 ? Math.PI : 0,
              hitIds: [],
              parryable: true,
              customColor: '#0ea5e9',
            });
          }
          for (let m = 0; m < 2; m++) {
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'enemy_mine',
              level: boss.phase,
              x: coreX + dir * (95 + m * 175),
              y: boss.baseY + 170,
              vx: dir * 45,
              vy: -135 - m * 25,
              radius: 12,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 4.8,
              baseX: coreX,
              baseY: boss.baseY + 170,
              angle: -Math.PI / 2,
              hitIds: [],
              parryable: true,
            });
          }
          boss.recoil = 0.95;
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.6 : 3.5;
        }
      } else {
        // Actively cruises horizontally across the entire abyssal bay!
        boss.moveTimer += dt * 1.45 * speedScale;
        const cruiseX = arenaMidX + Math.sin(boss.moveTimer * 0.72) * (arenaRight - arenaLeft) * 0.44;
        boss.x += (cruiseX - boss.x) * Math.min(1, dt * 2.8);
        boss.y = boss.baseY + Math.sin(boss.moveTimer * 1.3) * 34;
        boss.gateOpen = Math.max(0.2, boss.gateOpen - dt * 1.8);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'submerge_dive';
          boss.actionTimer = 0.95;
          ctx.spawnShockwave(boss.x + boss.width / 2, boss.y + boss.height - 20, 155, '#38bdf8', 0.3);
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 8: INFERNO MAGMA WYRM — Full-Sky Figure-8 Hunt + Cross-Arena Dive Swoop!
    // ------------------------------------------------------------------
    case 'magma_wyrm': {
      boss.actionCooldown -= dt;
      if (boss.actionState === 'swoop_windup') {
        // Climb to whichever side is opposite the player before diving all the way across!
        const launchX = boss.x > arenaMidX ? arenaRight - 10 : arenaLeft + 10;
        boss.x += (launchX - boss.x) * Math.min(1, dt * 4.8);
        boss.y += (105 - boss.y) * Math.min(1, dt * 4.8);
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 4.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.actionTargetX = launchX > arenaMidX ? arenaLeft + 25 : arenaRight - 25;
          boss.facing = (boss.actionTargetX ?? arenaLeft) > boss.x ? 1 : -1;
          boss.actionState = 'dive_swoop';
          boss.actionTimer = 1.3;
          ctx.addShake(0.48);
          ctx.spawnShockwave(coreX, coreY, 155, '#ff5500', 0.34);
        }
      } else if (boss.actionState === 'dive_swoop') {
        const progress = 1 - Math.max(0, boss.actionTimer / 1.3);
        const targetEndX = boss.actionTargetX ?? arenaLeft + 25;
        const startX = targetEndX < arenaMidX ? arenaRight - 10 : arenaLeft + 10;
        const sweepX = startX + (targetEndX - startX) * progress;
        const sweepY = 115 + Math.sin(progress * Math.PI) * 320;
        boss.x += (sweepX - boss.x) * Math.min(1, dt * 10.5);
        boss.y += (sweepY - boss.y) * Math.min(1, dt * 10.5);
        boss.actionTimer -= dt;
        hitPlayersNearCircle(ctx, coreX, coreY, 68, false, (boss.facing ?? -1) * 380, -260);

        if (Math.random() < dt * (boss.phase === 3 ? 9.5 : 6.5)) {
          ctx.pushProjectile({
            id: ctx.allocId(),
            owner: 'enemy',
            weapon: 'enemy_flame',
            level: boss.phase,
            x: coreX + (boss.facing ?? -1) * 18,
            y: coreY + 12,
            vx: (boss.facing ?? -1) * (240 + Math.random() * 140),
            vy: 145 + Math.random() * 120,
            radius: 11,
            damage: 1,
            pierce: 1,
            age: 0,
            maxAge: 2.2,
            baseX: coreX,
            baseY: coreY,
            angle: Math.PI * 0.75,
            hitIds: [],
            parryable: true,
            leavesFireZone: true,
          });
        }
        if (boss.actionTimer <= 0) {
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.4 : 3.2;
        }
      } else {
        // Huge figure-8 aerial dragon flight spanning the entire caldera sky!
        boss.gateOpen = Math.max(0.15, boss.gateOpen - dt * 2.2);
        boss.moveTimer += dt * 1.45 * speedScale;
        const desiredX = arenaMidX + Math.cos(boss.moveTimer * 0.85) * (arenaRight - arenaLeft) * 0.45;
        const desiredY = boss.baseY - 45 + Math.sin(boss.moveTimer * 1.7) * 102;
        boss.x += (desiredX - boss.x) * Math.min(1, dt * 4.5);
        boss.y += (desiredY - boss.y) * Math.min(1, dt * 4.5);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'swoop_windup';
          boss.actionTimer = 0.65;
        }
      }
      updateWyrmSegments(boss);
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 9: AEGIS ORBITAL DREADNOUGHT — Full-Arena Strafe + Opposite-Flank Quantum Warp!
    // ------------------------------------------------------------------
    case 'orbital_dreadnought': {
      boss.actionCooldown -= dt;
      if (boss.actionState === 'orbital_cast') {
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 4.2);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          const strikeCount = boss.phase === 3 ? 4 : 3;
          const basePx = playerCx;
          for (let s = 0; s < strikeCount; s++) {
            const sx = Math.max(
              ctx.cameraX + 70,
              Math.min(ctx.cameraX + ctx.viewWidth - 70, basePx + (s - (strikeCount - 1) / 2) * 185)
            );
            ctx.spawnOrbitalHazard(sx, 64, '#6366f1');
          }
          ctx.addShake(0.45);
          boss.recoil = 0.9;
          boss.actionState = 'warp_dash';
          boss.actionTimer = 0.42;
        }
      } else if (boss.actionState === 'warp_dash') {
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.afterimageX = boss.x;
          boss.afterimageY = boss.y;
          boss.afterimageAlpha = 0.9;
          // Quantum-blink to the OPPOSITE side of the arena to flank the player!
          const warpX = boss.x > arenaMidX ? arenaLeft + 48 : arenaRight - 20;
          const altToggle = boss.y > boss.baseY - 20 ? -95 : 46;
          boss.x = warpX;
          boss.y = boss.baseY + altToggle;
          boss.facing = playerCx >= boss.x + boss.width * 0.5 ? 1 : -1;
          ctx.spawnShockwave(boss.x + boss.coreOffsetX, boss.y + boss.coreOffsetY, 145, '#818cf8', 0.32);
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.2 : 3.0;
        }
      } else {
        // High-speed continuous tactical strafe across the orbital deck!
        boss.gateOpen = Math.max(0.1, boss.gateOpen - dt * 2.2);
        boss.moveTimer += dt * 1.55 * speedScale;
        const strafeX = arenaMidX + Math.sin(boss.moveTimer * 0.78) * (arenaRight - arenaLeft) * 0.43;
        boss.x += (strafeX - boss.x) * Math.min(1, dt * 3.2);
        boss.y += (boss.baseY - 18 + Math.sin(boss.moveTimer * 1.4) * 64 - boss.y) * Math.min(1, dt * 3.6);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'orbital_cast';
          boss.actionTimer = 0.62;
          ctx.spawnShockwave(coreX, coreY, 115, '#c7d2fe', 0.32);
        }
      }
      break;
    }

    // ------------------------------------------------------------------
    // STAGE 10: EMPEROR RED FALCON — Ambush Flank Blinks + High-Speed Scythe Dash + Full-Arena Hunt!
    // ------------------------------------------------------------------
    case 'red_falcon_emperor': {
      boss.actionCooldown -= dt;
      boss.turrets.forEach((t, idx) => {
        const side = idx % 2 === 0 ? -1 : 1;
        const swing = boss.actionState === 'scythe_slash' ? dir * 62 : Math.sin(boss.animPhase * 3.2 + idx) * 20;
        t.offsetX = boss.coreOffsetX + dir * 52 + swing + (idx >= 2 ? -dir * 28 : 0);
        t.offsetY = boss.coreOffsetY + side * (idx >= 2 ? 128 : 74) + Math.cos(boss.animPhase * 2.8 + idx) * 16;
      });

      if (boss.actionState === 'scythe_windup') {
        boss.gateOpen = Math.min(1, boss.gateOpen + dt * 4.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          // Dimensional Ambush Blink directly onto player's flank, then dash-slash across!
          boss.afterimageX = boss.x;
          boss.afterimageY = boss.y;
          boss.afterimageAlpha = 0.92;
          const ambushSide = playerCx > arenaMidX ? -1 : 1;
          boss.x = Math.max(arenaLeft + 20, Math.min(arenaRight - 20, playerCx + ambushSide * 240 - boss.width * 0.5));
          boss.y = Math.max(95, Math.min(boss.baseY + 25, playerCy - 180));
          const slashDir: -1 | 1 = playerCx >= boss.x + boss.width * 0.5 ? 1 : -1;
          boss.facing = slashDir;
          boss.vx = slashDir * (boss.phase === 3 ? 560 : 450);

          const newCoreX = boss.x + boss.coreOffsetX;
          const newCoreY = boss.y + boss.coreOffsetY;
          const aim = target ? ctx.computeLeadAimAngle(newCoreX, newCoreY, target, 540) : slashDir === -1 ? Math.PI : 0;
          for (const off of [-0.22, 0, 0.22]) {
            const a = aim + off;
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: 'boss_slash',
              level: boss.phase,
              x: newCoreX + slashDir * 28,
              y: newCoreY,
              vx: Math.cos(a) * 535,
              vy: Math.sin(a) * 535,
              radius: 24,
              damage: 1,
              pierce: 4,
              age: 0,
              maxAge: 2.2,
              baseX: newCoreX,
              baseY: newCoreY,
              angle: a,
              hitIds: [],
              parryable: true,
              customColor: '#f43f5e',
            });
          }
          ctx.addShake(0.48);
          ctx.spawnShockwave(newCoreX, newCoreY, 170, '#f43f5e', 0.34);
          boss.recoil = 1;
          boss.actionState = 'scythe_slash';
          boss.actionTimer = 0.58;
        }
      } else if (boss.actionState === 'scythe_slash') {
        boss.x = Math.max(arenaLeft, Math.min(arenaRight, boss.x + boss.vx * dt));
        boss.vx *= Math.max(0, 1 - dt * 2.4);
        hitPlayersNearCircle(ctx, boss.x + boss.coreOffsetX, boss.y + boss.coreOffsetY, 72, false, (boss.facing ?? -1) * 410, -260);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          boss.vx = 0;
          if (boss.phase >= 2) {
            boss.actionState = 'supernova_spiral';
            boss.actionTimer = 0.55;
            ctx.spawnShockwave(coreX, coreY, 140, '#fef08a', 0.32);
          } else {
            boss.actionState = 'idle';
            boss.actionCooldown = 2.6;
          }
        }
      } else if (boss.actionState === 'supernova_spiral') {
        boss.gateOpen = 1;
        // Hover majestically toward center sky for Supernova burst!
        boss.x += (arenaMidX - boss.x) * Math.min(1, dt * 4.5);
        boss.y += (boss.baseY - 75 - boss.y) * Math.min(1, dt * 4.5);
        boss.actionTimer -= dt;
        if (boss.actionTimer <= 0) {
          const spokes = boss.phase === 3 ? 12 : 8;
          for (let s = 0; s < spokes; s++) {
            const a = boss.animPhase * 2 + (s * Math.PI * 2) / spokes;
            ctx.pushProjectile({
              id: ctx.allocId(),
              owner: 'enemy',
              weapon: s % 4 === 0 ? 'boss_homing' : 'enemy_void',
              level: boss.phase,
              x: coreX,
              y: coreY,
              vx: Math.cos(a) * 330,
              vy: Math.sin(a) * 330,
              radius: 10.5,
              damage: 1,
              pierce: 1,
              age: 0,
              maxAge: 3.6,
              baseX: coreX,
              baseY: coreY,
              angle: a,
              hitIds: [],
              parryable: true,
            });
          }
          if (boss.phase === 3 && target) {
            ctx.spawnOrbitalHazard(target.x + target.width / 2, 72, '#f43f5e');
          }
          ctx.addShake(0.5);
          ctx.spawnShockwave(coreX, coreY, 210, '#f43f5e', 0.36);
          boss.actionState = 'idle';
          boss.actionCooldown = boss.phase === 3 ? 2.2 : 2.9;
        }
      } else {
        // Relentlessly hunts & weaves across the full crimson throne arena!
        boss.gateOpen = Math.max(0.25, boss.gateOpen - dt * 1.8);
        boss.moveTimer += dt * 1.55 * speedScale;
        const huntX = Math.max(
          arenaLeft + 30,
          Math.min(arenaRight - 15, playerCx - dir * 210 + Math.cos(boss.moveTimer) * 175)
        );
        const hoverY = boss.baseY - 35 + Math.sin(boss.moveTimer * 1.35) * 76;
        boss.x += (huntX - boss.x) * Math.min(1, dt * 3.1);
        boss.y += (hoverY - boss.y) * Math.min(1, dt * 3.4);
        if (boss.actionCooldown <= 0) {
          boss.actionState = 'scythe_windup';
          boss.actionTimer = 0.55;
        }
      }
      break;
    }
  }

  // Record high-speed motion afterimage trail whenever Boss surges across the map
  const movedSpeed = dt > 0 ? Math.hypot(boss.x - prevX, boss.y - prevY) / dt : 0;
  if (movedSpeed > 230) {
    if (!boss.dashTrail) boss.dashTrail = [];
    const last = boss.dashTrail[boss.dashTrail.length - 1];
    if (!last || Math.hypot(boss.x - last.x, boss.y - last.y) > 26) {
      boss.dashTrail.push({ x: prevX, y: prevY, alpha: 0.42 });
      if (boss.dashTrail.length > 4) boss.dashTrail.shift();
    }
  }

  // Update articulated mechanical limbs, hydraulic pistons, claws, tails & braking thrusters
  updateBossAppendagesKinetic(ctx, dt);
}

/**
 * Fires boss-specific turret volleys so every Boss's turrets match its theme & combat identity.
 */
export function fireBossTurretVolley(
  ctx: BossBehaviorContext,
  tx: number,
  ty: number,
  aimAngle: number
): void {
  const { boss } = ctx;
  const count = boss.phase >= 2 ? 2 : 1;

  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) / 2) * 0.18;
    const ang = aimAngle + spread;

    if (boss.kind === 'snow_crawler') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 0 ? 'enemy_cryo' : 'enemy_mortar',
        level: boss.phase,
        x: tx - 14,
        y: ty,
        vx: i === 0 ? Math.cos(ang) * 365 : -245 - i * 110,
        vy: i === 0 ? Math.sin(ang) * 365 : -370,
        radius: 10,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.3,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
        leavesCryoZone: i === 0,
      });
    } else if (boss.kind === 'shadow_core' || boss.kind === 'orbital_dreadnought') {
      const spd = boss.kind === 'orbital_dreadnought' ? 460 : boss.phase === 3 ? 395 : 335;
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: boss.kind === 'orbital_dreadnought' ? 'boss_beam' : 'enemy_orb',
        level: boss.phase,
        x: tx - 10,
        y: ty,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 9.5,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.4,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
      });
    } else if (boss.kind === 'alien_heart') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 1 ? 'boss_homing' : 'enemy_acid',
        level: boss.phase,
        x: tx - 10,
        y: ty,
        vx: Math.cos(ang) * 340,
        vy: Math.sin(ang) * 340 - (i === 0 ? 45 : 0),
        radius: 10,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.5,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
      });
    } else if (boss.kind === 'leviathan_sub') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 0 ? 'enemy_water' : 'boss_homing',
        level: boss.phase,
        x: tx - 12,
        y: ty,
        vx: Math.cos(ang) * (i === 0 ? 445 : 275),
        vy: Math.sin(ang) * (i === 0 ? 445 : 275),
        radius: 10.5,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.5,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
      });
    } else if (boss.kind === 'magma_wyrm') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 0 ? 'enemy_flame' : 'enemy_mortar',
        level: boss.phase,
        x: tx - 10,
        y: ty,
        vx: i === 0 ? Math.cos(ang) * 390 : -230 - i * 120,
        vy: i === 0 ? Math.sin(ang) * 390 : -340,
        radius: 11,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.1,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
        leavesFireZone: true,
      });
    } else if (boss.kind === 'red_falcon_emperor') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 1 ? 'boss_homing' : 'enemy_void',
        level: boss.phase,
        x: tx - 10,
        y: ty,
        vx: Math.cos(ang) * 415,
        vy: Math.sin(ang) * 415,
        radius: 10.5,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.6,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
      });
    } else if (boss.kind === 'titan_mech') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 0 ? 'boss_homing' : 'enemy_mortar',
        level: boss.phase,
        x: tx - 10,
        y: ty - 8,
        vx: -245 - i * 95,
        vy: -225 - i * 80,
        radius: 11,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.8,
        baseX: tx,
        baseY: ty,
        angle: Math.PI,
        hitIds: [],
        parryable: true,
        leavesFireZone: i === 1,
      });
    } else if (boss.kind === 'waterfall_behemoth') {
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: i === 0 ? 'enemy_water' : 'enemy_mortar',
        level: boss.phase,
        x: tx - 14,
        y: ty,
        vx: i === 0 ? Math.cos(ang) * 430 : -235 - i * 120,
        vy: i === 0 ? Math.sin(ang) * 430 : -385,
        radius: 10.5,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.2,
        baseX: tx,
        baseY: ty,
        angle: ang,
        hitIds: [],
        parryable: true,
        leavesFireZone: i === 1,
      });
    } else {
      // Gorgon Defense Wall MK-II: heavy parabolic mortars
      ctx.pushProjectile({
        id: ctx.allocId(),
        owner: 'enemy',
        weapon: 'enemy_mortar',
        level: boss.phase,
        x: tx - 14,
        y: ty,
        vx: -230 - i * 135 - Math.random() * 55,
        vy: -390 - i * 65,
        radius: 10,
        damage: 1,
        pierce: 1,
        age: 0,
        maxAge: 3.3,
        baseX: tx,
        baseY: ty,
        angle: Math.PI,
        hitIds: [],
        parryable: true,
        leavesFireZone: boss.phase >= 2 && i === 0,
      });
    }
  }
}
