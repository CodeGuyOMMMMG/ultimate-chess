// Procedural sound engine built on the Web Audio API. Every sound is synthesized
// at runtime, so the project ships with zero copyrighted audio assets.

type SoundName =
  | 'move' | 'capture' | 'check' | 'checkmate' | 'castle' | 'promotion'
  | 'draw' | 'win' | 'lose' | 'click' | 'navigate' | 'matchFound' | 'opponentJoin'
  | 'opponentLeave' | 'brilliant' | 'chaos' | 'achievement' | 'unlock' | 'blunder'
  | 'notification' | 'gameStart' | 'illegal';

interface ToneSpec {
  freq: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  slideTo?: number;
  noise?: boolean;
}

const PACKS: Record<string, { sound: (name: SoundName) => ToneSpec[] }> = {
  'sound-classic': {
    sound: (name) => {
      switch (name) {
        case 'move': return [{ freq: 180, dur: 0.06, type: 'triangle', gain: 0.5 }, { freq: 90, dur: 0.05, type: 'sine', gain: 0.3, delay: 0.01 }];
        case 'capture': return [{ freq: 120, dur: 0.09, type: 'square', gain: 0.3, noise: true }, { freq: 70, dur: 0.08, type: 'triangle', gain: 0.5 }];
        case 'castle': return [{ freq: 160, dur: 0.07, type: 'triangle', gain: 0.4 }, { freq: 140, dur: 0.07, type: 'triangle', gain: 0.4, delay: 0.08 }];
        case 'check': return [{ freq: 620, dur: 0.12, type: 'sawtooth', gain: 0.18 }, { freq: 820, dur: 0.14, type: 'sawtooth', gain: 0.14, delay: 0.09 }];
        case 'checkmate': return [{ freq: 392, dur: 0.2, type: 'triangle', gain: 0.4 }, { freq: 330, dur: 0.2, type: 'triangle', gain: 0.4, delay: 0.18 }, { freq: 262, dur: 0.4, type: 'triangle', gain: 0.4, delay: 0.36 }];
        case 'promotion': return [{ freq: 440, dur: 0.1, type: 'sine', gain: 0.35 }, { freq: 660, dur: 0.1, type: 'sine', gain: 0.35, delay: 0.08 }, { freq: 880, dur: 0.2, type: 'sine', gain: 0.35, delay: 0.16 }];
        case 'draw': return [{ freq: 300, dur: 0.15, type: 'sine', gain: 0.3 }, { freq: 280, dur: 0.25, type: 'sine', gain: 0.3, delay: 0.15 }];
        case 'win': return [{ freq: 523, dur: 0.12, type: 'triangle', gain: 0.35 }, { freq: 659, dur: 0.12, type: 'triangle', gain: 0.35, delay: 0.1 }, { freq: 784, dur: 0.3, type: 'triangle', gain: 0.35, delay: 0.2 }];
        case 'lose': return [{ freq: 330, dur: 0.18, type: 'sine', gain: 0.3 }, { freq: 262, dur: 0.18, type: 'sine', gain: 0.3, delay: 0.16 }, { freq: 196, dur: 0.4, type: 'sine', gain: 0.3, delay: 0.32 }];
        case 'click': return [{ freq: 700, dur: 0.03, type: 'square', gain: 0.12 }];
        case 'navigate': return [{ freq: 420, dur: 0.05, type: 'sine', gain: 0.18 }, { freq: 560, dur: 0.05, type: 'sine', gain: 0.14, delay: 0.04 }];
        case 'matchFound': return [{ freq: 523, dur: 0.1, type: 'triangle', gain: 0.35 }, { freq: 659, dur: 0.1, type: 'triangle', gain: 0.35, delay: 0.09 }, { freq: 880, dur: 0.2, type: 'triangle', gain: 0.35, delay: 0.18 }];
        case 'opponentJoin': return [{ freq: 440, dur: 0.1, type: 'sine', gain: 0.3 }, { freq: 660, dur: 0.15, type: 'sine', gain: 0.3, delay: 0.08 }];
        case 'opponentLeave': return [{ freq: 400, dur: 0.12, type: 'sine', gain: 0.25 }, { freq: 260, dur: 0.2, type: 'sine', gain: 0.25, delay: 0.1 }];
        case 'brilliant': return [{ freq: 660, dur: 0.1, type: 'sine', gain: 0.35 }, { freq: 880, dur: 0.1, type: 'sine', gain: 0.35, delay: 0.08 }, { freq: 1100, dur: 0.1, type: 'sine', gain: 0.35, delay: 0.16 }, { freq: 1320, dur: 0.35, type: 'sine', gain: 0.35, delay: 0.24 }];
        case 'chaos': return [{ freq: 200, dur: 0.2, type: 'sawtooth', gain: 0.2, slideTo: 900 }, { freq: 900, dur: 0.2, type: 'square', gain: 0.12, slideTo: 300, delay: 0.15 }];
        case 'achievement': return [{ freq: 523, dur: 0.1, type: 'triangle', gain: 0.35 }, { freq: 659, dur: 0.1, type: 'triangle', gain: 0.35, delay: 0.1 }, { freq: 784, dur: 0.1, type: 'triangle', gain: 0.35, delay: 0.2 }, { freq: 1046, dur: 0.3, type: 'triangle', gain: 0.35, delay: 0.3 }];
        case 'unlock': return [{ freq: 784, dur: 0.12, type: 'sine', gain: 0.3 }, { freq: 1046, dur: 0.25, type: 'sine', gain: 0.3, delay: 0.1 }];
        case 'blunder': return [{ freq: 220, dur: 0.2, type: 'sawtooth', gain: 0.18, slideTo: 110 }];
        case 'notification': return [{ freq: 880, dur: 0.07, type: 'sine', gain: 0.2 }, { freq: 1100, dur: 0.1, type: 'sine', gain: 0.2, delay: 0.07 }];
        case 'gameStart': return [{ freq: 392, dur: 0.1, type: 'triangle', gain: 0.3 }, { freq: 523, dur: 0.1, type: 'triangle', gain: 0.3, delay: 0.1 }, { freq: 659, dur: 0.2, type: 'triangle', gain: 0.3, delay: 0.2 }];
        case 'illegal': return [{ freq: 140, dur: 0.1, type: 'square', gain: 0.15 }];
        default: return [{ freq: 400, dur: 0.05, type: 'sine', gain: 0.15 }];
      }
    },
  },
  'sound-crystal': {
    sound: (name) => {
      const base = PACKS['sound-classic'].sound(name);
      return base.map((t) => ({ ...t, freq: t.freq * 1.5, type: 'sine' as OscillatorType, gain: (t.gain ?? 0.3) * 0.8 }));
    },
  },
  'sound-retro': {
    sound: (name) => {
      const base = PACKS['sound-classic'].sound(name);
      return base.map((t) => ({ ...t, type: 'square' as OscillatorType, dur: Math.min(t.dur, 0.08) }));
    },
  },
  'sound-deep': {
    sound: (name) => {
      const base = PACKS['sound-classic'].sound(name);
      return base.map((t) => ({ ...t, freq: t.freq * 0.6, dur: t.dur * 1.6, type: 'triangle' as OscillatorType }));
    },
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicNodes: { osc: OscillatorNode; stop: () => void }[] = [];
  private pack = 'sound-classic';
  private volume = 0.7;
  private musicVolume = 0.25;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  configure(opts: { pack?: string; volume?: number; musicVolume?: number; muted?: boolean }) {
    if (opts.pack) this.pack = opts.pack;
    if (opts.volume != null) this.volume = opts.volume;
    if (opts.musicVolume != null) {
      this.musicVolume = opts.musicVolume;
      if (this.musicGain) this.musicGain.gain.value = this.muted ? 0 : this.musicVolume * 0.12;
    }
    if (opts.muted != null) {
      this.muted = opts.muted;
      if (this.musicGain) this.musicGain.gain.value = this.muted ? 0 : this.musicVolume * 0.12;
    }
  }

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.muted ? 0 : this.musicVolume * 0.12;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  play(name: SoundName) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const pack = PACKS[this.pack] || PACKS['sound-classic'];
    const specs = pack.sound(name);
    for (const spec of specs) this.tone(spec);
  }

  private tone(spec: ToneSpec) {
    const ctx = this.ctx!;
    const start = ctx.currentTime + (spec.delay || 0);
    const gain = ctx.createGain();
    const peak = (spec.gain ?? 0.3) * this.volume;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + spec.dur);
    gain.connect(this.master!);

    if (spec.noise) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoise(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      src.connect(filter);
      filter.connect(gain);
      src.start(start);
      src.stop(start + spec.dur);
      return;
    }
    const osc = ctx.createOscillator();
    osc.type = spec.type || 'sine';
    osc.frequency.setValueAtTime(spec.freq, start);
    if (spec.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, spec.slideTo), start + spec.dur);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + spec.dur + 0.02);
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return buffer;
  }

  startMusic(kind: 'menu' | 'game' | 'chaos' = 'menu') {
    const ctx = this.ensure();
    if (!ctx || !this.musicGain) return;
    this.stopMusic();
    const chords: number[][] = kind === 'chaos'
      ? [[220, 277.18, 329.63], [233.08, 293.66, 349.23], [207.65, 261.63, 311.13], [246.94, 311.13, 369.99]]
      : kind === 'game'
        ? [[196, 246.94, 293.66], [174.61, 220, 261.63], [146.83, 185, 220], [164.81, 207.65, 246.94]]
        : [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]];
    chords.forEach((chord, idx) => {
      const start = ctx.currentTime + idx * 6;
      for (const freq of chord) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.5, start + 2);
        g.gain.linearRampToValueAtTime(0.0001, start + 6);
        osc.connect(g);
        g.connect(this.musicGain!);
        osc.start(start);
        osc.stop(start + 6.1);
        this.musicNodes.push({ osc, stop: () => { try { osc.stop(); } catch { /* already stopped */ } } });
      }
    });
  }

  stopMusic() {
    for (const n of this.musicNodes) n.stop();
    this.musicNodes = [];
  }
}

export const sound = new SoundEngine();
export type { SoundName };
