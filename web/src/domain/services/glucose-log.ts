/** Blood glucose log classification: PERKENI 2021 & ADA Standards of Care. */

export type GlucoseContext = 'fasting' | 'random' | 'post_meal_2h' | 'hba1c';
export type GlucoseBand = 'hypoglycemia' | 'normal' | 'prediabetes' | 'diabetes_range';
export type IndicativeStatus = 'normal' | 'monitor' | 'consult';

/** Label konteks pemeriksaan; satu sumber untuk form, riwayat, ringkasan, dan Chat AI (= `GlucoseContext.label` Flutter). */
export const GLUCOSE_CONTEXT_LABEL: Record<GlucoseContext, string> = {
  fasting: 'Gula Darah Puasa (GDP)',
  random: 'Gula Darah Sewaktu (GDS)',
  post_meal_2h: '2 Jam Pascamakan',
  hba1c: 'HbA1c (%)',
};

export interface GlucoseClassification {
  readonly band: GlucoseBand;
  readonly status: IndicativeStatus;
  readonly isHypoglycemia: boolean;
  readonly label: string;
  readonly summary: string;
}

export function classifyGlucose(context: GlucoseContext, value: number): GlucoseClassification {
  if (context === 'hba1c') {
    if (value >= 6.5) {
      return {
        band: 'diabetes_range',
        status: 'consult',
        isHypoglycemia: false,
        label: 'Rentang Diabetes (HbA1c ≥6,5%)',
        summary: 'Melewati ambang HbA1c ≥6,5% (PERKENI 2021 / ADA). Bawa hasil ke dokter untuk konfirmasi.',
      };
    }
    if (value >= 5.7) {
      return {
        band: 'prediabetes',
        status: 'monitor',
        isHypoglycemia: false,
        label: 'Rentang Prediabetes (HbA1c 5,7–6,4%)',
        summary: 'Berada di rentang prediabetes. Perbaiki pola makan, aktivitas fisik, dan evaluasi berkala.',
      };
    }
    return {
      band: 'normal',
      status: 'normal',
      isHypoglycemia: false,
      label: 'HbA1c Normal (<5,7%)',
      summary: 'Berada di rentang normal.',
    };
  }

  if (value < 70) {
    return {
      band: 'hypoglycemia',
      status: 'consult',
      isHypoglycemia: true,
      label: 'Hipoglikemia (<70 mg/dL)',
      summary:
        'Gula darah rendah (<70 mg/dL). Bila sadar penuh, konsumsi 15 g karbohidrat cepat (mis. 1 sdm gula/teh manis) dan cek ulang 15 menit; bila lemas berat/kebingungan segera ke IGD.',
    };
  }

  if (context === 'fasting') {
    if (value >= 126) {
      return {
        band: 'diabetes_range',
        status: 'consult',
        isHypoglycemia: false,
        label: 'Gula Darah Puasa Tinggi (≥126 mg/dL)',
        summary: 'Memenuhi ambang GDP ≥126 mg/dL (PERKENI 2021). Diperlukan pemeriksaan konfirmasi di faskes.',
      };
    }
    if (value >= 100) {
      return {
        band: 'prediabetes',
        status: 'monitor',
        isHypoglycemia: false,
        label: 'GDP Terganggu / Prediabetes (100–125 mg/dL)',
        summary: 'Berada di rentang prediabetes. Cek ulang secara berkala dan jaga pola makan/olahraga.',
      };
    }
    return {
      band: 'normal',
      status: 'normal',
      isHypoglycemia: false,
      label: 'Gula Darah Puasa Normal (<100 mg/dL)',
      summary: 'Berada di rentang normal puasa.',
    };
  }

  // random or post_meal_2h
  if (value >= 200) {
    return {
      band: 'diabetes_range',
      status: 'consult',
      isHypoglycemia: false,
      label: 'Rentang Diabetes (≥200 mg/dL)',
      summary: 'Mencapai ambang ≥200 mg/dL (PERKENI 2021). Konsultasikan ke dokter untuk evaluasi lanjutan.',
    };
  }
  if (context === 'post_meal_2h' && value >= 140) {
    return {
      band: 'prediabetes',
      status: 'monitor',
      isHypoglycemia: false,
      label: 'Toleransi Glukosa Terganggu (140–199 mg/dL)',
      summary: 'Berada di rentang prediabetes 2 jam pascamakan.',
    };
  }
  return {
    band: 'normal',
    status: 'normal',
    isHypoglycemia: false,
    label: 'Dalam Rentang Normal',
    summary: 'Tidak melewati ambang prediabetes/diabetes pada konteks ini.',
  };
}
