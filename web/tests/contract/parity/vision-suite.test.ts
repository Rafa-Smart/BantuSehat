// Kontrak paritas ringkasan vision suite: kontras Pelli-Robson, Amsler, Jaeger,
// duokrom, dan lapang pandang.
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/vision-suite.test.ts
// Flutter: mobile/test/parity/vision_suite_test.dart
import { describe, expect, it } from 'vitest';
import {
  computePelliRobsonLogCs, contrastGrayChannel, jaegerFontSizePx, summarizeAmslerGrid, summarizeDuochromeTrials,
  summarizeVisualField, type AmslerMarkType, type DuochromePref, type VisualFieldTrial,
} from '@/domain/services/vision-suite';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
const vf = (q: VisualFieldTrial['quadrant'], seen: boolean, rtMs: number | null = null): VisualFieldTrial => ({ quadrant: q, seen, rtMs });

const FEATURES = {
  contrast_pelli_robson: {
    fn: (i: { triplets: number[] }) => ({ log_cs: computePelliRobsonLogCs(i.triplets) }),
    cases: [[3, 3, 3, 2, 1], [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], [1], [], [2, 2, 0, 3], [5, -1]].map((triplets) => ({ description: `triplet ${triplets.join('-') || 'kosong'}`, input: { triplets } })),
  },
  contrast_gray_channel: {
    fn: (i: { log_cs: number }) => ({ gray: contrastGrayChannel(i.log_cs) }),
    cases: [-0.5, 0, 0.15, 0.6, 1.2, 1.65, 2.1, 3].map((log_cs) => ({ description: `logCS ${log_cs}`, input: { log_cs } })),
  },
  amsler_summary: {
    fn: (i: { marks: Record<string, AmslerMarkType>; grid?: number }) => {
      const s = summarizeAmslerGrid(i.marks, i.grid);
      return { normal: s.isNormal, count: s.markedCount, pct: s.affectedPct, by_type: s.marksByType, by_quadrant: s.marksByQuadrant };
    },
    cases: [
      { description: 'tanpa tanda', input: { marks: {} } },
      { description: 'tanda di empat kuadran', input: { marks: { R0C0: 'wavy', R3C15: 'scotoma', R12C4: 'blur', R19C19: 'wavy', R10C10: 'scotoma' } } },
      { description: 'kunci tak dikenal tetap dihitung', input: { marks: { R2C3: 'blur', x: 'wavy' } } },
      { description: 'grid 10', input: { marks: { R4C5: 'wavy', R5C4: 'blur' }, grid: 10 } },
    ],
  },
  jaeger_font_size: {
    fn: (i: { level: number; ppm: number }) => ({ px: r6(jaegerFontSizePx(i.level, i.ppm)) }),
    cases: [[1, 3], [5, 6.3], [14, 12], [14, 40], [99, 5]].map(([level, ppm]) => ({ description: `J${level} ${ppm} px/mm`, input: { level, ppm } })),
  },
  duochrome_summary: {
    fn: (i: { prefs: DuochromePref[] }) => ({ ...summarizeDuochromeTrials(i.prefs) }),
    cases: [[], ['red'], ['red', 'red', 'green'], ['red', 'green', 'equal'], ['green', 'green'], ['equal', 'equal', 'red']].map((prefs) => ({ description: `pilihan ${prefs.join('/') || 'kosong'}`, input: { prefs } })),
  },
  visual_field_summary: {
    fn: (i: { trials: VisualFieldTrial[]; fp: number; fix: number }) => ({ ...summarizeVisualField(i.trials, i.fp, i.fix) }),
    cases: [
      { description: 'semua terlihat, jumlah ganjil', input: { trials: [vf('upper_left', true, 410), vf('upper_right', true, 380), vf('lower_left', true, 520)], fp: 0, fix: 0 } },
      { description: 'jumlah genap (median rata-rata)', input: { trials: [vf('upper_left', true, 401), vf('upper_right', true, 380), vf('lower_left', true, 520), vf('lower_right', true, 460)], fp: 1, fix: 0 } },
      { description: 'ada yang terlewat', input: { trials: [vf('upper_left', false), vf('upper_left', true, 300), vf('lower_right', false), vf('lower_right', false)], fp: 2, fix: 1 } },
      { description: 'tidak ada yang terlihat', input: { trials: [vf('upper_left', false), vf('lower_left', false)], fp: 3, fix: 0 } },
      { description: 'tanpa uji', input: { trials: [], fp: 0, fix: 2 } },
    ],
  },
};

describe('parity: vision suite', () => {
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
