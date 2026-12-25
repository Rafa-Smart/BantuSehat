import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { ChatMessage } from '@/domain/entities/chat';
import { ClinicalScopeBanner } from '@/presentation/chat/clinical-scope-banner';
import { RedFlagEmergencyNotice } from '@/presentation/chat/red-flag-emergency-notice';
import { StarterPrompts } from '@/presentation/chat/starter-prompts';
import { ClinicalParametersDialog } from '@/presentation/chat/clinical-parameters-dialog';

describe('Chat presentation components', () => {
  describe('ClinicalScopeBanner', () => {
    it('renders disclaimer text and info icon', () => {
      const html = renderToString(<ClinicalScopeBanner />);
      expect(html).toContain('Asisten memberi informasi awal, bukan diagnosis tenaga medis.');
    });
  });

  describe('RedFlagEmergencyNotice', () => {
    it('renders emergency header, default instruction, and 119 dialer button', () => {
      const html = renderToString(<RedFlagEmergencyNotice />);
      expect(html).toContain('KEDARURATAN MEDIS TERDETEKSI');
      expect(html).toContain('Segera hubungi ambulans 119');
      expect(html).toContain('tel:119');
      expect(html).toContain('Buka Telepon • 119');
    });

    it('renders custom emergency instruction when provided', () => {
      const html = renderToString(
        <RedFlagEmergencyNotice instruction="Pasien mengalami penurunan kesadaran. Segera ke IGD." />,
      );
      expect(html).toContain('Pasien mengalami penurunan kesadaran. Segera ke IGD.');
    });
  });

  describe('StarterPrompts', () => {
    it('renders prompt chips with exact mobile text', () => {
      const onSelect = vi.fn();
      const html = renderToString(<StarterPrompts onSelectPrompt={onSelect} />);
      expect(html).toContain('Coba mulai dari sini');
      expect(html).toContain('Saya demam sejak kemarin');
      expect(html).toContain('Saya batuk dan pilek');
      expect(html).toContain('Saya merasa nyeri');
    });
  });

  describe('ClinicalParametersDialog', () => {
    it('renders pain scale and complaint duration with current values', () => {
      const html = renderToString(
        <ClinicalParametersDialog
          isOpen={true}
          painScale={7}
          durationDays={3}
          onPainScaleChange={vi.fn()}
          onDurationDaysChange={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(html).toContain('Parameter klinis');
      expect(html).toContain('7/10');
      expect(html).toContain('3 hari');
      expect(html).toContain('Selesai');
    });

    it('renders unrecorded status when values are null or undefined', () => {
      const html = renderToString(
        <ClinicalParametersDialog
          isOpen={true}
          painScale={null}
          durationDays={null}
          onPainScaleChange={vi.fn()}
          onDurationDaysChange={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(html).toContain('Nyeri');
      expect(html).toContain('durasi');
      expect(html).toContain('belum dicatat');
    });

    it('returns null when isOpen is false', () => {
      const html = renderToString(
        <ClinicalParametersDialog
          isOpen={false}
          painScale={null}
          durationDays={null}
          onPainScaleChange={vi.fn()}
          onDurationDaysChange={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(html).toBe('');
    });
  });

  describe('ChatMessageBubble', () => {
    const baseMsg: ChatMessage = {
      id: 'm-ai-1',
      sender: 'ai',
      text: 'Minum parasetamol 500mg 3x sehari setelah makan.',
      timestamp: new Date('2026-11-22T10:30:00Z'),
      urgency: 'green',
      isEmergency: false,
      isError: false,
      citations: [
        {
          sourceTitle: 'PIONAS BPOM RI',
          sourceChapter: 'Analgesik',
          pageNumber: 22,
          sourceUrl: 'https://pionas.pom.go.id',
        },
      ],
    };

    it('renders AI message bubble with Asisten BantuSehat, urgency code, and citations', async () => {
      const { ChatMessageBubble } = await import('@/presentation/chat/chat-message-bubble');
      const html = renderToString(
        <ChatMessageBubble
          message={baseMsg}
          isSpeaking={false}
          onSpeak={vi.fn()}
          onStopSpeak={vi.fn()}
          onCopy={vi.fn()}
          onOpenReminderDraft={vi.fn()}
        />,
      );
      expect(html).toContain('Asisten BantuSehat');
      expect(html).toContain('STABIL (KODE HIJAU)');
      expect(html).toContain('Minum parasetamol 500mg');
      expect(html).toContain('PIONAS BPOM RI');
      expect(html).not.toContain('Pasang Alarm Obat');
      expect(html).not.toContain('Parasetamol 500mg');
    });

    it('shows reminder drafts from the server and opens the popup with the draft', async () => {
      const { ChatMessageBubble } = await import('@/presentation/chat/chat-message-bubble');
      const onOpenReminderDraft = vi.fn();
      const message: ChatMessage = {
        ...baseMsg,
        reminderDrafts: [
          { name: 'paracetamol', matchedName: 'PARACETAMOL', bpomRef: 'EREG1.05', times: ['15:00'], missing: [], verified: true },
          { name: 'zatxyz', times: [], missing: ['medicine_not_in_catalog', 'times'], verified: false },
        ],
      };
      const html = renderToString(
        <ChatMessageBubble
          message={message}
          isSpeaking={false}
          onSpeak={vi.fn()}
          onStopSpeak={vi.fn()}
          onCopy={vi.fn()}
          onOpenReminderDraft={onOpenReminderDraft}
        />,
      );
      expect(html).toContain('Draf pengingat obat');
      expect(html).toContain('PARACETAMOL');
      expect(html).toContain('Jam minum: 15:00');
      expect(html).toContain('Nama obat tidak ditemukan di katalog BPOM');
      expect(html).toContain('Jam minum: belum dipilih');
      expect(html).toContain('Periksa &amp; simpan pengingat');
    });

    it('renders User message bubble with right alignment and user text', async () => {
      const { ChatMessageBubble } = await import('@/presentation/chat/chat-message-bubble');
      const userMsg: ChatMessage = {
        id: 'm-user-1',
        sender: 'user',
        text: 'Kepala saya pusing berdenyut',
        timestamp: new Date('2026-11-22T10:29:00Z'),
        urgency: 'unknown',
        isEmergency: false,
        citations: [],
      };
      const html = renderToString(
        <ChatMessageBubble
          message={userMsg}
          isSpeaking={false}
          onSpeak={vi.fn()}
          onStopSpeak={vi.fn()}
          onCopy={vi.fn()}
          onOpenReminderDraft={vi.fn()}
        />,
      );
      expect(html).toContain('Kepala saya pusing berdenyut');
      expect(html).not.toContain('Asisten BantuSehat');
    });

    it('renders emergency styling and instructions on red flag AI message', async () => {
      const { ChatMessageBubble } = await import('@/presentation/chat/chat-message-bubble');
      const emergencyMsg: ChatMessage = {
        id: 'm-ai-emg',
        sender: 'ai',
        text: 'Nyeri dada menjalar hebat.',
        timestamp: new Date('2026-11-22T10:35:00Z'),
        urgency: 'red',
        isEmergency: true,
        emergencyInstruction: 'Segera hubungi 119 atau menuju IGD terdekat.',
        citations: [],
      };
      const html = renderToString(
        <ChatMessageBubble
          message={emergencyMsg}
          isSpeaking={false}
          onSpeak={vi.fn()}
          onStopSpeak={vi.fn()}
          onCopy={vi.fn()}
          onOpenReminderDraft={vi.fn()}
        />,
      );
      expect(html).toContain('Peringatan darurat');
      expect(html).toContain('DARURAT (KODE MERAH)');
      expect(html).toContain('Segera hubungi 119 atau menuju IGD terdekat.');
    });
  });

  describe('ReminderSuggestionDialog', () => {
    it('renders dialog when isOpen is true', async () => {
      const { ReminderSuggestionDialog } = await import('@/presentation/chat/reminder-suggestion-dialog');
      const html = renderToString(
        <ReminderSuggestionDialog
          isOpen={true}
          title="Parasetamol 500mg"
          onClose={vi.fn()}
          onSave={vi.fn()}
        />,
      );
      expect(html).toContain('Saran Pengingat');
      expect(html).toContain('Parasetamol 500mg');
      expect(html).toContain('Simpan Pengingat');
    });

    it('starts with the draft times and never with guessed times', async () => {
      const { ReminderSuggestionDialog } = await import('@/presentation/chat/reminder-suggestion-dialog');
      const withTimes = renderToString(
        <ReminderSuggestionDialog isOpen={true} title="Paracetamol" initialTimes={['15:00']} onClose={vi.fn()} onSave={vi.fn()} />,
      );
      expect(withTimes).toContain('Hapus jam 15:00');
      const withoutTimes = renderToString(
        <ReminderSuggestionDialog isOpen={true} title="Paracetamol" onClose={vi.fn()} onSave={vi.fn()} />,
      );
      expect(withoutTimes).not.toContain('Hapus jam');
      expect(withoutTimes).not.toContain('08:00');
    });

    it('returns empty string when isOpen is false', async () => {
      const { ReminderSuggestionDialog } = await import('@/presentation/chat/reminder-suggestion-dialog');
      const html = renderToString(
        <ReminderSuggestionDialog
          isOpen={false}
          title="Parasetamol 500mg"
          onClose={vi.fn()}
          onSave={vi.fn()}
        />,
      );
      expect(html).toBe('');
    });
  });
});

