import { classifyBloodPressure } from '../blood-pressure-log';
import { GLUCOSE_CONTEXT_LABEL, classifyGlucose, type GlucoseContext } from '../glucose-log';

/** Ringkasan hasil Deteksi Dini dalam bahasa sehari-hari (paritas `measurement_plain_summary.dart`). */
export interface MeasurementPlainSummary {
  readonly headline: string;
  readonly meaning: string;
  readonly nextStep: string;
}

export interface MeasurementLike {
  readonly interpretation?: {
    readonly result: string;
    readonly meaning: string;
    readonly next_step: string;
  };
  readonly instrument_id: string;
  readonly quality_status: string;
  readonly result: Readonly<Record<string, unknown>>;
}

const GLUCOSE_CONTEXTS: readonly GlucoseContext[] = ['fasting', 'random', 'post_meal_2h', 'hba1c'];

const BMI_CATEGORY: Record<string, { meaning: string; nextStep: string }> = {
  underweight: {
    meaning: 'Berat badan kurang',
    nextStep: 'Konsultasikan pola makan agar kebutuhan gizi tercukupi.',
  },
  normal: {
    meaning: 'Berat badan ideal',
    nextStep: 'Pertahankan pola makan dan aktivitas fisik Anda.',
  },
  overweight: {
    meaning: 'Berat badan berlebih',
    nextStep: 'Atur porsi makan dan tambah aktivitas fisik secara bertahap.',
  },
  obese: {
    meaning: 'Obesitas',
    nextStep: 'Konsultasikan rencana penurunan berat badan dengan dokter.',
  },
};

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function genericSummary(row: MeasurementLike): MeasurementPlainSummary {
  return {
    headline: 'Hasil pengukuran mandiri',
    meaning:
      row.quality_status === 'indicative'
        ? 'Hasil ini perkiraan awal, bukan diagnosis. Dokter atau tenaga kesehatan akan menilainya bersama kondisi Anda.'
        : 'Hasil sudah tercatat. Dokter atau tenaga kesehatan akan menilainya bersama kondisi Anda.',
    nextStep: 'Bawa riwayat ini saat konsultasi dengan dokter.',
  };
}

function bloodPressureSummary(result: MeasurementLike['result']): MeasurementPlainSummary | null {
  const systolic = asNumber(result.systolic_mmhg);
  const diastolic = asNumber(result.diastolic_mmhg);
  if (systolic === null || diastolic === null) return null;
  const c = classifyBloodPressure(Math.round(systolic), Math.round(diastolic));
  let nextStep = 'Ukur ulang setelah beristirahat 5 menit, lalu bawa catatan ini ke dokter.';
  if (c.isCrisis) {
    nextStep = 'Segera hubungi dokter atau layanan darurat, terutama jika ada sakit kepala hebat, nyeri dada, atau sesak.';
  } else if (c.band === 'normal' || c.band === 'low') {
    nextStep = 'Lanjutkan pemantauan rutin dan jaga pola hidup sehat.';
  }
  return {
    headline: `Tekanan darah ${Math.round(systolic)}/${Math.round(diastolic)} mmHg`,
    meaning: `${c.label}. ${c.summary}`,
    nextStep,
  };
}

function glucoseSummary(result: MeasurementLike['result']): MeasurementPlainSummary | null {
  const context = GLUCOSE_CONTEXTS.find((c) => c === result.context);
  if (!context) return null;
  const isHba1c = context === 'hba1c';
  const value = asNumber(isHba1c ? result.hba1c_pct : result.glucose_mg_dl);
  if (value === null) return null;
  const c = classifyGlucose(context, value);
  let nextStep = 'Ulangi pemeriksaan sesuai anjuran dan bawa catatan ini ke dokter.';
  if (c.band === 'normal') {
    nextStep = 'Pertahankan pola makan dan aktivitas fisik yang sudah baik.';
  } else if (c.band === 'hypoglycemia') {
    nextStep = 'Segera konsumsi gula cepat (misalnya minuman manis) dan hubungi dokter bila sering terjadi.';
  }
  return {
    headline: isHba1c
      ? `HbA1c ${formatNumber(value)}%`
      : `Gula darah ${Math.round(value)} mg/dL (${GLUCOSE_CONTEXT_LABEL[context]})`,
    meaning: c.label,
    nextStep,
  };
}

function anthropometrySummary(result: MeasurementLike['result']): MeasurementPlainSummary | null {
  const bmi = asNumber(result.bmi);
  if (bmi === null) return null;
  const category = typeof result.category === 'string' ? BMI_CATEGORY[result.category] : undefined;
  return {
    headline: `Indeks berat badan (IMT) ${formatNumber(bmi)}`,
    meaning: category?.meaning ?? 'Status tidak diketahui',
    nextStep: category?.nextStep ?? 'Bawa catatan ini ke dokter untuk dinilai.',
  };
}

/** Mengubah satu catatan pengukuran menjadi kalimat yang mudah dipahami pasien. */
export function plainSummaryFor(row: MeasurementLike): MeasurementPlainSummary {
  const server = row.interpretation;
  if (server?.result) {
    return {
      headline: server.result,
      meaning: server.meaning || genericSummary(row).meaning,
      nextStep: server.next_step || genericSummary(row).nextStep,
    };
  }
  const specific =
    row.instrument_id === 'blood_pressure_log'
      ? bloodPressureSummary(row.result)
      : row.instrument_id === 'glucose_log'
        ? glucoseSummary(row.result)
        : row.instrument_id === 'anthropometry'
          ? anthropometrySummary(row.result)
          : null;
  return specific ?? genericSummary(row);
}
