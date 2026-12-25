/** Blood glucose log classification: PERKENI 2021 & ADA Standards of Care. */

export type GlucoseContext = 'fasting' | 'random' | 'post_meal_2h' | 'hba1c';
export type GlucoseBand = 'hypoglycemia' | 'normal' | 'prediabetes' | 'diabetes_range';
export type IndicativeStatus = 'normal' | 'monitor' | 'consult';

/** Label konteks pemeriksaan; satu sumber untuk form, riwayat, ringkasan, dan Chat AI (= `GlucoseContext.label` Flutter). */
export const GLUCOSE_CONTEXT_LABEL: Record<GlucoseContext, string> = {
  fasting: 'Gula Darah Puasa (GDP)',
  random: 'Gula Darah Sewaktu (GDS)',
  post_meal_2h: '2 Jam Setelah Makan',
  hba1c: 'Rata-rata Gula 3 Bulan (HbA1c %)',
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
        label: 'Masuk Kisaran Diabetes (HbA1c ≥6,5%)',
        summary: 'Rata-rata gula darah 3 bulan Anda (HbA1c) ≥6,5%, masuk kisaran diabetes menurut PERKENI 2021 / ADA. Bawa hasil ini ke dokter untuk dipastikan.',
      };
    }
    if (value >= 5.7) {
      return {
        band: 'prediabetes',
        status: 'monitor',
        isHypoglycemia: false,
        label: 'Kisaran Prediabetes (HbA1c 5,7–6,4%)',
        summary: 'Gula darah Anda di atas normal, tetapi belum masuk diabetes (prediabetes). Perbaiki pola makan, tambah aktivitas fisik, dan periksa ulang secara berkala.',
      };
    }
    return {
      band: 'normal',
      status: 'normal',
      isHypoglycemia: false,
      label: 'HbA1c Normal (<5,7%)',
      summary: 'Hasil Anda dalam batas normal.',
    };
  }

  if (value < 70) {
    return {
      band: 'hypoglycemia',
      status: 'consult',
      isHypoglycemia: true,
      label: 'Gula Darah Terlalu Rendah (<70 mg/dL)',
      summary:
        'Gula darah Anda terlalu rendah (hipoglikemia, <70 mg/dL). Bila masih sadar penuh, segera makan atau minum 15 g gula (mis. 1 sdm gula atau teh manis), lalu cek ulang 15 menit kemudian. Bila sangat lemas atau bingung, segera ke IGD.',
    };
  }

  if (context === 'fasting') {
    if (value >= 126) {
      return {
        band: 'diabetes_range',
        status: 'consult',
        isHypoglycemia: false,
        label: 'Gula Darah Puasa Tinggi (≥126 mg/dL)',
        summary: 'Gula darah puasa Anda ≥126 mg/dL, sudah melewati batas menurut PERKENI 2021. Perlu pemeriksaan ulang di puskesmas atau klinik untuk memastikan.',
      };
    }
    if (value >= 100) {
      return {
        band: 'prediabetes',
        status: 'monitor',
        isHypoglycemia: false,
        label: 'Gula Darah Puasa di Atas Normal (100–125 mg/dL)',
        summary: 'Gula darah Anda di atas normal, tetapi belum masuk diabetes (prediabetes). Cek ulang secara berkala serta jaga pola makan dan olahraga.',
      };
    }
    return {
      band: 'normal',
      status: 'normal',
      isHypoglycemia: false,
      label: 'Gula Darah Puasa Normal (<100 mg/dL)',
      summary: 'Gula darah puasa Anda dalam batas normal.',
    };
  }

  // random or post_meal_2h
  if (value >= 200) {
    return {
      band: 'diabetes_range',
      status: 'consult',
      isHypoglycemia: false,
      label: 'Masuk Kisaran Diabetes (≥200 mg/dL)',
      summary: 'Gula darah Anda ≥200 mg/dL, masuk kisaran diabetes menurut PERKENI 2021. Konsultasikan ke dokter untuk pemeriksaan lebih lanjut.',
    };
  }
  if (context === 'post_meal_2h' && value >= 140) {
    return {
      band: 'prediabetes',
      status: 'monitor',
      isHypoglycemia: false,
      label: 'Gula Darah Setelah Makan di Atas Normal (140–199 mg/dL)',
      summary: 'Gula darah 2 jam setelah makan di atas normal, tetapi belum masuk diabetes (prediabetes).',
    };
  }
  return {
    band: 'normal',
    status: 'normal',
    isHypoglycemia: false,
    label: 'Normal',
    summary: 'Gula darah Anda dalam batas normal untuk jenis pemeriksaan ini.',
  };
}
