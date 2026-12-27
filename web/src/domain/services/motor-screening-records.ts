// Fungsi murni layar skrining motorik: galat spiral sesaat, muatan simpan, dan label riwayat.
import { buildSpiralAnswerSheet, buildTappingAnswerSheet } from '@/domain/early-detection/motor-answer-sheets';
import type { SpiralSummary, TappingSummary } from './motor-assessment';

export type MotorHand = 'right' | 'left';

export interface MotorSavePayload {
  id: string;
  instrument_id: 'spiral_drawing' | 'finger_tapping';
  source_type: 'touch_spiral' | 'touch_tapping';
  result: Record<string, unknown>;
  metadata: Record<string, unknown>;
}

export function instantSpiralErr(x: number, y: number, cx: number, cy: number): number {
  const dx = x - cx;
  const dy = y - cy;
  const rActual = Math.hypot(dx, dy);
  let angle = Math.atan2(dy, dx);
  if (angle < 0) angle += 2 * Math.PI;
  let best = Infinity;
  for (let k = 0; k <= 2; k += 1) {
    const rIdeal = 8 + 6 * (angle + 2 * Math.PI * k);
    best = Math.min(best, Math.abs(rActual - rIdeal));
  }
  return best;
}

export function buildSpiralSavePayload(
  id: string,
  hand: MotorHand,
  summary: SpiralSummary,
  capturedCount: number,
  asym: number | null,
  image = '',
): MotorSavePayload {
  return {
    id,
    instrument_id: 'spiral_drawing',
    source_type: 'touch_spiral',
    result: {
      hand_side: hand,
      mean_radial_error_px: summary.meanRadialErrorPx,
      rms_radial_error_px: summary.rmsRadialErrorPx,
      max_radial_error_px: summary.maxRadialErrorPx,
      duration_ms: summary.durationMs,
      mean_speed_px_s: summary.meanSpeedPxPerSec,
      speed_cv_pct: summary.speedCvPct,
      dominant_tremor_hz: summary.dominantTremorHz,
      tremor_band_ratio: summary.tremorBandRatio,
      answer_sheet: buildSpiralAnswerSheet(hand, summary, capturedCount, image),
      ...(asym != null ? { asymmetry_pct: asym } : {}),
    },
    metadata: {
      platform: 'web',
      hand_side: hand,
      point_count: capturedCount,
      reliability_grade: capturedCount >= 40 ? 'high' : 'medium',
    },
  };
}

export function buildTappingSavePayload(
  id: string,
  hand: MotorHand,
  summary: TappingSummary,
  asym: number | null,
): MotorSavePayload {
  return {
    id,
    instrument_id: 'finger_tapping',
    source_type: 'touch_tapping',
    result: {
      hand_side: hand,
      total_taps: summary.totalTaps,
      frequency_hz: summary.frequencyHz,
      mean_iti_ms: summary.meanItiMs,
      iti_cv_pct: summary.itiCvPct,
      fatigue_ratio: summary.fatigueRatio,
      fatigue_slope_per_bin: summary.fatigueSlopePerBin,
      hesitation_count: summary.hesitationCount,
      bin_counts_5: summary.binCounts5,
      answer_sheet: buildTappingAnswerSheet(hand, summary),
      ...(asym != null ? { asymmetry_pct: asym } : {}),
    },
    metadata: {
      platform: 'web',
      hand_side: hand,
      reliability_grade: summary.totalTaps >= 12 ? 'high' : 'medium',
    },
  };
}

/** Label satu baris riwayat pengukuran motorik (Spiral, Finger Tapping, Romberg, atau instrumen lain). */
export function describeMotorHistoryItem(item: {
  instrument_id: string;
  result: Record<string, unknown>;
}): string {
  const r = item.result;
  const hand = r.hand_side === 'right' ? 'Kanan' : r.hand_side === 'left' ? 'Kiri' : null;
  let label = `${item.instrument_id.replaceAll('_', ' ')}${hand ? ` · ${hand}` : ''}`;
  if (item.instrument_id === 'spiral_drawing') {
    label = `Gambar Spiral${hand ? ` (${hand})` : ''} · Simpangan ${String(r.mean_radial_error_px ?? '-')} px, Getaran ${String(r.dominant_tremor_hz ?? '-')} Hz`;
  } else if (item.instrument_id === 'finger_tapping') {
    label = `Ketuk Jari${hand ? ` (${hand})` : ''} · ${String(r.total_taps ?? '-')} ketukan (${String(r.frequency_hz ?? '-')} Hz)`;
  } else if (item.instrument_id === 'balance_romberg') {
    label = `Tes Keseimbangan · Rasio ${String(r.romberg_ratio ?? '-')}× (Area goyangan ${String(r.eyes_closed_area95 ?? '-')})`;
  }
  return label;
}
