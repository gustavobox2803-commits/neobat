import { MusicTrackId } from '../types';

type SfxKind =
  | 'move'
  | 'confirm'
  | 'back'
  | 'launch'
  | 'trophy'
  | 'save'
  | 'load'
  | 'shutter'
  | 'warn';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private activeTrack: MusicTrackId = 'off';
  private masterVolume = 0.7;
  private musicVolume = 0.45;
  private sfxEnabled = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: {
    masterVolume: number;
    musicVolume: number;
    sfxEnabled: boolean;
    musicTrack: MusicTrackId;
  }): void {
    this.masterVolume = Math.max(0, Math.min(1, opts.masterVolume / 100));
    this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume / 100));
    this.sfxEnabled = opts.sfxEnabled;
    if (this.activeTrack !== opts.musicTrack) {
      this.activeTrack = opts.musicTrack;
      this.restartMusicLoop();
    }
  }

  public unlockAndStartMusic(): void {
    this.ensureContext();
    if (this.activeTrack !== 'off' && this.musicTimer === null) {
      this.restartMusicLoop();
    }
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private restartMusicLoop(): void {
    this.stopMusic();
    if (this.activeTrack === 'off') return;

    const tempoMs =
      this.activeTrack === 'chiptune'
        ? 260
        : this.activeTrack === 'arcade'
          ? 210
          : 440;

    const patterns: Record<Exclude<MusicTrackId, 'off'>, number[]> = {
      chiptune: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66],
      lofi: [220.0, 261.63, 293.66, 329.63, 196.0, 246.94, 293.66, 261.63],
      arcade: [196.0, 246.94, 293.66, 392.0, 329.63, 293.66, 246.94, 220.0],
    };

    const track = this.activeTrack;
    this.musicTimer = window.setInterval(() => {
      if (this.activeTrack === 'off' || this.masterVolume <= 0 || this.musicVolume <= 0) {
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;

      const seq = patterns[track];
      const freq = seq[this.step % seq.length];
      this.step += 1;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = track === 'lofi' ? 'sine' : track === 'chiptune' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq, now);

      const peak =
        (track === 'arcade' ? 0.032 : track === 'chiptune' ? 0.05 : 0.065) *
        this.masterVolume *
        this.musicVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + tempoMs / 1000 * 0.92);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + tempoMs / 1000);
    }, tempoMs);
  }

  public playSfx(kind: SfxKind): void {
    if (!this.sfxEnabled || this.masterVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const vol = 0.085 * this.masterVolume;
    const now = ctx.currentTime;

    const beep = (
      freq: number,
      endFreq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType = 'triangle',
      gainMult = 1
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, endFreq),
          now + startOffset + duration
        );
      }
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(vol * gainMult, now + startOffset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    switch (kind) {
      case 'move':
        beep(440, 520, 0, 0.055, 'triangle', 0.6);
        break;
      case 'confirm':
        beep(523, 659, 0, 0.075, 'triangle', 0.85);
        beep(659, 784, 0.05, 0.09, 'triangle', 0.85);
        break;
      case 'back':
        beep(360, 260, 0, 0.08, 'sine', 0.7);
        break;
      case 'launch':
        beep(262, 523, 0, 0.14, 'triangle', 1);
        beep(392, 784, 0.11, 0.18, 'triangle', 1);
        beep(523, 1046, 0.22, 0.25, 'sine', 0.9);
        break;
      case 'trophy':
        beep(587.33, 587.33, 0, 0.12, 'triangle', 1);
        beep(783.99, 783.99, 0.1, 0.14, 'triangle', 1);
        beep(1046.5, 1046.5, 0.21, 0.34, 'sine', 1.1);
        break;
      case 'save':
        beep(620, 880, 0, 0.09, 'square', 0.35);
        break;
      case 'load':
        beep(880, 560, 0, 0.09, 'square', 0.35);
        break;
      case 'shutter':
        beep(1100, 320, 0, 0.06, 'sawtooth', 0.3);
        break;
      case 'warn':
        beep(220, 180, 0, 0.16, 'sawtooth', 0.45);
        break;
    }
  }
}

export const retroAudio = new RetroAudioEngine();
