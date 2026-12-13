import React, { useEffect, useRef } from 'react';

interface TitleMechaCanvasProps {
  /** Optional ref to the background image element for smooth GPU-composited parallax */
  bgImgRef?: React.RefObject<HTMLImageElement | null>;
  /** Pause animation loop when a modal covers the title screen */
  paused?: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hue: 'amber' | 'crimson' | 'hot';
}

interface NanoCellParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  alpha: number;
}

interface RainStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface FogPlume {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
}

function resetSpark(p: SparkParticle, scatterAll = false): void {
  const fromGauntlet = Math.random() < 0.56;
  if (scatterAll) {
    p.x = 0.25 + Math.random() * 0.78;
    p.y = Math.random();
  } else if (fromGauntlet) {
    // Emit sparks around the mecha's right gauntlet & lower steel gantry
    p.x = 0.8 + (Math.random() - 0.5) * 0.14;
    p.y = Math.random() < 0.55 ? 0.42 + (Math.random() - 0.5) * 0.14 : 0.78 + Math.random() * 0.18;
  } else {
    p.x = 0.42 + Math.random() * 0.62;
    p.y = 0.96 + Math.random() * 0.08;
  }
  p.vx = -0.025 - Math.random() * 0.085 + (fromGauntlet ? (Math.random() - 0.35) * 0.09 : 0);
  p.vy = -0.045 - Math.random() * 0.13;
  p.size = 1.1 + Math.random() * 2.1;
  p.maxLife = 1.4 + Math.random() * 2.6;
  p.life = scatterAll ? Math.random() * p.maxLife : 0;
  const r = Math.random();
  p.hue = r < 0.22 ? 'hot' : r < 0.76 ? 'amber' : 'crimson';
}

export const TitleMechaCanvas: React.FC<TitleMechaCanvasProps> = ({ bgImgRef, paused = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // Pre-allocated zero-GC particle pools
    const sparks: SparkParticle[] = Array.from({ length: 64 }, () => {
      const p: SparkParticle = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 1.5,
        life: 0,
        maxLife: 2,
        hue: 'amber',
      };
      resetSpark(p, true);
      return p;
    });

    const nanoCells: NanoCellParticle[] = Array.from({ length: 52 }, (_, i) => ({
      x: i < 20 ? Math.random() : 0.45 + Math.random() * 0.55,
      y: Math.random(),
      vx: -0.008 - Math.random() * 0.018,
      vy: -0.016 - Math.random() * 0.034,
      radius: 1.2 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      alpha: i < 20 ? 0.22 + Math.random() * 0.34 : 0.32 + Math.random() * 0.55,
    }));

    const rain: RainStreak[] = Array.from({ length: 52 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 18 + Math.random() * 26,
      speed: 0.52 + Math.random() * 0.35,
      alpha: 0.06 + Math.random() * 0.11,
    }));

    const fogPlumes: FogPlume[] = [
      { x: 0.28, y: 0.82, rx: 0.36, ry: 0.16, vx: 0.007, alpha: 0.16 },
      { x: 0.64, y: 0.88, rx: 0.34, ry: 0.14, vx: -0.006, alpha: 0.14 },
      { x: 0.46, y: 0.68, rx: 0.28, ry: 0.12, vx: 0.005, alpha: 0.1 },
      { x: 0.82, y: 0.72, rx: 0.26, ry: 0.14, vx: -0.004, alpha: 0.11 },
    ];

    // Smooth mouse parallax target & current normalized coordinates (-1..1)
    let targetMx = 0;
    let targetMy = 0;
    let smoothMx = 0;
    let smoothMy = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      targetMx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetMy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const onPointerLeave = () => {
      targetMx = 0;
      targetMy = 0;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(320, Math.round(window.innerWidth * dpr));
      const h = Math.max(240, Math.round(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let rafId = 0;
    let elapsed = 0;
    let lastNow = performance.now();

    const drawFrame = (dt: number) => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      elapsed += dt;

      // Damped mouse parallax
      const damp = 1 - Math.exp(-dt * 4.5);
      smoothMx += (targetMx - smoothMx) * damp;
      smoothMy += (targetMy - smoothMy) * damp;

      if (bgImgRef?.current && !reducedMotion) {
        const bgX = -smoothMx * 10;
        const bgY = -smoothMy * 6;
        bgImgRef.current.style.transform = `translate3d(${bgX.toFixed(1)}px, ${bgY.toFixed(1)}px, 0) scale(1.035)`;
      }

      ctx.clearRect(0, 0, W, H);

      // Anchor coordinates aligned to the mecha key art on the right third (with responsive object-right cover)
      const px = -smoothMx * 14;
      const py = -smoothMy * 8;
      const isWide = W >= 900;
      const mechaVisorX = W * (isWide ? 0.746 : 0.72) + px;
      const mechaVisorY = H * 0.212 + py;
      const mechaLampX = W * (isWide ? 0.706 : 0.67) + px;
      const mechaLampY = H * 0.264 + py;
      const mechaReactorX = W * (isWide ? 0.796 : 0.77) + px;
      const mechaReactorY = H * 0.365 + py;
      const mechaRailX = W * (isWide ? 0.638 : 0.6) + px;
      const mechaRailY = H * 0.118 + py;

      // 1. Drifting atmospheric canyon mist
      for (const f of fogPlumes) {
        f.x += f.vx * dt;
        if (f.x > 1.25) f.x = -0.25;
        if (f.x < -0.25) f.x = 1.25;
        const fx = f.x * W + px * 0.5;
        const fy = f.y * H + py * 0.4;
        const grad = ctx.createRadialGradient(fx, fy, 10, fx, fy, f.rx * W);
        grad.addColorStop(0, `rgba(148, 179, 206, ${f.alpha})`);
        grad.addColorStop(1, 'rgba(15, 23, 36, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(fx, fy, f.rx * W, f.ry * H, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Sweeping Volumetric Shoulder Searchlight Beam
      const beamSweep = Math.sin(elapsed * 0.55) * 0.14;
      const beamAngle = Math.PI + 0.12 + beamSweep;
      const beamLen = Math.max(W * 0.48, 360);
      const halfSpread = 0.17;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamEndX = mechaLampX + Math.cos(beamAngle) * beamLen;
      const beamEndY = mechaLampY + Math.sin(beamAngle) * beamLen;
      const beamGrad = ctx.createLinearGradient(mechaLampX, mechaLampY, beamEndX, beamEndY);
      beamGrad.addColorStop(0, 'rgba(254, 215, 130, 0.28)');
      beamGrad.addColorStop(0.32, 'rgba(245, 158, 11, 0.12)');
      beamGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(mechaLampX, mechaLampY);
      ctx.lineTo(
        mechaLampX + Math.cos(beamAngle - halfSpread) * beamLen,
        mechaLampY + Math.sin(beamAngle - halfSpread) * beamLen
      );
      ctx.lineTo(
        mechaLampX + Math.cos(beamAngle + halfSpread) * beamLen,
        mechaLampY + Math.sin(beamAngle + halfSpread) * beamLen
      );
      ctx.closePath();
      ctx.fill();

      // 3. Breathing Mecha Optical Visor Glow + Cyan Plasma Reactor Pulse
      const visorPulse = 0.68 + 0.32 * Math.sin(elapsed * 3.1);
      const visorR = Math.min(W, H) * 0.085;
      const visorGrad = ctx.createRadialGradient(
        mechaVisorX,
        mechaVisorY,
        2,
        mechaVisorX,
        mechaVisorY,
        visorR
      );
      visorGrad.addColorStop(0, `rgba(255, 120, 48, ${0.42 * visorPulse})`);
      visorGrad.addColorStop(0.45, `rgba(239, 68, 68, ${0.18 * visorPulse})`);
      visorGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = visorGrad;
      ctx.beginPath();
      ctx.arc(mechaVisorX, mechaVisorY, visorR, 0, Math.PI * 2);
      ctx.fill();

      const reactorPulse = 0.65 + 0.35 * Math.sin(elapsed * 2.2 + 1.1);
      const reactorR = Math.min(W, H) * 0.14;
      const reactorGrad = ctx.createRadialGradient(
        mechaReactorX,
        mechaReactorY,
        4,
        mechaReactorX,
        mechaReactorY,
        reactorR
      );
      reactorGrad.addColorStop(0, `rgba(56, 189, 248, ${0.34 * reactorPulse})`);
      reactorGrad.addColorStop(0.5, `rgba(14, 165, 233, ${0.13 * reactorPulse})`);
      reactorGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = reactorGrad;
      ctx.beginPath();
      ctx.arc(mechaReactorX, mechaReactorY, reactorR, 0, Math.PI * 2);
      ctx.fill();

      // 4. Periodic Armor Holographic Scan Sweep on the Mecha Right Half
      const scanPeriod = 5.4;
      const scanPhase = (elapsed % scanPeriod) / scanPeriod;
      if (scanPhase < 0.42 && isWide) {
        const t = scanPhase / 0.42;
        const scanY = H * (0.06 + t * 0.88);
        const fade = Math.sin(t * Math.PI);
        const scanGrad = ctx.createLinearGradient(W * 0.54, scanY, W * 0.96, scanY);
        scanGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        scanGrad.addColorStop(0.35, `rgba(56, 189, 248, ${0.26 * fade})`);
        scanGrad.addColorStop(0.75, `rgba(251, 191, 36, ${0.2 * fade})`);
        scanGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.strokeStyle = scanGrad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(W * 0.54, scanY);
        ctx.lineTo(W * 0.96, scanY);
        ctx.stroke();
      }

      // 5. Precision Sci-Fi Mecha Gyro Targeting Reticle (clean vector geometry, zero text noise)
      if (isWide) {
        const retX = mechaVisorX + smoothMx * 8;
        const retY = mechaVisorY + H * 0.08 + smoothMy * 6;
        const baseR = Math.min(W, H) * 0.145;

        ctx.save();
        ctx.translate(retX, retY);

        // Outer slow-rotating segmented ring
        ctx.save();
        ctx.rotate(elapsed * 0.22);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 4; i++) {
          const a0 = i * (Math.PI / 2) + 0.18;
          const a1 = a0 + 0.72;
          ctx.beginPath();
          ctx.arc(0, 0, baseR, a0, a1);
          ctx.stroke();
        }
        // Precision tick notches
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2;
          const inner = i % 6 === 0 ? baseR - 9 : baseR - 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
          ctx.lineTo(Math.cos(ang) * baseR, Math.sin(ang) * baseR);
          ctx.stroke();
        }
        ctx.restore();

        // Inner counter-rotating tactical amber arc
        ctx.save();
        ctx.rotate(-elapsed * 0.45);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.66, 0.2, 1.55);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.66, Math.PI + 0.2, Math.PI + 1.55);
        ctx.stroke();
        ctx.restore();

        // Crisp 4-point corner lock brackets
        const bDist = baseR * 0.86;
        const bLen = 10;
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.34)';
        ctx.lineWidth = 1.5;
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(sx * bDist, sy * (bDist - bLen));
            ctx.lineTo(sx * bDist, sy * bDist);
            ctx.lineTo(sx * (bDist - bLen), sy * bDist);
            ctx.stroke();
          }
        }

        ctx.restore();

        // Occasional subtle electric arc spark at shoulder railgun muzzle
        const arcWave = Math.sin(elapsed * 7.3) * Math.sin(elapsed * 1.9);
        if (arcWave > 0.82) {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(mechaRailX, mechaRailY);
          const midX = mechaRailX - 18 + Math.sin(elapsed * 31) * 6;
          const midY = mechaRailY - 8 + Math.cos(elapsed * 29) * 8;
          ctx.lineTo(midX, midY);
          ctx.lineTo(mechaRailX - 38, mechaRailY - 3 + Math.sin(elapsed * 19) * 10);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 6. Diagonal Atmospheric Iron-Jungle Rain Streaks
      ctx.strokeStyle = 'rgba(186, 214, 240, 0.14)';
      ctx.lineWidth = 1;
      for (const r of rain) {
        r.x -= r.speed * 0.14 * dt;
        r.y += r.speed * dt;
        if (r.y > 1.05 || r.x < -0.05) {
          r.y = -0.05;
          r.x = Math.random() * 1.15;
        }
        const rx = r.x * W;
        const ry = r.y * H;
        ctx.globalAlpha = r.alpha;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - r.len * 0.22, ry + r.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 7. Rising Cyan Energy Nano-Cells (crisp glowing diamonds across full atmosphere)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const c of nanoCells) {
        c.x += (c.vx + Math.sin(elapsed * 1.6 + c.phase) * 0.008) * dt;
        c.y += c.vy * dt;
        if (c.y < -0.05 || c.x < -0.04) {
          c.y = 0.98 + Math.random() * 0.1;
          c.x = Math.random() < 0.38 ? Math.random() : 0.48 + Math.random() * 0.52;
        }
        const cx = c.x * W + px * 0.7;
        const cy = c.y * H + py * 0.7;
        const pulse = 0.55 + 0.45 * Math.sin(elapsed * 3.8 + c.phase);
        const r = c.radius;
        ctx.fillStyle = `rgba(56, 189, 248, ${c.alpha * pulse})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 1.35);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r * 1.35);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
      }

      // 8. Forged Battle Sparks & Ember Trails
      for (const s of sparks) {
        const prevX = s.x * W + px * 1.1;
        const prevY = s.y * H + py * 1.1;
        s.life += dt;
        s.x += (s.vx + Math.sin(elapsed * 2.4 + s.maxLife * 5) * 0.014) * dt;
        s.y += s.vy * dt;
        s.vy += 0.018 * dt; // subtle gravity arc on fast battle sparks

        if (s.life >= s.maxLife || s.x < -0.06 || s.y < -0.06 || s.y > 1.08) {
          resetSpark(s, false);
          continue;
        }

        const lifeRatio = 1 - s.life / s.maxLife;
        const fade = Math.min(1, s.life * 6) * lifeRatio;
        const sx = s.x * W + px * 1.1;
        const sy = s.y * H + py * 1.1;

        const color =
          s.hue === 'hot'
            ? `rgba(254, 243, 199, ${0.95 * fade})`
            : s.hue === 'amber'
              ? `rgba(251, 146, 60, ${0.88 * fade})`
              : `rgba(239, 68, 68, ${0.8 * fade})`;

        // Velocity streak trail
        ctx.strokeStyle = color;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        // Hot core dot
        ctx.fillStyle = `rgba(255, 250, 235, ${0.85 * fade})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    if (reducedMotion) {
      drawFrame(0.016);
    } else {
      const tick = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;
        if (!pausedRef.current) {
          drawFrame(dt);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [bgImgRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="title-mecha-canvas"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
};
