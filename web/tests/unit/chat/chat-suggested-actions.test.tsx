import { describe, expect, it, vi } from 'vitest';
import {
  mapChatSuggestedAction,
  mapFollowUpQuestion,
  parseClinicalChatResponse,
} from '@/data/chat/chat-mappers';
import {
  ChatFollowUpWizard,
  formatFollowUpWizardSummary,
  inferClinicalPatches,
} from '@/presentation/chat/chat-follow-up-wizard';
import { render } from '../helpers/render';

describe('Chat suggested_actions & follow-up wizard', () => {
  it('maps valid quick_reply, navigate actions, and follow_up_questions safely', () => {
    const parsed = parseClinicalChatResponse({
      consultation_id: 'consult-1',
      reply: 'Cukupi cairan sedikit demi sedikit.',
      urgency: 'unknown',
      is_emergency: false,
      emergency_instruction: null,
      citations: [],
      conversation_persisted: true,
      suggested_actions: [
        {
          id: 'deepen_symptoms',
          label: 'Dalami Gejala Lagi',
          kind: 'quick_reply',
          tone: 'primary',
          reply_text: 'Saya ingin mendalami penyebab keluhan ini.',
        },
        {
          id: 'open_soap',
          label: 'Buat Ringkasan Dokter (SOAP)',
          kind: 'navigate',
          tone: 'secondary',
          href: '/app/catatan',
        },
      ],
      follow_up_questions: [
        {
          id: 'duration_days',
          question: 'Sudah berapa lama keluhan ini berlangsung?',
          options: ['Baru hari ini (< 1 hari)', '1–2 hari'],
          allow_custom: true,
        },
        {
          id: 'preg',
          question: 'Apakah Anda sedang hamil?',
          options: ['Tidak', 'Ya / mungkin'],
          allow_custom: true,
        },
      ],
    });

    expect(parsed.suggestedActions).toHaveLength(2);
    expect(parsed.suggestedActions?.[1]?.href).toBe('/app/catatan');
    expect(parsed.followUpQuestions).toHaveLength(2);
    expect(parsed.followUpQuestions?.[0]?.options).toEqual([
      'Baru hari ini (< 1 hari)',
      '1–2 hari',
    ]);
  });

  it('defaults omitted suggestedActions and followUpQuestions to empty arrays', () => {
    const parsed = parseClinicalChatResponse({
      consultation_id: 'consult-1',
      reply: 'Panduan awal.',
      urgency: 'unknown',
      is_emergency: false,
      emergency_instruction: null,
      citations: [],
      conversation_persisted: true,
    });

    expect(parsed.suggestedActions).toEqual([]);
    expect(parsed.followUpQuestions).toEqual([]);
  });

  it('rejects unsafe external href and invalid follow-up entries', () => {
    expect(
      mapChatSuggestedAction({
        id: 'bad',
        label: 'Buka',
        kind: 'navigate',
        tone: 'primary',
        href: 'https://evil.example.com/phish',
      }),
    ).toBeNull();
    expect(mapFollowUpQuestion({ id: '', question: 'Apa?' })).toBeNull();
  });

  it('allows tel:119 for emergency_call actions', () => {
    const emergency = mapChatSuggestedAction({
      id: 'call_119',
      label: 'Hubungi 119 / IGD',
      kind: 'emergency_call',
      tone: 'danger',
      href: 'tel:119',
    });
    expect(emergency?.href).toBe('tel:119');
    expect(emergency?.tone).toBe('danger');
  });

  it('renders 1st step of ChatFollowUpWizard with multiple choice, custom toggle, and skip', () => {
    const res = render(
      <ChatFollowUpWizard
        questions={[
          {
            id: 'duration_days',
            question: 'Sudah berapa lama keluhan ini berlangsung?',
            options: ['Baru hari ini (< 1 hari)', '1–2 hari'],
            allowCustom: true,
          },
          {
            id: 'preg',
            question: 'Apakah sedang hamil?',
            options: ['Tidak', 'Ya'],
            allowCustom: true,
          },
        ]}
        onComplete={vi.fn()}
      />,
    );

    expect(res.hasText('Pertanyaan 1 dari 2')).toBe(true);
    expect(res.hasText('Sudah berapa lama keluhan ini berlangsung?')).toBe(true);
    expect(res.hasText('Baru hari ini')).toBe(true);
    expect(res.hasText('Tulis jawaban lain...')).toBe(true);
    expect(res.hasText('Lewati')).toBe(true);
    expect(res.hasText('Apakah sedang hamil?')).toBe(false);
  });

  it('infers durationDays=0 and painScale=0 and formats summary text cleanly', () => {
    const entries = [
      {
        questionId: 'duration_days',
        question: 'Sudah berapa lama keluhan ini berlangsung?',
        answer: 'Baru hari ini (< 1 hari)',
      },
      {
        questionId: 'pain_scale',
        question: 'Apakah ada nyeri?',
        answer: 'Tidak ada nyeri (0)',
      },
    ];
    expect(inferClinicalPatches(entries)).toEqual({ durationDays: 0, painScale: 0 });
    const summary = formatFollowUpWizardSummary(entries);
    expect(summary).toContain('- Sudah berapa lama keluhan ini berlangsung?: Baru hari ini (< 1 hari)');
    expect(summary).toContain('- Apakah ada nyeri?: Tidak ada nyeri (0)');
  });
});
