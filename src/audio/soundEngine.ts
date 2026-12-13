import type { GameEvent, WeaponType } from '../game/types';

class ContraSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): void {
    const length = ctx.sampleRate * 0.6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playEvents(events: GameEvent[]): void {
    if (this.muted || events.length === 0) return;
    // Cap simultaneous shots per frame to keep mix clean
    let shotPlayed = false;
    let hitPlayed = false;
    for (const ev of events) {
      switch (ev.type) {
        case 'shoot':
          if (!shotPlayed) {
            this.playShoot(ev.weapon || 'rifle', ev.level || 1);
            shotPlayed = true;
          }
          break;
        case 'melee_slash':
          if (ev.meleeWeapon === 'war_hammer') {
            this.playTone(150, 48, 0.22, 'sawtooth', 0.16);
            this.playNoise(0.16, 800, 0.14);
          } else if (ev.meleeWeapon === 'chainsaw') {
            this.playTone(190, 260, 0.12, 'sawtooth', 0.11);
            this.playNoise(0.1, 2200, 0.1);
          } else if (ev.meleeWeapon === 'twin_arc_blades') {
            this.playTone(920, 380, 0.09, 'triangle', 0.11);
            this.playNoise(0.06, 4200, 0.08);
          } else if (ev.meleeWeapon === 'fusion_greatsword') {
            this.playTone(340, 110, 0.18, 'sawtooth', 0.14);
            this.playNoise(0.14, 1800, 0.11);
          } else {
            this.playTone(580, 170, 0.11, 'sawtooth', 0.1);
            this.playNoise(0.08, 2600, 0.09);
          }
          break;
        case 'parry':
          this.playTone(1480, 2240, 0.18, 'triangle', 0.15);
          this.playTone(990, 1760, 0.16, 'sine', 0.12);
          break;
        case 'dodge':
          this.playNoise(0.11, 1400, 0.08);
          this.playTone(320, 180, 0.09, 'sine', 0.06);
          break;
        case 'double_jump':
          this.playTone(360, 820, 0.13, 'triangle', 0.1);
          this.playNoise(0.07, 3000, 0.06);
          break;
        case 'grapple_fire':
          this.playTone(740, 290, 0.11, 'sawtooth', 0.09);
          this.playNoise(0.08, 3600, 0.07);
          break;
        case 'grapple_latch':
          this.playTone(1120, 660, 0.1, 'square', 0.1);
          if (ev.heavy) this.playTone(1420, 920, 0.12, 'triangle', 0.09);
          break;
        case 'shield_shatter':
          this.playNoise(0.22, 3200, 0.15);
          this.playTone(760, 140, 0.2, 'sawtooth', 0.13);
          break;
        case 'hit':
          if (!hitPlayed) {
            this.playTone(340, 140, 0.055, 'triangle', 0.09);
            hitPlayed = true;
          }
          break;
        case 'shield_deflect':
          this.playTone(1350, 880, 0.08, 'sine', 0.11);
          break;
        case 'jump':
          this.playTone(210, 440, 0.09, 'square', 0.06);
          break;
        case 'land':
          this.playTone(110, 55, 0.06, 'sine', 0.08);
          break;
        case 'enemy_ko':
          this.playExplosion(!!ev.heavy);
          break;
        case 'explosion':
        case 'bridge_boom':
        case 'boss_defeat':
          this.playExplosion(true);
          break;
        case 'bridge_warn':
          this.playTone(620, 480, 0.09, 'square', 0.07);
          break;
        case 'pickup':
          this.playArpeggio([523, 659, 784, 1046], 0.055, 0.11);
          break;
        case 'cell_pickup':
          this.playTone(1046, 1568, 0.085, 'sine', 0.09);
          break;
        case 'levelup':
          this.playArpeggio([523, 659, 784, 1046, 1318], 0.07, 0.14);
          break;
        case 'weapon_swap':
          this.playTone(460, 680, 0.05, 'triangle', 0.07);
          break;
        case 'player_hurt':
          this.playTone(220, 72, 0.24, 'sawtooth', 0.16);
          break;
        case 'boss_wake':
        case 'boss_phase':
          this.playArpeggio([180, 140, 180, 110], 0.11, 0.15);
          break;
        case 'boss_laser':
          this.playTone(140, 58, 0.45, 'sawtooth', 0.16);
          this.playNoise(0.38, 1800, 0.12);
          break;
        case 'perfect_dodge':
          this.playTone(880, 1760, 0.14, 'triangle', 0.14);
          this.playTone(1320, 1980, 0.12, 'sine', 0.1);
          break;
        case 'pogo_bounce':
          this.playTone(340, 920, 0.12, 'triangle', 0.12);
          break;
        case 'tactical_item':
          this.playExplosion(true);
          this.playTone(720, 140, 0.32, 'sawtooth', 0.16);
          break;
        case 'scroll_pickup':
          this.playArpeggio([587, 740, 880, 1175], 0.06, 0.13);
          break;
        case 'boss_shield_break':
          this.playNoise(0.28, 3400, 0.16);
          this.playArpeggio([980, 740, 520, 1320], 0.055, 0.14);
          break;
        case 'boss_repulse':
          this.playTone(190, 52, 0.28, 'sawtooth', 0.16);
          this.playNoise(0.22, 1100, 0.14);
          break;
        case 'victory':
          this.playArpeggio([523, 659, 784, 1046, 988, 1046, 1318], 0.1, 0.15);
          break;
        case 'gameover':
          this.playArpeggio([392, 349, 311, 261], 0.16, 0.14);
          break;
      }
    }
  }

  private playShoot(weapon: WeaponType, level: number): void {
    const jitter = 0.92 + Math.random() * 0.16;
    const boost = 1 + (level - 1) * 0.08;
    // Chinese Ancient Warbows: resonant bowstring twang + arrow air whistle
    if (weapon === 'omega_cataclysm') {
      this.playTone(290 * jitter, 118, 0.2, 'triangle', 0.14 * boost);
      this.playTone(860 * jitter, 420, 0.14, 'sine', 0.09 * boost);
      this.playNoise(0.11, 2400, 0.085);
    } else if (weapon === 'phantom_railgun') {
      this.playTone(340 * jitter, 138, 0.17, 'triangle', 0.13 * boost);
      this.playTone(1040 * jitter, 520, 0.12, 'sine', 0.08 * boost);
      this.playNoise(0.09, 2800, 0.075);
    } else if (weapon === 'plasma_rail') {
      this.playTone(380 * jitter, 155, 0.14, 'triangle', 0.115 * boost);
      this.playNoise(0.075, 2200, 0.065);
    } else if (weapon === 'aegis_star_cannon') {
      // Heavy 3-bow siege crossbow: deep timber snap + iron string recoil
      this.playTone(230 * jitter, 74, 0.16, 'square', 0.125 * boost);
      this.playTone(540 * jitter, 190, 0.08, 'triangle', 0.09);
      this.playNoise(0.09, 1500, 0.09);
    } else if (weapon === 'magma_gatling') {
      // Zhuge Repeating Crossbow: crisp rapid mechanical trigger snap
      this.playTone(560 * jitter, 240, 0.048, 'triangle', 0.085 * boost);
      this.playNoise(0.036, 2600, 0.055);
    } else if (weapon === 'hivemind_oblivion' || weapon === 'leviathan_torpedo') {
      // Flying Sword Case: crystalline ringing sword chime (剑鸣)
      const base = weapon === 'hivemind_oblivion' ? 1280 : 1080;
      this.playTone(base * jitter, base * 1.38, 0.16, 'sine', 0.09 * boost);
      this.playTone(base * 0.5 * jitter, base * 0.72, 0.14, 'triangle', 0.075 * boost);
      this.playNoise(0.07, 3600, 0.045);
    } else if (weapon === 'cryo_shatter') {
      // Tang-Sect Rainstorm Pear-Blossom Needles: razor-sharp silver needle hiss
      this.playTone(1720 * jitter, 1120, 0.065, 'sine', 0.075 * boost);
      this.playNoise(0.07, 4200, 0.08);
    } else if (weapon === 'void_seeker' || weapon === 'tempest_boomerang') {
      // Cross Thunder Shuriken / Qiankun Sun-Moon Chakram: rapid metallic spinning whir
      const start = weapon === 'tempest_boomerang' ? 680 : 880;
      this.playTone(start * jitter, start * 1.45, 0.095, 'triangle', 0.09 * boost);
      this.playNoise(0.06, 3200, 0.06);
    } else if (weapon === 'chrono_prism_orb') {
      // Taiji Bagua Frost Mirror: resonant ancient bronze hum + frost chime
      this.playTone(440 * jitter, 660, 0.19, 'sine', 0.11 * boost);
      this.playTone(880 * jitter, 1320, 0.14, 'triangle', 0.065 * boost);
    } else if (weapon === 'supernova_ricochet') {
      // Nezha Wind-Fire Wheels: blazing wind whoosh + spinning bronze ring
      this.playTone(300 * jitter, 580, 0.15, 'triangle', 0.11 * boost);
      this.playNoise(0.11, 1400, 0.095);
    } else if (weapon === 'laser' || weapon === 'prism_laser') {
      this.playTone(980 * jitter, 240, 0.14, 'sawtooth', 0.11 * boost);
    } else if (weapon === 'spread' || weapon === 'inferno_spread') {
      this.playTone(260 * jitter, 85, 0.12, 'sawtooth', 0.12 * boost);
      this.playNoise(0.08, 1600, 0.1);
    } else if (weapon === 'fire') {
      this.playTone(320 * jitter, 140, 0.13, 'triangle', 0.11);
      this.playNoise(0.09, 900, 0.08);
    } else if (weapon === 'homing' || weapon === 'nova_homing') {
      this.playTone(620 * jitter, 980, 0.11, 'sine', 0.09);
    } else if (weapon === 'machine' || weapon === 'storm_vulcan') {
      this.playTone(460 * jitter, 165, 0.06, 'square', 0.085);
    } else {
      this.playTone(480 * jitter, 180, 0.075, 'square', 0.085);
    }
  }

  private playExplosion(heavy: boolean): void {
    this.playTone(heavy ? 120 : 160, 32, heavy ? 0.36 : 0.2, 'sawtooth', heavy ? 0.16 : 0.11);
    this.playNoise(heavy ? 0.34 : 0.18, heavy ? 700 : 1200, heavy ? 0.18 : 0.11);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoise(duration: number, filterFreq: number, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  private playArpeggio(freqs: number[], stepDur: number, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const t0 = now + idx * stepDur;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + stepDur * 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + stepDur * 1.2);
    });
  }
}

export const soundEngine = new ContraSoundEngine();
