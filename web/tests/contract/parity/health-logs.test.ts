// Kontrak paritas aturan klinis log kesehatan (tensi, gula darah, antropometri, gerakan janin).
// Web adalah sumber kebenaran. Rekam ulang fixture: RECORD_PARITY=1 npx vitest run tests/contract/parity/health-logs.test.ts
// Flutter membaca fixture yang sama di mobile/test/parity/health_logs_test.dart.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classifyBloodPressure, summarizeBpSeries } from '@/domain/services/blood-pressure-log';
import { classifyGlucose, type GlucoseContext } from '@/domain/services/glucose-log';
import { evaluateAnthropometry, type BiologicalSex } from '@/domain/services/anthropometry';
import { evaluateFetalSession, formatClock } from '@/domain/services/fetal-movement';
import { loadParityCases } from './parity-fixtures';

const ROOT = join(__dirname, '..', '..', '..', '..', 'contracts', 'parity');
const RECORD = process.env.RECORD_PARITY === '1';

type Case = { description: string; input: unknown };

function bp(i: { systolic: number; diastolic: number }) {
  const c = classifyBloodPressure(i.systolic, i.diastolic);
  return { band: c.band, status: c.status, is_crisis: c.isCrisis, label: c.label, summary: c.summary };
}

function bpSeries(i: { readings: { systolic: number; diastolic: number }[] }) {
  const s = summarizeBpSeries(i.readings);
  return { count: s.count, avg_systolic: s.avgSystolic, avg_diastolic: s.avgDiastolic, band: s.classification?.band ?? null };
}

function glucose(i: { context: GlucoseContext; value: number }) {
  const c = classifyGlucose(i.context, i.value);
  return { band: c.band, status: c.status, is_hypoglycemia: c.isHypoglycemia, label: c.label, summary: c.summary };
}

function anthropometry(i: { weight_kg: number; height_cm: number; waist_cm: number | null; sex: BiologicalSex | null }) {
  const r = evaluateAnthropometry({ weightKg: i.weight_kg, heightCm: i.height_cm, waistCm: i.waist_cm, sex: i.sex ?? undefined });
  return { bmi: r.bmi, category: r.category, category_label: r.categoryLabel, central_obesity: r.centralObesity, status: r.status, summary: r.summary };
}

function fetal(i: { kick_count: number; elapsed_seconds: number; stopped_by_user: boolean }) {
  const e = evaluateFetalSession({ kickCount: i.kick_count, elapsedSeconds: i.elapsed_seconds, stoppedByUser: i.stopped_by_user });
  return { status: e.status, finished: e.finished, severity: e.severity, title: e.title, interpretation: e.interpretation, clock: formatClock(i.elapsed_seconds) };
}

const FEATURES: Record<string, { fn: (input: never) => unknown; cases: Case[] }> = {
  bp_classification: {
    fn: bp as never,
    cases: [
      [180, 100, 'krisis dari sistolik'], [150, 120, 'krisis dari diastolik'], [179, 119, 'tepat di bawah krisis'],
      [135, 70, 'ambang rumahan sistolik'], [120, 85, 'ambang rumahan diastolik'], [134, 84, 'tepat di bawah ambang rumahan'],
      [125, 70, 'meningkat dari sistolik'], [110, 80, 'meningkat dari diastolik'], [124, 79, 'normal atas'],
      [89, 70, 'rendah dari sistolik'], [100, 59, 'rendah dari diastolik'], [90, 60, 'batas bawah normal'],
      [85, 130, 'diastolik tinggi menang atas sistolik rendah'],
    ].map(([s, d, desc]) => ({ description: String(desc), input: { systolic: s, diastolic: d } })),
  },
  bp_series: {
    fn: bpSeries as never,
    cases: [
      { description: 'kosong', input: { readings: [] } },
      { description: 'satu bacaan', input: { readings: [{ systolic: 142, diastolic: 91 }] } },
      { description: 'pembulatan setengah ke atas', input: { readings: [{ systolic: 130, diastolic: 85 }, { systolic: 131, diastolic: 86 }] } },
      { description: 'rata-rata turun ke elevated', input: { readings: [{ systolic: 136, diastolic: 84 }, { systolic: 128, diastolic: 80 }, { systolic: 126, diastolic: 79 }] } },
    ],
  },
  glucose_classification: {
    fn: glucose as never,
    cases: [
      ['fasting', 69.9], ['fasting', 70], ['fasting', 99.9], ['fasting', 100], ['fasting', 125.9], ['fasting', 126],
      ['random', 69], ['random', 199], ['random', 200], ['random', 180],
      ['post_meal_2h', 139], ['post_meal_2h', 140], ['post_meal_2h', 199.5], ['post_meal_2h', 200],
      ['hba1c', 5.6], ['hba1c', 5.7], ['hba1c', 6.4], ['hba1c', 6.5],
    ].map(([ctx, v]) => ({ description: `${ctx} ${v}`, input: { context: ctx, value: v } })),
  },
  anthropometry: {
    fn: anthropometry as never,
    cases: [
      { description: 'normal tanpa lingkar perut', input: { weight_kg: 55, height_cm: 160, waist_cm: null, sex: null } },
      { description: 'kurang', input: { weight_kg: 45, height_cm: 165, waist_cm: null, sex: null } },
      { description: 'berlebih 23,0', input: { weight_kg: 58.9, height_cm: 160, waist_cm: null, sex: null } },
      { description: 'obesitas 25,0', input: { weight_kg: 64, height_cm: 160, waist_cm: null, sex: null } },
      { description: 'obesitas sentral perempuan 80', input: { weight_kg: 55, height_cm: 160, waist_cm: 80, sex: 'female' } },
      { description: 'tidak obesitas sentral laki-laki 89', input: { weight_kg: 70, height_cm: 175, waist_cm: 89, sex: 'male' } },
      { description: 'lingkar perut tanpa jenis kelamin diabaikan', input: { weight_kg: 70, height_cm: 175, waist_cm: 100, sex: null } },
      { description: 'pembulatan IMT satu desimal', input: { weight_kg: 63.5, height_cm: 158, waist_cm: 84, sex: 'female' } },
    ],
  },
  fetal_movement: {
    fn: fetal as never,
    cases: [
      { description: 'target tercapai 37 menit', input: { kick_count: 10, elapsed_seconds: 2220, stopped_by_user: false } },
      { description: 'jendela 2 jam habis', input: { kick_count: 6, elapsed_seconds: 7200, stopped_by_user: false } },
      { description: 'dihentikan pengguna', input: { kick_count: 4, elapsed_seconds: 1500, stopped_by_user: true } },
      { description: 'masih berjalan', input: { kick_count: 3, elapsed_seconds: 600, stopped_by_user: false } },
      { description: 'menit minimal 1', input: { kick_count: 10, elapsed_seconds: 20, stopped_by_user: false } },
      { description: 'pembulatan menit 30 detik', input: { kick_count: 2, elapsed_seconds: 90, stopped_by_user: true } },
    ],
  },
};

describe('parity: health logs', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => {
        const dir = join(ROOT, feature);
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
        cases.forEach((c, i) => {
          const file = `${String(i + 1).padStart(2, '0')}_${c.description.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.json`;
          const body = { description: c.description, input: c.input, expected: fn(c.input as never) };
          writeFileSync(join(dir, file), `${JSON.stringify(body, null, 2)}\n`);
        });
        expect(readdirSync(dir).length).toBe(cases.length);
      });
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => {
        expect(fn(c.input as never)).toEqual(c.expected);
      });
    }
  }
});
