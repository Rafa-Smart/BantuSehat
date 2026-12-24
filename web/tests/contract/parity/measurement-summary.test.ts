// Kontrak paritas ringkasan bahasa awam hasil Deteksi Dini (Ringkasan Deteksi Dini).
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/measurement-summary.test.ts
// Flutter: mobile/test/parity/measurement_summary_test.dart
import { describe, expect, it } from 'vitest';
import { plainSummaryFor, type MeasurementLike } from '@/domain/services/early-detection/measurement-plain-summary';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const FEATURE = 'measurement_plain_summary';
const run = (input: unknown) => {
  const s = plainSummaryFor(input as MeasurementLike);
  return { headline: s.headline, meaning: s.meaning, next_step: s.nextStep };
};
const m = (description: string, instrument_id: string, result: Record<string, unknown>, quality_status = 'indicative') =>
  ({ description, input: { instrument_id, quality_status, result } });

const CASES = [
  m('tensi normal', 'blood_pressure_log', { systolic_mmhg: 112, diastolic_mmhg: 74 }),
  m('tensi tinggi desimal dibulatkan', 'blood_pressure_log', { systolic_mmhg: 141.6, diastolic_mmhg: 90.4 }),
  m('tensi krisis', 'blood_pressure_log', { systolic_mmhg: 185, diastolic_mmhg: 121 }),
  m('tensi rendah', 'blood_pressure_log', { systolic_mmhg: 85, diastolic_mmhg: 55 }),
  m('tensi tanpa diastolik', 'blood_pressure_log', { systolic_mmhg: 120 }),
  m('gula puasa normal', 'glucose_log', { context: 'fasting', glucose_mg_dl: 92 }),
  m('gula sewaktu tinggi', 'glucose_log', { context: 'random', glucose_mg_dl: 214.4 }),
  m('gula 2 jam pascamakan', 'glucose_log', { context: 'post_meal_2h', glucose_mg_dl: 165 }),
  m('hipoglikemia', 'glucose_log', { context: 'fasting', glucose_mg_dl: 58 }),
  m('hba1c desimal', 'glucose_log', { context: 'hba1c', hba1c_pct: 6.4 }),
  m('hba1c bulat', 'glucose_log', { context: 'hba1c', hba1c_pct: 7 }),
  m('konteks gula tak dikenal', 'glucose_log', { context: 'lain', glucose_mg_dl: 100 }),
  m('bmi normal', 'anthropometry', { bmi: 22.4, category: 'normal' }),
  m('bmi obesitas bulat', 'anthropometry', { bmi: 31, category: 'obese' }),
  m('bmi kategori tak dikenal', 'anthropometry', { bmi: 24.9, category: 'x' }),
  m('instrumen lain indikatif', 'visual_acuity', { logmar: 0.2 }),
  m('instrumen lain tercatat', 'hearing_pure_tone', {}, 'recorded'),
];

describe('parity: measurement plain summary', () => {
  if (RECORD) {
    it('record', () => recordParityCases(FEATURE, CASES, run));
    return;
  }
  for (const c of loadParityCases(FEATURE)) {
    it(`${c.file}: ${c.description}`, () => expect(run(c.input)).toEqual(c.expected));
  }
});
