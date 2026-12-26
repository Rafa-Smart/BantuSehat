// Adapter Web Audio untuk tes nada. Ini API browser, bukan I/O jaringan.
// Seluruh kondisi mutabel (konteks audio, timer) hidup di instance ini, satu per layar.

export interface AudioEngineCallbacks {
  setPlayingTone: (value: boolean) => void;
}

type Ear = 'right' | 'left' | 'both';

export class HearingAudioEngine {
  audioCtx: AudioContext | null = null;
  toneTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly callbacks: AudioEngineCallbacks) {}

  ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  stopAllAudio(): void {
    if (this.toneTimeout) {
      clearTimeout(this.toneTimeout);
      this.toneTimeout = null;
    }
    this.callbacks.setPlayingTone(false);
  }

  /** Percobaan hening: tampilkan indikator "memutar" sebentar tanpa bunyi, agar tidak terbaca. */
  restartToneReset(delayMs: number): void {
    if (this.toneTimeout) clearTimeout(this.toneTimeout);
    this.callbacks.setPlayingTone(true);
    this.toneTimeout = setTimeout(() => this.callbacks.setPlayingTone(false), delayMs);
  }

  /** Cleanup saat layar dilepas: timer lalu tutup konteks audio. */
  dispose(): void {
    if (this.toneTimeout) clearTimeout(this.toneTimeout);
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  playTone(hz: number, ear: Ear, amplitude: number, durationSec = 0.8): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);

    const gain = ctx.createGain();
    const safeAmp = Math.max(0.0005, Math.min(0.9, amplitude));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(safeAmp, now + 0.03);
    gain.gain.setValueAtTime(safeAmp, now + durationSec - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (ear !== 'both' && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(ear === 'right' ? 1 : -1, now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(ctx.destination);
    }

    this.callbacks.setPlayingTone(true);
    osc.start(now);
    osc.stop(now + durationSec);
    osc.onended = () => this.callbacks.setPlayingTone(false);
  }
}
