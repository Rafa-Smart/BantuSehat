/** Adult anthropometry classification: WHO WPRO Asia-Pacific BMI + Kemenkes waist circumference. */

export type BiologicalSex = 'male' | 'female';
export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';
export type IndicativeStatus = 'normal' | 'monitor' | 'consult';

export interface AnthropometryResult {
  readonly bmi: number;
  readonly category: BmiCategory;
  readonly categoryLabel: string;
  readonly centralObesity: boolean | null;
  readonly status: IndicativeStatus;
  readonly summary: string;
}

export function evaluateAnthropometry(input: {
  readonly weightKg: number;
  readonly heightCm: number;
  readonly waistCm?: number | null;
  readonly sex?: BiologicalSex;
}): AnthropometryResult {
  const heightM = input.heightCm / 100;
  const bmi = Math.round((input.weightKg / (heightM * heightM)) * 10) / 10;

  let category: BmiCategory = 'normal';
  let categoryLabel = 'Normal (18,5–22,9)';
  if (bmi < 18.5) {
    category = 'underweight';
    categoryLabel = 'Berat Badan Kurang (<18,5)';
  } else if (bmi >= 25.0) {
    category = 'obese';
    categoryLabel = 'Obesitas Asia-Pasifik (≥25,0)';
  } else if (bmi >= 23.0) {
    category = 'overweight';
    categoryLabel = 'Berat Badan Berlebih (23,0–24,9)';
  }

  let centralObesity: boolean | null = null;
  if (input.waistCm !== undefined && input.waistCm !== null && input.sex) {
    const threshold = input.sex === 'male' ? 90 : 80;
    centralObesity = input.waistCm >= threshold;
  }

  let status: IndicativeStatus = 'normal';
  if (category === 'obese' || centralObesity === true) {
    status = 'consult';
  } else if (category === 'overweight' || category === 'underweight') {
    status = 'monitor';
  }

  const waistNote =
    centralObesity === null
      ? ''
      : centralObesity
        ? ' Lingkar perut melewati ambang obesitas sentral Kemenkes (≥90 cm laki-laki / ≥80 cm perempuan).'
        : ' Lingkar perut di bawah ambang obesitas sentral Kemenkes.';

  return {
    bmi,
    category,
    categoryLabel,
    centralObesity,
    status,
    summary: `IMT ${bmi} kg/m² (${categoryLabel}).${waistNote}`,
  };
}
