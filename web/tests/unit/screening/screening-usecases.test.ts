import { describe, expect, it, vi } from 'vitest';
import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningQuestion,
} from '@/domain/entities/screening';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { EvaluateScreeningUseCase } from '@/domain/usecases/evaluate-screening';
import { GetNextScreeningQuestionUseCase } from '@/domain/usecases/get-next-screening-question';
import { GetScreeningModulesUseCase } from '@/domain/usecases/get-screening-modules';
import { GetScreeningHistoryUseCase } from '@/domain/usecases/get-screening-history';
import { DeleteScreeningRecordUseCase } from '@/domain/usecases/delete-screening-record';

describe('Screening Use Cases', () => {
  const mockModules: ScreeningModule[] = [
    {
      id: 'diabetes',
      title: 'Skrining Diabetes',
      description: 'Skrining risiko diabetes',
      category: 'PTM',
      iconName: 'bloodtype',
      targetCondition: 'Diabetes',
    },
    {
      id: 'dengue',
      title: 'Skrining DBD',
      description: 'Skrining demam berdarah',
      category: 'Infeksi Tropis',
      iconName: 'water_drop',
      targetCondition: 'Dengue',
    },
  ];

  const mockQuestion: ScreeningQuestion = {
    id: 'fever_days',
    textDoctorStyle: 'Sudah berapa hari demam?',
    textPlain: 'Sudah berapa hari demam?',
    whyAsked: 'Mengetahui fase kritis demam berdarah.',
    options: [
      { label: 'Hari 1-2', value: '1_2', points: 1 },
      { label: 'Hari 3-5 (Fase Kritis)', value: '3_5', points: 3 },
    ],
  };

  const mockEvaluation: ScreeningEvaluation = {
    moduleId: 'diabetes',
    riskLevel: 'medium',
    score: 8,
    title: 'Risiko Sedang Diabetes',
    summary: 'Ditemukan faktor risiko sedang.',
    triggeredRules: [
      { ruleId: 'rule_waist', description: 'Lingkar pinggang di atas normal', scoreImpact: 3 },
    ],
    redFlags: [],
    handoffTriggers: [],
    nextSteps: ['Atur pola makan', 'Cek gula darah puasa'],
  };

  const createMockRepo = (): IScreeningRepository => ({
    getModules: vi.fn().mockResolvedValue(mockModules),
    getNextQuestion: vi.fn().mockResolvedValue({ question: mockQuestion, isComplete: false }),
    evaluate: vi.fn().mockResolvedValue(mockEvaluation),
    createHandshakeSession: vi.fn().mockResolvedValue({
      handshakeId: 'mock-handshake-123',
      pin: '1234',
      expiresAt: '2026-11-23T12:00:00Z',
    }),
    getHistory: vi.fn().mockResolvedValue({
      records: [],
      summary: {
        totalRecords: 0,
        highOrEmergencyCount: 0,
        byRiskLevel: {},
        byCategory: {},
      },
    }),
    getRecordDetail: vi.fn().mockResolvedValue(null),
    saveRecord: vi.fn().mockResolvedValue({} as never),
    deleteRecord: vi.fn().mockResolvedValue(true),
  });

  it('GetScreeningModulesUseCase returns modules from repository', async () => {
    const repo = createMockRepo();
    const useCase = new GetScreeningModulesUseCase(repo);

    const result = await useCase.execute();
    expect(result).toHaveLength(2);
    expect(result[0]?.id).toBe('diabetes');
    expect(repo.getModules).toHaveBeenCalledTimes(1);
  });

  it('GetNextScreeningQuestionUseCase delegates to repository with moduleId and answers', async () => {
    const repo = createMockRepo();
    const useCase = new GetNextScreeningQuestionUseCase(repo);

    const result = await useCase.execute('dengue', { fever_days: '3_5' });
    expect(result.isComplete).toBe(false);
    expect(result.question?.id).toBe('fever_days');
    expect(repo.getNextQuestion).toHaveBeenCalledWith('dengue', { fever_days: '3_5' });
  });

  it('EvaluateScreeningUseCase delegates to repository with moduleId and answers', async () => {
    const repo = createMockRepo();
    const useCase = new EvaluateScreeningUseCase(repo);

    const result = await useCase.execute('diabetes', { waist: '95' });
    expect(result.riskLevel).toBe('medium');
    expect(result.score).toBe(8);
    expect(repo.evaluate).toHaveBeenCalledWith('diabetes', { waist: '95' });
  });

  it('GetScreeningHistoryUseCase delegates to repository with moduleId and category', async () => {
    const repo = createMockRepo();
    const useCase = new GetScreeningHistoryUseCase(repo);

    await useCase.execute('hipertensi', 'chronic');
    expect(repo.getHistory).toHaveBeenCalledWith('hipertensi', 'chronic');
  });

  it('DeleteScreeningRecordUseCase validates id and delegates to repository', async () => {
    const repo = createMockRepo();
    const useCase = new DeleteScreeningRecordUseCase(repo);

    await expect(useCase.execute('')).rejects.toThrow('tidak valid');
    const result = await useCase.execute('rec-123');
    expect(result).toBe(true);
    expect(repo.deleteRecord).toHaveBeenCalledWith('rec-123');
  });
});
