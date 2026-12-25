// Kontrak paritas pengurai respons Chat AI (parseClinicalChatResponse) dan rujukan prefill.
// Web sumber kebenaran. Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/chat-response.test.ts
// Flutter: mobile/test/parity/chat_response_test.dart
import { describe, expect, it } from 'vitest';
import { parseClinicalChatHistoryResponse, parseClinicalChatResponse } from '@/domain/chat/chat-mappers';
import { inferClinicalReferralSource } from '@/domain/chat/chat-prefill';
import { resolveChatSendErrorText } from '@/domain/chat/chat-send';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';

const BASE = {
  reply: 'Halo, saya bantu.',
  urgency: 'green',
  is_emergency: false,
  consultation_id: 'c-1',
  conversation_persisted: true,
  emergency_instruction: null,
  citations: [],
};

function normalize(raw: unknown) {
  try {
    const m = parseClinicalChatResponse(raw, new Date(0));
    return {
      text: m.text,
      urgency: m.urgency,
      is_emergency: m.isEmergency,
      consultation_id: m.consultationId ?? null,
      conversation_persisted: m.conversationPersisted ?? null,
      emergency_instruction: m.emergencyInstruction ?? null,
      crisis_detected: m.crisisDetected ?? false,
      deepen_round: m.deepenRound ?? 0,
      citations: m.citations.map((c) => ({ title: c.sourceTitle, chapter: c.sourceChapter, page: c.pageNumber, url: c.sourceUrl })),
      follow_up: (m.followUpQuestions ?? []).map((q) => ({
        id: q.id, question: q.question, options: q.options, allow_custom: q.allowCustom,
        custom_placeholder: q.customPlaceholder ?? null, input_type: q.inputType,
      })),
      thinking: (m.thinkingSteps ?? []).map((s) => ({ id: s.id, label: s.label, status: s.status, detail: s.detail ?? null })),
      reminder_drafts: (m.reminderDrafts ?? []).map((d) => ({
        name: d.name, matched_name: d.matchedName ?? null, bpom_ref: d.bpomRef ?? null, times: d.times, missing: d.missing, verified: d.verified,
      })),
      suggested_action_count: m.suggestedActions?.length ?? 0,
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const RESPONSE_CASES = [
  { description: 'respons hijau minimal', input: BASE },
  { description: 'teks dan id dipangkas', input: { ...BASE, reply: '  Halo  \n', consultation_id: ' c-2 ' } },
  { description: 'darurat merah lengkap', input: { ...BASE, urgency: 'red', is_emergency: true, emergency_instruction: '  Hubungi 119.  ' } },
  { description: 'merah tanpa instruksi darurat ditolak', input: { ...BASE, urgency: 'red', is_emergency: true } },
  { description: 'urgensi dan flag darurat tidak konsisten', input: { ...BASE, urgency: 'green', is_emergency: true, emergency_instruction: 'x' } },
  { description: 'persisten tanpa consultation_id ditolak', input: { ...BASE, consultation_id: null } },
  { description: 'tidak persisten tanpa consultation_id diterima', input: { ...BASE, consultation_id: null, conversation_persisted: false } },
  { description: 'balasan kosong ditolak', input: { ...BASE, reply: '   ' } },
  { description: 'citations bukan array ditolak', input: { ...BASE, citations: null } },
  {
    description: 'sitasi dipangkas',
    input: { ...BASE, citations: [{ source_title: ' PNPK Hipertensi ', source_chapter: ' Bab 3 ', page_number: 12, source_url: ' https://kemkes.go.id/a ' }] },
  },
  { description: 'sitasi domain tidak resmi ditolak', input: { ...BASE, citations: [{ source_title: 'Blog', source_chapter: '', page_number: 1, source_url: 'https://contoh-blog.com/a' }] } },
  { description: 'sitasi http ditolak', input: { ...BASE, citations: [{ source_title: 'WHO', source_chapter: '', page_number: 1, source_url: 'http://who.int/a' }] } },
  { description: 'sitasi halaman 0 ditolak', input: { ...BASE, citations: [{ source_title: 'WHO', source_chapter: '', page_number: 0, source_url: 'https://www.who.int/a' }] } },
  { description: 'sitasi subdomain resmi diterima', input: { ...BASE, citations: [{ source_title: 'Pedoman', source_chapter: 'Bab 1', page_number: 3, source_url: 'https://jdih.kemkes.go.id/x' }] } },
  { description: 'sitasi tidak valid ditolak', input: { ...BASE, citations: [{ source_title: '', source_chapter: '', page_number: 1, source_url: 'x' }] } },
  {
    description: 'pertanyaan lanjutan: id wajib, opsi maks 4, placeholder dipangkas',
    input: {
      ...BASE,
      follow_up_questions: [
        { id: ' q1 ', question: ' Sejak kapan? ', options: ['1 hari', 2, '', '3 hari', '4 hari', '5 hari'], allow_custom: false, custom_placeholder: '  Tulis  ', input_type: 'duration' },
        { question: 'Tanpa id', options: ['a'] },
        { id: 'q3', question: 'Jenis tidak dikenal', input_type: 'slider', custom_placeholder: '   ' },
        'bukan objek',
      ],
    },
  },
  {
    description: 'langkah berpikir: status tak dikenal jadi done, detail kosong dibuang',
    input: {
      ...BASE,
      thinking_steps: [
        { id: ' s1 ', label: ' Membaca keluhan ', status: 'active', detail: ' detail ' },
        { id: 's2', label: 'Mencari pedoman', status: 'aneh', detail: '  ' },
        { id: '', label: 'tanpa id' },
      ],
    },
  },
  {
    description: 'draf pengingat: jam valid, unik, terurut; terverifikasi bila ada BPOM',
    input: {
      ...BASE,
      reminder_drafts: [
        { name: ' Amlodipin ', matched_name: 'Amlodipine Besylate', bpom_ref: 'GKL123', times: ['20:00', '07:00', '07:00', '25:00', 7], missing: ['dose', 3] },
        { name: '' },
        { name: 'Parasetamol', times: [] },
      ],
    },
  },
  { description: 'deepen_round dan crisis_detected', input: { ...BASE, deepen_round: 2, crisis_detected: 1 } },
  { description: 'deepen_round desimal diabaikan', input: { ...BASE, deepen_round: 1.5 } },
];

function normalizeHistory(raw: unknown) {
  try {
    const h = parseClinicalChatHistoryResponse(raw);
    if (h === null) return { history: null };
    return {
      consultation_id: h.consultationId,
      urgency: h.urgency,
      is_emergency: h.isEmergency,
      emergency_instruction: h.emergencyInstruction ?? null,
      messages: h.messages.map((m) => ({
        id: m.id,
        sender: m.sender,
        text: m.text,
        timestamp: m.timestamp.toISOString(),
        citation_count: m.citations.length,
        suggested_action_count: m.suggestedActions?.length ?? 0,
        follow_up_ids: (m.followUpQuestions ?? []).map((q) => q.id),
        reminder_draft_names: (m.reminderDrafts ?? []).map((d) => d.name),
        deepen_round: m.deepenRound ?? 0,
      })),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const MSG = { id: ' m1 ', sender: 'ai', message_text: ' Jawaban AI ', created_at: '2026-12-20T10:00:00.000Z', citations: [] };
const HISTORY = { consultation_id: ' c-9 ', urgency: 'yellow', is_emergency: false, emergency_instruction: null, messages: [MSG] };

const HISTORY_CASES = [
  { description: 'riwayat kosong menjadi null', input: { consultation_id: null, messages: [] } },
  { description: 'riwayat dasar dipangkas', input: HISTORY },
  {
    description: 'pesan AI membawa pertanyaan lanjutan dan draf, pesan user tidak',
    input: {
      ...HISTORY,
      messages: [
        { ...MSG, follow_up_questions: [{ id: 'q1', question: 'Sejak kapan?' }], reminder_drafts: [{ name: 'Amlodipin', times: ['07:00'] }], deepen_round: 1 },
        { ...MSG, id: 'm2', sender: 'user', message_text: 'Pertanyaan', follow_up_questions: [{ id: 'q2', question: 'x' }], reminder_drafts: [{ name: 'X' }] },
      ],
    },
  },
  { description: 'darurat tanpa instruksi ditolak', input: { ...HISTORY, urgency: 'red', is_emergency: true } },
  { description: 'darurat dengan instruksi dipangkas', input: { ...HISTORY, urgency: 'red', is_emergency: true, emergency_instruction: '  Ke IGD  ' } },
  { description: 'pengirim tidak dikenal ditolak', input: { ...HISTORY, messages: [{ ...MSG, sender: 'bot' }] } },
  { description: 'tanggal tidak valid ditolak', input: { ...HISTORY, messages: [{ ...MSG, created_at: 'kemarin' }] } },
  { description: 'consultation_id kosong ditolak', input: { ...HISTORY, consultation_id: '  ' } },
];

const REFERRAL_CASES = [
  null, '', 'Saya ingin mendiskusikan hasil Deteksi Dini (Log Tensi)', 'Hasil Skrining mandiri saya', 'Pedoman Kemenkes',
  'Hasil LabScan saya', 'kode LOINC 718-7', 'Foto DermaScan', 'Foto WoundScan', 'Teks bebas lain',
].map((prefill) => ({ description: `prefill ${JSON.stringify(prefill)}`, input: { prefill } }));

const SEND_ERROR_CASES = [null, '', 'Layanan AI sibuk, coba lagi.', 'HTTP 403', 'Forbidden', 'Persetujuan privasi belum aktif', 'Data privasi'].map((message) => ({
  description: `galat ${JSON.stringify(message)}`,
  input: { message },
}));

const FEATURES = {
  chat_response: { fn: normalize, cases: RESPONSE_CASES },
  chat_history: { fn: normalizeHistory, cases: HISTORY_CASES },
  chat_send_error: {
    fn: (i: { message: string | null }) => ({ text: resolveChatSendErrorText(i.message === null ? null : new Error(i.message)) }),
    cases: SEND_ERROR_CASES,
  },
  chat_referral_source: { fn: (i: { prefill: string | null }) => ({ source: inferClinicalReferralSource(i.prefill) }), cases: REFERRAL_CASES },
};

describe('parity: chat response', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn as (input: unknown) => unknown));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => {
        expect((fn as (input: unknown) => unknown)(c.input)).toEqual(c.expected);
      });
    }
  }
});
