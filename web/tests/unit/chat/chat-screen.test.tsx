import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ChatComposer } from '@/presentation/chat/chat-composer';
import { ChatScreen } from '@/presentation/chat/chat-screen';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import type { ChatMessage, ChatConversationHistory } from '@/domain/entities/chat';

describe('ChatComposer and ChatScreen components', () => {
  describe('ChatComposer', () => {
    it('renders text input, tune button, voice button, and send button', () => {
      const html = renderToString(
        <ChatComposer
          text="Batuk sejak 2 hari"
          onChangeText={vi.fn()}
          onSendMessage={vi.fn()}
          onOpenParameters={vi.fn()}
          onToggleVoice={vi.fn()}
          isListening={false}
          isLoading={false}
          isVoiceSupported={true}
        />,
      );
      expect(html).toContain('Ketik keluhan atau pertanyaan Anda...');
      expect(html).toContain('Batuk sejak 2 hari');
      expect(html).toContain('Atur Parameter Klinis');
      expect(html).toContain('Input suara');
      expect(html).toContain('Kirim pesan');
    });

    it('shows listening state on microphone button when isListening is true', () => {
      const html = renderToString(
        <ChatComposer
          text=""
          onChangeText={vi.fn()}
          onSendMessage={vi.fn()}
          onOpenParameters={vi.fn()}
          onToggleVoice={vi.fn()}
          isListening={true}
          isLoading={false}
          isVoiceSupported={true}
        />,
      );
      expect(html).toContain('animate-pulse');
    });
  });

  describe('ChatScreen', () => {
    const dummyMessage: ChatMessage = {
      id: 'msg-test-1',
      sender: 'ai',
      text: 'Berdasarkan keluhan Anda, ini adalah gejala flu biasa.',
      timestamp: new Date('2026-11-22T10:00:00Z'),
      urgency: 'green',
      isEmergency: false,
      citations: [],
    };

    const dummyHistory: ChatConversationHistory = {
      consultationId: 'c-test-99',
      messages: [dummyMessage],
      urgency: 'green',
      isEmergency: false,
    };

    const mockRepo: IChatRepository = {
      loadLatestHistory: vi.fn().mockResolvedValue(dummyHistory),
      sendClinicalMessage: vi.fn().mockResolvedValue({
        id: 'msg-test-2',
        sender: 'ai',
        text: 'Silakan beristirahat dan minum air putih hangat.',
        timestamp: new Date('2026-11-22T10:01:00Z'),
        urgency: 'green',
        isEmergency: false,
        citations: [],
      }),
    };

    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it('renders initial ChatScreen with header and welcome greeting', () => {
      const html = renderToString(<ChatScreen repository={mockRepo} initialHistory={null} />);
      expect(html).toContain('ASISTEN KESEHATAN');
      expect(html).toContain('Chat AI');
      expect(html).toContain('Konsultasi baru');
      expect(html).toContain('Asisten BantuSehat');
      expect(html).toContain('KMK No. 1186/2022');
      expect(html).toContain('Ketik keluhan atau pertanyaan Anda...');
    });

    it('renders restored history messages when initialHistory is provided', () => {
      const html = renderToString(<ChatScreen repository={mockRepo} initialHistory={dummyHistory} />);
      expect(html).toContain('Berdasarkan keluhan Anda, ini adalah gejala flu biasa.');
      expect(html).toContain('KODE HIJAU (STABIL)');
    });

    it('renders red flag emergency banner when history isEmergency is true', () => {
      const emergencyHistory: ChatConversationHistory = {
        consultationId: 'c-emg',
        messages: [
          {
            id: 'm-emg',
            sender: 'ai',
            text: 'Nyeri dada mendadak.',
            timestamp: new Date('2026-11-22T10:00:00Z'),
            urgency: 'red',
            isEmergency: true,
            emergencyInstruction: 'Segera hubungi ambulans 119.',
            citations: [],
          },
        ],
        urgency: 'red',
        isEmergency: true,
        emergencyInstruction: 'Segera hubungi ambulans 119.',
      };

      const html = renderToString(<ChatScreen repository={mockRepo} initialHistory={emergencyHistory} />);
      expect(html).toContain('KEDARURATAN MEDIS TERDETEKSI');
      expect(html).toContain('Segera hubungi ambulans 119.');
      expect(html).toContain('Buka Telepon • 119');
    });
  });
});
