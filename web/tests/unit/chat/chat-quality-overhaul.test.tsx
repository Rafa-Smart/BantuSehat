import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseClinicalChatResponse } from '@/data/chat/chat-mappers';
import { ChatThinkingSteps } from '@/presentation/chat/chat-thinking-steps';
import { ChatFollowUpWizard } from '@/presentation/chat/chat-follow-up-wizard';
import { ChatScreen } from '@/presentation/chat/chat-screen';
import type { IChatRepository } from '@/domain/repositories/chat-repository';

describe('Chat AI Quality Overhaul (Web)', () => {
  it('maps thinking_steps, deepen_round, and follow-up input_type from API response', () => {
    const msg = parseClinicalChatResponse({
      consultation_id: 'c-100',
      reply: 'Panduan awal aman untuk demam ringan.',
      urgency: 'yellow',
      is_emergency: false,
      emergency_instruction: null,
      citations: [],
      conversation_persisted: true,
      deepen_round: 2,
      thinking_steps: [
        {
          id: 'context',
          label: 'Membaca konteks keluhan & hasil skrining',
          status: 'done',
          detail: 'Skrining DBD (risiko medium)',
        },
        {
          id: 'analysis',
          label: 'Mendalami analisis (ronde 2)',
          status: 'done',
          detail: 'Penilaian awal selesai.',
        },
      ],
      suggested_actions: [
        {
          id: 'deepen_symptoms',
          label: 'Dalami Gejala Lagi',
          kind: 'quick_reply',
          tone: 'secondary',
          reply_text: 'Dalami keluhan',
          deepen_round: 3,
        },
      ],
      follow_up_questions: [
        {
          id: 'gejala_penyerta',
          question: 'Apakah ada gejala penyerta berikut?',
          input_type: 'multi',
          options: ['Mual', 'Ruam merah'],
          allow_custom: true,
        },
      ],
    });

    expect(msg.deepenRound).toBe(2);
    expect(msg.thinkingSteps).toHaveLength(2);
    expect(msg.thinkingSteps?.[0]?.detail).toContain('Skrining DBD');
    expect(msg.followUpQuestions?.[0]?.inputType).toBe('multi');
    expect(msg.suggestedActions?.[0]?.deepenRound).toBe(3);
  });

  it('renders ChatThinkingSteps as one status line when streaming and collapsed summary when done', () => {
    const streamingHtml = renderToStaticMarkup(
      <ChatThinkingSteps
        isStreaming={true}
        steps={[
          { id: 'context', label: 'Membaca hasil skrining', status: 'done', detail: 'DBD' },
          { id: 'knowledge', label: 'Mencari rujukan klinis', status: 'active', detail: 'KMK 1186' },
        ]}
      />,
    );
    expect(streamingHtml).toContain('Mencari rujukan klinis');
    expect(streamingHtml).toContain('chat-shimmer');
    expect(streamingHtml).toContain('aria-live="polite"');
    // Tanpa kartu: rincian langkah baru muncul setelah pengguna membuka.
    expect(streamingHtml).not.toContain('KMK 1186');
    expect(streamingHtml).not.toContain('border-[#E2E8F0]');

    const waitingHtml = renderToStaticMarkup(<ChatThinkingSteps isStreaming={true} steps={[]} />);
    expect(waitingHtml).toContain('Berpikir…');

    const doneHtml = renderToStaticMarkup(
      <ChatThinkingSteps
        isStreaming={false}
        steps={[
          { id: 'context', label: 'Membaca hasil skrining', status: 'done' },
          { id: 'analysis', label: 'Menyusun jawaban', status: 'done' },
        ]}
      />,
    );
    expect(doneHtml).toContain('Proses analisis (2 langkah)');
    expect(doneHtml).toContain('aria-expanded="false"');
  });

  it('renders multi-select hint and scale options in ChatFollowUpWizard', () => {
    const multiHtml = renderToStaticMarkup(
      <ChatFollowUpWizard
        questions={[
          {
            id: 'warning_signs',
            question: 'Apakah ada gejala berikut?',
            inputType: 'multi',
            options: ['Mual', 'Ruam'],
            allowCustom: false,
          },
        ]}
        onComplete={() => {}}
      />,
    );
    expect(multiHtml).toContain('Pilih bisa lebih dari 1');
    expect(multiHtml).toContain('Mual');

    const scaleHtml = renderToStaticMarkup(
      <ChatFollowUpWizard
        questions={[
          {
            id: 'pain',
            question: 'Berapa skala nyeri Anda?',
            inputType: 'scale',
            options: [],
            allowCustom: false,
          },
        ]}
        onComplete={() => {}}
      />,
    );
    expect(scaleHtml).toContain('>10<');
  });

  it('does not fetch chat history eagerly when ChatScreen mounts (lazy history)', () => {
    let historyCalled = false;
    const repo: IChatRepository = {
      async loadLatestHistory() {
        historyCalled = true;
        return null;
      },
      async listConversations() {
        historyCalled = true;
        return [];
      },
      async sendClinicalMessage() {
        throw new Error('not called');
      },
    };

    const html = renderToStaticMarkup(<ChatScreen repository={repo} />);
    expect(html).toContain('Riwayat');
    expect(historyCalled).toBe(false);
  });
});
