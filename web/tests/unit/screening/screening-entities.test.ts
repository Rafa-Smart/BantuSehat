import { describe, expect, it } from 'vitest';
import {
  mapScreeningEvaluation,
  mapScreeningModule,
  mapScreeningOption,
  mapScreeningQuestion,
} from '@/data/screening/screening-mappers';

describe('Screening Domain Mappers & Entities', () => {
  it('maps module snake_case correctly to ScreeningModule', () => {
    const raw = {
      id: 'diabetes',
      title: 'Skrining Risiko Diabetes Melitus Tipe 2',
      description: 'Deteksi dini faktor risiko diabetes melitus tipe 2.',
      category: 'Penyakit Tidak Menular',
      icon_name: 'bloodtype',
      target_condition: 'Diabetes Melitus Tipe 2',
    };

    const mapped = mapScreeningModule(raw);
    expect(mapped.id).toBe('diabetes');
    expect(mapped.title).toBe('Skrining Risiko Diabetes Melitus Tipe 2');
    expect(mapped.category).toBe('Penyakit Tidak Menular');
    expect(mapped.iconName).toBe('bloodtype');
    expect(mapped.targetCondition).toBe('Diabetes Melitus Tipe 2');
  });

  it('maps question and options with red flag and triggersHandoff', () => {
    const raw = {
      id: 'foot_wound',
      text_doctor_style: 'Apakah ada luka pada kaki yang sulit kering?',
      why_asked: 'Luka kaki sulit sembuh merupakan tanda khas ulkus diabetikum.',
      is_critical_red_flag: false,
      options: [
        {
          label: 'Ya, ada luka yang sulit sembuh',
          value: 'ya',
          score: 3,
          red_flag: false,
          triggers_handoff: 'wound_scan',
        },
        {
          label: 'Tidak ada luka',
          value: 'tidak',
          score: 0,
        },
      ],
    };

    const question = mapScreeningQuestion(raw);
    expect(question).not.toBeNull();
    expect(question?.id).toBe('foot_wound');
    expect(question?.textDoctorStyle).toContain('luka pada kaki');
    expect(question?.whyAsked).toContain('ulkus diabetikum');
    expect(question?.options).toHaveLength(2);

    const opt1 = question?.options[0];
    expect(opt1?.label).toBe('Ya, ada luka yang sulit sembuh');
    expect(opt1?.score).toBe(3);
    expect(opt1?.triggersHandoff).toBe('wound_scan');
    expect(opt1?.redFlag).toBe(false);
  });

  it('maps evaluation with triggered rules, red flags, and next steps', () => {
    const raw = {
      module_id: 'dengue',
      risk_level: 'emergency',
      score: 18,
      title: 'Waspada Fase Kritis DBD (Syok / Perdarahan Masif)',
      summary: 'Ditemukan tanda bahaya syok dengue. Pasien memerlukan penanganan IGD segera.',
      triggered_rules: [
        {
          rule_id: 'critical_phase_warning',
          description: 'Hari demam 3-5 merupakan fase kritis kebocoran plasma',
          score_impact: 4,
        },
        {
          rule_id: 'red_flag_shock_signs',
          description: 'Tanda syok atau perdarahan aktif terdeteksi',
          score_impact: 10,
        },
      ],
      red_flags: ['Tanda syok (ujung jari dingin, muntah terus-menerus, lemas hebat)'],
      handoff_triggers: ['emergency_sos', 'radar_emergency'],
      next_steps: [
        'Segera bawa pasien ke IGD Rumah Sakit terdekat.',
        'Berikan cairan oralit atau air putih sedikit demi sedikit dalam perjalanan.',
      ],
    };

    const evaluation = mapScreeningEvaluation(raw);
    expect(evaluation.moduleId).toBe('dengue');
    expect(evaluation.riskLevel).toBe('emergency');
    expect(evaluation.score).toBe(18);
    expect(evaluation.triggeredRules).toHaveLength(2);
    expect(evaluation.triggeredRules[0]?.ruleId).toBe('critical_phase_warning');
    expect(evaluation.triggeredRules[0]?.scoreImpact).toBe(4);
    expect(evaluation.redFlags).toHaveLength(1);
    expect(evaluation.redFlags[0]).toContain('Tanda syok');
    expect(evaluation.handoffTriggers).toContain('emergency_sos');
    expect(evaluation.nextSteps).toHaveLength(2);
  });

  it('handles null and empty payloads safely without crashing', () => {
    const emptyQuestion = mapScreeningQuestion(null);
    expect(emptyQuestion).toBeNull();

    const emptyModule = mapScreeningModule({});
    expect(emptyModule.id).toBe('');
    expect(emptyModule.category).toBe('Skrining Dini');

    const emptyEval = mapScreeningEvaluation({});
    expect(emptyEval.riskLevel).toBe('low');
    expect(emptyEval.score).toBe(0);
    expect(emptyEval.triggeredRules).toEqual([]);
    expect(emptyEval.redFlags).toEqual([]);
  });
});
