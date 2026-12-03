import { describe, expect, it } from 'vitest';
import { classifyBloodPressure, summarizeBpSeries } from '../../src/domain/services/blood-pressure-log';
import { classifyGlucose } from '../../src/domain/services/glucose-log';
import { evaluateAnthropometry } from '../../src/domain/services/anthropometry';

describe('blood-pressure-log', () => {
  it('classifies home BP thresholds and crisis', () => {
    expect(classifyBloodPressure(118, 76).band).toBe('normal');
    expect(classifyBloodPressure(128, 78).band).toBe('elevated');
    expect(classifyBloodPressure(135, 84).band).toBe('hypertension_home');
    expect(classifyBloodPressure(120, 85).band).toBe('hypertension_home');
    expect(classifyBloodPressure(180, 100).isCrisis).toBe(true);
    expect(classifyBloodPressure(160, 120).isCrisis).toBe(true);
  });

  it('summarizes 7-day BP series average', () => {
    const summary = summarizeBpSeries([
      { systolic: 130, diastolic: 80 },
      { systolic: 140, diastolic: 90 },
    ]);
    expect(summary.avgSystolic).toBe(135);
    expect(summary.avgDiastolic).toBe(85);
    expect(summary.classification?.band).toBe('hypertension_home');
  });
});

describe('glucose-log', () => {
  it('classifies fasting, random, post_meal_2h, hba1c, and hypoglycemia', () => {
    expect(classifyGlucose('fasting', 65).isHypoglycemia).toBe(true);
    expect(classifyGlucose('fasting', 95).band).toBe('normal');
    expect(classifyGlucose('fasting', 110).band).toBe('prediabetes');
    expect(classifyGlucose('fasting', 126).band).toBe('diabetes_range');
    expect(classifyGlucose('post_meal_2h', 150).band).toBe('prediabetes');
    expect(classifyGlucose('random', 200).band).toBe('diabetes_range');
    expect(classifyGlucose('hba1c', 5.6).band).toBe('normal');
    expect(classifyGlucose('hba1c', 6.0).band).toBe('prediabetes');
    expect(classifyGlucose('hba1c', 6.5).band).toBe('diabetes_range');
  });
});

describe('anthropometry', () => {
  it('applies Asia-Pacific BMI and Kemenkes waist thresholds', () => {
    const norm = evaluateAnthropometry({ weightKg: 60, heightCm: 170, waistCm: 78, sex: 'male' });
    expect(norm.category).toBe('normal');
    expect(norm.centralObesity).toBe(false);
    expect(norm.status).toBe('normal');

    const over = evaluateAnthropometry({ weightKg: 68, heightCm: 170, waistCm: 80, sex: 'female' });
    expect(over.category).toBe('overweight');
    expect(over.centralObesity).toBe(true);
    expect(over.status).toBe('consult');

    const obese = evaluateAnthropometry({ weightKg: 80, heightCm: 170 });
    expect(obese.category).toBe('obese');
    expect(obese.status).toBe('consult');
  });
});
