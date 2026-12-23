// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeChatResultSources } from '@/domain/chat/chat-result-context';
import { consumeChatResultContext, writeChatResultContext } from '@/data/chat/chat-result-context-store';
import { ChatRepositoryImpl } from '@/data/chat/chat-repository-impl';
import { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import type { ChatClient, PostChatMessagePayload } from '@/data/chat/chat-client';

describe('konteks hasil untuk chat', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('normalisasi membuang ID kosong, duplikat, dan terlalu panjang; null bila kosong', () => {
    expect(normalizeChatResultSources({ labRecordIds: [' a ', 'a', '', 'x'.repeat(65)] })?.labRecordIds).toEqual(['a']);
    expect(normalizeChatResultSources({ labRecordIds: [], screeningRecordId: '  ' })).toBeNull();
    expect(normalizeChatResultSources(undefined)).toBeNull();
  });

  it('diserahkan sekali pakai lewat sessionStorage dan kedaluwarsa setelah 15 menit', () => {
    writeChatResultContext({ title: 'Hasil Skrining Diabetes', sources: { screeningRecordId: 'scr-1' } });
    expect(consumeChatResultContext()).toEqual({
      title: 'Hasil Skrining Diabetes',
      sources: { screeningRecordId: 'scr-1', measurementRecordIds: [], labRecordIds: [], skinRecordIds: [], woundRecordIds: [] },
    });
    expect(consumeChatResultContext()).toBeNull();

    vi.useFakeTimers();
    writeChatResultContext({ title: 'Hasil lama', sources: { labRecordIds: ['lab-1'] } });
    vi.advanceTimersByTime(15 * 60 * 1000 + 1);
    expect(consumeChatResultContext()).toBeNull();
    vi.useRealTimers();
  });

  it('tanpa sumber, tidak ada yang disimpan', () => {
    writeChatResultContext({ title: 'Kosong', sources: {} });
    expect(consumeChatResultContext()).toBeNull();
  });

  it('use case meneruskan pilihan SOAP dan sumber hasil sampai payload API', async () => {
    const sent: PostChatMessagePayload[] = [];
    const client = {
      postChatMessage: async (payload: PostChatMessagePayload) => {
        sent.push(payload);
        return { reply: 'ok', urgency: 'GREEN', consultation_id: 'c-1' };
      },
    } as unknown as ChatClient;
    const useCase = new ConductClinicalChatUseCase(new ChatRepositoryImpl(client));

    await useCase.execute({
      message: 'Halo',
      soapGroupIds: ['g-1'],
      soapRecordIds: ['s-1'],
      resultSources: { screeningRecordId: 'scr-1', skinRecordIds: ['skin-1'], labRecordIds: [] },
    }).catch(() => undefined);

    expect(sent[0]?.soap_group_ids).toEqual(['g-1']);
    expect(sent[0]?.soap_record_ids).toEqual(['s-1']);
    expect(sent[0]?.result_sources).toEqual({ screening_record_id: 'scr-1', skin_record_ids: ['skin-1'] });
  });
});
