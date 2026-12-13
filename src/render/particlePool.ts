export type ParticleKind =
  | 'spark'
  | 'casing'
  | 'fireball'
  | 'smoke'
  | 'ring'
  | 'muzzle'
  | 'debris'
  | 'mist'
  | 'text';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  age: number;
  maxAge: number;
  color: string;
  color2: string;
  gravity: number;
  rotation: number;
  vRot: number;
  text: string;
}

const POOL_SIZE = 540;

export class ParticlePool {
  private pool: Particle[];
  private cursor = 0;

  constructor() {
    this.pool = new Array<Particle>(POOL_SIZE);
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool[i] = {
        active: false,
        kind: 'spark',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        endSize: 0,
        age: 0,
        maxAge: 0.4,
        color: '#ffffff',
        color2: '#f97316',
        gravity: 0,
        rotation: 0,
        vRot: 0,
        text: '',
      };
    }
  }

  public clear(): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool[i].active = false;
    }
  }

  private alloc(): Particle {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.active = true;
    p.age = 0;
    p.text = '';
    p.rotation = 0;
    p.vRot = 0;
    p.gravity = 0;
    return p;
  }

  public spawnMuzzle(x: number, y: number, color: string, dirX: number): void {
    const flash = this.alloc();
    flash.kind = 'muzzle';
    flash.x = x;
    flash.y = y;
    flash.vx = dirX * 25;
    flash.vy = 0;
    flash.size = 15;
    flash.endSize = 3;
    flash.maxAge = 0.075;
    flash.color = '#fffbeb';
    flash.color2 = color;

    // Eject spinning brass casing
    const casing = this.alloc();
    casing.kind = 'casing';
    casing.x = x - dirX * 14;
    casing.y = y - 2;
    casing.vx = -dirX * (75 + Math.random() * 65);
    casing.vy = -130 - Math.random() * 90;
    casing.size = 5;
    casing.endSize = 5;
    casing.maxAge = 0.58;
    casing.color = '#fbbf24';
    casing.color2 = '#b45309';
    casing.gravity = 760;
    casing.rotation = Math.random() * Math.PI * 2;
    casing.vRot = (Math.random() - 0.5) * 24;

    for (let i = 0; i < 3; i++) {
      const sp = this.alloc();
      sp.kind = 'spark';
      sp.x = x;
      sp.y = y;
      const a = (Math.random() - 0.5) * 0.9 + (dirX < 0 ? Math.PI : 0);
      const spd = 110 + Math.random() * 190;
      sp.vx = Math.cos(a) * spd;
      sp.vy = Math.sin(a) * spd;
      sp.size = 3.2;
      sp.endSize = 0.5;
      sp.maxAge = 0.14 + Math.random() * 0.1;
      sp.color = '#fef08a';
      sp.color2 = color;
    }
  }

  public spawnHitSparks(x: number, y: number, color = '#fbbf24', count = 7): void {
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      p.kind = 'spark';
      p.x = x;
      p.y = y;
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.size = 3.5 + Math.random() * 2.5;
      p.endSize = 0.5;
      p.maxAge = 0.18 + Math.random() * 0.18;
      p.color = '#ffffff';
      p.color2 = color;
      p.gravity = 320;
    }
  }

  public spawnExplosion(x: number, y: number, heavy = false): void {
    // Expanding shockwave ring
    const ring = this.alloc();
    ring.kind = 'ring';
    ring.x = x;
    ring.y = y;
    ring.vx = 0;
    ring.vy = 0;
    ring.size = heavy ? 12 : 8;
    ring.endSize = heavy ? 92 : 52;
    ring.maxAge = heavy ? 0.34 : 0.24;
    ring.color = '#fef08a';
    ring.color2 = '#ef4444';

    // Layered fireballs
    const fireCount = heavy ? 10 : 6;
    for (let i = 0; i < fireCount; i++) {
      const p = this.alloc();
      p.kind = 'fireball';
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * (heavy ? 24 : 12);
      p.x = x + Math.cos(a) * dist;
      p.y = y + Math.sin(a) * dist;
      const spd = 25 + Math.random() * (heavy ? 120 : 70);
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - 35;
      p.size = heavy ? 22 + Math.random() * 18 : 14 + Math.random() * 10;
      p.endSize = 4;
      p.maxAge = 0.28 + Math.random() * 0.24;
      p.color = '#fef08a';
      p.color2 = i % 2 === 0 ? '#f97316' : '#dc2626';
    }

    // Rising dark smoke puffs
    const smokeCount = heavy ? 8 : 4;
    for (let i = 0; i < smokeCount; i++) {
      const p = this.alloc();
      p.kind = 'smoke';
      p.x = x + (Math.random() - 0.5) * 28;
      p.y = y + (Math.random() - 0.5) * 22;
      p.vx = (Math.random() - 0.5) * 45;
      p.vy = -55 - Math.random() * 65;
      p.size = heavy ? 16 : 11;
      p.endSize = heavy ? 42 : 28;
      p.maxAge = 0.55 + Math.random() * 0.35;
      p.color = '#334155';
      p.color2 = '#0f172a';
    }

    // Flying steel debris & hot sparks
    const sparkCount = heavy ? 16 : 9;
    for (let i = 0; i < sparkCount; i++) {
      const p = this.alloc();
      p.kind = i % 3 === 0 ? 'debris' : 'spark';
      p.x = x;
      p.y = y;
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * (heavy ? 320 : 210);
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd - 120;
      p.size = p.kind === 'debris' ? 5 + Math.random() * 4 : 3.5;
      p.endSize = 1;
      p.maxAge = 0.38 + Math.random() * 0.34;
      p.color = p.kind === 'debris' ? '#64748b' : '#fef08a';
      p.color2 = p.kind === 'debris' ? '#1e293b' : '#f97316';
      p.gravity = 760;
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 18;
    }
  }

  public spawnDust(x: number, y: number, count = 5): void {
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      p.kind = 'smoke';
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y - 2;
      p.vx = (Math.random() - 0.5) * 85;
      p.vy = -18 - Math.random() * 40;
      p.size = 6;
      p.endSize = 16;
      p.maxAge = 0.32 + Math.random() * 0.16;
      p.color = '#cbd5e1';
      p.color2 = '#64748b';
    }
  }

  public spawnFloatingText(x: number, y: number, text: string, color = '#fbbf24'): void {
    const p = this.alloc();
    p.kind = 'text';
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = -58;
    p.size = 18;
    p.endSize = 18;
    p.maxAge = 1.15;
    p.color = color;
    p.color2 = '#0b1016';
    p.text = text;
  }

  public update(dt: number): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }
  }

  public render(ctx: CanvasRenderingContext2D, cameraX?: number, viewWidth?: number): void {
    const hasCull = cameraX !== undefined && viewWidth !== undefined;
    const cullLeft = hasCull ? cameraX - 96 : -Infinity;
    const cullRight = hasCull ? cameraX + viewWidth + 96 : Infinity;

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      if (hasCull && (p.x < cullLeft || p.x > cullRight)) continue;

      const t = p.age / p.maxAge;
      const alpha = Math.max(0, 1 - t);
      const r = p.size + (p.endSize - p.size) * t;

      if (p.kind === 'ring') {
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = t < 0.4 ? p.color : p.color2;
        ctx.lineWidth = Math.max(1.5, 6 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'fireball') {
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = p.color2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r * 0.55), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'muzzle') {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r * 0.52), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = t < 0.35 ? p.color : p.color2;
        ctx.lineWidth = Math.max(1.2, r * 0.65);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else if (p.kind === 'casing') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha * 1.5);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-3.5, -1.5, 7, 3);
        ctx.fillStyle = p.color2;
        ctx.fillRect(1, -1.5, 2.5, 3);
        ctx.restore();
      } else if (p.kind === 'debris') {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-r * 0.5, -r * 0.35, r, r * 0.7);
        ctx.strokeRect(-r * 0.5, -r * 0.35, r, r * 0.7);
        ctx.restore();
      } else if (p.kind === 'text') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha * 1.6);
        ctx.font = '800 18px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = p.color2;
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
