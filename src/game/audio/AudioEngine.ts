import {
  DEFAULT_COLLECT_AUDIO_URL,
  IMAGE_SOUND_PROFILE_BY_URL,
  LEVEL_COLLECTIBLES,
  MENU_MUSIC_PLAYLIST,
  MENU_MUSIC_SECOND_URL,
  MENU_MUSIC_URL,
  MONSTER_ABILITY_AUDIO_URL,
  OFFICIAL_SOUNDTRACK_URL,
  REDBULL_AUDIO_URL,
} from '../assets/GameAssets';
import type { FeaturedImageSoundId } from '../assets/GameAssets';
import { LevelId, MonsterAIBehavior, MonsterFaceStyle } from '../types';

/**
 * Procedural Web Audio API sound synthesizer + 3D positional HRTF PannerNode audio engine.
 * Features:
 * - Official continuous background soundtrack with dedicated volume & smooth fade-in/out
 * - Layered ambience across 7 levels (including Water World submerged drips/splashes & Desert wind gusts)
 * - Dry footsteps and Water World splashy footsteps
 * - Special Monster Book discovery sound, Almond Drink Cup chime, Red Bull (isolated strictly from monster audio)
 * - Flashlight mechanical switch, interactive puzzle & locked exit door SFX
 * - Cinematic Jumpscare playing the catching monster's terrifying audio + impact sting
 * - Strict single-clip concurrency guard so voice recordings never overlap
 */
export type AmbientMode =
  | 'lobby'
  | 'warehouse'
  | 'pipes'
  | 'electrical'
  | 'office'
  | 'waterworld'
  | 'desert'
  | 'hospital'
  | 'underground'
  | 'finalzone';

const FORBIDDEN_MONSTER_AUDIO = new Set([
  REDBULL_AUDIO_URL,
  OFFICIAL_SOUNDTRACK_URL,
  DEFAULT_COLLECT_AUDIO_URL,
  MENU_MUSIC_URL,
  MENU_MUSIC_SECOND_URL,
]);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buzzGain: GainNode | null = null;
  private buzzOsc1: OscillatorNode | null = null;
  private buzzOsc2: OscillatorNode | null = null;
  private ventSource: AudioBufferSourceNode | null = null;
  private masterVolume = 0.78;
  private ambientStarted = false;
  private ambientMode: AmbientMode = 'lobby';
  private lastFootstepAt = 0;
  private lastHeartbeatAt = 0;
  private lastAmbientCreakAt = 0;

  // Official Background Soundtrack controller (continuous across levels)
  private musicAudioEl: HTMLAudioElement | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private musicVolume = 0.48;
  private musicPlaying = false;
  private musicDucked = false;
  private musicPauseTimer = 0;
  private musicConnectedToCtx = false;
  private musicBroken = false;
  private musicUrl = '';

  // Main Menu & Lobby ONLY music playlist (never plays during gameplay)
  private menuMusicEl: HTMLAudioElement | null = null;
  private menuMusicIndex = 0;
  private menuMusicErrors = new Set<number>();
  private menuMusicWanted = false;
  private menuMusicMuted = false;
  private menuMusicBroken = false;
  public onMenuMusicTrackChange?: (index: number) => void;
  private lastFeaturedSoundAt = 0;

  private customBuffers = new Map<string, AudioBuffer>();
  private pendingAudioLoads = new Map<string, Promise<AudioBuffer | null>>();
  private failedAudioUrls = new Set<string>();
  private silenceDipUntil = 0;
  private nextSilenceAt = 16;

  private activeVoice: {
    monsterId: string;
    stop: () => void;
  } | null = null;
  private activeCollectStop: (() => void) | null = null;

  private monsterNodes = new Map<
    string,
    {
      panner: PannerNode;
      voiceGain: GainNode;
      fxGain: GainNode;
      lastStepAt: number;
      lastDistantAt: number;
    }
  >();

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
    this.syncDirectMusicElementVolume();
    this.syncMenuMusicVolume();
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.applyMusicGain(0.08);
    this.syncMenuMusicVolume();
  }

  private syncMenuMusicVolume(): void {
    if (!this.menuMusicEl) return;
    if (this.menuMusicMuted || !this.menuMusicWanted) {
      this.menuMusicEl.volume = 0;
      return;
    }
    const v = Math.max(0, Math.min(0.68, this.musicVolume * 0.68 * this.masterVolume));
    this.menuMusicEl.volume = v;
  }

  public startMenuMusic(): void {
    if (typeof document === 'undefined') return;
    this.menuMusicWanted = true;
    // Never allow gameplay soundtrack to overlap menu music
    if (this.musicPlaying) {
      this.setSoundtrackPlaying(false, 0.15);
    }

    if (!this.menuMusicEl) {
      const playlist = MENU_MUSIC_PLAYLIST;
      const el = new Audio(playlist[this.menuMusicIndex % playlist.length]);
      el.loop = false;
      el.preload = 'auto';
      el.onended = () => {
        if (!this.menuMusicWanted) return;
        this.advanceMenuMusicTrack(false);
      };
      el.onerror = () => {
        this.menuMusicErrors.add(this.menuMusicIndex);
        if (this.menuMusicErrors.size >= playlist.length) {
          this.menuMusicBroken = true;
          return;
        }
        this.advanceMenuMusicTrack(false);
      };
      this.menuMusicEl = el;
    }
    this.syncMenuMusicVolume();
    if (!this.menuMusicMuted && !this.menuMusicBroken && this.menuMusicEl.paused) {
      this.menuMusicEl.play().catch(() => {});
    }
  }

  private advanceMenuMusicTrack(forcePlay: boolean): number {
    const playlist = MENU_MUSIC_PLAYLIST;
    if (playlist.length === 0) return 0;
    this.menuMusicIndex = (this.menuMusicIndex + 1) % playlist.length;
    if (this.menuMusicEl) {
      try {
        this.menuMusicEl.pause();
        this.menuMusicEl.src = playlist[this.menuMusicIndex];
        this.menuMusicEl.currentTime = 0;
        this.menuMusicEl.load();
      } catch {
        // ignore
      }
      this.syncMenuMusicVolume();
      if (
        (forcePlay || this.menuMusicWanted) &&
        !this.menuMusicMuted &&
        !this.menuMusicBroken
      ) {
        this.menuMusicEl.play().catch(() => {});
      }
    }
    this.onMenuMusicTrackChange?.(this.menuMusicIndex);
    return this.menuMusicIndex;
  }

  public nextMenuMusicTrack(): number {
    if (!this.menuMusicEl) {
      this.menuMusicIndex = (this.menuMusicIndex + 1) % Math.max(1, MENU_MUSIC_PLAYLIST.length);
      if (this.menuMusicWanted) {
        this.startMenuMusic();
      }
      return this.menuMusicIndex;
    }
    return this.advanceMenuMusicTrack(this.menuMusicWanted);
  }

  public getMenuMusicTrackIndex(): number {
    return this.menuMusicIndex;
  }

  public stopMenuMusic(): void {
    this.menuMusicWanted = false;
    if (this.menuMusicEl) {
      try {
        this.menuMusicEl.pause();
        this.menuMusicEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  public setMenuMusicMuted(muted: boolean): void {
    this.menuMusicMuted = muted;
    this.syncMenuMusicVolume();
    if (!this.menuMusicEl) return;
    if (muted) {
      try {
        this.menuMusicEl.pause();
      } catch {
        // ignore
      }
    } else if (this.menuMusicWanted && !this.menuMusicBroken && this.menuMusicEl.paused) {
      this.menuMusicEl.play().catch(() => {});
    }
  }

  public isMenuMusicMuted(): boolean {
    return this.menuMusicMuted;
  }

  private getEffectiveMusicGain(): number {
    if (!this.musicPlaying) return 0;
    const duckMult = this.musicDucked ? 0.55 : 1.0;
    // Balanced max ~0.34 so footsteps, flashlight, puzzles, and 3D monster cues remain crystal clear
    return Math.max(0, Math.min(0.4, this.musicVolume * 0.34 * duckMult));
  }

  private syncDirectMusicElementVolume(): void {
    if (!this.musicAudioEl || this.musicConnectedToCtx) return;
    this.musicAudioEl.volume = Math.max(
      0,
      Math.min(1, this.getEffectiveMusicGain() * this.masterVolume)
    );
  }

  private applyMusicGain(fadeSec: number): void {
    const target = this.getEffectiveMusicGain();
    if (this.musicGain && this.ctx && this.musicConnectedToCtx) {
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, Math.max(0.03, fadeSec * 0.35));
    } else if (this.musicAudioEl) {
      this.musicAudioEl.volume = Math.max(0, Math.min(1, target * this.masterVolume));
    }
  }

  /**
   * Starts or resumes the official background soundtrack continuously without restarting between rooms/levels.
   * Always stops Main Menu music first so they never play simultaneously.
   */
  public startSoundtrack(url: string = OFFICIAL_SOUNDTRACK_URL): void {
    this.stopMenuMusic();
    this.unlock();
    if (typeof document === 'undefined') return;

    if (!this.musicAudioEl || this.musicUrl !== url) {
      if (this.musicAudioEl) {
        try {
          this.musicAudioEl.pause();
          this.musicAudioEl.removeAttribute('src');
          this.musicAudioEl.load();
          this.musicSource?.disconnect();
          this.musicGain?.disconnect();
        } catch {
          // ignore
        }
        this.musicAudioEl = null;
        this.musicSource = null;
        this.musicGain = null;
        this.musicConnectedToCtx = false;
      }

      this.musicUrl = url;
      this.musicBroken = false;

      const el = new Audio();
      if (/^https?:\/\//i.test(url)) {
        el.crossOrigin = 'anonymous';
      }
      el.src = url;
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.onerror = () => {
        this.musicBroken = true;
      };
      this.musicAudioEl = el;

      if (this.ctx && this.masterGain) {
        try {
          this.musicSource = this.ctx.createMediaElementSource(el);
          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = 0;
          this.musicSource.connect(this.musicGain);
          this.musicGain.connect(this.masterGain);
          this.musicConnectedToCtx = true;
        } catch {
          this.musicConnectedToCtx = false;
        }
      }
    }

    this.setSoundtrackPlaying(true, 0.7);
  }

  public setSoundtrackPlaying(playing: boolean, fadeSec = 0.45): void {
    this.musicPlaying = playing;
    if (!this.musicAudioEl) return;
    window.clearTimeout(this.musicPauseTimer);

    if (playing) {
      this.unlock();
      if (this.musicAudioEl.paused && !this.musicBroken) {
        this.musicAudioEl.play().catch(() => {});
      }
      this.applyMusicGain(fadeSec);
    } else {
      this.applyMusicGain(fadeSec);
      const el = this.musicAudioEl;
      this.musicPauseTimer = window.setTimeout(() => {
        if (!this.musicPlaying && el && !el.paused) {
          el.pause();
        }
      }, Math.round(fadeSec * 1000) + 80);
    }
  }

  public setSoundtrackDuck(ducked: boolean): void {
    this.musicDucked = ducked;
    this.applyMusicGain(0.25);
  }

  public handleUserGesture(): void {
    this.unlock();
    if (
      this.menuMusicWanted &&
      !this.menuMusicMuted &&
      !this.musicPlaying &&
      this.menuMusicEl &&
      this.menuMusicEl.paused &&
      !this.menuMusicBroken
    ) {
      this.syncMenuMusicVolume();
      this.menuMusicEl.play().catch(() => {});
    }
    if (this.musicPlaying && this.musicAudioEl && this.musicAudioEl.paused && !this.musicBroken) {
      this.musicAudioEl.play().catch(() => {});
      this.applyMusicGain(0.35);
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public updateListener(
    px: number,
    py: number,
    pz: number,
    fx: number,
    fy: number,
    fz: number,
    ux: number,
    uy: number,
    uz: number
  ): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(px, t, 0.02);
      listener.positionY.setTargetAtTime(py, t, 0.02);
      listener.positionZ.setTargetAtTime(pz, t, 0.02);
      listener.forwardX.setTargetAtTime(fx, t, 0.02);
      listener.forwardY.setTargetAtTime(fy, t, 0.02);
      listener.forwardZ.setTargetAtTime(fz, t, 0.02);
      listener.upX.setTargetAtTime(ux, t, 0.02);
      listener.upY.setTargetAtTime(uy, t, 0.02);
      listener.upZ.setTargetAtTime(uz, t, 0.02);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(px, py, pz);
      listener.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  public startAmbientBuzz(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.ambientStarted) return;

    this.buzzGain = this.ctx.createGain();
    this.buzzGain.gain.value = 0.055;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    this.buzzOsc1 = this.ctx.createOscillator();
    this.buzzOsc1.type = 'sawtooth';
    this.buzzOsc1.frequency.value = 60;

    this.buzzOsc2 = this.ctx.createOscillator();
    this.buzzOsc2.type = 'triangle';
    this.buzzOsc2.frequency.value = 120.3;

    this.buzzOsc1.connect(filter);
    this.buzzOsc2.connect(filter);
    filter.connect(this.buzzGain);
    this.buzzGain.connect(this.masterGain);

    const sr = this.ctx.sampleRate;
    const len = sr * 3;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.4;
    }
    this.ventSource = this.ctx.createBufferSource();
    this.ventSource.buffer = buf;
    this.ventSource.loop = true;

    const ventFilter = this.ctx.createBiquadFilter();
    ventFilter.type = 'lowpass';
    ventFilter.frequency.value = 150;

    const ventGain = this.ctx.createGain();
    ventGain.gain.value = 0.35;

    this.ventSource.connect(ventFilter);
    ventFilter.connect(ventGain);
    ventGain.connect(this.buzzGain);

    this.buzzOsc1.start();
    this.buzzOsc2.start();
    this.ventSource.start();
    this.ambientStarted = true;
  }

  public setAmbientMode(mode: AmbientMode): void {
    this.ambientMode = mode;
    if (!this.ctx || !this.buzzOsc1 || !this.buzzOsc2) return;
    const t = this.ctx.currentTime;
    const tuning: Record<AmbientMode, [number, number]> = {
      lobby: [60, 120.3],
      warehouse: [48, 96.4],
      pipes: [42, 84.0],
      electrical: [50, 150.2],
      office: [64, 128.2],
      waterworld: [38, 76.2],
      desert: [34, 68.5],
      hospital: [55, 110.4],
      underground: [31, 62.1],
      finalzone: [44, 132.7],
    };
    const [f1, f2] = tuning[mode];
    this.buzzOsc1.frequency.setTargetAtTime(f1, t, 0.25);
    this.buzzOsc2.frequency.setTargetAtTime(f2, t, 0.25);
  }

  public setAmbientActive(active: boolean): void {
    if (!this.ctx || !this.buzzGain) return;
    const base =
      this.ambientMode === 'electrical'
        ? 0.068
        : this.ambientMode === 'desert'
        ? 0.042
        : 0.055;
    const target = active ? base : 0.014;
    this.buzzGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  public updateAtmosphereSilence(elapsed: number): void {
    if (!this.ctx || !this.buzzGain) return;
    const base =
      this.ambientMode === 'electrical'
        ? 0.068
        : this.ambientMode === 'desert'
        ? 0.042
        : 0.055;
    if (elapsed >= this.nextSilenceAt) {
      this.silenceDipUntil = elapsed + 3.5 + Math.random() * 2.0;
      this.nextSilenceAt = elapsed + 22 + Math.random() * 14;
    }
    const target = elapsed < this.silenceDipUntil ? 0.008 : base;
    this.buzzGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  public maybePlayAmbientEvent(elapsed: number, mode: AmbientMode = this.ambientMode): void {
    if (!this.ctx || !this.masterGain) return;
    this.updateAtmosphereSilence(elapsed);
    const cadence =
      mode === 'pipes' || mode === 'waterworld'
        ? 5.5 + Math.random() * 5.5
        : mode === 'desert'
        ? 7.0 + Math.random() * 6.5
        : 10 + Math.random() * 8;
    if (elapsed - this.lastAmbientCreakAt < cadence) return;
    this.lastAmbientCreakAt = elapsed;

    const now = this.ctx.currentTime;
    if (mode === 'waterworld') {
      // Echoing water drop or distant splash in flooded chamber
      if (Math.random() < 0.72) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const f = 680 + Math.random() * 440;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.55, now + 0.08);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.16);
      } else {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 0.45);
        const buf = this.ctx.createBuffer(1, len, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 620;
        bp.Q.value = 1.2;
        const g = this.ctx.createGain();
        g.gain.value = 0.08;
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        src.start(now);
      }
      return;
    }

    if (mode === 'desert') {
      // Desolate howling desert wind gust
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.8);
      const buf = this.ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const baseF = 340 + Math.random() * 200;
      bp.frequency.setValueAtTime(baseF, now);
      bp.frequency.linearRampToValueAtTime(baseF * 1.35, now + 0.9);
      bp.frequency.linearRampToValueAtTime(baseF * 0.85, now + 1.8);
      bp.Q.value = 2.8;
      const g = this.ctx.createGain();
      g.gain.value = 0.12;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      return;
    }

    if (mode === 'pipes') {
      if (Math.random() < 0.65) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const f = 820 + Math.random() * 380;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.065);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.08, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.13);
      } else {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 0.65);
        const buf = this.ctx.createBuffer(1, len, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const env = Math.sin((i / len) * Math.PI);
          ch[i] = (Math.random() * 2 - 1) * env;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 1.4;
        const g = this.ctx.createGain();
        g.gain.value = 0.06;
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        src.start(now);
      }
      return;
    }

    if (mode === 'warehouse') {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const f = 140 + Math.random() * 55;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.9);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.0);
      return;
    }

    if (mode === 'office' || mode === 'electrical') {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(mode === 'electrical' ? 420 : 280, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.03, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    if (mode === 'hospital') {
      // Faint EKG heart monitor blip or distant metallic tray clink
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.random() < 0.7 ? 1180 : 1560, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.05, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (mode === 'underground') {
      // Deep stone cavern rumble & loose gravel drop
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(52 + Math.random() * 18, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.85);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.95);
      return;
    }

    if (mode === 'finalzone') {
      // Eerie crystalline void harmonic swell
      [146.83, 219.0].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + 1.25);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 420;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.15);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.35);
      });
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startF = 110 + Math.random() * 80;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.65, now + 0.65);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.035, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  public playElectricalSpark(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.18);
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * 0.35));
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = this.ctx.createGain();
    g.gain.value = 0.14;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playFootstep(sprinting: boolean, waterDepth: 0 | 1 | 2 = 0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseInterval = sprinting ? 0.27 : 0.44;
    const minInterval = waterDepth > 0 ? baseInterval * 1.15 : baseInterval;
    if (now - this.lastFootstepAt < minInterval) return;
    this.lastFootstepAt = now;

    if (waterDepth > 0) {
      // Water wade splash footstep for Level 5 Water World
      const dur = waterDepth === 2 ? 0.19 : 0.13;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const env = Math.exp(-i / (data.length * 0.38));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(waterDepth === 2 ? 620 : 940, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + dur);
      bp.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.value = sprinting ? 0.28 : 0.18;

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      return;
    }

    const duration = 0.075;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.exp(-i / (data.length * 0.28));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sprinting ? 290 : 210;

    const gain = this.ctx.createGain();
    gain.gain.value = sprinting ? 0.2 : 0.12;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playFlashlightToggle(on: boolean): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 920 : 640, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 380 : 210, now + 0.04);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Warm ceramic clink & uplifting nutty/cream chime for Almond Drink Cup (كأس اللوز) — no water splash.
   */
  public playAlmondCupCollect(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Gentle ceramic cup tap
    const tap = this.ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(1420, now);
    tap.frequency.exponentialRampToValueAtTime(980, now + 0.055);
    const tapGain = this.ctx.createGain();
    tapGain.gain.setValueAtTime(0.14, now);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    tap.connect(tapGain);
    tapGain.connect(this.masterGain);
    tap.start(now);
    tap.stop(now + 0.08);

    // Warm smooth triad chime (energy restored to 200%)
    const freqs = [440, 554.37, 659.25, 880];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + 0.03 + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.18, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.38);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  }

  public playBandagePickup(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 698.46, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.34);
    });
  }

  public playDownedAlert(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [220, 146.83].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, start + 0.24);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playReviveComplete(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.2, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  public playPuzzleOpen(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [330, 495].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playPuzzleClick(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playPuzzleError(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.24);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 460;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playPuzzleSolved(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.2, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  public playLockedDoorRattle(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.11].forEach((delay) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + delay;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(115, start);
      osc.frequency.exponentialRampToValueAtTime(52, start + 0.08);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.11);
    });
  }

  public playClueDiscover(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [392, 523.25].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  /**
   * Red Bull pickup audio has been completely removed per user request.
   * Energy boost (500%) and visual particles remain unaffected.
   */
  public playRedBullCollect(_redBullVideoUrl?: string): void {
    // Intentionally silent
  }

  public playBatteryPickup(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playAmmoPickup(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [280, 620, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.04;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  public playPulseShot(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPulseReload(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [340, 520, 780].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.18;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.14);
    });
  }

  public playPulseEmpty(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playMonsterHit(defeated: boolean): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = defeated ? [620, 440, 920] : [540, 360];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(defeated ? f * 1.35 : f * 0.72, start + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(defeated ? 0.2 : 0.14, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playFreezeSting(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [1318.5, 1760, 2093].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.035;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, start + 0.45);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  public playAmbushSpringSfx(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playVanishAbilitySfx(distance: number): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || distance > 11.5) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.28);
    const g = this.ctx.createGain();
    const vol = Math.max(0.04, (1 - distance / 12) * 0.14);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
    if (distance <= 8.0 && this.activeVoice === null) {
      void this.playMediaClip(MONSTER_ABILITY_AUDIO_URL, 0.2, 1.4, 0.35);
    }
  }

  public playLevelCollectiblePickup(levelId: LevelId, customAudioUrl?: string): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (levelId === 0 && customAudioUrl && customAudioUrl !== REDBULL_AUDIO_URL) {
      this.playCollectiblePickup(customAudioUrl);
      return;
    }
    if (levelId === 0) {
      this.playCollectiblePickup(DEFAULT_COLLECT_AUDIO_URL);
      return;
    }
    const def = LEVEL_COLLECTIBLES[levelId];
    const now = this.ctx.currentTime;
    const chords: Record<string, { type: OscillatorType; notes: number[] }> = {
      collect_metallic: { type: 'triangle', notes: [587.33, 880, 1174.66] },
      collect_pipe_ping: { type: 'sine', notes: [523.25, 783.99, 1046.5] },
      collect_spark_zap: { type: 'sawtooth', notes: [740, 1108.73, 1480] },
      collect_paper_lock: { type: 'triangle', notes: [440, 659.25, 987.77] },
      collect_water_drop: { type: 'sine', notes: [659.25, 987.77, 1318.5] },
      collect_sand_bell: { type: 'triangle', notes: [493.88, 739.99, 1108.73] },
      collect_med_beep: { type: 'sine', notes: [880, 1174.66, 1567.98] },
      collect_cave_echo: { type: 'sine', notes: [392, 587.33, 987.77] },
      collect_void_pulse: { type: 'triangle', notes: [329.63, 493.88, 830.61] },
    };
    const preset = chords[def?.soundId ?? 'collect_metallic'] ?? chords.collect_metallic;
    preset.notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      osc.type = preset.type;
      osc.frequency.setValueAtTime(freq, start);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /**
   * Plays a distinct, non-overlapping ambient/discover sound specific to a featured image or puzzle clue.
   * Never uses the old bear-like growl or wall-gaze trigger.
   */
  public playFeaturedImageSound(imageUrl: string): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFeaturedSoundAt < 650) return;
    this.lastFeaturedSoundAt = nowMs;

    const soundId: FeaturedImageSoundId =
      IMAGE_SOUND_PROFILE_BY_URL[imageUrl] ?? 'chime_glass';
    const now = this.ctx.currentTime;

    const playTone = (
      type: OscillatorType,
      f1: number,
      f2: number,
      dur: number,
      vol = 0.12,
      delay = 0
    ) => {
      if (!this.ctx || !this.masterGain) return;
      const st = now + delay;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, st);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), st + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(vol, st + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, st + dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + dur + 0.03);
    };

    switch (soundId) {
      case 'chime_glass':
        playTone('sine', 1046.5, 1020, 0.28, 0.12, 0);
        playTone('sine', 1567.98, 1540, 0.3, 0.09, 0.07);
        break;
      case 'whisper_wind':
        playTone('sine', 340, 260, 0.36, 0.08, 0);
        break;
      case 'radio_static':
        playTone('square', 920, 610, 0.06, 0.07, 0);
        playTone('sine', 1240, 1240, 0.08, 0.08, 0.07);
        break;
      case 'piano_key':
        playTone('triangle', 523.25, 518, 0.38, 0.13, 0);
        playTone('triangle', 659.25, 650, 0.35, 0.09, 0.08);
        break;
      case 'metallic_echo':
        playTone('triangle', 420, 380, 0.25, 0.12, 0);
        playTone('sine', 840, 810, 0.28, 0.07, 0.05);
        break;
      case 'tape_click':
        playTone('square', 640, 210, 0.04, 0.1, 0);
        playTone('triangle', 440, 310, 0.07, 0.08, 0.06);
        break;
      case 'radar_ping':
        playTone('sine', 1320, 1320, 0.22, 0.11, 0);
        break;
      case 'clock_tick':
        playTone('triangle', 980, 480, 0.045, 0.12, 0);
        playTone('triangle', 840, 420, 0.045, 0.09, 0.18);
        break;
      case 'water_drip':
        playTone('sine', 740, 1180, 0.14, 0.12, 0);
        break;
      case 'fluorescent_hum':
        playTone('sawtooth', 180, 240, 0.22, 0.05, 0);
        break;
      case 'stone_scrape':
        playTone('triangle', 210, 145, 0.24, 0.1, 0);
        break;
      case 'synth_pad':
        playTone('sine', 392, 440, 0.36, 0.1, 0);
        playTone('sine', 587.33, 620, 0.36, 0.07, 0.05);
        break;
      case 'hospital_monitor':
        playTone('sine', 1480, 1480, 0.09, 0.1, 0);
        playTone('sine', 1480, 1480, 0.09, 0.07, 0.16);
        break;
      case 'bell_toll':
        playTone('triangle', 493.88, 488, 0.48, 0.12, 0);
        break;
      case 'paper_rustle':
        playTone('triangle', 680, 490, 0.09, 0.09, 0);
        playTone('sine', 920, 740, 0.08, 0.06, 0.06);
        break;
      case 'crystal_tone':
        playTone('sine', 1174.66, 1170, 0.3, 0.1, 0);
        playTone('sine', 1760, 1755, 0.32, 0.07, 0.06);
        break;
    }
  }

  public playSpecialMonsterCollect(customAudioUrl?: string): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.19, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.7);
    });

    if (customAudioUrl && customAudioUrl !== REDBULL_AUDIO_URL) {
      this.playCollectiblePickup(customAudioUrl);
    }
  }

  public async playBehindWallSound(
    url: string,
    wallPos: { x: number; y: number; z: number }
  ): Promise<boolean> {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.activeVoice !== null) return false;
    if (url === REDBULL_AUDIO_URL) return false;

    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'linear';
    panner.refDistance = 2.0;
    panner.maxDistance = 22;
    panner.rolloffFactor = 1.0;
    panner.setPosition(wallPos.x, wallPos.y, wallPos.z);

    const muffle = this.ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 520;
    muffle.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.42;

    muffle.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);

    const buf = await this.preloadCustomAudio(url);
    if (!this.ctx || this.activeVoice !== null) {
      panner.disconnect();
      return false;
    }

    if (buf) {
      const now = this.ctx.currentTime;
      const clipLen = Math.min(buf.duration, 2.6 + Math.random() * 1.4);
      const maxOffset = Math.max(0, buf.duration - clipLen);
      const offset = maxOffset > 0.2 ? Math.random() * maxOffset : 0;

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(1.0, now + 0.16);
      env.gain.setValueAtTime(1.0, Math.max(now + 0.2, now + clipLen - 0.35));
      env.gain.linearRampToValueAtTime(0.001, now + clipLen);

      src.connect(env);
      env.connect(muffle);

      const stop = () => {
        try {
          src.stop();
          src.disconnect();
          env.disconnect();
          muffle.disconnect();
          gain.disconnect();
          panner.disconnect();
        } catch {
          // ignore
        }
      };

      this.activeVoice = { monsterId: '__behind_wall__', stop };
      src.onended = () => {
        if (this.activeVoice?.monsterId === '__behind_wall__') {
          this.activeVoice = null;
        }
        stop();
      };
      src.start(now, offset, clipLen);
      return true;
    }

    const ok = await this.playFallbackVideoNode(url, 3.0, 3.2, muffle, 'voice', () => {
      try {
        muffle.disconnect();
        gain.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    });
    if (!ok) {
      try {
        muffle.disconnect();
        gain.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    }
    return ok;
  }

  public playWallDiscoverySting(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    [196, 207.65, 293.66].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 1.15);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.04);
      g.gain.linearRampToValueAtTime(0.075, now + idx * 0.04 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.04);
      osc.stop(now + 1.3);
    });
  }

  public playApparitionSting(appear: boolean): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(appear ? 92 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(appear ? 52 : 70, now + 0.35);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(appear ? 0.14 : 0.09, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  private async playMediaClip(
    url: string,
    offsetSec: number,
    maxDurSec: number,
    volume: number
  ): Promise<void> {
    if (!this.ctx || !this.masterGain) return;
    if (this.activeCollectStop) {
      this.activeCollectStop();
      this.activeCollectStop = null;
    }

    const buf = await this.preloadCustomAudio(url);
    if (buf && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const safeOffset = buf.duration > offsetSec + 1.2 ? offsetSec : 0;
      const clipLen = Math.min(maxDurSec, Math.max(0.5, buf.duration - safeOffset));

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(volume, now + 0.04);
      env.gain.setValueAtTime(volume, Math.max(now + 0.08, now + clipLen - 0.18));
      env.gain.linearRampToValueAtTime(0.001, now + clipLen);

      src.connect(env);
      env.connect(this.masterGain);

      const cleanup = () => {
        try {
          src.stop();
          src.disconnect();
          env.disconnect();
        } catch {
          // ignore
        }
      };
      this.activeCollectStop = cleanup;
      src.onended = () => {
        if (this.activeCollectStop === cleanup) this.activeCollectStop = null;
        cleanup();
      };
      src.start(now, safeOffset, clipLen);
      return;
    }

    await this.playFallbackVideoNode(url, offsetSec, maxDurSec, this.masterGain, 'collect');
  }

  private playFallbackVideoNode(
    url: string,
    offsetSec: number,
    maxDurSec: number,
    dest: AudioNode,
    slot: 'collect' | 'voice',
    onDone?: () => void
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.ctx || typeof document === 'undefined') {
        resolve(false);
        return;
      }
      const vid = document.createElement('video');
      vid.src = url;
      vid.crossOrigin = 'anonymous';
      vid.playsInline = true;
      vid.preload = 'auto';

      let mediaSrc: MediaElementAudioSourceNode | null = null;
      let timer = 0;

      const finish = () => {
        window.clearTimeout(timer);
        try {
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
          mediaSrc?.disconnect();
        } catch {
          // ignore
        }
        if (slot === 'collect' && this.activeCollectStop === finish) {
          this.activeCollectStop = null;
        }
        if (slot === 'voice' && this.activeVoice?.stop === finish) {
          this.activeVoice = null;
        }
        onDone?.();
      };

      vid.onloadedmetadata = () => {
        if (!this.ctx) {
          finish();
          resolve(false);
          return;
        }
        try {
          mediaSrc = this.ctx.createMediaElementSource(vid);
          mediaSrc.connect(dest);
        } catch {
          vid.volume = Math.max(0, Math.min(1, this.masterVolume * 0.75));
        }

        const safeOffset = vid.duration > offsetSec + 1.0 ? offsetSec : 0;
        vid.currentTime = safeOffset;
        if (slot === 'collect') {
          this.activeCollectStop = finish;
        } else {
          this.activeVoice = { monsterId: '__behind_wall__', stop: finish };
        }
        vid.play().then(
          () => {
            timer = window.setTimeout(finish, maxDurSec * 1000);
            resolve(true);
          },
          () => {
            finish();
            resolve(false);
          }
        );
      };

      vid.onerror = () => {
        finish();
        resolve(false);
      };
    });
  }

  public playCollectiblePickup(customAudioUrl?: string): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (customAudioUrl && customAudioUrl !== REDBULL_AUDIO_URL) {
      this.preloadCustomAudio(customAudioUrl).then((buf) => {
        if (!buf || !this.ctx || !this.masterGain) {
          this.playStarCollect();
          return;
        }
        if (this.activeCollectStop) {
          this.activeCollectStop();
          this.activeCollectStop = null;
        }
        const now = this.ctx.currentTime;
        const clipLen = Math.min(buf.duration, 4.0);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.92, now);
        src.connect(g);
        g.connect(this.masterGain);
        const cleanup = () => {
          try {
            src.stop();
          } catch {
            // ignore
          }
          try {
            src.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        };
        this.activeCollectStop = cleanup;
        src.onended = () => {
          if (this.activeCollectStop === cleanup) {
            this.activeCollectStop = null;
          }
          try {
            src.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        };
        src.start(now, 0, clipLen);
      });
      return;
    }
    this.playStarCollect();
  }

  public playStarCollect(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const freqs = [1046.5, 1318.5, 1567.98];
    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playExitUnlocked(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + i * 0.08;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.1);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.15);
    });
  }

  public updateProximityHeartbeat(nearestMonsterDist: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (nearestMonsterDist > 12) return;

    const now = this.ctx.currentTime;
    const t = Math.max(0, Math.min(1, 1 - nearestMonsterDist / 12));
    const interval = 0.9 - t * 0.55;
    if (now - this.lastHeartbeatAt < interval) return;
    this.lastHeartbeatAt = now;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04 + t * 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * Strong cinematic jumpscare audio: plays sudden impact sting + the catching monster's
   * actual frightening audio clip (strictly never Red Bull sound!).
   */
  public playCinematicJumpscare(monsterAudioUrl?: string): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 1. Sudden low-end impact + dissonant shriek layer
    const freqs = [92, 138.59, 207.65, 415.3, 587.33];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.18, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.95);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.02);
    });

    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.6);
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const nGain = this.ctx.createGain();
    nGain.gain.value = 0.42;
    noise.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    // 2. Play the catching monster's actual assigned terrifying voice (never Red Bull or Soundtrack!)
    if (monsterAudioUrl && !FORBIDDEN_MONSTER_AUDIO.has(monsterAudioUrl)) {
      this.preloadCustomAudio(monsterAudioUrl).then((decoded) => {
        if (!decoded || !this.ctx || !this.masterGain) return;
        const playAt = this.ctx.currentTime;
        const clipLen = Math.min(decoded.duration, 1.35);
        const src = this.ctx.createBufferSource();
        src.buffer = decoded;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(1.0, playAt);
        g.gain.setValueAtTime(1.0, Math.max(playAt + 0.1, playAt + clipLen - 0.15));
        g.gain.linearRampToValueAtTime(0.001, playAt + clipLen);
        src.connect(g);
        g.connect(this.masterGain);
        src.start(playAt, 0, clipLen);
      });
    }
  }

  public playVictory(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.1;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.5);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.55);
    });
  }

  public async preloadCustomAudio(url: string): Promise<AudioBuffer | null> {
    this.unlock();
    if (!this.ctx) return null;
    if (this.customBuffers.has(url)) return this.customBuffers.get(url)!;
    if (this.failedAudioUrls.has(url)) return null;

    const existingPromise = this.pendingAudioLoads.get(url);
    if (existingPromise) return existingPromise;

    const loadPromise = (async () => {
      try {
        const resp = await fetch(url);
        if (!resp.ok) {
          this.failedAudioUrls.add(url);
          return null;
        }
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html') || contentType.includes('application/json')) {
          this.failedAudioUrls.add(url);
          return null;
        }
        const arr = await resp.arrayBuffer();
        if (!this.ctx || arr.byteLength === 0) {
          this.failedAudioUrls.add(url);
          return null;
        }
        const decoded = await this.ctx.decodeAudioData(arr);
        this.customBuffers.set(url, decoded);
        return decoded;
      } catch {
        this.failedAudioUrls.add(url);
        return null;
      } finally {
        this.pendingAudioLoads.delete(url);
      }
    })();

    this.pendingAudioLoads.set(url, loadPromise);
    return loadPromise;
  }

  private getOrCreateMonsterNode(monsterId: string) {
    if (!this.ctx || !this.masterGain) return null;
    let entry = this.monsterNodes.get(monsterId);
    if (entry) return entry;

    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'linear';
    panner.refDistance = 1.1;
    panner.maxDistance = 8.4;
    panner.rolloffFactor = 1.0;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;
    panner.connect(this.masterGain);

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.value = 0;
    voiceGain.connect(panner);

    const fxGain = this.ctx.createGain();
    fxGain.gain.value = 0.58;
    fxGain.connect(panner);

    entry = {
      panner,
      voiceGain,
      fxGain,
      lastStepAt: 0,
      lastDistantAt: 0,
    };
    this.monsterNodes.set(monsterId, entry);
    return entry;
  }

  /**
   * Monsters become audible around ~7m and scale louder smoothly as they approach.
   * Silent past 8.0m.
   */
  public static computeVoiceGainForDistance(distance: number): number {
    if (distance >= 8.0) return 0;
    if (distance <= 1.2) return 1.0;
    const t = 1 - (distance - 1.2) / (8.0 - 1.2);
    return Math.max(0, Math.min(1, t * t * 0.76 + t * 0.24));
  }

  public updateMonsterSpatialAudio(
    monsterId: string,
    wx: number,
    wy: number,
    wz: number,
    distance: number,
    isMoving: boolean,
    chasing: boolean,
    behavior: MonsterAIBehavior = 'patrolling'
  ): void {
    if (!this.ctx) return;
    const node = this.getOrCreateMonsterNode(monsterId);
    if (!node) return;

    const t = this.ctx.currentTime;
    if (node.panner.positionX) {
      node.panner.positionX.setTargetAtTime(wx, t, 0.03);
      node.panner.positionY.setTargetAtTime(wy, t, 0.03);
      node.panner.positionZ.setTargetAtTime(wz, t, 0.03);
    } else if (typeof node.panner.setPosition === 'function') {
      node.panner.setPosition(wx, wy, wz);
    }

    const targetVoiceGain = AudioEngine.computeVoiceGainForDistance(distance);
    node.voiceGain.gain.setTargetAtTime(targetVoiceGain, t, 0.06);

    if (isMoving && distance <= 8.2) {
      const baseStep =
        behavior === 'fast'
          ? 0.38
          : behavior === 'slow'
          ? 0.74
          : behavior === 'ambush'
          ? 0.62
          : behavior === 'disappearing'
          ? 0.58
          : behavior === 'freezing'
          ? 0.56
          : 0.54;
      const stepInterval = chasing ? Math.max(0.22, baseStep * 0.54) : baseStep;
      if (t - node.lastStepAt >= stepInterval) {
        node.lastStepAt = t;
        this.emitSpatialFootstep(node.fxGain, chasing, behavior);
      }
    }
  }

  private emitSpatialFootstep(
    targetNode: GainNode,
    chasing: boolean,
    behavior: MonsterAIBehavior = 'patrolling'
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = behavior === 'fast' ? 0.055 : behavior === 'slow' ? 0.12 : 0.082;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.25));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseFreq =
      behavior === 'slow'
        ? 125
        : behavior === 'fast'
        ? 290
        : behavior === 'freezing'
        ? 310
        : behavior === 'ambush'
        ? 155
        : 200;
    filter.frequency.value = chasing ? baseFreq + 135 : baseFreq;

    const g = this.ctx.createGain();
    const quietMod =
      behavior === 'ambush'
        ? 0.72
        : behavior === 'slow'
        ? 1.24
        : behavior === 'fast'
        ? 1.12
        : 0.96;
    g.gain.value = (chasing ? 0.38 : 0.2) * quietMod;

    src.connect(filter);
    filter.connect(g);
    g.connect(targetNode);
    src.start(now);
  }

  public async tryPlayMonsterVoiceClip(
    monsterId: string,
    distance: number,
    faceStyle: MonsterFaceStyle,
    customAudioUrl?: string,
    pitchRate = 1.0
  ): Promise<boolean> {
    if (!this.ctx || !this.masterGain) return false;
    if (distance >= 8.0) return false;
    if (this.activeVoice !== null) return false;

    // Strict guard: never play Red Bull, Official Soundtrack, or Collect clip for any monster!
    const safeAudioUrl =
      customAudioUrl && !FORBIDDEN_MONSTER_AUDIO.has(customAudioUrl) ? customAudioUrl : undefined;

    const node = this.getOrCreateMonsterNode(monsterId);
    if (!node) return false;

    if (safeAudioUrl) {
      const buffer = await this.preloadCustomAudio(safeAudioUrl);
      if (!buffer || !this.ctx || this.activeVoice !== null) return false;

      const now = this.ctx.currentTime;
      const desiredClip = distance <= 4.0 ? 2.4 : 1.4 + Math.random() * 1.1;
      const clipLen = Math.min(buffer.duration, desiredClip);
      const maxOffset = Math.max(0, buffer.duration - clipLen);
      const offset = maxOffset > 0.05 ? Math.random() * maxOffset : 0;

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = Math.max(0.76, Math.min(1.26, pitchRate));

      const envGain = this.ctx.createGain();
      envGain.gain.setValueAtTime(0.001, now);
      envGain.gain.linearRampToValueAtTime(1.0, now + 0.04);
      const fadeOutAt = Math.max(now + 0.06, now + clipLen - 0.12);
      envGain.gain.setValueAtTime(1.0, fadeOutAt);
      envGain.gain.linearRampToValueAtTime(0.001, now + clipLen);

      src.connect(envGain);
      envGain.connect(node.voiceGain);

      this.activeVoice = {
        monsterId,
        stop: () => {
          try {
            src.stop();
            src.disconnect();
            envGain.disconnect();
          } catch {
            // ignore
          }
        },
      };

      src.onended = () => {
        if (this.activeVoice?.monsterId === monsterId) {
          this.activeVoice = null;
        }
        try {
          src.disconnect();
          envGain.disconnect();
        } catch {
          // ignore
        }
      };

      src.start(now, offset, clipLen);
      return true;
    }

    const now = this.ctx.currentTime;
    const clipLen = 1.2 + Math.random() * 0.7;
    const sr = this.ctx.sampleRate;
    const bufLen = Math.floor(sr * clipLen);
    const noiseBuf = this.ctx.createBuffer(1, bufLen, sr);
    const ch = noiseBuf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      smooth = (smooth + 0.08 * white) / 1.08;
      ch[i] = smooth * 2.2;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const formantFilter = this.ctx.createBiquadFilter();
    formantFilter.type = 'bandpass';
    const baseFormant = faceStyle === 'hound' ? 240 : 380;
    formantFilter.frequency.setValueAtTime(baseFormant, now);
    formantFilter.frequency.linearRampToValueAtTime(baseFormant * 0.72, now + clipLen);
    formantFilter.Q.value = 3.2;

    const murmurOsc = this.ctx.createOscillator();
    murmurOsc.type = 'sine';
    murmurOsc.frequency.setValueAtTime(118 + Math.random() * 28, now);
    murmurOsc.frequency.exponentialRampToValueAtTime(84, now + clipLen);

    const murmurGain = this.ctx.createGain();
    murmurGain.gain.value = 0.22;

    const envGain = this.ctx.createGain();
    envGain.gain.setValueAtTime(0.001, now);
    envGain.gain.linearRampToValueAtTime(0.42, now + 0.18);
    envGain.gain.exponentialRampToValueAtTime(0.001, now + clipLen);

    noiseSrc.connect(formantFilter);
    formantFilter.connect(envGain);
    murmurOsc.connect(murmurGain);
    murmurGain.connect(envGain);
    envGain.connect(node.voiceGain);

    this.activeVoice = {
      monsterId,
      stop: () => {
        try {
          noiseSrc.stop();
          murmurOsc.stop();
          envGain.disconnect();
        } catch {
          // ignore
        }
      },
    };

    noiseSrc.onended = () => {
      if (this.activeVoice?.monsterId === monsterId) {
        this.activeVoice = null;
      }
      try {
        murmurOsc.stop();
        envGain.disconnect();
      } catch {
        // ignore
      }
    };

    noiseSrc.start(now);
    murmurOsc.start(now);
    murmurOsc.stop(now + clipLen + 0.02);
    return true;
  }

  public stopAllMonsterLoops(): void {
    if (this.activeVoice) {
      this.activeVoice.stop();
      this.activeVoice = null;
    }
    this.monsterNodes.forEach((n) => {
      try {
        n.voiceGain.disconnect();
        n.fxGain.disconnect();
        n.panner.disconnect();
      } catch {
        // ignore
      }
    });
    this.monsterNodes.clear();
  }

  public async testCustomAudio(url?: string): Promise<void> {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (url) {
      const buf = await this.preloadCustomAudio(url);
      if (buf && this.ctx && this.masterGain) {
        if (this.activeVoice) {
          this.activeVoice.stop();
          this.activeVoice = null;
        }
        const now = this.ctx.currentTime;
        const clipLen = Math.min(buf.duration, 3.0);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const g = this.ctx.createGain();
        g.gain.value = 0.7;
        src.connect(g);
        g.connect(this.masterGain);
        this.activeVoice = {
          monsterId: '__preview__',
          stop: () => {
            try {
              src.stop();
            } catch {
              // ignore
            }
          },
        };
        src.onended = () => {
          if (this.activeVoice?.monsterId === '__preview__') {
            this.activeVoice = null;
          }
        };
        src.start(now, 0, clipLen);
        return;
      }
    }
    this.playStarCollect();
  }

  public dispose(): void {
    window.clearTimeout(this.musicPauseTimer);
    this.stopMenuMusic();
    if (this.menuMusicEl) {
      try {
        this.menuMusicEl.removeAttribute('src');
        this.menuMusicEl.load();
      } catch {
        // ignore
      }
      this.menuMusicEl = null;
    }
    this.stopAllMonsterLoops();
    if (this.musicAudioEl) {
      try {
        this.musicAudioEl.pause();
        this.musicAudioEl.removeAttribute('src');
        this.musicAudioEl.load();
        this.musicSource?.disconnect();
        this.musicGain?.disconnect();
      } catch {
        // ignore
      }
      this.musicAudioEl = null;
      this.musicSource = null;
      this.musicGain = null;
    }
    try {
      this.buzzOsc1?.stop();
      this.buzzOsc2?.stop();
      this.ventSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.ambientStarted = false;
  }
}
