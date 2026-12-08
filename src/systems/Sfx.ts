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

type MusicMood = 'winter' | 'sunrise';

interface PadChord {
  /** Warm low-mid sine pad frequencies (Hz). */
  pad: number[];
  /** One sparse, delicate felt-bell note played halfway through the chord (Hz). */
  sparkle: number;
}

const MUSIC_CHORDS: Record<MusicMood, PadChord[]> = {
  // Calm, cozy winter progression (Fmaj7 -> Dm9 -> Am7 -> Cmaj7), ~4.8s per chord.
  winter: [
    { pad: [174.61, 220.0, 261.63, 329.63], sparkle: 523.25 },
    { pad: [146.83, 220.0, 261.63, 329.63], sparkle: 440.0 },
    { pad: [130.81, 196.0, 246.94, 329.63], sparkle: 392.0 },
    { pad: [164.81, 196.0, 246.94, 293.66], sparkle: 493.88 },
  ],
  // Warm, hopeful sunrise progression for ReunionScene.
  sunrise: [
    { pad: [174.61, 220.0, 261.63, 329.63], sparkle: 659.25 },
    { pad: [196.0, 246.94, 293.66, 392.0], sparkle: 587.33 },
    { pad: [130.81, 196.0, 261.63, 329.63], sparkle: 523.25 },
    { pad: [174.61, 220.0, 261.63, 349.23], sparkle: 587.33 },
  ],
};

class Sfx {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicBus?: GainNode;
  private _muted = false;
  private musicTimer?: ReturnType<typeof setInterval>;
  private musicMood: MusicMood | null = null;
  private chordIndex = 0;

  get muted(): boolean {
    return this._muted;
  }

  set muted(value: boolean) {
    this._muted = value;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0 : 0.35, this.ctx.currentTime, 0.03);
    }
  }

  /**
   * Start a calm, slow-breathing ambient winter pad (low-passed sine chords
   * with slow 1.8s fade-ins and zero harsh attacks). Muted by `M`.
   */
  startMusic(mood: MusicMood = 'winter'): void {
    if (typeof window === 'undefined') return;
    if (this.musicTimer && this.musicMood === mood) return;
    this.stopMusic();
    this.musicMood = mood;
    this.chordIndex = 0;
    // Play first chord softly once audio is active, then breathe every 4.8s.
    this.playPadChord();
    this.musicTimer = setInterval(() => this.playPadChord(), 4800);
  }

  stopMusic(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = undefined;
    }
    this.musicMood = null;
  }

  private playPadChord(): void {
    if (this._muted || !this.musicMood) return;
    if (!this.ctx || this.ctx.state !== 'running' || !this.musicBus) return;
    try {
      const ctx = this.ctx;
      const chords = MUSIC_CHORDS[this.musicMood];
      const chord = chords[this.chordIndex % chords.length];
      this.chordIndex += 1;

      const t0 = ctx.currentTime + 0.05;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 680;
      filter.Q.value = 0.5;
      filter.connect(this.musicBus);

      // Slow-breathing warm sine chord (1.8s attack, 3.8s release, gentle overlap).
      const perVoice = 0.065 / chord.pad.length;
      chord.pad.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        // Tiny shimmer detune on alternating voices for warmth.
        osc.detune.setValueAtTime(idx % 2 === 0 ? -3 : 3, t0);
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(perVoice, t0 + 1.8);
        env.gain.linearRampToValueAtTime(perVoice * 0.75, t0 + 3.4);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.6);
        osc.connect(env).connect(filter);
        osc.start(t0);
        osc.stop(t0 + 5.7);
      });

      // One whisper-soft felt note halfway through the chord for gentle movement.
      const s0 = t0 + 2.2;
      const bell = ctx.createOscillator();
      const bellEnv = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(chord.sparkle, s0);
      bellEnv.gain.setValueAtTime(0.0001, s0);
      bellEnv.gain.linearRampToValueAtTime(0.022, s0 + 0.09);
      bellEnv.gain.exponentialRampToValueAtTime(0.0001, s0 + 2.6);
      bell.connect(bellEnv).connect(filter);
      bell.start(s0);
      bell.stop(s0 + 2.7);
    } catch {
      /* audio is optional */
    }
  }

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
        this.master.gain.value = this._muted ? 0 : 0.35;
        this.master.connect(this.ctx.destination);
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 0.85;
        this.musicBus.connect(this.master);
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
  /** Icy chime: a bell-like ding (fundamental + inharmonic partials) with a tiny sparkle on top. */
  coin(): void {
    this.play([
      { wave: 'sine', from: 1568, ms: 420, gain: 0.22 },
      { wave: 'sine', from: 1568 * 2.76, ms: 180, gain: 0.07 },
      { wave: 'sine', from: 1568 * 5.4, ms: 90, gain: 0.035 },
      { wave: 'triangle', from: 2637, ms: 260, gain: 0.08, delay: 55 },
      { wave: 'sine', from: 3951, ms: 120, gain: 0.04, delay: 110 },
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
  checkpoint(): void {
    [440, 587.33, 880].forEach((f, i) =>
      this.play([{ wave: 'triangle', from: f, ms: 200, gain: 0.22, delay: i * 65 }]),
    );
  }
  win(): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      this.play([{ wave: 'square', from: f, ms: 160, gain: 0.14, delay: i * 90 }]),
    );
  }
  /** Soft radio blip for typed-out story text. */
  blip(): void {
    this.play([{ wave: 'square', from: 660, ms: 22, gain: 0.04 }]);
  }

  /**
   * A dramatic, synthesized "FAHHHH": a breathy "f" (filtered noise) that
   * opens into a sliding "ahh" vowel (sawtooth through three formant filters).
   */
  die(): void {
    if (this.muted) return;
    const ctx = this.audio();
    if (!ctx || !this.master) return;
    try {
      const t0 = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.value = 0.75;
      out.connect(this.master);

      // "F": a short breath of high noise.
      const fLen = Math.floor(ctx.sampleRate * 0.22);
      const fBuf = ctx.createBuffer(1, fLen, ctx.sampleRate);
      const fData = fBuf.getChannelData(0);
      for (let i = 0; i < fLen; i++) fData[i] = Math.random() * 2 - 1;
      const fSrc = ctx.createBufferSource();
      fSrc.buffer = fBuf;
      const fFilter = ctx.createBiquadFilter();
      fFilter.type = 'bandpass';
      fFilter.frequency.value = 5000;
      fFilter.Q.value = 0.8;
      const fGain = ctx.createGain();
      fGain.gain.setValueAtTime(0.001, t0);
      fGain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.06);
      fGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      fSrc.connect(fFilter).connect(fGain).connect(out);
      fSrc.start(t0);

      // "AHHHH": a voice-like buzz that slides down in pitch, with vibrato.
      const a0 = t0 + 0.14;
      const dur = 1.25;
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(260, a0);
      voice.frequency.exponentialRampToValueAtTime(230, a0 + 0.35);
      voice.frequency.exponentialRampToValueAtTime(120, a0 + dur);
      const vib = ctx.createOscillator();
      vib.frequency.value = 5.5;
      const vibDepth = ctx.createGain();
      vibDepth.gain.setValueAtTime(0, a0);
      vibDepth.gain.linearRampToValueAtTime(9, a0 + 0.5);
      vib.connect(vibDepth).connect(voice.frequency);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, a0);
      env.gain.exponentialRampToValueAtTime(0.9, a0 + 0.08);
      env.gain.setValueAtTime(0.9, a0 + dur * 0.55);
      env.gain.exponentialRampToValueAtTime(0.001, a0 + dur);
      voice.connect(env);

      // Formants of an open "a" vowel.
      for (const [freq, q, gain] of [
        [800, 6, 1],
        [1150, 7, 0.6],
        [2900, 9, 0.25],
      ] as const) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = gain;
        env.connect(bp).connect(g).connect(out);
      }

      voice.start(a0);
      vib.start(a0);
      voice.stop(a0 + dur + 0.05);
      vib.stop(a0 + dur + 0.05);
    } catch {
      /* audio is optional */
    }
  }
}

export const sfx = new Sfx();
