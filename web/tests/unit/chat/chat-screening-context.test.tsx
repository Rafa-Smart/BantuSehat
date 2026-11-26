import { describe, expect, it, vi } from 'vitest';
import { ChatRepositoryImpl } from '@/data/chat/chat-repository-impl';
import type { ChatClient, PostChatMessagePayload } from '@/data/chat/chat-client';
import { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import type { ChatScreeningContext } from '@/domain/entities/clinical-journey';

describe('Task 5: Chat screeningContext serialization and usecase forwarding', () => {
  const sampleScreeningContext: ChatScreeningContext = {
    moduleId: 'dengue',
    moduleTitle: 'Skrining Demam Berdarah (DBD)',
    riskLevel: 'medium',
    score: 4,
    summaryHighlight: 'Demam < 2 hari',
    recommendedScanTab: 'lab',
    knownDurationDays: 1,
    knownPainScale: 2,
    redFlags: ['Pantau bintik merah'],
    triggeredRules: ['Demam mendadak'],
    answeredFacts: [
      {
        questionId: 'fever_duration',
        label: 'Sudah berapa hari demam?',
        answerSummary: 'Kurang dari 2 hari',
      },
    ],
  };

  it('maps screeningContext to snake_case screening_context in ChatRepositoryImpl', async () => {
    const postSpy = vi.fn<(payload: PostChatMessagePayload) => Promise<unknown>>().mockResolvedValue({
      consultation_id: 'c-1',
      reply: 'Baik, berdasarkan skrining DBD Anda [R1].',
      urgency: 'yellow',
      is_emergency: false,
      citations: [],
      conversation_persisted: true,
    });
    const fakeClient: ChatClient = {
      postChatMessage: postSpy,
      async getLatestChatHistory() {
        return { consultation_id: null, messages: [] };
      },
    };

    const repo = new ChatRepositoryImpl(fakeClient);
    const useCase = new ConductClinicalChatUseCase(repo);

    await useCase.execute({
      message: 'Langkah aman selanjutnya apa?',
      durationDays: 1,
      screeningContext: sampleScreeningContext,
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    const capturedPayload = postSpy.mock.calls[0]?.[0];
    expect(capturedPayload?.screening_context).toEqual({
      module_id: 'dengue',
      module_title: 'Skrining Demam Berdarah (DBD)',
      risk_level: 'medium',
      score: 4,
      summary_highlight: 'Demam < 2 hari',
      recommended_scan_tab: 'lab',
      known_duration_days: 1,
      known_pain_scale: 2,
      red_flags: ['Pantau bintik merah'],
      triggered_rules: ['Demam mendadak'],
      answered_facts: [
        {
          question_id: 'fever_duration',
          label: 'Sudah berapa hari demam?',
          answer_summary: 'Kurang dari 2 hari',
        },
      ],
    });
  });

  it('omits screening_context when not provided', async () => {
    const postSpy = vi.fn().mockResolvedValue({
      consultation_id: 'c-2',
      reply: 'Halo [R1].',
      urgency: 'green',
      is_emergency: false,
      citations: [],
    });
    const repo = new ChatRepositoryImpl({
      postChatMessage: postSpy,
      getLatestChatHistory: vi.fn(),
    });
    const useCase = new ConductClinicalChatUseCase(repo);

    await useCase.execute({ message: 'Saya batuk pilek' });
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Saya batuk pilek',
        screening_context: undefined,
      }),
    );
  });
});
