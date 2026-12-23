// Harness characterization layar chat (Task 8). Mengunci SSR, langkah DOM tiap alur (kirim normal, darurat, krisis,
// galat jaringan, stream berhenti di tengah lalu unmount, handoff scanner, konteks perjalanan klinis, riwayat),
// panggilan ke repositori chat (stream palsu berisi event), journey, pengingat, SOS, radar, dan handoff scanner.
// Layar dimuat dinamis oleh berkas tes SETELAH `vi.mock` terpasang (factory mock mengimpor modul ini).
// Layar ini tidak memakai kamera / getUserMedia, jadi tidak ada skenario izin kamera (N/A).
//
// Catatan: ChatScreen TIDAK memegang AbortController maupun reader stream. Repositori (`@/data/chat`) yang membuka
// fetch; layar hanya menunggu promise `sendClinicalMessage` dan menerima `onThinkingStep`. Karena itu "batal di
// tengah stream" = unmount saat stream masih berjalan; stream palsu lalu dituntaskan sesudah unmount dan semua
// panggilan yang masih terjadi (mis. `writeActiveJourney`) direkam di `calls`.
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { ChatConversationHistory, ChatConversationSummary, ChatMessage, ChatThinkingStep } from '@/domain/entities/chat';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import type { IChatRepository, SendClinicalMessageParams } from '@/domain/repositories/chat-repository';
import { parseClinicalChatResponse } from '@/domain/chat/chat-mappers';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';
import { writeChatResultContext } from '@/data/chat/chat-result-context-store';

export const calls: RecordedCall[] = [];

function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- keadaan skenario (diisi `setup`, dibaca fake) -----

interface ScenarioState {
  search: string;
  journey: ClinicalJourney | null;
  handoff: { prompt: string; referralSource: string; createdAt: number } | null;
  history: ChatConversationHistory | null;
  list: () => Promise<ChatConversationSummary[]>;
  byId: (id: string) => Promise<ChatConversationHistory | null>;
  clipboardFails: boolean;
  /** Pasang fake speechSynthesis dan webkitSpeechRecognition (diisi `setup`). */
  speech: boolean;
}

function freshState(): ScenarioState {
  return {
    search: '',
    journey: null,
    handoff: null,
    history: null,
    list: async () => [],
    byId: async () => null,
    clipboardFails: false,
    speech: false,
  };
}

let state = freshState();
let replyCounter = 0;

// ----- fake data -----

export const journeyFake = createRecordingFake(
  'journey',
  {
    readActiveJourney: (): ClinicalJourney | null => state.journey,
    writeActiveJourney: (_journey: ClinicalJourney): void => undefined,
  },
  calls,
);

// Snapshot useSyncExternalStore sengaja TIDAK direkam: jumlah pemanggilannya bergantung pada jumlah render.
export const journeySnapshots = {
  getActiveJourneySnapshot: (): ClinicalJourney | null => state.journey,
  getServerJourneySnapshot: (): ClinicalJourney | null => null,
  subscribeJourneyChanges: (_listener: () => void) => () => undefined,
};

export const reminderFake = createRecordingFake(
  'reminders',
  {
    scheduleLocalReminder: (_data: unknown): void => undefined,
    syncRemindersWithCloud: async (): Promise<void> => undefined,
  },
  calls,
);

export const handoffFake = createRecordingFake(
  'scan-handoff',
  { consumeScanChatHandoff: () => state.handoff },
  calls,
);

export const sosFake = createRecordingFake(
  'sos',
  {
    getSosConfig: async () => ({
      bot_configured: true,
      bot_username: null,
      patient_name: 'Pasien Uji',
      emergency_contacts: [],
      sos_settings: { countdown_seconds: 5, include_location: false },
    }),
    triggerSosAlert: async (_payload: unknown) => ({
      ok: true,
      sent_count: 1,
      failed_count: 0,
      total_active: 1,
      sent_to: [{ id: 'k-1', name: 'Kontak Uji', phone: null }],
      failed_to: [],
      location_included: false,
      dispatched_at: '2026-01-15T02:00:00.000Z',
    }),
  },
  calls,
);

export const radarFake = createRecordingFake(
  'radar',
  {
    getMedicineDetail: async (_ref: string) => { throw new Error('Detail obat tidak dipakai di harness ini'); },
    searchMedicines: async (_query: unknown) => ({ items: [] }),
    getNearbyFacilities: async (_query: unknown) => ({ facilities: [] }),
  },
  calls,
);

export const routerFake = createRecordingFake(
  'router',
  {
    push: (_href: string) => undefined,
    replace: (_href: string) => undefined,
    refresh: () => undefined,
    back: () => undefined,
    forward: () => undefined,
    prefetch: (_href: string) => undefined,
  },
  calls,
);

/** Kelas pengganti RadarRepositoryImpl: tiap instance meneruskan ke fake perekam. */
export class FakeRadarRepository {
  searchMedicines(query: unknown) {
    return radarFake.exports.searchMedicines(query);
  }
  getNearbyFacilities(query: unknown) {
    return radarFake.exports.getNearbyFacilities(query);
  }
}

export function searchParamsFake(): URLSearchParams {
  return new URLSearchParams(state.search);
}

// ----- stream palsu -----

export type StreamEvent =
  | { type: 'step'; step: ChatThinkingStep }
  | { type: 'reply'; raw: Record<string, unknown> }
  | { type: 'error'; error: unknown };

interface PendingSend {
  onThinkingStep?: (step: ChatThinkingStep) => void;
  resolve: (message: ChatMessage) => void;
  reject: (error: unknown) => void;
}

let pending: PendingSend | null = null;

/** Antarkan event stream palsu ke permintaan kirim yang sedang menunggu. */
export function pump(...events: StreamEvent[]): void {
  const target = pending;
  if (!target) throw new Error('tidak ada permintaan kirim yang menunggu stream');
  for (const event of events) {
    log('stream.event', event.type === 'reply' ? { type: 'reply' } : event.type === 'step' ? event : { type: 'error' });
    if (event.type === 'step') target.onThinkingStep?.(event.step);
    else if (event.type === 'reply') {
      pending = null;
      replyCounter += 1;
      target.resolve(parseClinicalChatResponse(event.raw, new Date(Date.now() + replyCounter)));
    } else {
      pending = null;
      target.reject(event.error);
    }
  }
}

const repository: IChatRepository = {
  loadLatestHistory: async () => {
    log('repository.loadLatestHistory');
    return null;
  },
  listConversations: async () => {
    log('repository.listConversations');
    return state.list();
  },
  loadConversationById: async (consultationId: string) => {
    log('repository.loadConversationById', consultationId);
    return state.byId(consultationId);
  },
  sendClinicalMessage: (params: SendClinicalMessageParams) => {
    log('repository.sendClinicalMessage', { ...params, onThinkingStep: params.onThinkingStep ? 'fn' : null });
    return new Promise<ChatMessage>((resolve, reject) => {
      pending = { onThinkingStep: params.onThinkingStep, resolve, reject };
    });
  },
};

// ----- balasan mentah (bentuk BFF) -----

export function rawReply(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    reply: 'Istirahat cukup dan perbanyak minum air putih.',
    urgency: 'green',
    is_emergency: false,
    conversation_persisted: true,
    consultation_id: 'c-100',
    citations: [],
    ...over,
  };
}

export const RICH_REPLY = rawReply({
  reply: 'Anda boleh minum parasetamol sesuai dosis di kemasan. Pantau suhu tubuh.',
  urgency: 'yellow',
  citations: [
    { source_title: 'Pedoman Demam', source_chapter: 'Bab 2', page_number: 12, source_url: 'https://www.kemkes.go.id/demam' },
    { source_title: 'Panduan Obat', source_chapter: '', page_number: 3, source_url: 'https://pionas.pom.go.id/obat' },
  ],
  suggested_actions: [
    { id: 'q1', label: 'Demam 2 hari', kind: 'quick_reply', tone: 'primary', reply_text: 'Demam sudah 2 hari', patch_pain_scale: 3, patch_duration_days: 2 },
    { id: 'deepen_symptoms', label: 'Dalami keluhan', kind: 'quick_reply', tone: 'secondary', reply_text: 'Tolong dalami keluhan saya', deepen_round: 2 },
    { id: 'n1', label: 'Buka Radar', kind: 'navigate', tone: 'secondary', href: '/app/radar' },
    { id: 'sos1', label: 'Buka SOS', kind: 'navigate', tone: 'danger', href: '/sos' },
    { id: 'e1', label: 'Telepon 119', kind: 'emergency_call', tone: 'danger', href: 'tel:119' },
    { id: 'p1', label: 'Atur parameter', kind: 'open_parameters', tone: 'secondary' },
  ],
  follow_up_questions: [
    { id: 'duration', question: 'Berapa lama keluhan berlangsung?', options: ['Hari ini', '1-2 hari', '3-6 hari'], allow_custom: true, input_type: 'single' },
    { id: 'pain', question: 'Seberapa nyeri?', options: [], allow_custom: false, input_type: 'scale' },
  ],
  thinking_steps: [{ id: 's1', label: 'Membaca keluhan', status: 'done', detail: 'selesai' }],
});

const step = (id: string, label: string, status: ChatThinkingStep['status'], detail?: string): StreamEvent => ({
  type: 'step',
  step: { id, label, status, detail },
});

// ----- fixture -----

const SCREENING_JOURNEY: ClinicalJourney = {
  id: 'j-1',
  status: 'active',
  createdAt: '2026-01-15T01:00:00.000Z',
  updatedAt: '2026-01-15T01:00:00.000Z',
  expiresAt: '2026-01-17T01:00:00.000Z',
  screening: {
    moduleId: 'respiratory',
    moduleTitle: 'Skrining Pernapasan',
    riskLevel: 'medium',
    score: 6,
    summaryHighlight: 'Batuk lebih dari 2 minggu',
    completedAt: '2026-01-15T01:00:00.000Z',
    knownDurationDays: 14,
    knownPainScale: 4,
  },
  scans: [],
};

const EMERGENCY_HISTORY: ChatConversationHistory = {
  consultationId: 'c-emg',
  urgency: 'red',
  isEmergency: true,
  emergencyInstruction: 'Segera hubungi ambulans 119.',
  messages: [
    {
      id: 'm-emg',
      consultationId: 'c-emg',
      sender: 'ai',
      text: 'Nyeri dada mendadak.',
      timestamp: new Date('2026-01-14T10:00:00Z'),
      urgency: 'red',
      isEmergency: true,
      emergencyInstruction: 'Segera hubungi ambulans 119.',
      citations: [],
    },
  ],
};

const RESTORED_HISTORY: ChatConversationHistory = {
  consultationId: 'c-restored',
  urgency: 'green',
  isEmergency: false,
  messages: [
    {
      id: 'm-1',
      consultationId: 'c-restored',
      sender: 'user',
      text: 'Saya batuk sejak kemarin',
      timestamp: new Date('2026-01-14T09:00:00Z'),
      urgency: 'unknown',
      isEmergency: false,
      citations: [],
    },
    {
      id: 'm-2',
      consultationId: 'c-restored',
      sender: 'ai',
      text: 'Batuk ringan biasanya membaik dengan istirahat.',
      timestamp: new Date('2026-01-14T09:01:00Z'),
      urgency: 'green',
      isEmergency: false,
      citations: [],
      conversationPersisted: false,
    },
  ],
};

const SUMMARIES: ChatConversationSummary[] = [
  { consultationId: 'c-1', createdAt: '2026-01-10T03:00:00.000Z', title: 'Batuk pilek', urgency: 'green', isEmergency: false },
  { consultationId: 'c-emg', createdAt: '2026-01-12T05:30:00.000Z', title: '', urgency: 'red', isEmergency: true },
];

// ----- fake suara (STT dan TTS) -----

interface RecognitionResultEvent {
  resultIndex: number;
  results: { length: number; [index: number]: { isFinal: boolean; 0: { transcript: string } } };
}

class FakeSpeechRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    activeRecognition = this;
    log('recognition.create');
  }
  start() {
    log('recognition.start');
  }
  stop() {
    log('recognition.stop');
  }
  abort() {
    log('recognition.abort');
  }
}

class FakeUtterance {
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

let activeRecognition: FakeSpeechRecognition | null = null;
let activeUtterance: FakeUtterance | null = null;

/** Hasil pengenalan suara dari fake. */
export function recognitionResult(transcript: string, isFinal: boolean): void {
  if (!activeRecognition?.onresult) throw new Error('recognizer belum dibuat');
  log('recognition.emit', { type: 'result', transcript, isFinal });
  activeRecognition.onresult({ resultIndex: 0, results: { length: 1, 0: { isFinal, 0: { transcript } } } });
}

export function recognitionEnd(): void {
  if (!activeRecognition?.onend) throw new Error('recognizer belum dibuat');
  log('recognition.emit', { type: 'end' });
  activeRecognition.onend();
}

export function utteranceEnd(): void {
  if (!activeUtterance?.onend) throw new Error('belum ada ucapan');
  log('speech.emit', { type: 'end' });
  activeUtterance.onend();
}

export function utteranceError(): void {
  if (!activeUtterance?.onerror) throw new Error('belum ada ucapan');
  log('speech.emit', { type: 'error' });
  activeUtterance.onerror();
}

const speechSynthesisFake = {
  speak: (utterance: FakeUtterance) => {
    activeUtterance = utterance;
    log('speech.speak', { text: utterance.text, lang: utterance.lang });
  },
  cancel: () => log('speech.cancel'),
};

function installSpeechFakes(): () => void {
  const win = window as unknown as Record<string, unknown>;
  const g = globalThis as unknown as Record<string, unknown>;
  const synthDescriptor = Object.getOwnPropertyDescriptor(window, 'speechSynthesis');
  const hadUtterance = 'SpeechSynthesisUtterance' in g;
  const originalUtterance = g.SpeechSynthesisUtterance;
  const hadWebkit = 'webkitSpeechRecognition' in win;
  const originalWebkit = win.webkitSpeechRecognition;
  activeRecognition = null;
  activeUtterance = null;
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: speechSynthesisFake });
  g.SpeechSynthesisUtterance = FakeUtterance;
  win.webkitSpeechRecognition = FakeSpeechRecognition;
  return () => {
    if (synthDescriptor) Object.defineProperty(window, 'speechSynthesis', synthDescriptor);
    else delete win.speechSynthesis;
    if (hadUtterance) g.SpeechSynthesisUtterance = originalUtterance;
    else delete g.SpeechSynthesisUtterance;
    if (hadWebkit) win.webkitSpeechRecognition = originalWebkit;
    else delete win.webkitSpeechRecognition;
  };
}

// ----- driver DOM -----

function buttons(root: HTMLElement, text: string): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter((b) => (b.textContent ?? '').trim() === text);
}

class Driver {
  constructor(readonly rec: StepRecorder) {}

  get root(): HTMLElement {
    return this.rec.container;
  }

  private async act(action: () => unknown, label?: string): Promise<void> {
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async flushMount(): Promise<void> {
    await this.rec.step('mount selesai');
  }

  async click(text: string, label?: string, index = 0): Promise<void> {
    const found = buttons(this.root, text)[index];
    if (!found) throw new Error(`tombol "${text}" #${index} tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async clickLabelAt(ariaLabel: string, index: number, label?: string): Promise<void> {
    const found = this.root.querySelectorAll(`[aria-label="${ariaLabel}"]`)[index];
    if (!found) throw new Error(`elemen aria-label "${ariaLabel}" #${index} tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async emit(label: string, action: () => void): Promise<void> {
    await this.rec.step(label, action);
  }

  async clickStarting(prefix: string, label?: string): Promise<void> {
    const found = [...this.root.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith(prefix));
    if (!found) throw new Error(`tombol berawalan "${prefix}" tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async clickLabel(ariaLabel: string, label?: string): Promise<void> {
    const found = this.root.querySelector(`[aria-label="${ariaLabel}"]`);
    if (!found) throw new Error(`elemen aria-label "${ariaLabel}" tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async clickLink(text: string, label?: string): Promise<void> {
    const found = [...this.root.querySelectorAll('a')].find((a) => (a.textContent ?? '').trim() === text);
    if (!found) throw new Error(`tautan "${text}" tidak ditemukan`);
    // Navigasi bawaan happy-dom dicegah: berpindah ke `tel:` merusak location untuk skenario berikutnya.
    const block = (event: Event) => event.preventDefault();
    found.addEventListener('click', block);
    await this.act(() => fireEvent.click(found), label);
    found.removeEventListener('click', block);
  }

  async type(value: string, label?: string): Promise<void> {
    const box = this.root.querySelector<HTMLTextAreaElement>('textarea');
    if (!box) throw new Error('textarea tidak ada');
    await this.act(() => fireEvent.change(box, { target: { value } }), label);
  }

  async enter(label?: string): Promise<void> {
    const box = this.root.querySelector<HTMLTextAreaElement>('textarea');
    if (!box) throw new Error('textarea tidak ada');
    await this.act(() => fireEvent.keyDown(box, { key: 'Enter' }), label);
  }

  async send(value: string, label: string): Promise<void> {
    await this.type(value);
    await this.clickLabel('Kirim pesan', label);
  }

  async pump(label: string, ...events: StreamEvent[]): Promise<void> {
    await this.rec.step(label, () => pump(...events));
  }

  async advance(ms: number, label?: string): Promise<void> {
    await this.act(() => vi.advanceTimersByTimeAsync(ms), label);
  }

  async customAnswer(value: string, label?: string): Promise<void> {
    const box = this.root.querySelector<HTMLInputElement>('input[aria-label="Jawaban khusus"]');
    if (!box) throw new Error('input jawaban khusus tidak ada');
    await this.act(() => fireEvent.change(box, { target: { value } }), label);
  }
}

// ----- skenario -----

export interface Scenario {
  name: string;
  setup?: () => void;
  play: (d: Driver) => Promise<void>;
  /** Berjalan SETELAH unmount (jam palsu tetap aktif); apa pun yang terjadi dicatat di `calls` dan `post`. */
  afterUnmount?: () => Promise<void>;
}

const consentMessage = 'Status 403 dari server';

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR awal, contoh pertanyaan, parameter klinis, dan konfirmasi konsultasi baru',
    play: async (d) => {
      await d.flushMount();
      await d.click('Saya demam sejak kemarin', 'pilih contoh pertanyaan');
      await d.clickLabel('Atur Parameter Klinis (Nyeri & Durasi)', 'buka parameter dari komposer');
      await d.click('Selesai', 'tutup parameter');
      await d.clickLabel('Mulai konsultasi baru', 'buka konfirmasi konsultasi baru');
      await d.click('Lanjutkan percakapan', 'lanjutkan percakapan');
      await d.clickLabel('Mulai konsultasi baru', 'buka konfirmasi lagi');
      await d.click('Konsultasi baru', 'konfirmasi konsultasi baru');
      await d.advance(4000, 'toast hilang');
      await d.click('Riwayat', 'riwayat kosong');
    },
  },
  {
    name: 'kirim normal: event stream, jawaban kaya, dan salin',
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya demam dan lemas', 'kirim pesan');
      await d.pump('langkah berpikir pertama', step('retrieve', 'Mencari rujukan klinis', 'active', 'Mencari di pedoman'));
      await d.pump('langkah diperbarui dan baru', step('retrieve', 'Mencari rujukan klinis', 'done'), step('compose', 'Menyusun jawaban', 'active'));
      await d.pump('jawaban kaya diterima', { type: 'reply', raw: RICH_REPLY });
      await d.advance(200, 'scroll dijadwalkan');
      await d.clickLabel('Salin jawaban dan rujukan', 'salin jawaban');
      await d.advance(4000, 'toast salin hilang');
      await d.clickLabel('Bacakan jawaban', 'bacakan tanpa dukungan suara');
      await d.advance(4000, 'toast suara hilang');
    },
  },
  {
    name: 'aksi saran: balasan cepat dengan patch, dalami, dan parameter',
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya demam', 'kirim pesan');
      await d.pump('jawaban kaya', { type: 'reply', raw: RICH_REPLY });
      await d.click('Atur parameter', 'aksi buka parameter');
      await d.click('Selesai', 'tutup parameter');
      await d.click('Demam 2 hari', 'balasan cepat dengan patch');
      await d.pump('jawaban balasan cepat', { type: 'reply', raw: rawReply({ reply: 'Baik, dicatat.', consultation_id: 'c-100', suggested_actions: [{ id: 'deepen_symptoms', label: 'Dalami keluhan', kind: 'quick_reply', tone: 'secondary', reply_text: 'Dalami lagi', deepen_round: 3 }, { id: 'q-old', label: 'Opsi baru', kind: 'quick_reply', tone: 'secondary', reply_text: 'Opsi baru dipilih' }] }) });
      await d.click('Dalami keluhan', 'mode dalami');
      await d.pump('jawaban dalami', { type: 'reply', raw: rawReply({ reply: 'Ceritakan lebih detail.' }) });
    },
  },
  {
    name: 'pertanyaan lanjutan bertahap dikirim sebagai jawaban klarifikasi',
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya demam', 'kirim pesan');
      await d.pump('jawaban dengan pertanyaan lanjutan', { type: 'reply', raw: RICH_REPLY });
      await d.click('1-2 hari', 'jawab durasi');
      await d.click('7', 'jawab skala nyeri 7');
      await d.pump('jawaban sesudah klarifikasi', { type: 'reply', raw: rawReply({ reply: 'Terima kasih atas detailnya.', follow_up_questions: [{ id: 'free', question: 'Ada keluhan lain?', options: ['Tidak ada'], allow_custom: true }] }) });
      await d.click('Tulis jawaban lain...', 'buka jawaban khusus');
      await d.customAnswer('Pusing ringan');
      await d.click('Kirim Semua', 'kirim jawaban khusus');
      await d.pump('jawaban terakhir', { type: 'reply', raw: rawReply({ reply: 'Dicatat.' }) });
    },
  },
  {
    name: 'aksi SOS dengan href /sos ditolak mapper, tel:119 tetap tampil',
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya sesak napas berat', 'kirim pesan');
      await d.pump('jawaban dengan aksi SOS', {
        type: 'reply',
        raw: rawReply({
          reply: 'Segera cari bantuan.',
          suggested_actions: [
            { id: 'sos1', label: 'Buka SOS', kind: 'navigate', tone: 'danger', href: '/sos' },
            { id: 'sos2', label: 'Buka SOS app', kind: 'navigate', tone: 'danger', href: '/app/sos' },
            { id: 'sos3', label: 'SOS luar', kind: 'navigate', tone: 'danger', href: 'https://evil.test/sos' },
            { id: 'call', label: 'Telepon 119', kind: 'emergency_call', tone: 'danger', href: 'tel:119' },
          ],
        }),
      });
      await d.clickLink('Telepon 119', 'tautan 119 diklik');
    },
  },
  {
    name: 'darurat: banner red-flag, instruksi, lalu konsultasi baru mereset',
    play: async (d) => {
      await d.flushMount();
      await d.send('Nyeri dada hebat menjalar ke lengan', 'kirim pesan');
      await d.pump('jawaban darurat', {
        type: 'reply',
        raw: rawReply({
          reply: 'Ini kondisi darurat.',
          urgency: 'red',
          is_emergency: true,
          emergency_instruction: 'Hubungi 119 sekarang juga.',
          suggested_actions: [{ id: 'call', label: 'Telepon 119', kind: 'emergency_call', tone: 'danger', href: 'tel:119' }],
        }),
      });
      await d.send('Saya sudah di rumah sakit', 'kirim lagi');
      await d.pump('jawaban hijau tidak mencabut banner darurat', { type: 'reply', raw: rawReply({ reply: 'Baik, tetap waspada.' }) });
      await d.clickLabel('Mulai konsultasi baru', 'buka konfirmasi');
      await d.click('Konsultasi baru', 'mulai konsultasi baru');
    },
  },
  {
    name: 'krisis: modal SOS terbuka sekali per 15 menit',
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya tidak ingin hidup lagi', 'kirim pesan krisis');
      await d.pump('jawaban krisis', { type: 'reply', raw: rawReply({ reply: 'Anda tidak sendirian.', crisis_detected: true }) });
      await d.advance(1000, 'hitung mundur 1 detik');
      // Tiap detik butuh render sendiri (pembaruan state di dalam satu `act` digabung), jadi maju per detik.
      for (let i = 0; i < 8; i += 1) await d.advance(1000);
      await d.rec.step('hitung mundur selesai dan SOS terkirim');
      await d.click('Tutup', 'tutup modal SOS');
      await d.send('Masih sulit', 'kirim kedua krisis');
      await d.pump('krisis kedua dalam 15 menit', { type: 'reply', raw: rawReply({ reply: 'Saya di sini.', crisis_detected: true }) });
      await d.advance(16 * 60 * 1000, 'lewat 15 menit');
      await d.send('Saya butuh bantuan', 'kirim ketiga krisis');
      await d.pump('krisis ketiga sesudah 15 menit', { type: 'reply', raw: rawReply({ reply: 'Bantuan dikirim.', crisis_detected: true }) });
      await d.advance(1000, 'modal terbuka lagi');
    },
  },
  {
    name: 'suara masuk: mulai, hasil, onEnd, kirim dan konsultasi baru menghentikan perekaman',
    setup: () => {
      state.speech = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.send('Kirim tanpa mendengarkan', 'kirim saat tidak mendengarkan');
      await d.pump('jawaban', { type: 'reply', raw: rawReply() });
      await d.clickLabel('Input suara', 'mulai mendengarkan');
      await d.emit('hasil sementara', () => recognitionResult('batuk berdahak', false));
      await d.emit('hasil sementara kedua', () => recognitionResult('sejak tiga hari', false));
      await d.emit('perekam berhenti sendiri', () => recognitionEnd());
      await d.clickLabel('Input suara', 'mulai mendengarkan lagi');
      await d.emit('hasil akhir menghentikan mendengarkan', () => recognitionResult('dan demam', true));
      await d.clickLabel('Input suara', 'mulai lagi lalu hentikan dengan tombol');
      await d.clickLabel('Hentikan input suara', 'hentikan dengan tombol');
      await d.send('Kirim setelah berhenti', 'kirim saat perekam ada tetapi tidak mendengarkan');
      await d.pump('jawaban setelah berhenti', { type: 'reply', raw: rawReply({ reply: 'Dicatat.' }) });
      await d.clickLabel('Input suara', 'mulai mendengarkan sebelum kirim');
      await d.emit('hasil sementara sebelum kirim', () => recognitionResult('sesak ringan', false));
      await d.clickLabel('Kirim pesan', 'kirim saat mendengarkan');
      await d.pump('jawaban kedua', { type: 'reply', raw: rawReply({ reply: 'Baik.' }) });
      await d.clickLabel('Input suara', 'mulai mendengarkan sebelum konsultasi baru');
      await d.clickLabel('Mulai konsultasi baru', 'buka konfirmasi');
      await d.click('Konsultasi baru', 'konsultasi baru saat mendengarkan');
    },
  },
  {
    name: 'suara keluar: bacakan, ketuk lagi menghentikan, pindah pesan membatalkan, selesai dan galat',
    setup: () => {
      state.speech = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya demam', 'kirim pesan');
      await d.pump('jawaban', { type: 'reply', raw: rawReply({ reply: 'Minum air **putih** yang cukup.' }) });
      await d.clickLabelAt('Bacakan jawaban', 0, 'bacakan pesan A');
      await d.clickLabelAt('Hentikan suara', 0, 'ketuk lagi pesan A menghentikan');
      await d.clickLabelAt('Bacakan jawaban', 0, 'bacakan pesan A lagi');
      await d.clickLabelAt('Bacakan jawaban', 0, 'bacakan pesan B membatalkan A');
      await d.emit('ucapan B selesai', () => utteranceEnd());
      await d.clickLabelAt('Bacakan jawaban', 1, 'bacakan pesan B lagi');
      await d.emit('ucapan B galat', () => utteranceError());
      await d.advance(4000, 'toast galat suara hilang');
      await d.clickLabelAt('Bacakan jawaban', 0, 'bacakan pesan A');
      await d.clickLabel('Mulai konsultasi baru', 'buka konfirmasi');
      await d.click('Konsultasi baru', 'konsultasi baru menghentikan suara');
    },
  },
  {
    name: 'draf pengingat: periksa dan simpan membuka popup terisi jam dari server',
    play: async (d) => {
      await d.flushMount();
      await d.send('Ingatkan saya minum paracetamol jam 3 sore', 'kirim pesan');
      await d.pump('jawaban dengan draf pengingat', { type: 'reply', raw: rawReply({ reply: 'Baik, pengingat siap diperiksa.', reminder_drafts: [{ name: 'paracetamol', matched_name: 'PARACETAMOL', bpom_ref: 'EREG1.05', times: ['15:00'], missing: [] }] }) });
      await d.click('Periksa & simpan pengingat', 'buka popup draf');
      await d.click('Simpan Pengingat', 'simpan pengingat');
      await d.advance(4000, 'toast hilang');
    },
  },
  {
    name: 'krisis tepat di batas 15 menit membuka modal lagi',
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya tidak ingin hidup lagi', 'kirim pesan krisis');
      await d.pump('jawaban krisis pertama', { type: 'reply', raw: rawReply({ reply: 'Anda tidak sendirian.', crisis_detected: true }) });
      await d.click('Batalkan', 'tutup modal SOS');
      // Jam hanya maju lewat `advance`: balasan berikut tiba tepat 15 menit sesudah pemicu pertama.
      await d.advance(15 * 60 * 1000, 'tepat 15 menit berlalu');
      await d.send('Saya butuh bantuan', 'kirim krisis kedua');
      await d.pump('krisis kedua tepat di batas', { type: 'reply', raw: rawReply({ reply: 'Saya di sini.', crisis_detected: true }) });
      await d.click('Batalkan', 'tutup modal SOS lagi');
      await d.advance(15 * 60 * 1000 - 1, 'satu milidetik kurang dari 15 menit');
      await d.send('Masih butuh', 'kirim krisis ketiga');
      await d.pump('krisis ketiga sebelum batas', { type: 'reply', raw: rawReply({ reply: 'Tetap bersama saya.', crisis_detected: true }) });
    },
  },
  {
    name: 'galat jaringan: pesan galat, persetujuan, galat bukan Error, dan galat setelah event stream',
    play: async (d) => {
      await d.flushMount();
      await d.send('Halo', 'kirim pertama');
      await d.pump('gagal tersambung', { type: 'error', error: new Error('Failed to fetch') });
      await d.send('Coba lagi', 'kirim kedua');
      await d.pump('persetujuan belum diberikan', { type: 'error', error: new Error(consentMessage) });
      await d.send('Satu lagi', 'kirim persetujuan huruf besar');
      await d.pump('forbidden saja', { type: 'error', error: new Error('Request Forbidden') });
      await d.send('Persetujuan', 'kirim persetujuan kata');
      await d.pump('persetujuan saja', { type: 'error', error: new Error('Butuh PERSETUJUAN pengguna') });
      await d.send('Sekali lagi', 'kirim ketiga');
      await d.pump('galat bukan Error', { type: 'error', error: 'putus' });
      await d.send('Terakhir', 'kirim keempat');
      await d.pump('galat tanpa pesan', { type: 'error', error: new Error('') });
      await d.send('Dengan event', 'kirim kelima');
      await d.pump('event lalu galat privasi', step('a', 'Membaca konteks', 'active'), { type: 'error', error: new Error('Kebijakan privasi belum disetujui') });
      await d.advance(500, 'scroll selesai');
    },
  },
  {
    name: 'kirim saat memuat diabaikan, Enter mengirim, dan Shift+Enter tidak',
    play: async (d) => {
      await d.flushMount();
      await d.type('Pesan pertama', 'ketik pesan');
      await d.rec.step('Shift+Enter tidak mengirim', () => {
        const box = d.root.querySelector('textarea')!;
        fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
      });
      await d.enter('Enter mengirim');
      await d.type('Pesan kedua saat memuat', 'ketik saat memuat');
      await d.enter('Enter saat memuat diabaikan');
      await d.click('Riwayat', 'Riwayat saat memuat dinonaktifkan');
      await d.pump('jawaban', { type: 'reply', raw: rawReply() });
      await d.enter('kirim pesan kedua');
      await d.pump('jawaban kedua', { type: 'reply', raw: rawReply({ reply: 'Jawaban kedua.' }) });
      await d.type('   ', 'pesan kosong');
      await d.enter('Enter dengan pesan kosong');
    },
  },
  {
    name: 'stream dihentikan: unmount saat berjalan lalu stream dituntaskan',
    setup: () => {
      state.journey = SCREENING_JOURNEY;
    },
    play: async (d) => {
      await d.flushMount();
      await d.send('Saya demam', 'kirim pesan');
      await d.pump('satu langkah berpikir', step('retrieve', 'Mencari rujukan klinis', 'active'));
      await d.advance(30, 'scroll awal berjalan');
    },
    // ChatScreen tidak membatalkan stream di unmount: sesudah unmount event dan jawaban tetap diproses
    // (writeActiveJourney terpanggil) dan timer scroll/toast tertunda. Semuanya terekam di `calls` dan `post`.
    afterUnmount: async () => {
      pump(step('compose', 'Menyusun jawaban', 'active'), { type: 'reply', raw: rawReply({ consultation_id: 'c-late' }) });
      await vi.advanceTimersByTimeAsync(120_000);
    },
  },
  {
    name: 'handoff scanner: prompt dan sumber rujukan terisi, lalu dibersihkan',
    setup: () => {
      state.handoff = { prompt: 'Hasil LabScan: LOINC 718-7 rendah', referralSource: 'Rujukan Hasil LabScan', createdAt: 1 };
    },
    play: async (d) => {
      await d.flushMount();
      await d.advance(0, 'timer prefill berjalan');
      await d.click('Bersihkan', 'bersihkan chip rujukan');
      await d.advance(10, 'tidak ada timer tersisa');
    },
  },
  {
    name: 'handoff scanner: dikirim sebagai pesan',
    setup: () => {
      state.handoff = { prompt: 'Foto DermaScan: lesi asimetris', referralSource: 'Rujukan Foto DermaScan (Kulit)', createdAt: 1 };
    },
    play: async (d) => {
      await d.flushMount();
      await d.advance(0, 'timer prefill berjalan');
      await d.clickLabel('Kirim pesan', 'kirim handoff');
      await d.pump('jawaban handoff', { type: 'reply', raw: rawReply({ reply: 'Lesi perlu diperiksa dokter.' }) });
    },
  },
  {
    name: 'handoff scanner: unmount sebelum timer prefill berjalan',
    setup: () => {
      state.handoff = { prompt: 'Hasil WoundScan: luka basah', referralSource: 'Rujukan Foto WoundScan (Luka)', createdAt: 1 };
    },
    play: async (d) => {
      await d.flushMount();
    },
    // Timer prefill (setTimeout 0) masih tertunda saat unmount; pembersihan efek harus membatalkannya.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'prefill URL: sumber rujukan dari teks, lalu kirim otomatis dengan send=1',
    setup: () => {
      state.search = 'prefill=Hasil%20Skrining%20Kemenkes%20tinggi&send=1';
    },
    play: async (d) => {
      await d.flushMount();
      // Kirim otomatis menunggu satu tick sampai konteks hasil (bila ada) siap.
      await d.advance(0, 'konteks hasil siap');
      await d.pump('jawaban kirim otomatis', { type: 'reply', raw: rawReply({ reply: 'Skrining dibahas.' }) });
      await d.advance(10, 'timer prefill setelah kirim otomatis');
    },
  },
  {
    // Tombol konsultasi di halaman hasil: ID hasil ikut setiap pesan percakapan ini (backend memuat isinya
    // lengkap), chip kecil tampil di chat, dan setelah "Lepas" pesan berikutnya tanpa konteks hasil.
    name: 'konteks hasil dari halaman hasil: kirim otomatis membawa ID, chip tampil, lalu dilepas',
    setup: () => {
      state.search = 'prefill=Hasil%20Skrining%20Diabetes%20tinggi&send=1';
      writeChatResultContext({ title: 'Hasil Deteksi Risiko Diabetes', sources: { screeningRecordId: 'scr-1' } });
    },
    play: async (d) => {
      await d.flushMount();
      await d.advance(0, 'konteks hasil siap');
      await d.pump('jawaban dengan konteks hasil', { type: 'reply', raw: rawReply({ consultation_id: 'c-hasil' }) });
      await d.send('Apa artinya skor saya?', 'pesan kedua tetap membawa konteks');
      await d.pump('jawaban kedua', { type: 'reply', raw: rawReply({ consultation_id: 'c-hasil' }) });
      await d.click('Lepas', 'lepas konteks hasil');
      await d.send('Pertanyaan umum', 'kirim tanpa konteks hasil');
      await d.pump('jawaban tanpa konteks', { type: 'reply', raw: rawReply({ consultation_id: 'c-hasil' }) });
    },
  },
  {
    name: 'prefill URL: tanpa send, sumber rujukan deteksi dini lalu contoh pertanyaan',
    setup: () => {
      state.search = 'prefill=Hasil%20Deteksi%20Dini%20gula';
    },
    play: async (d) => {
      await d.flushMount();
      await d.advance(0, 'timer prefill berjalan');
      await d.type('', 'teks dikosongkan');
      await d.click('Saya batuk dan pilek', 'contoh pertanyaan');
    },
  },
  {
    name: 'prefill URL: sumber rujukan DermaScan',
    setup: () => {
      state.search = 'prefill=Kirim%20DermaScan';
    },
    play: async (d) => {
      await d.flushMount();
      await d.advance(0, 'timer prefill DermaScan');
    },
  },
  {
    // Konteks chat hanya dari pilihan SOAP pasien: journey aktif tidak menampilkan kartu/lampiran
    // dan tidak mengirim konteks skrining; consultation id tetap ditulis ke journey.
    name: 'journey aktif: tanpa kartu konteks, konteks skrining tidak terkirim, penulisan consultation id',
    setup: () => {
      state.journey = SCREENING_JOURNEY;
    },
    play: async (d) => {
      await d.flushMount();
      await d.send('Kepala pusing sejak pagi', 'kirim saat journey aktif');
      await d.pump('jawaban dengan consultation id baru', { type: 'reply', raw: rawReply({ consultation_id: 'c-journey' }) });
      await d.type('Lanjut', 'ketik pesan');
      await d.clickLabel('Kirim pesan', 'kirim kedua');
      await d.pump('jawaban dengan id yang sama', { type: 'reply', raw: rawReply({ consultation_id: 'c-journey' }) });
    },
  },
  {
    name: 'journey aktif dengan chatConsultationId sama dan jawaban tanpa consultation id',
    setup: () => {
      state.journey = { ...SCREENING_JOURNEY, chatConsultationId: 'c-same' };
    },
    play: async (d) => {
      await d.flushMount();
      await d.send('Halo', 'kirim pesan');
      await d.pump('jawaban id sama', { type: 'reply', raw: rawReply({ consultation_id: 'c-same' }) });
      await d.send('Lagi', 'kirim kedua');
      await d.pump('jawaban tanpa id', { type: 'reply', raw: rawReply({ consultation_id: null, conversation_persisted: false }) });
    },
  },
  {
    name: 'riwayat: daftar, buka percakapan darurat, galat daftar, dan percakapan kosong',
    setup: () => {
      state.list = async () => SUMMARIES;
      state.byId = async (id) => (id === 'c-emg' ? EMERGENCY_HISTORY : null);
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Riwayat', 'buka riwayat');
      await d.clickStarting('Konsultasi kesehatan', 'buka percakapan darurat');
      await d.click('Riwayat', 'buka riwayat lagi');
      await d.clickStarting('Batuk pilek', 'buka percakapan kosong');
      await d.click('Tutup', 'tutup riwayat');
      await d.click('Coba lagi', 'coba lagi dari banner');
      await d.click('Tutup', 'tutup lagi');
    },
  },
  {
    name: 'riwayat: galat memuat daftar dan galat bukan Error',
    setup: () => {
      state.list = async () => Promise.reject(new Error('Daftar tidak tersedia'));
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Riwayat', 'buka riwayat gagal');
      await d.click('Tutup', 'tutup riwayat');
      state.list = async () => Promise.reject('putus');
      await d.click('Coba lagi', 'coba lagi galat bukan Error');
      await d.click('Tutup', 'tutup riwayat lagi');
      state.byId = async () => Promise.reject('rusak');
      state.list = async () => SUMMARIES;
      await d.click('Coba lagi', 'coba lagi sukses');
      await d.clickStarting('Batuk pilek', 'buka percakapan galat bukan Error');
    },
  },
  {
    name: 'riwayat awal dipulihkan: salin gagal, suara tidak didukung, dan bubble tidak tersimpan',
    setup: () => {
      state.history = RESTORED_HISTORY;
      state.clipboardFails = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Salin jawaban dan rujukan', 'salin gagal');
      await d.advance(4000, 'toast hilang');
      await d.clickLabel('Atur Parameter Klinis (Nyeri & Durasi)', 'buka parameter');
      await d.clickLabel('Tutup parameter klinis', 'tutup parameter');
    },
  },
];

export interface ScenarioOutput {
  ssr: string;
  steps: StepRecorder['steps'];
  calls: RecordedCall[];
  storage: { local: Record<string, string>; session: Record<string, string> };
  /** Keadaan setelah unmount: timer palsu tertunda sebelum dan sesudah `afterUnmount`. */
  post: { timerCountAtUnmount: number; timerCount: number };
}

function dumpStorage(storage: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) out[key] = storage.getItem(key) ?? '';
  }
  return out;
}

const MAX_STEPS = 30;

/** Pasang global yang bergantung pada `state` (setelah `setup`); mengembalikan pemulih. */
function installGlobals(): () => void {
  const proto = Element.prototype as unknown as { scrollIntoView?: (arg?: unknown) => void };
  const originalScroll = proto.scrollIntoView;
  proto.scrollIntoView = function (arg?: unknown) {
    log('scrollIntoView', arg);
  };
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (value: string) => {
        log('clipboard.writeText', value);
        if (state.clipboardFails) throw new Error('clipboard ditolak');
      },
    },
  });
  const restoreSpeech = state.speech ? installSpeechFakes() : () => undefined;
  return () => {
    restoreSpeech();
    if (originalScroll) proto.scrollIntoView = originalScroll;
    else delete proto.scrollIntoView;
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    else delete (navigator as unknown as { clipboard?: unknown }).clipboard;
  };
}

export async function runScenario(
  Screen: ComponentType<{ repository?: IChatRepository; initialHistory?: ChatConversationHistory | null }>,
  scenario: Scenario,
): Promise<ScenarioOutput> {
  calls.length = 0;
  replyCounter = 0;
  pending = null;
  state = freshState();
  journeyFake.reset();
  reminderFake.reset();
  handoffFake.reset();
  sosFake.reset();
  radarFake.reset();
  routerFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  let restoreGlobals: (() => void) | null = null;
  let rec: StepRecorder | null = null;
  try {
    // `setup` lebih dulu: fake dan global yang bergantung padanya dipasang sebelum layar dirender.
    scenario.setup?.();
    restoreGlobals = installGlobals();
    const ssr = renderToString(<Screen repository={repository} initialHistory={state.history} />);
    rec = renderWithSteps(<Screen repository={repository} initialHistory={state.history} />);
    await scenario.play(new Driver(rec));
    if (rec.steps.length > MAX_STEPS) throw new Error(`skenario "${scenario.name}" merekam ${rec.steps.length} langkah (maks ${MAX_STEPS})`);
    // Unmount adalah langkah akhir yang direkam: pembersihan masuk ke `calls`.
    const mounted = rec;
    log('harness.unmount');
    await act(async () => {
      mounted.unmount();
    });
    const timerCountAtUnmount = vi.getTimerCount();
    await scenario.afterUnmount?.();
    return {
      ssr,
      steps: rec.steps,
      calls: [...calls],
      storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
      post: { timerCountAtUnmount, timerCount: vi.getTimerCount() },
    };
  } finally {
    rec?.unmount();
    restoreGlobals?.();
    restore();
  }
}
