import { describe, expect, it, vi } from 'vitest';
import type { ScreeningClient } from '@/data/screening/screening-client';
import { ScreeningRepositoryImpl } from '@/data/screening/screening-repository-impl';

describe('Screening Contract Tests', () => {
  it('calls client.getModules and returns parsed ScreeningModule list', async () => {
    const mockClient: ScreeningClient = {
      getModules: vi.fn().mockResolvedValue([
        {
          id: 'diabetes',
          title: 'Skrining Risiko Diabetes Melitus Tipe 2',
          description: 'Deteksi dini faktor risiko diabetes melitus tipe 2.',
          category: 'Penyakit Tidak Menular',
          icon_name: 'bloodtype',
          target_condition: 'Diabetes Melitus Tipe 2',
        },
        {
          id: 'dengue',
          title: 'Skrining Demam Berdarah Dengue (DBD)',
          description: 'Deteksi fase kritis demam berdarah.',
          category: 'Penyakit Menular Tropis',
          icon_name: 'water_drop',
          target_condition: 'Demam Berdarah Dengue',
        },
      ]),
      getNextQuestion: vi.fn(),
      evaluate: vi.fn(),
      createHandshakeSession: vi.fn(),
    };

    const repo = new ScreeningRepositoryImpl(mockClient);
    const modules = await repo.getModules();

    expect(mockClient.getModules).toHaveBeenCalledTimes(1);
    expect(modules).toHaveLength(2);
    expect(modules[0]?.id).toBe('diabetes');
    expect(modules[0]?.title).toBe('Skrining Risiko Diabetes Melitus Tipe 2');
    expect(modules[0]?.category).toBe('Penyakit Tidak Menular');
    expect(modules[1]?.id).toBe('dengue');
  });

  it('calls client.getNextQuestion and parses question and completeness', async () => {
    const mockClient: ScreeningClient = {
      getModules: vi.fn(),
      getNextQuestion: vi.fn().mockResolvedValue({
        question: {
          id: 'age_group',
          text_doctor_style: 'Berapa rentang usia Anda saat ini?',
          why_asked: 'Risiko diabetes meningkat seiring bertambahnya usia.',
          is_critical_red_flag: false,
          options: [
            { label: 'Di bawah 45 tahun', value: 'under_45', score: 0 },
            { label: '45 - 54 tahun', value: '45_54', score: 2 },
            { label: '55 - 64 tahun', value: '55_64', score: 3 },
            { label: '65 tahun ke atas', value: '65_plus', score: 4 },
          ],
        },
        is_complete: false,
      }),
      evaluate: vi.fn(),
      createHandshakeSession: vi.fn(),
    };

    const repo = new ScreeningRepositoryImpl(mockClient);
    const result = await repo.getNextQuestion('diabetes', {});

    expect(mockClient.getNextQuestion).toHaveBeenCalledWith('diabetes', {});
    expect(result.isComplete).toBe(false);
    expect(result.question?.id).toBe('age_group');
    expect(result.question?.options).toHaveLength(4);
    expect(result.question?.options[1]?.score).toBe(2);
  });

  it('calls client.getNextQuestion and parses backend response schema (next_question and is_completed)', async () => {
    const mockClient: ScreeningClient = {
      getModules: vi.fn(),
      getNextQuestion: vi.fn().mockResolvedValue({
        module_id: 'common_cold',
        next_question: {
          id: 'fever_check',
          text_doctor_style: 'Apakah Anda mengalami demam tinggi?',
          why_asked: 'Demam tinggi membedakan infeksi bakteri dan virus.',
          is_critical_red_flag: false,
          options: [
            { label: 'Ya, di atas 38.5 C', value: 'yes', score: 3, red_flag: false },
            { label: 'Tidak ada demam', value: 'no', score: 0 },
          ],
        },
        is_completed: false,
      }),
      evaluate: vi.fn(),
      createHandshakeSession: vi.fn(),
    };

    const repo = new ScreeningRepositoryImpl(mockClient);
    const result = await repo.getNextQuestion('common_cold', {});

    expect(mockClient.getNextQuestion).toHaveBeenCalledWith('common_cold', {});
    expect(result.isComplete).toBe(false);
    expect(result.question?.id).toBe('fever_check');
    expect(result.question?.options).toHaveLength(2);
    expect(result.question?.options[0]?.score).toBe(3);
  });

  it('calls client.evaluate and returns parsed ScreeningEvaluation', async () => {
    const mockClient: ScreeningClient = {
      getModules: vi.fn(),
      getNextQuestion: vi.fn(),
      evaluate: vi.fn().mockResolvedValue({
        module_id: 'tbc',
        risk_level: 'high',
        score: 12,
        title: 'Risiko Tinggi Tuberkulosis (TBC)',
        summary: 'Gejala batuk lama dan demam malam sumeng-sumeng mengarah ke suspek TBC aktif.',
        triggered_rules: [
          {
            rule_id: 'chronic_cough_detected',
            description: 'Batuk berdahak sudah berlangsung 2 minggu atau lebih',
            score_impact: 6,
          },
          {
            rule_id: 'night_sweats_fever',
            description: 'Demam malam hari sumeng-sumeng dan keringat malam',
            score_impact: 4,
          },
        ],
        red_flags: [],
        handoff_triggers: ['lab_scan'],
        next_steps: [
          'Segera periksakan diri ke Puskesmas untuk pemeriksaan dahak TCM (Tes Cepat Molekuler).',
          'Gunakan masker medis saat berada di dekat orang lain.',
        ],
      }),
      createHandshakeSession: vi.fn(),
    };

    const repo = new ScreeningRepositoryImpl(mockClient);
    const evaluation = await repo.evaluate('tbc', {
      cough_duration: 'more_than_2_weeks',
      night_sweats: 'ya',
    });

    expect(mockClient.evaluate).toHaveBeenCalledWith('tbc', {
      cough_duration: 'more_than_2_weeks',
      night_sweats: 'ya',
    });
    expect(evaluation.moduleId).toBe('tbc');
    expect(evaluation.riskLevel).toBe('high');
    expect(evaluation.score).toBe(12);
    expect(evaluation.triggeredRules).toHaveLength(2);
    expect(evaluation.handoffTriggers).toContain('lab_scan');
    expect(evaluation.nextSteps).toHaveLength(2);
  });

  it('calls client.createHandshakeSession and returns parsed ScreeningHandshakeSession', async () => {
    const mockClient: ScreeningClient = {
      getModules: vi.fn(),
      getNextQuestion: vi.fn(),
      evaluate: vi.fn(),
      createHandshakeSession: vi.fn().mockResolvedValue({
        handshakeId: 'test-session-123',
        pin: '4821',
        expiresAt: '2026-11-23T14:30:00Z',
      }),
    };

    const repo = new ScreeningRepositoryImpl(mockClient);
    const session = await repo.createHandshakeSession({ test: 'bundle' });

    expect(mockClient.createHandshakeSession).toHaveBeenCalledWith({ test: 'bundle' });
    expect(session.handshakeId).toBe('test-session-123');
    expect(session.pin).toBe('4821');
    expect(session.expiresAt).toBe('2026-11-23T14:30:00Z');
  });
});
