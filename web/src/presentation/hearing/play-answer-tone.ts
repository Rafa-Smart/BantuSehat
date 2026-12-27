import { hearingToneAmplitude } from '@/domain/services/hearing-calibration';
import type { AnswerTone } from '@/domain/early-detection/answer-tone';

let context: AudioContext | null = null;

/** Memutar ulang satu nada dari lembar jawaban (untuk dokter). Mengembalikan false bila peramban tak mendukung audio. */
export function playAnswerTone(tone: AnswerTone, durationSec = 0.8): boolean {
  const Ctx = typeof window === 'undefined' ? undefined : window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return false;
  context ??= new Ctx();
  const ctx = context;
  void ctx.resume();
  const now = ctx.currentTime;
  const amp = hearingToneAmplitude(tone.hz, tone.db);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(tone.hz, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(amp, now + 0.03);
  gain.gain.setValueAtTime(amp, now + durationSec - 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  if (typeof ctx.createStereoPanner === 'function') {
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(tone.ear === 'right' ? 1 : -1, now);
    gain.connect(pan);
    pan.connect(ctx.destination);
  } else gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec);
  return true;
}
