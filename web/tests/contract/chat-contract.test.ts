import { describe, expect, it, vi } from 'vitest';
import { ChatRepositoryImpl } from '@/data/chat/chat-repository-impl';
import type { ChatClient } from '@/data/chat/chat-client';

describe('ChatRepositoryImpl contract & network resilience', () => {
  it('loads latest history successfully when backend returns valid history', async () => {
    const mockClient: ChatClient = {
      getLatestChatHistory: vi.fn().mockResolvedValue({
        consultation_id: 'c-test-1',
        urgency: 'green',
        is_emergency: false,
        emergency_instruction: null,
        messages: [
          {
            id: 'm-1',
            sender: 'ai',
            message_text: 'Halo, ada keluhan?',
            created_at: '2026-11-22T08:00:00Z',
            citations: [],
          },
        ],
      }),
      postChatMessage: vi.fn(),
    };

    const repo = new ChatRepositoryImpl(mockClient);
    const history = await repo.loadLatestHistory();

    expect(history).not.toBeNull();
    expect(history?.consultationId).toBe('c-test-1');
    expect(history?.messages).toHaveLength(1);
    expect(history?.messages[0]?.text).toBe('Halo, ada keluhan?');
  });

  it('returns null when history has no active consultation', async () => {
    const mockClient: ChatClient = {
      getLatestChatHistory: vi.fn().mockResolvedValue({
        consultation_id: null,
        messages: [],
      }),
      postChatMessage: vi.fn(),
    };

    const repo = new ChatRepositoryImpl(mockClient);
    const history = await repo.loadLatestHistory();
    expect(history).toBeNull();
  });

  it('sends clinical message and parses valid AI reply', async () => {
    const mockClient: ChatClient = {
      getLatestChatHistory: vi.fn(),
      postChatMessage: vi.fn().mockResolvedValue({
        reply: 'Minum parasetamol 500mg bila demam.',
        urgency: 'green',
        is_emergency: false,
        consultation_id: 'c-test-2',
        conversation_persisted: true,
        emergency_instruction: null,
        citations: [],
      }),
    };

    const repo = new ChatRepositoryImpl(mockClient);
    const message = await repo.sendClinicalMessage({
      message: 'Demam sejak semalam',
      painScale: 2,
      durationDays: 1,
    });

    expect(message.sender).toBe('ai');
    expect(message.text).toBe('Minum parasetamol 500mg bila demam.');
    expect(message.urgency).toBe('green');
    expect(message.isEmergency).toBe(false);
    expect(message.isError).toBe(false);
  });

  it('returns graceful error ChatMessage when network fails', async () => {
    const mockClient: ChatClient = {
      getLatestChatHistory: vi.fn(),
      postChatMessage: vi.fn().mockRejectedValue(new Error('Network offline')),
    };

    const repo = new ChatRepositoryImpl(mockClient);
    const message = await repo.sendClinicalMessage({
      message: 'Batuk pilek',
    });

    expect(message.sender).toBe('ai');
    expect(message.isError).toBe(true);
    expect(message.text.toLowerCase()).toContain('gagal');
    expect(message.urgency).toBe('unknown');
  });
});
