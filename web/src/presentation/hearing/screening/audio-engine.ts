// Adapter Web Audio / speechSynthesis untuk tes pendengaran. Ini API browser, bukan I/O jaringan.
// Seluruh kondisi mutabel (konteks audio, node derau, timer) hidup di instance ini, satu per layar.

export interface AudioEngineCallbacks {
  setPlayingTone: (value: boolean) => void;
  setDinPlaying: (value: boolean) => void;
}

type Ear = 'right' | 'left' | 'both';

export class HearingAudioEngine {
  audioCtx: AudioContext | null = null;
  noiseNode: AudioBufferSourceNode | null = null;
  toneTimeout: ReturnType<typeof setTimeout> | null = null;
  dinTimeout: ReturnType<typeof setTimeout> | null = null;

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

  private cancelSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  stopAllAudio(): void {
    if (this.toneTimeout) {
      clearTimeout(this.toneTimeout);
      this.toneTimeout = null;
    }
    if (this.dinTimeout) {
      clearTimeout(this.dinTimeout);
      this.dinTimeout = null;
    }
    try {
      this.noiseNode?.stop();
      this.noiseNode = null;
    } catch {
      // ignore
    }
    this.cancelSpeech();
    this.callbacks.setPlayingTone(false);
    this.callbacks.setDinPlaying(false);
  }

  /** Catch trial: batalkan timer nada sebelumnya lalu reset indikator setelah `delayMs`. */
  restartToneReset(delayMs: number): void {
    if (this.toneTimeout) clearTimeout(this.toneTimeout);
    this.callbacks.setPlayingTone(true);
    this.toneTimeout = setTimeout(() => this.callbacks.setPlayingTone(false), delayMs);
  }

  /** Jadwalkan reset indikator DIN tanpa membatalkan timer lama (perilaku asli). */
  scheduleDinReset(delayMs: number): void {
    this.dinTimeout = setTimeout(() => this.callbacks.setDinPlaying(false), delayMs);
  }

  /** Cleanup saat layar dilepas: timer, derau, ucapan, lalu tutup konteks audio. */
  dispose(): void {
    if (this.toneTimeout) clearTimeout(this.toneTimeout);
    if (this.dinTimeout) clearTimeout(this.dinTimeout);
    try {
      this.noiseNode?.stop();
    } catch {
      // ignore
    }
    this.cancelSpeech();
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
    const safeAmp = Math.max(0.004, Math.min(0.36, amplitude));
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

  playSpeechShapedPinkNoise(amplitude: number, durationSec = 3.0): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    this.stopAllAudio();
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const channel = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      channel[i] = Math.max(-1, Math.min(1, pink * amplitude));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1200;
    bandpass.Q.value = 0.7;

    src.connect(bandpass);
    bandpass.connect(ctx.destination);
    this.noiseNode = src;
    src.start();
    src.onended = () => {
      if (this.noiseNode === src) this.noiseNode = null;
    };
  }
}
