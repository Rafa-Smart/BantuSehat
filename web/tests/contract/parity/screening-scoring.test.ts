// Kontrak paritas algoritma penilaian tes Deteksi Dini: THI, ketajaman visual,
// pelat buta warna, motorik (spiral & ketukan), dan ringkasan pendengaran.
// Angka desimal dibulatkan 6 digit agar perbedaan bit terakhir antar mesin tidak berpengaruh.
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/screening-scoring.test.ts
// Flutter: mobile/test/parity/screening_scoring_test.dart
import { describe, expect, it } from 'vitest';
import { evaluateThi25 } from '@/domain/services/thi-questionnaire';
import { classifyLogMarIndicative, logMarToSnellenMetric } from '@/domain/services/visual-acuity-staircase';
import {
  buildColorDigitChoices, buildColorSession, buildExtendedColorSession, scoreColorSession, type ColorPlate,
} from '@/domain/services/color-plate-generator';
import { analyzeArchimedesSpiral, analyzeFingerTapping, computeAsymmetryPct, type SpiralPoint } from '@/domain/services/motor-assessment';
import { summarizeHearingOutcome } from '@/domain/services/hearing-screening';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

const plateSummary = (p: ColorPlate) => ({
  digit: p.digit,
  kind: p.kind,
  dots: p.dots.length,
  head: p.dots.slice(0, 3).map((d) => [r6(d.x), r6(d.y), r6(d.r), d.rgb]),
  rgb_sum: p.dots.reduce((s, d) => s + d.rgb, 0),
});

function spiralPoints(n: number, wobble: number, hz: number): SpiralPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const theta = i * 0.12;
    const t = i * 16;
    const r = 8 + 6 * theta + wobble * Math.sin((2 * Math.PI * hz * t) / 1000);
    return { x: r6(200 + r * Math.cos(theta)), y: r6(200 + r * Math.sin(theta)), timestampMs: t };
  });
}

const THI = (fn: (q: number) => number) => Object.fromEntries(Array.from({ length: 25 }, (_, i) => [i + 1, fn(i + 1)]));

const FEATURES = {
  thi_scoring: {
    fn: (i: { answers: Record<string, number> }) => {
      const e = evaluateThi25(Object.fromEntries(Object.entries(i.answers).map(([k, v]) => [Number(k), v])));
      return { total: e.totalScore, functional: e.functionalScore, emotional: e.emotionalScore, catastrophic: e.catastrophicScore, grade: e.grade, label: e.gradeLabel, summary: e.summary };
    },
    cases: [
      { description: 'semua tidak', input: { answers: THI(() => 0) } },
      { description: 'semua ya', input: { answers: THI(() => 4) } },
      { description: 'semua kadang', input: { answers: THI(() => 2) } },
      { description: 'ganjil ya, genap kadang', input: { answers: THI((q) => (q % 2 ? 4 : 2)) } },
      { description: 'sepuluh pertama ya', input: { answers: THI((q) => (q <= 10 ? 4 : 0)) } },
      { description: 'nilai tak valid diabaikan', input: { answers: THI((q) => (q <= 5 ? 3 : q <= 9 ? 4 : 0)) } },
      { description: 'batas derajat 3/4', input: { answers: THI((q) => (q <= 14 ? 4 : 0)) } },
    ],
  },
  visual_acuity_logmar: {
    fn: (i: { logmar: number }) => ({ snellen: logMarToSnellenMetric(i.logmar), indicative: classifyLogMarIndicative(i.logmar) }),
    cases: [-0.1, 0, 0.1, 0.2, 0.3, 0.48, 0.5, 0.7, 1, 1.3].map((logmar) => ({ description: `logMAR ${logmar}`, input: { logmar } })),
  },
  color_plate_session: {
    fn: (i: { seed: number; extended: boolean }) => ({
      plates: (i.extended ? buildExtendedColorSession(i.seed) : buildColorSession(i.seed)).map(plateSummary),
    }),
    cases: [
      { description: 'sesi standar seed 7', input: { seed: 7, extended: false } },
      { description: 'sesi standar seed 20261222', input: { seed: 20261222, extended: false } },
      { description: 'sesi lengkap seed 42', input: { seed: 42, extended: true } },
    ],
  },
  color_digit_choices: {
    fn: (i: { digit: number; seed: number }) => ({ choices: buildColorDigitChoices(i.digit, i.seed) }),
    cases: [[2, 1], [5, 99], [8, 20261222], [9, 0]].map(([digit, seed]) => ({ description: `pilihan angka ${digit} seed ${seed}`, input: { digit, seed } })),
  },
  color_session_score: {
    fn: (i: { seed: number; answers: 'all' | 'miss_test' | 'miss_control' | 'miss_one' | 'none' }) => {
      const plates = buildExtendedColorSession(i.seed);
      let testSeen = 0;
      const answers = plates.map((p) => {
        if (i.answers === 'none') return null;
        if (i.answers === 'miss_control' && p.kind === 'control') return p.digit === 2 ? 3 : 2;
        if (p.kind !== 'control') {
          testSeen += 1;
          if (i.answers === 'miss_test' && testSeen % 2 === 0) return null;
          if (i.answers === 'miss_one' && testSeen === 1) return p.digit === 2 ? 3 : 2;
        }
        return p.digit;
      });
      return { ...scoreColorSession(plates, answers) };
    },
    cases: (['all', 'miss_one', 'miss_test', 'miss_control', 'none'] as const).map((answers) => ({ description: `jawaban ${answers}`, input: { seed: 42, answers } })),
  },
  motor_spiral: {
    fn: (i: { points: SpiralPoint[] }) => {
      const s = analyzeArchimedesSpiral(i.points, 200, 200);
      return {
        mean: r6(s.meanRadialErrorPx), rms: r6(s.rmsRadialErrorPx), max: r6(s.maxRadialErrorPx), duration: s.durationMs,
        speed: r6(s.meanSpeedPxPerSec), speed_cv: r6(s.speedCvPct), tremor_hz: r6(s.dominantTremorHz), tremor_ratio: r6(s.tremorBandRatio),
        errors: s.pointErrorsPx.length, errors_head: s.pointErrorsPx.slice(0, 5).map(r6),
      };
    },
    cases: [
      { description: 'spiral mulus', input: { points: spiralPoints(160, 0, 0) } },
      { description: 'spiral dengan tremor 6 Hz', input: { points: spiralPoints(200, 4, 6) } },
      { description: 'spiral pendek', input: { points: spiralPoints(12, 1, 5) } },
      { description: 'satu titik', input: { points: spiralPoints(1, 0, 0) } },
    ],
  },
  motor_tapping: {
    fn: (i: { taps: number[]; duration: number }) => {
      const s = analyzeFingerTapping(i.taps, i.duration);
      return {
        total: s.totalTaps, hz: r6(s.frequencyHz), mean_iti: r6(s.meanItiMs), iti_cv: r6(s.itiCvPct), fatigue: r6(s.fatigueRatio),
        slope: r6(s.fatigueSlopePerBin), hesitations: s.hesitationCount, bins: s.binCounts5,
      };
    },
    cases: [
      { description: 'ritme stabil', input: { taps: Array.from({ length: 50 }, (_, i) => i * 200), duration: 10 } },
      { description: 'melambat (lelah)', input: { taps: Array.from({ length: 40 }, (_, i) => Math.round(i * 180 + i * i * 1.5)), duration: 10 } },
      { description: 'ada jeda ragu', input: { taps: [0, 200, 400, 600, 1800, 2000, 2200, 3600, 3800, 4000], duration: 10 } },
      { description: 'satu ketukan, durasi 3 detik', input: { taps: [100], duration: 3 } },
      { description: 'tanpa ketukan', input: { taps: [], duration: 10 } },
    ],
  },
  motor_asymmetry: {
    fn: (i: { right: number; left: number }) => ({ pct: computeAsymmetryPct(i.right, i.left) }),
    cases: [[5, 4], [4.2, 4.2], [0, 0], [3, 6.37], [-2, 2]].map(([right, left]) => ({ description: `kanan ${right} kiri ${left}`, input: { right, left } })),
  },
  hearing_outcome: {
    fn: (i: { right: number[]; left: number[]; asym: boolean }) => ({ text: summarizeHearingOutcome(i.right, i.left, i.asym) }),
    cases: [
      { description: 'semua terdengar', input: { right: [250, 500, 1000, 2000, 4000, 6000, 8000], left: [250, 500, 1000, 2000, 4000, 6000, 8000], asym: false } },
      { description: 'kurang dua', input: { right: [250, 500, 1000, 2000, 4000, 6000], left: [250, 500, 1000, 2000, 4000, 6000], asym: false } },
      { description: 'banyak tak terdengar', input: { right: [250, 500], left: [250], asym: false } },
      { description: 'semua terdengar tetapi asimetris', input: { right: [250, 500, 1000, 2000, 4000, 6000, 8000], left: [250, 500, 1000, 2000, 4000, 6000, 8000], asym: true } },
    ],
  },
};

describe('parity: screening scoring', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn as (input: unknown) => unknown));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => expect((fn as (input: unknown) => unknown)(c.input)).toEqual(c.expected));
    }
  }
});
