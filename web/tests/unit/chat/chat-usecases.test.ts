import { describe, expect, it, vi } from 'vitest';
import { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import type { ChatMessage, ChatConversationHistory } from '@/domain/entities/chat';

describe('ConductClinicalChatUseCase', () => {
  const dummyMessage: ChatMessage = {
    id: 'msg-1',
    sender: 'ai',
    text: 'Saran klinis',
    timestamp: new Date(),
    urgency: 'green',
    isEmergency: false,
    citations: [],
  };

  const dummyHistory: ChatConversationHistory = {
    consultationId: 'c-1',
    messages: [dummyMessage],
    urgency: 'green',
    isEmergency: false,
  };

  const createMockRepository = (): IChatRepository => ({
    loadLatestHistory: vi.fn().mockResolvedValue(dummyHistory),
    sendClinicalMessage: vi.fn().mockResolvedValue(dummyMessage),
  });

  it('loads latest history via repository', async () => {
    const repo = createMockRepository();
    const useCase = new ConductClinicalChatUseCase(repo);

    const history = await useCase.loadLatestHistory();
    expect(history).toEqual(dummyHistory);
    expect(repo.loadLatestHistory).toHaveBeenCalledTimes(1);
  });

  it('throws ArgumentError / Error when message is empty or only whitespace', async () => {
    const repo = createMockRepository();
    const useCase = new ConductClinicalChatUseCase(repo);

    await expect(useCase.execute({ message: '' })).rejects.toThrow('Pesan klinis tidak boleh kosong');
    await expect(useCase.execute({ message: '   \n  ' })).rejects.toThrow('Pesan klinis tidak boleh kosong');
    expect(repo.sendClinicalMessage).not.toHaveBeenCalled();
  });

  it('sanitizes and clamps painScale to 0..10 and durationDays to 0..365', async () => {
    const repo = createMockRepository();
    const useCase = new ConductClinicalChatUseCase(repo);

    await useCase.execute({
      message: '  Saya demam  ',
      consultationId: 'c-123',
      painScale: 15, // should be clamped to 10
      durationDays: -5, // should be clamped to 0
    });

    expect(repo.sendClinicalMessage).toHaveBeenCalledWith({
      message: 'Saya demam',
      consultationId: 'c-123',
      painScale: 10,
      durationDays: 0,
    });
  });

  it('preserves valid painScale and durationDays within range', async () => {
    const repo = createMockRepository();
    const useCase = new ConductClinicalChatUseCase(repo);

    await useCase.execute({
      message: 'Nyeri perut',
      painScale: 6,
      durationDays: 3,
    });

    expect(repo.sendClinicalMessage).toHaveBeenCalledWith({
      message: 'Nyeri perut',
      consultationId: undefined,
      painScale: 6,
      durationDays: 3,
    });
  });

  it('forwards the profile opt-in so the backend can use the medical profile', async () => {
    const repo = createMockRepository();
    const useCase = new ConductClinicalChatUseCase(repo);

    await useCase.execute({ message: 'Saya demam', includeProfile: true });

    expect(repo.sendClinicalMessage).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Saya demam', includeProfile: true }),
    );
  });
});
