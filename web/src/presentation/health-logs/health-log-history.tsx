import type { MeasurementRecordDto } from '@/composition/measurements';
import { evaluateAnthropometry, type BiologicalSex } from '@/domain/services/anthropometry';
import { classifyBloodPressure } from '@/domain/services/blood-pressure-log';
import { classifyGlucose, type GlucoseContext } from '@/domain/services/glucose-log';
import { MeasurementHistoryList } from './measurement-history-list';

/** Label konteks gula darah; dipakai form, riwayat, dan ringkasan Chat AI (sama dengan Flutter). */
export const GLUCOSE_CONTEXT_LABEL: Record<GlucoseContext, string> = {
  fasting: 'Gula Darah Puasa (GDP)',
  random: 'Gula Darah Sewaktu (GDS)',
  post_meal_2h: '2 Jam Pascamakan',
  hba1c: 'HbA1c (%)',
};

const FETAL_STATUS_LABEL: Record<string, string> = {
  reached: 'Target 10 tercapai',
  window_elapsed: 'Kurang dari 10 dalam 2 jam',
  stopped_early: 'Dihentikan sebelum target',
};

type Records = { records: readonly MeasurementRecordDto[] };

const num = (value: unknown) => Number(value);
const text = (value: unknown, fallback = '-') => String(value ?? fallback);

export function BpHistory({ records }: Records) {
  return (
    <MeasurementHistoryList
      emptyText="Belum ada catatan tekanan darah."
      records={records}
      primary={(r) => `${text(r.result?.systolic_mmhg)}/${text(r.result?.diastolic_mmhg)} mmHg`}
      secondary={(r) => {
        const sys = num(r.result?.systolic_mmhg);
        const dia = num(r.result?.diastolic_mmhg);
        return sys > 0 && dia > 0 ? classifyBloodPressure(sys, dia).label : '';
      }}
    />
  );
}

export function GlucoseHistory({ records }: Records) {
  return (
    <MeasurementHistoryList
      emptyText="Belum ada catatan gula darah."
      records={records}
      primary={(r) =>
        r.result?.context === 'hba1c'
          ? `HbA1c ${text(r.result?.hba1c_pct)}%`
          : `${text(r.result?.glucose_mg_dl)} mg/dL (${GLUCOSE_CONTEXT_LABEL[r.result?.context as GlucoseContext] ?? '-'})`
      }
      secondary={(r) => {
        const context = r.result?.context as GlucoseContext;
        const value = num(r.result?.hba1c_pct ?? r.result?.glucose_mg_dl);
        return GLUCOSE_CONTEXT_LABEL[context] && Number.isFinite(value) ? classifyGlucose(context, value).label : '';
      }}
    />
  );
}

export function AnthropometryHistory({ records }: Records) {
  return (
    <MeasurementHistoryList
      emptyText="Belum ada catatan antropometri."
      records={records}
      primary={(r) => `BMI ${text(r.result?.bmi)} (${text(r.result?.weight_kg)} kg / ${text(r.result?.height_cm)} cm)`}
      secondary={(r) => {
        const weightKg = num(r.result?.weight_kg);
        const heightCm = num(r.result?.height_cm);
        if (!Number.isFinite(weightKg) || !(heightCm > 0)) return '';
        const sex = r.result?.sex === 'male' || r.result?.sex === 'female' ? (r.result.sex as BiologicalSex) : undefined;
        const waistCm = r.result?.waist_cm === undefined ? undefined : num(r.result.waist_cm);
        return evaluateAnthropometry({ weightKg, heightCm, waistCm, sex }).categoryLabel;
      }}
    />
  );
}

export function FetalHistory({ records }: Records) {
  return (
    <MeasurementHistoryList
      title="Riwayat Gerakan Janin"
      emptyText="Belum ada sesi gerakan janin."
      records={records}
      primary={(r) => `${text(r.result?.kick_count, '0')} gerakan`}
      secondary={(r) => FETAL_STATUS_LABEL[text(r.result?.status)] ?? '-'}
    />
  );
}
