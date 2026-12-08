/**
 * Tiny WebAudio synthesiser: every sound in Decodify is generated in code, so
 * there are no audio files to license or load.
 *
 * The AudioContext is created lazily on the first sound (browsers only allow
 * audio after a user gesture, and the first keypress counts). Every call is
 * wrapped so a missing or blocked audio device can never crash the game.
 */

type Wave = OscillatorType;

interface Tone {
  wave: Wave;
  from: number;
  to?: number;
  ms: number;
  gain?: number;
  delay?: number;
}

class Sfx {
  private ctx?: AudioContext;
  private master?: GainNode;
  muted = false;

  private audio(): AudioContext | undefined {
    if (typeof window === 'undefined') return undefined;
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return undefined;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.35;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return undefined;
    }
  }

  private play(tones: Tone[]): void {
    if (this.muted) return;
    const ctx = this.audio();
    if (!ctx || !this.master) return;
    try {
      for (const t of tones) {
        const start = ctx.currentTime + (t.delay ?? 0) / 1000;
        const end = start + t.ms / 1000;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = t.wave;
        osc.frequency.setValueAtTime(t.from, start);
        if (t.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), end);
        gain.gain.setValueAtTime(t.gain ?? 0.5, start);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(gain).connect(this.master);
        osc.start(start);
        osc.stop(end + 0.02);
      }
    } catch {
      /* audio is optional */
    }
  }

  private noise(ms: number, gain = 0.35, highpass = 1200): void {
    if (this.muted) return;
    const ctx = this.audio();
    if (!ctx || !this.master) return;
    try {
      const length = Math.floor((ctx.sampleRate * ms) / 1000);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpass;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(this.master);
      src.start();
    } catch {
      /* audio is optional */
    }
  }

  jump(): void {
    this.play([{ wave: 'square', from: 320, to: 640, ms: 110, gain: 0.18 }]);
  }
  coin(): void {
    this.play([
      { wave: 'square', from: 988, ms: 60, gain: 0.16 },
      { wave: 'square', from: 1319, ms: 120, gain: 0.16, delay: 60 },
    ]);
  }
  shard(): void {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.play([{ wave: 'triangle', from: f, ms: 180, gain: 0.3, delay: i * 70 }]),
    );
  }
  stomp(): void {
    this.play([{ wave: 'square', from: 220, to: 80, ms: 120, gain: 0.3 }]);
  }
  hurt(): void {
    this.play([{ wave: 'sawtooth', from: 300, to: 90, ms: 260, gain: 0.25 }]);
  }
  lantern(): void {
    this.play([
      { wave: 'sine', from: 180, to: 520, ms: 260, gain: 0.35 },
      { wave: 'triangle', from: 660, to: 990, ms: 220, gain: 0.12, delay: 40 },
    ]);
  }
  melt(): void {
    this.noise(220, 0.18, 2500);
  }
  refreeze(): void {
    this.play([{ wave: 'triangle', from: 1760, to: 1320, ms: 90, gain: 0.08 }]);
  }
  chill(): void {
    this.play([{ wave: 'sine', from: 900, to: 300, ms: 380, gain: 0.25 }]);
    this.noise(300, 0.1, 4000);
  }
  shatter(): void {
    this.noise(240, 0.3, 1800);
    this.play([{ wave: 'triangle', from: 2200, to: 900, ms: 140, gain: 0.12 }]);
  }
  spring(): void {
    this.play([{ wave: 'sine', from: 200, to: 900, ms: 180, gain: 0.3 }]);
  }
  win(): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      this.play([{ wave: 'square', from: f, ms: 160, gain: 0.14, delay: i * 90 }]),
    );
  }
  die(): void {
    this.play([{ wave: 'square', from: 440, to: 55, ms: 600, gain: 0.25 }]);
  }
}

export const sfx = new Sfx();
