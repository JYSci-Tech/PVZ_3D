/**
 * Procedural Web Audio Synthesizer inspired by the Bilibili video's custom-synthesized audio:
 * - High-RPM MG42-style organic-mechanical Gatling Pea "buzzsaw" fire sound
 * - Crisp hitmarker ticks, headshot crunches, metallic Buckethead clanks
 * - Barrel overheat steam hiss & manual vent whoosh
 * - Cherry Bomb / Jalapeno fiery explosions & supply pickup chimes
 * - Atmospheric night yard wind & distant crickets ambience
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.initialized = false;
    this.steamGain = null;
    this.steamFilter = null;
    this.ambienceStarted = false;
    this.lastHitSoundTime = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Dynamics compressor keeps 2400 RPM rapid-fire super punchy without ever clipping
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.08;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;

    this.compressor.connect(this.master);
    this.master.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise buffer for mechanical snap, steam, explosions
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._setupContinuousSteam();
    this._setupNightAmbience();
    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  _setupContinuousSteam() {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    this.steamFilter = this.ctx.createBiquadFilter();
    this.steamFilter.type = 'bandpass';
    this.steamFilter.frequency.value = 2600;
    this.steamFilter.Q.value = 1.4;

    this.steamGain = this.ctx.createGain();
    this.steamGain.gain.value = 0.0001;

    src.connect(this.steamFilter);
    this.steamFilter.connect(this.steamGain);
    this.steamGain.connect(this.compressor);
    src.start();
  }

  _setupNightAmbience() {
    if (!this.ctx || !this.noiseBuffer || this.ambienceStarted) return;
    this.ambienceStarted = true;

    // Gentle cool night breeze
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 280;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.045;

    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.compressor);
    wind.start();
  }

  /**
   * Update continuous barrel heat steam hiss (heat 0..1)
   */
  updateSteam(heat, overheated) {
    if (!this.initialized || !this.steamGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = overheated
      ? 0.22
      : heat > 0.55
        ? Math.pow((heat - 0.55) / 0.45, 1.5) * 0.14
        : 0.0001;
    this.steamGain.gain.setTargetAtTime(target, now, 0.08);
    if (this.steamFilter) {
      this.steamFilter.frequency.setTargetAtTime(overheated ? 1900 : 2400 + heat * 1100, now, 0.1);
    }
  }

  /**
   * Iconic MG42 × Gatling Pea shot!
   * Layered hollow organic pneumatic pop + tight mechanical bolt snap + mode timbre.
   */
  playPeaShot(mode = 'normal', rpmRatio = 0.5, panSide = 0, powerRatio = 0) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    let dest = this.compressor;
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = panSide * 0.26;
      panner.connect(this.compressor);
      dest = panner;
    }

    // 1. Punchy organic pea "THWUMP" — deepens & hits harder as Damage Level rises!
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = mode === 'fire' || mode === 'frostfire' ? 'sawtooth' : 'triangle';

    const jitter = (Math.random() - 0.5) * 26;
    const rawFreq = mode === 'overdrive'
      ? 250 + rpmRatio * 90 + jitter
      : mode === 'fire'
        ? 195 + jitter
        : mode === 'ice'
          ? 340 + jitter
          : 225 + rpmRatio * 55 + jitter;
    // Higher damage level shifts core body lower & heavier like a heavy autocannon
    const baseFreq = rawFreq * (1 - powerRatio * 0.24);

    osc.frequency.setValueAtTime(baseFreq * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(44, baseFreq * 0.30), now + 0.048 + powerRatio * 0.018);

    oscGain.gain.setValueAtTime(0.24 + powerRatio * 0.12, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.052 + powerRatio * 0.02);

    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.075);

    // 2. Crisp MG42 mechanical bolt transient & air crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = mode === 'fire' ? 1150 : mode === 'ice' ? 3200 : 1650 + rpmRatio * 750 - powerRatio * 280;
    filter.Q.value = mode === 'fire' ? 0.9 : 1.5;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime((mode === 'fire' ? 0.26 : 0.19) + powerRatio * 0.07, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038 + powerRatio * 0.012);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now, Math.random() * 1.4, 0.055);
  }

  /**
   * Tactical hitmarker + impact feedback (flesh / headshot / metal bucket / cone / kill)
   */
  playHit({ headshot = false, armor = 'none', kill = false } = {}) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Slight throttle at extreme 2400 RPM so hitmarkers stay super crisp
    if (!kill && now - this.lastHitSoundTime < 0.028) return;
    this.lastHitSoundTime = now;

    // Crisp FPS hitmarker tick
    const tick = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    tick.type = 'sine';
    const f = kill ? 1480 : headshot ? 1240 : 880;
    tick.frequency.setValueAtTime(f, now);
    tick.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.032);
    tGain.gain.setValueAtTime(kill ? 0.22 : headshot ? 0.18 : 0.13, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    tick.connect(tGain);
    tGain.connect(this.compressor);
    tick.start(now);
    tick.stop(now + 0.04);

    // Metallic Buckethead *CLANK*
    if (armor === 'bucket') {
      const m1 = this.ctx.createOscillator();
      const m2 = this.ctx.createOscillator();
      const mGain = this.ctx.createGain();
      m1.type = 'square';
      m2.type = 'triangle';
      const base = 620 + Math.random() * 140;
      m1.frequency.setValueAtTime(base, now);
      m2.frequency.setValueAtTime(base * 1.47, now);
      mGain.gain.setValueAtTime(0.11, now);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      m1.connect(mGain);
      m2.connect(mGain);
      mGain.connect(this.compressor);
      m1.start(now);
      m2.start(now);
      m1.stop(now + 0.095);
      m2.stop(now + 0.095);
    } else if (armor === 'cone') {
      // Hollow plastic thwack
      const cOsc = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      cOsc.type = 'triangle';
      cOsc.frequency.setValueAtTime(420, now);
      cOsc.frequency.exponentialRampToValueAtTime(190, now + 0.045);
      cGain.gain.setValueAtTime(0.14, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      cOsc.connect(cGain);
      cGain.connect(this.compressor);
      cOsc.start(now);
      cOsc.stop(now + 0.055);
    }

    // Kill confirmation low-punch + sparkle chime
    if (kill) {
      const kOsc = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kOsc.type = 'triangle';
      kOsc.frequency.setValueAtTime(160, now);
      kOsc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
      kGain.gain.setValueAtTime(0.22, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kOsc.connect(kGain);
      kGain.connect(this.compressor);
      kOsc.start(now);
      kOsc.stop(now + 0.13);
    }
  }

  /**
   * Overheat alarm + pressurized steam hiss
   */
  playOverheat() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 1.1);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    noise.start(now, 0, 1.2);
  }

  /**
   * Cherry Bomb / Jalapeno deep explosion
   */
  playExplosion() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Sub-bass boom
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    sGain.gain.setValueAtTime(0.65, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(sGain);
    sGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.75);

    // Explosion roar
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.9);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.compressor);
    noise.start(now, 0, 1.0);
  }

  /**
   * Supply crate pickup / upgrade chime
   */
  playPowerup() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /**
   * Eerie PVZ zombie wave groan
   */
  playZombieGroan() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    const startF = 95 + Math.random() * 25;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.linearRampToValueAtTime(startF * 1.18, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.65, now + 0.95);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(280, now + 0.9);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 1.05);
  }

  /**
   * Global 5s Ice-Shroom Absolute-Zero Freeze Ultimate Sound!
   * Shimmering crystalline bell cascade + frosty blizzard wind sweep + deep ice-lock crack!
   */
  playFreezeUltimate() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Deep ice-lock impact thump
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(175, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.55);
    sGain.gain.setValueAtTime(0.45, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(sGain);
    sGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.65);

    // 2. Crystalline frost chimes cascading upward
    const freqs = [880, 1174.66, 1567.98, 2093.0, 2637.02];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, t + 0.65);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.76);
    });

    // 3. Sweeping arctic blizzard wind rush
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4200, now);
    bp.frequency.exponentialRampToValueAtTime(750, now + 1.35);
    bp.Q.value = 1.6;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.36, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.compressor);
    noise.start(now, 0, 1.45);
  }

  /**
   * Barricade damage thud
   */
  playWallHit() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}
