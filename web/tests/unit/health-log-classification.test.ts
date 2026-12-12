import { describe, expect, it } from 'vitest';
import { evaluateAnthropometry } from '@/domain/services/anthropometry';
import { classifyBloodPressure } from '@/domain/services/blood-pressure-log';
import { classifyGlucose } from '@/domain/services/glucose-log';

describe('classifyBloodPressure', () => {
  it.each([
    [118, 76, 'normal'],
    [126, 78, 'elevated'],
    [120, 82, 'elevated'],
    [135, 80, 'hypertension_home'],
    [128, 85, 'hypertension_home'],
    [180, 100, 'crisis'],
    [150, 120, 'crisis'],
    [85, 55, 'low'],
    [100, 58, 'low'],
  ])('%i/%i -> %s', (sys, dia, band) => {
    expect(classifyBloodPressure(sys, dia).band).toBe(band);
  });

  it('only crisis is flagged as crisis and consults', () => {
    expect(classifyBloodPressure(190, 110).isCrisis).toBe(true);
    expect(classifyBloodPressure(140, 90).isCrisis).toBe(false);
    expect(classifyBloodPressure(140, 90).status).toBe('consult');
  });
});

describe('classifyGlucose', () => {
  it('uses the right threshold for each context', () => {
    expect(classifyGlucose('fasting', 99).band).toBe('normal');
    expect(classifyGlucose('fasting', 100).band).toBe('prediabetes');
    expect(classifyGlucose('fasting', 126).band).toBe('diabetes_range');
    expect(classifyGlucose('post_meal_2h', 139).band).toBe('normal');
    expect(classifyGlucose('post_meal_2h', 140).band).toBe('prediabetes');
    expect(classifyGlucose('post_meal_2h', 200).band).toBe('diabetes_range');
    expect(classifyGlucose('random', 150).band).toBe('normal');
    expect(classifyGlucose('random', 200).band).toBe('diabetes_range');
    expect(classifyGlucose('hba1c', 5.6).band).toBe('normal');
    expect(classifyGlucose('hba1c', 5.7).band).toBe('prediabetes');
    expect(classifyGlucose('hba1c', 6.5).band).toBe('diabetes_range');
  });

  it('flags hypoglycemia below 70 mg/dL in glucose contexts only', () => {
    expect(classifyGlucose('fasting', 65).isHypoglycemia).toBe(true);
    expect(classifyGlucose('random', 69).status).toBe('consult');
    expect(classifyGlucose('hba1c', 4.0).isHypoglycemia).toBe(false);
  });
});

describe('evaluateAnthropometry', () => {
  it('applies WHO WPRO Asia-Pacific BMI cut-offs', () => {
    expect(evaluateAnthropometry({ weightKg: 50, heightCm: 170 }).category).toBe('underweight');
    expect(evaluateAnthropometry({ weightKg: 65, heightCm: 170 }).category).toBe('normal');
    expect(evaluateAnthropometry({ weightKg: 68, heightCm: 170 }).category).toBe('overweight');
    expect(evaluateAnthropometry({ weightKg: 75, heightCm: 170 }).category).toBe('obese');
  });

  it('uses sex-specific waist thresholds', () => {
    const male = evaluateAnthropometry({ weightKg: 65, heightCm: 170, waistCm: 88, sex: 'male' });
    const female = evaluateAnthropometry({ weightKg: 65, heightCm: 170, waistCm: 88, sex: 'female' });
    expect(male.centralObesity).toBe(false);
    expect(female.centralObesity).toBe(true);
    expect(female.status).toBe('consult');
  });

  it('leaves central obesity unknown without waist or sex', () => {
    expect(evaluateAnthropometry({ weightKg: 65, heightCm: 170 }).centralObesity).toBeNull();
  });
});
