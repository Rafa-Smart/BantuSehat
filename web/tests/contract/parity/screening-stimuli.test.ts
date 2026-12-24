// Kontrak paritas stimulus tes ber-seed: seed yang sama (disimpan di metadata hasil)
// harus menghasilkan stimulus identik di web dan Flutter (RNG Mulberry32 bersama).
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/screening-stimuli.test.ts
// Flutter: mobile/test/parity/screening_stimuli_test.dart
import { describe, expect, it } from 'vitest';
import { DigitsInNoiseSession } from '@/domain/services/digits-in-noise';
import { DigitSpanEngine, buildStroopTrials, generateSpatialTrailNodes } from '@/domain/services/cognitive-screening';
import {
  JAEGER_PASSAGES, buildContrastLetterChoices, buildJaegerChoices, buildVisualFieldSchedule,
} from '@/domain/services/vision-suite';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
const seeds = (list: number[]) => list.map((seed) => ({ description: `seed ${seed}`, input: { seed } }));

function dinTriplets(seed: number): string[] {
  const s = new DigitsInNoiseSession(seed);
  const out: string[] = [];
  for (let i = 0; i < DigitsInNoiseSession.totalTrials; i += 1) {
    out.push(s.currentTriplet);
    s.submitResponse(s.currentTriplet);
  }
  return out;
}

const FEATURES = {
  din_triplets: { fn: (i: { seed: number }) => ({ triplets: dinTriplets(i.seed) }), cases: seeds([101, 7, 9999]) },
  trail_nodes: {
    fn: (i: { seed: number; count: number }) => ({
      nodes: generateSpatialTrailNodes(Array.from({ length: i.count }, (_, k) => String(k + 1)), i.seed).map((n) => [n.label, r6(n.nx), r6(n.ny)]),
    }),
    cases: [[12, 15], [500, 16], [3, 8]].map(([seed, count]) => ({ description: `seed ${seed}, ${count} simpul`, input: { seed, count } })),
  },
  stroop_trials: {
    fn: (i: { seed: number }) => ({ trials: buildStroopTrials(i.seed, 8).map((t) => [t.condition, t.displayWord, t.inkIndex]) }),
    cases: seeds([77, 4242]),
  },
  digit_span_sequence: {
    fn: (i: { seed: number }) => {
      const e = new DigitSpanEngine(i.seed);
      const seen: string[] = [];
      for (let k = 0; k < 6 && !e.finished; k += 1) {
        seen.push(e.currentSequence);
        e.submit(e.expectedAnswer);
      }
      return { sequences: seen };
    },
    cases: seeds([33, 90210]),
  },
  contrast_letter_choices: {
    fn: (i: { seed: number; target: string }) => ({ choices: buildContrastLetterChoices(i.target, i.seed) }),
    cases: [[1, 'K'], [77, 'R'], [2026, 'Z']].map(([seed, target]) => ({ description: `huruf ${target} seed ${seed}`, input: { seed, target } })),
  },
  jaeger_choices: {
    fn: (i: { seed: number; level: number }) => {
      const passage = JAEGER_PASSAGES[i.level];
      return { choices: passage ? buildJaegerChoices(passage, i.seed) : [] };
    },
    cases: [[5, 14], [11, 5], [123, 1]].map(([seed, level]) => ({ description: `J${level} seed ${seed}`, input: { seed, level } })),
  },
  visual_field_schedule: {
    fn: (i: { seed: number }) => ({
      items: buildVisualFieldSchedule(i.seed).map((t) => [t.kind, t.quadrant ?? null, t.outerRing, t.dimStimulus, t.delayMs]),
    }),
    cases: seeds([1, 31337]),
  },
};

describe('parity: screening stimuli', () => {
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
