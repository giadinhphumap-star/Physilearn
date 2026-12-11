export type SoundCue =
  | 'click'
  | 'navigate'
  | 'success'
  | 'error'
  | 'xp'
  | 'badge'
  | 'mission'
  | 'labStart'
  | 'labPause'
  | 'labReset'
  | 'labConnect';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private bgmEnabled = false;
  private volume = 0.45;
  private bgmInterval: number | null = null;
  private bgmOscillators: OscillatorNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: { enabled?: boolean; bgmEnabled?: boolean; volume?: number }) {
    if (opts.enabled !== undefined) this.enabled = opts.enabled;
    if (opts.volume !== undefined) this.volume = Math.max(0, Math.min(1, opts.volume));
    if (opts.bgmEnabled !== undefined && opts.bgmEnabled !== this.bgmEnabled) {
      this.bgmEnabled = opts.bgmEnabled;
      if (this.bgmEnabled) {
        this.startAmbient();
      } else {
        this.stopAmbient();
      }
    }
  }

  public play(cue: SoundCue) {
    if (!this.enabled || this.volume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = this.volume * 0.18;

    const playTone = (
      freq: number,
      duration: number,
      type: OscillatorType = 'sine',
      delay = 0,
      endFreq?: number,
      gainScale = 1
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + duration);
      }
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(masterGain * gainScale, now + delay + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    switch (cue) {
      case 'click':
        playTone(620, 0.055, 'sine', 0, 480, 0.5);
        break;
      case 'navigate':
        playTone(440, 0.08, 'triangle', 0, 580, 0.45);
        break;
      case 'success':
        playTone(523.25, 0.11, 'sine', 0, undefined, 0.7);
        playTone(659.25, 0.15, 'sine', 0.08, undefined, 0.8);
        break;
      case 'error':
        playTone(260, 0.14, 'triangle', 0, 190, 0.7);
        playTone(195, 0.18, 'triangle', 0.1, 150, 0.65);
        break;
      case 'xp':
        playTone(587.33, 0.09, 'sine', 0, undefined, 0.7);
        playTone(783.99, 0.11, 'sine', 0.07, undefined, 0.75);
        playTone(987.77, 0.16, 'sine', 0.14, undefined, 0.8);
        break;
      case 'badge':
      case 'mission':
        playTone(523.25, 0.1, 'triangle', 0, undefined, 0.8);
        playTone(659.25, 0.1, 'triangle', 0.09, undefined, 0.8);
        playTone(783.99, 0.12, 'triangle', 0.18, undefined, 0.85);
        playTone(1046.5, 0.28, 'sine', 0.27, undefined, 0.9);
        break;
      case 'labStart':
        playTone(392, 0.12, 'sine', 0, 523.25, 0.75);
        break;
      case 'labPause':
        playTone(480, 0.1, 'sine', 0, 340, 0.6);
        break;
      case 'labReset':
        playTone(520, 0.08, 'triangle', 0, 260, 0.65);
        break;
      case 'labConnect':
        playTone(740, 0.07, 'sine', 0, 920, 0.6);
        break;
    }
  }

  private startAmbient() {
    if (typeof window === 'undefined') return;
    this.stopAmbient();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const chord = [220, 277.18, 329.63, 440];
    let step = 0;

    const playPad = () => {
      if (!this.bgmEnabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const baseFreq = chord[step % chord.length];
      step++;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.volume * 0.03, now + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 4.0);
      this.bgmOscillators.push(osc);
    };

    playPad();
    this.bgmInterval = window.setInterval(playPad, 3400);
  }

  public stopAmbient() {
    if (this.bgmInterval !== null) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    for (const osc of this.bgmOscillators) {
      try {
        osc.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.bgmOscillators = [];
  }
}

export const soundEngine = new SoundEngine();
