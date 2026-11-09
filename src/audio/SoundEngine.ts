export interface SoundTrigger {
  type:
    | 'whistle'
    | 'serve_hit'
    | 'spike'
    | 'pass'
    | 'set'
    | 'block'
    | 'floor'
    | 'net'
    | 'cheer'
    | string;
  intensity: number;
}

export type CrowdAudioReactionKind =
  | 'spike_roar'
  | 'block_cheer'
  | 'ace_eruption'
  | 'home_chant'
  | 'disappointment_groan'
  | 'match_victory';

/**
 * Procedural Web Audio + SpeechSynthesis Commentary & Stadium Crowd Soundscape Engine
 * Delivers dynamic arena ambience, rally tension swells, applause bursts, supporter drum chants,
 * spike/block roars, referee whistles, and victory stadium eruptions without external MP3 assets.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.8;
  private crowdVolume = 0.55;
  private announcerEnabled = true;
  private crowdGainNode: GainNode | null = null;
  private crowdFilterNode: BiquadFilterNode | null = null;
  private crowdSourceNode: AudioBufferSourceNode | null = null;
  private baseDensityFactor = 0.85;
  private noiseBufferCache: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBufferCache && this.noiseBufferCache.sampleRate === ctx.sampleRate) {
      return this.noiseBufferCache;
    }
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Pink/brownish stadium crowd murmur spectrum
      data[i] = (lastOut + 0.045 * white) / 1.045;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    this.noiseBufferCache = buffer;
    return buffer;
  }

  public configure(sfxVol: number, crowdVol: number, announcer: boolean): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    this.crowdVolume = Math.max(0, Math.min(1, crowdVol));
    this.announcerEnabled = announcer;
    if (this.crowdGainNode && this.ctx) {
      this.crowdGainNode.gain.setTargetAtTime(
        this.crowdVolume * 0.08 * this.baseDensityFactor,
        this.ctx.currentTime,
        0.12
      );
    }
  }

  public setConfig(masterVol: number, sfxVol: number, announcer: boolean): void {
    const clampedMaster = Math.max(0, Math.min(1, masterVol));
    this.configure(clampedMaster * sfxVol, clampedMaster * 0.65, announcer);
  }

  public startCrowdAmbience(densityFactor = 0.85): void {
    const ctx = this.ensureContext();
    if (!ctx || this.crowdSourceNode) return;
    this.baseDensityFactor = Math.max(0, Math.min(1.2, densityFactor));
    if (this.baseDensityFactor <= 0.02) return;

    const noiseBuffer = this.getSharedNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = this.crowdVolume * 0.075 * this.baseDensityFactor;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.crowdSourceNode = src;
    this.crowdFilterNode = filter;
    this.crowdGainNode = gain;
  }

  /**
   * Modulates live stadium crowd tension & brightness during long rallies or Set/Match Point.
   */
  public setCrowdTension(rallyContacts: number, isHighStakesPoint: boolean): void {
    if (!this.ctx || !this.crowdFilterNode || !this.crowdGainNode) return;
    const now = this.ctx.currentTime;
    const contactBoost = Math.min(1, Math.max(0, (rallyContacts - 2) / 10));
    const stakesBoost = isHighStakesPoint ? 0.35 : 0;
    const excitement = Math.min(1.25, contactBoost + stakesBoost);

    const targetCutoff = 520 + excitement * 780;
    const targetGain =
      this.crowdVolume * (0.075 + excitement * 0.065) * Math.max(0.15, this.baseDensityFactor);

    this.crowdFilterNode.frequency.setTargetAtTime(targetCutoff, now, 0.25);
    this.crowdGainNode.gain.setTargetAtTime(targetGain, now, 0.25);
  }

  public stopCrowdAmbience(): void {
    if (this.crowdSourceNode) {
      try {
        this.crowdSourceNode.stop();
        this.crowdSourceNode.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.crowdSourceNode = null;
      this.crowdGainNode = null;
      this.crowdFilterNode = null;
    }
  }

  /**
   * Triggers varied, event-specific stadium crowd audio reactions (spike roars, block cheers,
   * rhythmic supporter chants, sympathetic groans, and championship victory eruptions).
   */
  public playCrowdReaction(kind: CrowdAudioReactionKind, intensity = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || this.crowdVolume <= 0.01 || this.baseDensityFactor <= 0.04) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, intensity) * this.crowdVolume * Math.max(0.25, this.baseDensityFactor);
    const noiseBuf = this.getSharedNoiseBuffer(ctx);

    if (kind === 'spike_roar' || kind === 'ace_eruption') {
      // Explosive rising stadium cheer + crisp applause burst
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now);
      bp.frequency.exponentialRampToValueAtTime(1480, now + 0.32);
      bp.frequency.exponentialRampToValueAtTime(760, now + 1.45);
      bp.Q.value = 0.85;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28 * vol, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.55);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.6);

      if (kind === 'ace_eruption') {
        // Celebratory supporter air-horn / brass accent
        this.playSupporterHornNote(ctx, now + 0.06, 440, 0.28, 0.07 * vol);
        this.playSupporterHornNote(ctx, now + 0.22, 554.37, 0.42, 0.08 * vol);
      }
    } else if (kind === 'block_cheer') {
      // Deep resonant "ROOF!" stadium roar + double clap
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + 1.25);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32 * vol, now + 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);

      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.35);

      // Low stadium drum boom
      this.playSupporterDrumHit(ctx, now, 78, 0.22 * vol);
      this.playSupporterDrumHit(ctx, now + 0.22, 74, 0.18 * vol);
    } else if (kind === 'home_chant') {
      // Synchronized supporter drum + clap cadence (BOOM - BOOM - CLAP!)
      this.playSupporterDrumHit(ctx, now, 84, 0.2 * vol);
      this.playSupporterDrumHit(ctx, now + 0.26, 84, 0.2 * vol);
      this.playClapBurst(ctx, now + 0.52, 0.22 * vol);
    } else if (kind === 'disappointment_groan') {
      // Sympathetic home-crowd descending murmur + away supporter applause
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(740, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.95);
      bp.Q.value = 1.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18 * vol, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.05);
    } else if (kind === 'match_victory') {
      // Full international championship eruption + supporter drums + brass fanfare
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(800, now);
      bp.frequency.exponentialRampToValueAtTime(1650, now + 0.45);
      bp.frequency.exponentialRampToValueAtTime(920, now + 2.6);
      bp.Q.value = 0.65;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.36 * vol, now + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.75);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 2.8);

      [0, 0.28, 0.56, 0.84].forEach((offset, idx) => {
        this.playSupporterDrumHit(ctx, now + offset, idx % 2 === 0 ? 82 : 96, 0.2 * vol);
      });
      this.playSupporterHornNote(ctx, now + 0.1, 523.25, 0.35, 0.08 * vol);
      this.playSupporterHornNote(ctx, now + 0.35, 659.25, 0.35, 0.08 * vol);
      this.playSupporterHornNote(ctx, now + 0.6, 783.99, 0.75, 0.095 * vol);
    }
  }

  private playSupporterDrumHit(
    ctx: AudioContext,
    startTime: number,
    freqHz: number,
    gainPeak: number
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz * 1.35, startTime);
    osc.frequency.exponentialRampToValueAtTime(freqHz * 0.62, startTime + 0.19);
    g.gain.setValueAtTime(gainPeak, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.21);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.22);
  }

  private playClapBurst(ctx: AudioContext, startTime: number, gainPeak: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getSharedNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1450, startTime);
    hp.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);

    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + 0.2);
  }

  private playSupporterHornNote(
    ctx: AudioContext,
    startTime: number,
    freqHz: number,
    duration: number,
    gainPeak: number
  ): void {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freqHz, startTime);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freqHz * 3.2, startTime);

    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playTrigger(trigger: SoundTrigger): void {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxVolume <= 0.01) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, trigger.intensity) * this.sfxVolume;

    switch (trigger.type) {
      case 'whistle': {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(2820, now);
        osc2.frequency.setValueAtTime(2960, now);
        osc1.frequency.exponentialRampToValueAtTime(2740, now + 0.28);
        osc2.frequency.exponentialRampToValueAtTime(2880, now + 0.28);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18 * vol, now + 0.02);
        gain.gain.setValueAtTime(0.16 * vol, now + 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.35);
        osc2.stop(now + 0.35);
        break;
      }

      case 'spike':
      case 'serve': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(trigger.type === 'spike' ? 165 : 140, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);

        gain.gain.setValueAtTime(0.45 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);

        const snapOsc = ctx.createOscillator();
        const snapGain = ctx.createGain();
        snapOsc.type = 'sawtooth';
        snapOsc.frequency.setValueAtTime(620, now);
        snapOsc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
        snapGain.gain.setValueAtTime(0.18 * vol, now);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        snapOsc.connect(snapGain);
        snapGain.connect(ctx.destination);
        snapOsc.start(now);
        snapOsc.stop(now + 0.06);
        break;
      }

      case 'pass':
      case 'set': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(trigger.type === 'set' ? 240 : 185, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);

        gain.gain.setValueAtTime(0.26 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }

      case 'block':
      case 'floor':
      case 'net': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = trigger.type === 'net' ? 'sawtooth' : 'sine';
        const startFreq = trigger.type === 'block' ? 130 : trigger.type === 'floor' ? 98 : 90;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);

        gain.gain.setValueAtTime(0.32 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }

      case 'cheer': {
        this.playCrowdReaction('spike_roar', trigger.intensity);
        break;
      }

      case 'sneaker_squeak': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1950, now);
        osc.frequency.linearRampToValueAtTime(2420, now + 0.045);
        gain.gain.setValueAtTime(0.05 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
        break;
      }
    }
  }

  public playMenuClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.04);
    gain.gain.setValueAtTime(0.08 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public speakCommentary(line: string): void {
    if (!this.announcerEnabled || !line) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.rate = 1.08;
      utterance.pitch = 1.02;
      utterance.volume = Math.min(1, this.sfxVolume * 0.85);
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted platforms
    }
  }
}

export const soundEngine = new SoundEngine();
