/** Home Blood Pressure Monitoring (HBPM) classification: PERHI/INA-SH, ESC/ESH 2021, ISH 2020. */

export type BpBand = 'low' | 'normal' | 'elevated' | 'hypertension_home' | 'crisis';
export type IndicativeStatus = 'normal' | 'monitor' | 'consult';

export interface BpReading {
  readonly systolic: number;
  readonly diastolic: number;
  readonly pulse?: number | null;
  readonly measuredAt?: string;
}

export interface BpClassification {
  readonly band: BpBand;
  readonly status: IndicativeStatus;
  readonly isCrisis: boolean;
  readonly label: string;
  readonly summary: string;
}

export function classifyBloodPressure(systolic: number, diastolic: number): BpClassification {
  if (systolic >= 180 || diastolic >= 120) {
    return {
      band: 'crisis',
      status: 'consult',
      isCrisis: true,
      label: 'Krisis Tekanan Darah (≥180/120)',
      summary:
        'Angka berada di rentang krisis hipertensi. Ulangi dalam 5 menit dalam keadaan tenang; bila ada nyeri dada, sesak, sakit kepala hebat, atau kelemahan satu sisi, segera ke IGD.',
    };
  }
  if (systolic >= 135 || diastolic >= 85) {
    return {
      band: 'hypertension_home',
      status: 'consult',
      isCrisis: false,
      label: 'Tinggi untuk Pengukuran Rumah (≥135/85)',
      summary:
        'Melewati ambang rata-rata tekanan darah rumahan (≥135/85 mmHg, setara ≥140/90 di klinik). Catat 2× sehari selama 7 hari lalu konsultasikan ke dokter.',
    };
  }
  if (systolic >= 125 || diastolic >= 80) {
    return {
      band: 'elevated',
      status: 'monitor',
      isCrisis: false,
      label: 'Meningkat / Perlu Dipantau',
      summary:
        'Berada di zona batas atas rumahan. Pertahankan diet rendah garam (≤5 g/hari), olahraga teratur, dan ukur berkala.',
    };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      band: 'low',
      status: 'monitor',
      isCrisis: false,
      label: 'Tekanan Darah Rendah (<90/60)',
      summary:
        'Angka di bawah 90/60 mmHg. Bila disertai pusing, lemas, pingsan, atau berkeringat dingin, duduk/berbaring dan segera periksa ke dokter. Bila tanpa keluhan, ukur ulang dan pantau.',
    };
  }
  return {
    band: 'normal',
    status: 'normal',
    isCrisis: false,
    label: 'Dalam Rentang Normal Rumahan',
    summary: 'Tekanan darah di bawah ambang hipertensi rumahan (<135/85 mmHg).',
  };
}

export function summarizeBpSeries(readings: readonly BpReading[]): {
  readonly count: number;
  readonly avgSystolic: number | null;
  readonly avgDiastolic: number | null;
  readonly classification: BpClassification | null;
} {
  if (readings.length === 0) {
    return { count: 0, avgSystolic: null, avgDiastolic: null, classification: null };
  }
  const sys = Math.round(readings.reduce((a, r) => a + r.systolic, 0) / readings.length);
  const dia = Math.round(readings.reduce((a, r) => a + r.diastolic, 0) / readings.length);
  return {
    count: readings.length,
    avgSystolic: sys,
    avgDiastolic: dia,
    classification: classifyBloodPressure(sys, dia),
  };
}
