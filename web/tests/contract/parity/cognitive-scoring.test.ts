// Kontrak paritas penilaian tugas kognitif (PVT, ingatan kata, trail making, SDMT,
// median/IQR waktu reaksi, Stroop).
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/cognitive-scoring.test.ts
// Flutter: mobile/test/parity/cognitive_scoring_test.dart
import { describe, expect, it } from 'vitest';
import { scorePvt, scoreRecall, scoreSdmt, scoreTrailMaking, sdmtSegmentIndex, trailElapsedMs } from '@/domain/services/cognitive-task-scoring';
import { computeIqrMs, computeMedianMs } from '@/domain/services/cognitive-screening';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const TARGETS = ['Meja', 'Melati', 'Sepeda', 'Biru', 'Dokter'];

const FEATURES = {
  cognitive_pvt: {
    fn: (i: { samples: number[]; false_starts: number }) => ({ ...scorePvt(i.samples, i.false_starts) }),
    cases: [
      { description: 'stabil tanpa salah mulai', input: { samples: [310, 290, 355, 402, 288, 333], false_starts: 0 } },
      { description: 'ada lapses, ganjil', input: { samples: [510, 290, 700, 402, 288], false_starts: 1 } },
      { description: 'kurang dari 4 sampel', input: { samples: [400, 520, 300], false_starts: 3 } },
      { description: 'kosong', input: { samples: [], false_starts: 0 } },
    ],
  },
  cognitive_median_iqr: {
    fn: (i: { samples: number[] }) => ({ median: computeMedianMs(i.samples), iqr: computeIqrMs(i.samples) }),
    cases: [[1], [3, 1], [301, 300], [5, 1, 9, 7, 3, 2, 8, 4], [100, 100, 100, 100]].map((samples) => ({ description: `sampel ${samples.join(',')}`, input: { samples } })),
  },
  cognitive_recall: {
    fn: (i: { free: string; picked: string[]; math: number }) => ({ ...scoreRecall(TARGETS, i.free, i.picked, i.math) }),
    cases: [
      { description: 'ingatan bebas dengan tanda baca', input: { free: 'meja, BIRU.dokter\nsepeda; kursi', picked: [], math: 3 } },
      { description: 'pengenalan dengan pengecoh', input: { free: '', picked: ['Meja', 'Kursi', 'Biru', 'Mawar'], math: 2 } },
      { description: 'pengenalan lebih baik', input: { free: 'melati melati', picked: ['Meja', 'Melati', 'Sepeda', 'Biru'], math: 1 } },
      { description: 'kosong', input: { free: '  ', picked: [], math: 0 } },
    ],
  },
  cognitive_trail: {
    fn: (i: { now: number; start: number; part_b: boolean; last_a: number | null; errors: number }) => {
      const elapsed = trailElapsedMs(i.now, i.start);
      return { elapsed, ...scoreTrailMaking(elapsed, i.part_b, i.last_a, i.errors) };
    },
    cases: [
      { description: 'TMT-A cepat', input: { now: 46_500, start: 0, part_b: false, last_a: 46_500, errors: 1 } },
      { description: 'TMT-A lewat batas waktu', input: { now: 95_000, start: 0, part_b: false, last_a: 95_000, errors: 0 } },
      { description: 'TMT-B dengan rasio', input: { now: 104_000, start: 1_000, part_b: true, last_a: 41_000, errors: 3 } },
      { description: 'TMT-B tanpa A', input: { now: 60_000, start: 0, part_b: true, last_a: null, errors: 5 } },
      { description: 'durasi minimal 1 detik', input: { now: 200, start: 0, part_b: false, last_a: 1_000, errors: 0 } },
      { description: 'durasi maksimal 300 detik', input: { now: 999_000, start: 0, part_b: true, last_a: 120_000, errors: 0 } },
    ],
  },
  cognitive_sdmt: {
    fn: (i: { correct: number; attempts: number; remaining: number[] }) => ({ ...scoreSdmt(i.correct, i.attempts), segments: i.remaining.map(sdmtSegmentIndex) }),
    cases: [[40, 50], [30, 55], [10, 30], [0, 0], [37, 49]].map(([correct, attempts]) => ({ description: `${correct}/${attempts} benar`, input: { correct, attempts, remaining: [90, 61, 60, 31, 30, 0] } })),
  },
};

describe('parity: cognitive scoring', () => {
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
