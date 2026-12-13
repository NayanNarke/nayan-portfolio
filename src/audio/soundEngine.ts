// Evolving Studio Web Audio Soundscape & Tactile Micro-SFX Engine

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private scrollFilter: BiquadFilterNode | null = null;
  private scrollGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private delayNode: DelayNode | null = null;

  private enabled = true;
  private unlocked = false;
  private lastHoverAt = 0;
  private lastThreadHoverAt = 0;
  private lastStageAt = 0;
  private motifTimer: number | null = null;
  private motifStep = 0;
  private currentProgress = 0;
  private listeners = new Set<(active: boolean) => void>();

  // D minor 9 / Fmaj9 warm harmonic palette
  private readonly SCALE = [293.66, 349.23, 440.0, 523.25, 659.25, 783.99, 880.0];
  // Generative ambient motif intervals
  private readonly MOTIF = [293.66, 440.0, 523.25, 349.23, 659.25, 440.0, 783.99, 523.25];

  public subscribe(cb: (active: boolean) => void): () => void {
    this.listeners.add(cb);
    cb(this.isActive());
    return () => this.listeners.delete(cb);
  }

  public isActive(): boolean {
    return this.enabled && this.unlocked;
  }

  private notify() {
    const active = this.isActive();
    this.listeners.forEach((cb) => cb(active));
  }

  private createImpulseResponse(ctx: AudioContext, seconds = 2.4, decay = 2.9): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Studio Convolution Reverb
      const convolver = ctx.createConvolver();
      convolver.buffer = this.createImpulseResponse(ctx, 2.4, 2.8);
      const reverbReturn = ctx.createGain();
      reverbReturn.gain.value = 0.28;
      convolver.connect(reverbReturn);
      reverbReturn.connect(master);
      this.convolver = convolver;

      // Warm Stereo Ping-Echo Feedback Loop for ambient chimes
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.42;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.34;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1400;
      delay.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delay);
      delayFilter.connect(convolver);
      delayFilter.connect(master);
      this.delayNode = delay;

      // Warm Ambient Harmonic Drone (Dm9)
      const ambGain = ctx.createGain();
      ambGain.gain.value = 0.055;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 260;
      ambFilter.Q.value = 0.9;
      ambFilter.connect(ambGain);
      ambGain.connect(master);
      ambGain.connect(convolver);
      this.ambientGain = ambGain;
      this.ambientFilter = ambFilter;

      const padNotes = [
        { freq: 73.42, type: 'sine' as OscillatorType, gain: 0.42, detune: -4 },
        { freq: 146.83, type: 'triangle' as OscillatorType, gain: 0.22, detune: 5 },
        { freq: 220.0, type: 'sine' as OscillatorType, gain: 0.2, detune: -6 },
        { freq: 261.63, type: 'sine' as OscillatorType, gain: 0.14, detune: 4 },
        { freq: 329.63, type: 'sine' as OscillatorType, gain: 0.11, detune: -3 },
      ];

      padNotes.forEach((n, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = n.type;
        osc.frequency.value = n.freq;
        osc.detune.value = n.detune;
        g.gain.value = n.gain;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.065 + idx * 0.022;
        lfoGain.gain.value = n.gain * 0.26;
        lfo.connect(lfoGain);
        lfoGain.connect(g.gain);
        lfo.start();

        osc.connect(g);
        g.connect(ambFilter);
        osc.start();
      });

      // Scroll-velocity silk whisper layer
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const out = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        out[i] = (b0 + b1 + b2 + white * 0.08) * 0.24;
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const sFilter = ctx.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.value = 500;
      sFilter.Q.value = 1.4;

      const sGain = ctx.createGain();
      sGain.gain.value = 0.0001;

      noiseSrc.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(master);
      sGain.connect(convolver);
      noiseSrc.start();

      this.scrollFilter = sFilter;
      this.scrollGain = sGain;

      // Evolving Generative Felt-Bell Motif (keeps ambient music alive & intriguing)
      this.motifTimer = window.setInterval(() => {
        if (!this.enabled || !this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
        this.playAmbientMotifNote();
      }, 3600);
    }
    return this.ctx;
  }

  private playAmbientMotifNote() {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Shift octave slightly upward in the middle Creative Lab / Process sections
    const octaveMult = this.currentProgress > 0.55 && this.currentProgress < 0.85 ? 1.5 : 1.0;
    const freq = this.MOTIF[this.motifStep % this.MOTIF.length] * octaveMult;
    this.motifStep++;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

    osc.connect(g);
    if (this.delayNode) g.connect(this.delayNode);
    if (this.convolver) g.connect(this.convolver);
    osc.start(now);
    osc.stop(now + 2.3);
  }

  public unlock() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (!this.unlocked) {
      this.unlocked = true;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.88, now + 1.4);
      this.playAmbientMotifNote();
      this.notify();
    }
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      if (ctx.state === 'suspended' && this.enabled) {
        void ctx.resume();
      }
      this.unlocked = true;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(this.enabled ? 0.88 : 0.0001, now + 0.45);
    }
    if (this.enabled) {
      this.playClick();
    }
    this.notify();
    return this.enabled;
  }

  public playHover() {
    if (!this.enabled || !this.unlocked || !this.ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 55) return;
    this.lastHoverAt = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1380, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.028);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playClick() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (!this.unlocked) this.unlock();

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(175, now);
    sub.frequency.exponentialRampToValueAtTime(56, now + 0.065);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.11, now + 0.004);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.08);

    const hi = ctx.createOscillator();
    const hiG = ctx.createGain();
    hi.type = 'triangle';
    hi.frequency.setValueAtTime(1046.5, now);
    hi.frequency.exponentialRampToValueAtTime(523.25, now + 0.04);
    hiG.gain.setValueAtTime(0.001, now);
    hiG.gain.linearRampToValueAtTime(0.045, now + 0.003);
    hiG.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    hi.connect(hiG);
    hiG.connect(this.masterGain);
    if (this.convolver) hiG.connect(this.convolver);
    hi.start(now);
    hi.stop(now + 0.055);
  }

  /** Glassy debris burst: band-passed noise sweep over a sub-bass thump. */
  public playShatter(intensity = 1) {
    if (!this.enabled || !this.unlocked || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amp = Math.min(1.3, Math.max(0.3, intensity));

    const len = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Crackly, decaying noise
      const decay = Math.pow(1 - i / len, 2.6);
      data[i] = (Math.random() * 2 - 1) * decay * (Math.random() < 0.12 ? 1 : 0.35);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(5200, now);
    bp.frequency.exponentialRampToValueAtTime(700, now + 0.5);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.09 * amp, now + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    if (this.convolver) ng.connect(this.convolver);
    noise.start(now);
    noise.stop(now + 0.6);

    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(120, now);
    boom.frequency.exponentialRampToValueAtTime(38, now + 0.25);
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(0.16 * amp, now + 0.008);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    boom.connect(bg);
    bg.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + 0.32);
  }

  public playThreadPluck(intensity = 1, isHover = false) {
    if (!this.enabled || !this.unlocked || !this.ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (isHover && nowMs - this.lastThreadHoverAt < 180) return;
    if (isHover) this.lastThreadHoverAt = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = this.SCALE[Math.floor(Math.random() * this.SCALE.length)] * (isHover ? 1.5 : 1);

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const peak = (isHover ? 0.018 : 0.068) * Math.min(1.4, intensity);
    const dur = isHover ? 0.38 : 1.05;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const overG = ctx.createGain();
    overG.gain.value = 0.25;

    osc.connect(g);
    overtone.connect(overG);
    overG.connect(g);
    g.connect(this.masterGain);
    if (this.delayNode && !isHover) g.connect(this.delayNode);
    if (this.convolver) g.connect(this.convolver);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + dur + 0.02);
    overtone.stop(now + dur + 0.02);
  }

  public playMorph(stepIndex = 0) {
    if (!this.enabled || !this.unlocked || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const baseFreq = this.SCALE[stepIndex % this.SCALE.length];

    [baseFreq, baseFreq * 1.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.14);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.045 : 0.022, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

      osc.connect(g);
      g.connect(this.masterGain!);
      if (this.delayNode) g.connect(this.delayNode);
      if (this.convolver) g.connect(this.convolver);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  public playStageTick(step = 0) {
    if (!this.enabled || !this.unlocked || !this.ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastStageAt < 220) return;
    this.lastStageAt = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = this.SCALE[step % this.SCALE.length] * 2;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(g);
    g.connect(this.masterGain);
    if (this.convolver) g.connect(this.convolver);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public updateScroll(velocity: number, progress: number) {
    this.currentProgress = progress;
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const speed = Math.min(1, Math.abs(velocity) / 38);

    if (this.ambientFilter) {
      const targetCutoff = 220 + progress * 280 + speed * 290;
      this.ambientFilter.frequency.setTargetAtTime(targetCutoff, now, 0.12);
    }

    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(0.055 + speed * 0.024, now, 0.15);
    }

    if (this.scrollGain && this.scrollFilter) {
      const whisperVol = speed > 0.03 ? 0.002 + speed * 0.024 : 0.0001;
      this.scrollGain.gain.setTargetAtTime(whisperVol, now, 0.08);
      this.scrollFilter.frequency.setTargetAtTime(420 + speed * 780, now, 0.08);
    }
  }

  public dispose() {
    if (this.motifTimer !== null) {
      window.clearInterval(this.motifTimer);
    }
  }
}

export const soundEngine = new SoundEngine();
