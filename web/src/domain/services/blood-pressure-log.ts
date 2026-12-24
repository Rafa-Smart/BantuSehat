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
      label: 'Sangat Tinggi, Darurat (≥180/120)',
      summary:
        'Tekanan darah Anda sangat tinggi (krisis hipertensi). Ukur ulang 5 menit lagi dalam keadaan tenang. Bila ada nyeri dada, sesak napas, sakit kepala hebat, atau satu sisi tubuh terasa lemah, segera ke IGD.',
    };
  }
  if (systolic >= 135 || diastolic >= 85) {
    return {
      band: 'hypertension_home',
      status: 'consult',
      isCrisis: false,
      label: 'Tekanan Darah Tinggi (≥135/85)',
      summary:
        'Rata-rata tekanan darah Anda di rumah melewati batas normal (≥135/85 mmHg, setara ≥140/90 bila diukur di klinik). Ukur 2× sehari selama 7 hari, lalu bawa catatannya ke dokter.',
    };
  }
  if (systolic >= 125 || diastolic >= 80) {
    return {
      band: 'elevated',
      status: 'monitor',
      isCrisis: false,
      label: 'Sedikit Tinggi, Perlu Dipantau',
      summary:
        'Tekanan darah Anda mendekati batas atas normal. Batasi garam (paling banyak 5 g atau 1 sendok teh sehari), rutin berolahraga, dan ukur secara berkala.',
    };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      band: 'low',
      status: 'monitor',
      isCrisis: false,
      label: 'Tekanan Darah Rendah (<90/60)',
      summary:
        'Tekanan darah Anda di bawah 90/60 mmHg. Bila disertai pusing, lemas, pingsan, atau keringat dingin, duduk atau berbaring lalu segera periksa ke dokter. Bila tidak ada keluhan, ukur ulang dan terus pantau.',
    };
  }
  return {
    band: 'normal',
    status: 'normal',
    isCrisis: false,
    label: 'Normal untuk Pengukuran di Rumah',
    summary: 'Tekanan darah Anda masih di bawah batas tinggi untuk pengukuran di rumah (<135/85 mmHg).',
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
