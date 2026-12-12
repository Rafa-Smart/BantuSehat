// Harness characterization alur skrining terpandu (Task 9): ScreeningScreen beserta katalog, wawancara, hasil, riwayat
// (kosong, berisi, hapus), dan kartu handshake dokter. Repositori skrining palsu mencatat semua panggilan; journey
// klinis, draf, dan handoff memakai penyimpanan asli (localStorage/sessionStorage happy-dom) sehingga `storage`
// ikut mengunci tulisan journey dan draf. Router, clipboard, confirm/alert/print, history.replaceState adalah fake
// perekam yang dipasang SETELAH `setup()`.
//
// Layar ini tidak memakai kamera / sensor / API izin, jadi tidak ada skenario izin (N/A).
//
// Catatan perilaku lama yang terkunci apa adanya (tidak diperbaiki):
// - `startModule` bergantung pada `questionLabels`, sehingga efek pemuatan modul dijalankan ulang tiap label
//   pertanyaan berubah (getModules dipanggil berulang). Terlihat di `calls`.
// - Timer 2 detik penyalin ID sesi tidak dibersihkan saat unmount (terlihat di `post.timerCount`).
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType, ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import { writeActiveJourney } from '@/data/journey/journey-storage';
import {
  createJourneyFromScreening,
  type ClinicalJourney,
} from '@/domain/entities/clinical-journey';
import type {
  ScreeningEvaluation,
  ScreeningHistoryResult,
  ScreeningModule,
  ScreeningOption,
  ScreeningQuestion,
  ScreeningRecord,
} from '@/domain/entities/screening';
import type { IScreeningRepository, NextQuestionResult, ScreeningHandshakeSession } from '@/domain/repositories/screening-repository';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';
import { ScreenDriver } from './support/screen-driver';

export const calls: RecordedCall[] = [];

function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- data uji -----

const REVIEWED = 'approved_clinical';

export const MODULES: ScreeningModule[] = [
  { id: 'common_cold', title: 'Pilek dan Batuk', description: 'Skrining keluhan flu ringan.', category: 'mild', iconName: 'health', targetCondition: 'Common cold', reviewStatus: REVIEWED },
  { id: 'dyspepsia', title: 'Maag dan Dispepsia', description: 'Skrining nyeri ulu hati.', category: 'mild', iconName: 'health', targetCondition: 'Dispepsia', reviewStatus: 'evidence_reviewed_public_preview' },
  { id: 'diabetes', title: 'Risiko Diabetes', description: 'Skrining risiko diabetes melitus.', category: 'chronic', iconName: 'drop', targetCondition: 'Diabetes', reviewStatus: REVIEWED },
  { id: 'hypertension', title: 'Risiko Hipertensi', description: 'Menunggu tinjauan klinis.', category: 'chronic', iconName: 'health', targetCondition: 'Hipertensi', reviewStatus: 'draft' },
];

const FEVER: ScreeningQuestion = {
  id: 'q_fever',
  type: 'single',
  textDoctorStyle: 'Apakah Anda demam beberapa hari ini?',
  textPlain: 'Demam?',
  whyAsked: 'Demam membantu membedakan infeksi ringan dan berat.',
  options: [
    { label: 'Tidak demam', value: 'none', points: 0 },
    { label: 'Demam ringan', value: 'mild', points: 1 },
    { label: 'Demam tinggi', value: 'high', points: 3 },
    { label: 'Sesak napas berat', value: 'severe', points: 5, redFlag: true },
  ],
};

const SYMPTOMS: ScreeningQuestion = {
  id: 'q_symptoms',
  type: 'multi',
  textDoctorStyle: 'Gejala apa saja yang menyertai?',
  textPlain: 'Gejala?',
  options: [
    { label: 'Batuk', value: 'cough', points: 1 },
    { label: 'Nyeri dada', value: 'chest', points: 3, redFlag: true },
    { label: 'Ruam kulit', value: 'rash', points: 1, triggersHandoff: 'wound_scan' },
    { label: 'Hasil lab lama', value: 'lab', points: 0, triggersHandoff: 'lab_scan' },
  ],
};

const DAYS: ScreeningQuestion = {
  id: 'q_days',
  type: 'number',
  textDoctorStyle: 'Sudah berapa hari keluhan ini?',
  textPlain: 'Hari?',
  options: [],
};

const NO_OPTIONS_MULTI: ScreeningQuestion = {
  id: 'q_free',
  type: 'text',
  textDoctorStyle: 'Ceritakan keluhan Anda.',
  textPlain: 'Cerita',
  options: [],
};

function nextFor(answers: Record<string, unknown>): NextQuestionResult {
  if (!('q_fever' in answers)) return { question: FEVER, isComplete: false };
  if (!('q_symptoms' in answers)) return { question: SYMPTOMS, isComplete: false };
  if (!('q_days' in answers)) return { question: DAYS, isComplete: false };
  return { question: null, isComplete: true };
}

function evaluationFor(moduleId: string, answers: Record<string, unknown>): ScreeningEvaluation {
  const fever = answers.q_fever;
  const base = { moduleId, recordId: `rec-${moduleId}`, historySaved: true, handoffTriggers: [] as string[], redFlags: [] as string[], nextSteps: ['Istirahat cukup', 'Minum air putih'] };
  if (fever === 'severe') {
    return {
      ...base,
      riskLevel: 'emergency',
      score: 18,
      title: 'Kondisi Gawat Darurat',
      summary: 'Ada tanda bahaya napas.',
      redFlags: ['Sesak napas berat'],
      triggeredRules: [{ ruleId: 'r-red', description: 'Sesak napas berat', scoreImpact: 10 }],
      nextSteps: ['Segera ke IGD'],
    };
  }
  if (fever === 'high') {
    return {
      ...base,
      riskLevel: 'high',
      score: 11,
      title: 'Risiko Tinggi Infeksi',
      summary: 'Demam tinggi dengan gejala penyerta.',
      handoffTriggers: ['derma', 'lab', 'wound'],
      triggeredRules: [
        { ruleId: 'r-fever', description: 'Demam tinggi', scoreImpact: 3 },
        { ruleId: 'r-zero', description: 'Gejala penyerta tercatat', scoreImpact: 0 },
      ],
    };
  }
  if (fever === 'mild') {
    return { ...base, riskLevel: 'medium', score: 5, title: 'Risiko Sedang', summary: 'Perlu dipantau.', triggeredRules: [{ ruleId: 'r-mild', description: 'Demam ringan', scoreImpact: 1 }], historySaved: false };
  }
  return { ...base, riskLevel: 'low', score: 1, title: 'Risiko Rendah', summary: 'Tidak ada tanda bahaya.', triggeredRules: [], nextSteps: [] };
}

function recordOf(over: Partial<ScreeningRecord> & { id: string; moduleId: string }): ScreeningRecord {
  return {
    userId: 'u1',
    moduleTitle: over.moduleId === 'diabetes' ? 'Risiko Diabetes' : 'Pilek dan Batuk',
    category: over.moduleId === 'diabetes' ? 'chronic' : 'mild',
    riskLevel: 'low',
    score: 2,
    answers: { q_fever: 'none', q_symptoms: ['cough'], q_days: 3 },
    triggeredRules: [{ ruleId: 'r1', description: 'Batuk', scoreImpact: 1 }],
    redFlags: [],
    handoffTriggers: [],
    title: 'Risiko Rendah',
    summary: 'Tidak ada tanda bahaya.',
    nextSteps: ['Istirahat'],
    disclaimer: 'Bukan diagnosis.',
    createdAt: '2026-01-10T03:00:00.000Z',
    ...over,
  };
}

export const RECORDS: ScreeningRecord[] = [
  recordOf({ id: 'rec-a', moduleId: 'common_cold', riskLevel: 'emergency', score: 18, title: 'Kondisi Gawat Darurat', summary: '', redFlags: ['Sesak napas berat'], createdAt: '2026-01-14T03:00:00.000Z' }),
  recordOf({ id: 'rec-b', moduleId: 'diabetes', riskLevel: 'high', score: 12, title: 'Risiko Tinggi Diabetes', handoffTriggers: ['lab'], answers: { age: '45', habits: ['merokok', 'kurang gerak'] }, createdAt: '2026-01-12T03:00:00.000Z' }),
  recordOf({ id: 'rec-c', moduleId: 'common_cold', riskLevel: 'medium', score: 6, title: 'Risiko Sedang', createdAt: '2026-01-11T03:00:00.000Z' }),
];

// ----- keadaan skenario -----

interface ScenarioState {
  modules: ScreeningModule[];
  records: ScreeningRecord[];
  failures: Record<string, unknown[]>;
  gates: Record<string, Promise<void> | null>;
  /** Gerbang per panggilan berurutan (null = tidak ditahan); dikonsumsi satu per panggilan. */
  queue: Record<string, Array<Promise<void> | null>>;
  deleteResult: boolean;
  handshake: 'ok' | 'error' | 'string-error';
  confirm: boolean;
  noQuestions: boolean;
  freeTextQuestion: boolean;
  /** Jeda (ms, timer palsu) tiap panggilan repositori; 0 = langsung. */
  latencyMs: number;
}

function freshState(): ScenarioState {
  return {
    modules: MODULES,
    records: [],
    failures: {},
    gates: {},
    queue: {},
    deleteResult: true,
    handshake: 'ok',
    confirm: true,
    noQuestions: false,
    freeTextQuestion: false,
    latencyMs: 0,
  };
}

let state = freshState();
const gateReleases: Array<() => void> = [];

function holdGate(name: string): void {
  state.gates[name] = new Promise<void>((resolve) => {
    gateReleases.push(resolve);
  });
}

async function enter(method: string): Promise<void> {
  if (state.latencyMs > 0) await new Promise<void>((resolve) => setTimeout(resolve, state.latencyMs));
  const gate = state.gates[method];
  if (gate) await gate;
  const queued = state.queue[method]?.shift();
  if (queued) await queued;
  const queue = state.failures[method];
  if (queue && queue.length > 0) throw queue.shift();
}

function summaryOf(records: ScreeningRecord[]): ScreeningHistoryResult['summary'] {
  const byRiskLevel: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  for (const r of records) {
    byRiskLevel[r.riskLevel] = (byRiskLevel[r.riskLevel] ?? 0) + 1;
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
  }
  return {
    totalRecords: records.length,
    latestRiskLevel: records[0]?.riskLevel ?? null,
    highOrEmergencyCount: records.filter((r) => r.riskLevel === 'high' || r.riskLevel === 'emergency').length,
    byRiskLevel,
    byCategory,
  };
}

export const repoFake = createRecordingFake(
  'repo',
  {
    getModules: async (): Promise<ScreeningModule[]> => {
      await enter('getModules');
      return state.modules;
    },
    getNextQuestion: async (_moduleId: string, answers: Record<string, unknown>): Promise<NextQuestionResult> => {
      await enter('getNextQuestion');
      if (state.noQuestions) return { question: null, isComplete: false };
      const next = nextFor(answers);
      if (state.freeTextQuestion && next.question === FEVER) return { question: NO_OPTIONS_MULTI, isComplete: false };
      return next;
    },
    evaluate: async (moduleId: string, answers: Record<string, unknown>): Promise<ScreeningEvaluation> => {
      await enter('evaluate');
      return evaluationFor(moduleId, answers);
    },
    createHandshakeSession: async (_bundle: Record<string, unknown>): Promise<ScreeningHandshakeSession> => {
      await enter('createHandshakeSession');
      if (state.handshake === 'error') throw new Error('Sesi ditolak server');
      if (state.handshake === 'string-error') throw 'gagal mentah';
      return { handshakeId: 'hs-001', pin: '482913', expiresAt: '2026-01-15T10:00:00.000Z', webReviewUrl: 'https://example.test/review' };
    },
    getHistory: async (moduleId?: string, category?: string): Promise<ScreeningHistoryResult> => {
      await enter('getHistory');
      const records = state.records.filter((r) => (!moduleId || r.moduleId === moduleId) && (!category || r.category === category));
      return { records, summary: summaryOf(records) };
    },
    getRecordDetail: async (recordId: string): Promise<ScreeningRecord | null> => {
      await enter('getRecordDetail');
      return state.records.find((r) => r.id === recordId) ?? null;
    },
    saveRecord: async (record: Partial<ScreeningRecord>): Promise<ScreeningRecord> => recordOf({ id: 'rec-new', moduleId: record.moduleId ?? 'x' }),
    deleteRecord: async (recordId: string): Promise<boolean> => {
      await enter('deleteRecord');
      if (state.deleteResult) state.records = state.records.filter((r) => r.id !== recordId);
      return state.deleteResult;
    },
  },
  calls,
);

export const repository: IScreeningRepository = repoFake.exports;

/** Pengganti ScreeningRepositoryImpl: layar tanpa prop `repository` membuat instance ini (dicatat di `calls`). */
export class FakeScreeningRepositoryImpl implements IScreeningRepository {
  constructor() {
    log('ScreeningRepositoryImpl.new');
  }
  getModules = () => repository.getModules();
  getNextQuestion = (moduleId: string, answers: Record<string, unknown>) => repository.getNextQuestion(moduleId, answers);
  evaluate = (moduleId: string, answers: Record<string, unknown>) => repository.evaluate(moduleId, answers);
  createHandshakeSession = (bundle: Record<string, unknown>) => repository.createHandshakeSession(bundle);
  getHistory = (moduleId?: string, category?: string) => repository.getHistory(moduleId, category);
  getRecordDetail = (recordId: string) => repository.getRecordDetail(recordId);
  saveRecord = (record: Partial<ScreeningRecord>) => repository.saveRecord(record);
  deleteRecord = (recordId: string) => repository.deleteRecord(recordId);
}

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

// ----- fake API browser (dipasang setelah `setup`) -----

function installGlobals(): () => void {
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (value: string) => void log('clipboard.writeText', value) },
  });
  const win = window as unknown as Record<string, unknown>;
  const originals = { confirm: win.confirm, alert: win.alert, print: win.print };
  win.confirm = (message: string) => {
    log('window.confirm', message);
    return state.confirm;
  };
  win.alert = (message: string) => log('window.alert', message);
  win.print = () => log('window.print');
  const historyOriginal = window.history.replaceState;
  window.history.replaceState = ((data: unknown, unused: string, url?: string | URL | null) => {
    log('history.replaceState', data, unused, url == null ? null : String(url));
  }) as typeof window.history.replaceState;
  return () => {
    for (const [key, value] of Object.entries(originals)) {
      if (value) win[key] = value;
      else delete win[key];
    }
    window.history.replaceState = historyOriginal;
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    else delete (navigator as unknown as { clipboard?: unknown }).clipboard;
  };
}

// ----- komponen yang diuji (diimpor dinamis oleh berkas tes) -----

export interface ScreeningComponents {
  Screen: ComponentType<ScreenProps>;
  ResultView: ComponentType<Record<string, unknown>>;
  InterviewView: ComponentType<Record<string, unknown>>;
  HistoryTab: ComponentType<Record<string, unknown>>;
  RecordNotFoundCard: ComponentType<Record<string, unknown>>;
  StageStepper: ComponentType<Record<string, unknown>>;
  ResultCard: ComponentType<Record<string, unknown>>;
}

interface ScreenProps {
  initialModuleId?: string;
  initialRecordId?: string;
  initialJourneyId?: string;
  repository?: IScreeningRepository;
  className?: string;
}

// ----- driver -----

class Driver extends ScreenDriver {
  async option(prefix: string, label?: string): Promise<void> {
    await this.clickStarting(prefix, label);
  }
}

// ----- skenario -----

export interface Scenario {
  name: string;
  props?: Omit<ScreenProps, 'repository'>;
  /** Layar dibuat tanpa prop `repository` (memakai FakeScreeningRepositoryImpl). */
  withoutRepository?: boolean;
  /** Ganti elemen yang dirender (SSR dan DOM). */
  element?: (c: ScreeningComponents) => ReactElement;
  setup?: () => void;
  play: (d: Driver) => Promise<void>;
  /** Berjalan SETELAH unmount (jam palsu tetap aktif); apa pun yang terjadi dicatat di `calls` dan `post`. */
  afterUnmount?: () => Promise<void>;
}

function seedConflictJourney(moduleId: string, title: string): ClinicalJourney {
  const journey = createJourneyFromScreening({
    recordId: 'rec-old',
    moduleId,
    moduleTitle: title,
    riskLevel: 'medium',
    score: 6,
    summaryHighlight: 'Ringkasan lama',
    handoffTriggers: [],
    knownDurationDays: 3,
    knownPainScale: undefined,
    redFlags: [],
    triggeredRules: ['Batuk'],
    answeredFacts: [],
    fallbackSnapshot: { title: 'Hasil lama', summary: 'Ringkasan lama', nextSteps: ['Istirahat'], redFlags: [], handoffTriggers: [] },
  });
  writeActiveJourney(journey);
  return journey;
}

const resultViewProps = (over: Record<string, unknown>) => ({
  selectedModule: MODULES[0],
  evaluation: evaluationFor('common_cold', { q_fever: 'high' }),
  buildScanHref: (tab: string) => `/app/scan?tab=${tab}`,
  showHandshakeSuccess: false,
  handshakeSession: null,
  isGeneratingHandshake: false,
  handshakeError: null,
  copiedSessionId: false,
  onCopySessionId: () => undefined,
  onGenerateHandshake: () => undefined,
  onBackToCatalog: () => undefined,
  onRestartScreening: () => undefined,
  onOpenHistory: () => undefined,
  ...over,
});

const interviewViewProps = (question: ScreeningQuestion, over: Record<string, unknown> = {}) => ({
  selectedModule: MODULES[0],
  currentQuestion: question,
  questionNumber: 2,
  canGoBack: true,
  numericInput: 3,
  onChangeNumericInput: () => undefined,
  onCommitNumericAnswer: () => undefined,
  selectedMultiOptions: ['cough'],
  onToggleMultiOption: () => undefined,
  onCommitMultiAnswer: () => undefined,
  onSelectOption: (_option: ScreeningOption) => undefined,
  onGoBack: () => undefined,
  onSkipOrUnknown: () => undefined,
  showRedFlagDialog: false,
  lastRedFlagText: null,
  onDismissRedFlagDialog: () => undefined,
  ...over,
});

async function answerAll(
  d: Driver,
  fever: string,
  symptoms: string[],
  days: number,
  finishLabel?: string,
): Promise<void> {
  await d.option(fever);
  for (const symptom of symptoms) await d.click(symptom);
  await d.clickStarting('Lanjut');
  for (let i = 1; i < days; i += 1) await d.clickLabel('Tambah hari');
  await d.clickStarting('Simpan & Lanjut', finishLabel);
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR semua tampilan: katalog, wawancara, hasil, riwayat, kartu tidak ditemukan, stepper, dan kartu hasil',
    element: (c) => (
      <>
        <c.Screen repository={repository} />
        <c.InterviewView {...interviewViewProps(FEVER, { showRedFlagDialog: true, lastRedFlagText: 'Peringatan uji' })} />
        <c.InterviewView {...interviewViewProps(SYMPTOMS)} />
        <c.InterviewView {...interviewViewProps(DAYS, { canGoBack: false, numericInput: 1 })} />
        <c.ResultView {...resultViewProps({})} />
        <c.ResultView {...resultViewProps({ evaluation: evaluationFor('common_cold', { q_fever: 'severe' }), showHandshakeSuccess: true, handshakeSession: { handshakeId: 'hs-9', pin: '111222', expiresAt: '2026-01-15T10:00:00.000Z' }, handshakeError: 'peringatan', copiedSessionId: true })} />
        <c.ResultView {...resultViewProps({ evaluation: evaluationFor('common_cold', { q_fever: 'mild' }), isGeneratingHandshake: true })} />
        <c.ResultView {...resultViewProps({ evaluation: evaluationFor('common_cold', {}) })} />
        <c.HistoryTab repository={repository} modules={MODULES} onStartNewScreening={() => undefined} />
        <c.RecordNotFoundCard onViewHistory={() => undefined} onBackCatalog={() => undefined} />
        <c.StageStepper current="active" includePractice />
        <c.ResultCard
          title="Hasil Uji"
          status="consult"
          reliability="low"
          metrics={[{ label: 'Skor', value: '3', sublabel: 'dari 10', tone: 'rose' }]}
          interpretation="Interpretasi uji"
          whenToSeeDoctor="Segera"
          onRetake={() => undefined}
        />
      </>
    ),
    play: async (d) => {
      await d.flushMount();
    },
  },
  {
    name: 'komponen bersama shell: stepper dengan metodologi lengkap dan kartu hasil (simpan ulang, Chat AI, salin)',
    element: (c) => (
      <>
        <c.StageStepper
          current="practice"
          methodology={{
            title: 'Metodologi Uji',
            protocolSummary: 'Protokol uji',
            metricNotes: 'Catatan metrik uji',
            validationStatus: 'Belum divalidasi',
            citations: ['Rujukan A', 'Rujukan B'],
            limitations: 'Non-diagnostik',
          }}
        />
        <c.ResultCard
          title="Hasil Uji Bersama"
          status="monitor"
          reliability="medium"
          reliabilityNote="Catatan keandalan"
          metrics={[
            { label: 'Skor', value: '3', sublabel: 'dari 10', tone: 'amber' },
            { label: 'Waktu', value: '5 dtk', tone: 'green' },
            { label: 'Galat', value: '2', tone: 'rose' },
            { label: 'Biasa', value: '1' },
          ]}
          chart={<div>Grafik uji</div>}
          interpretation={'Interpretasi baris satu\nbaris dua'}
          whenToSeeDoctor="Segera bila memburuk"
          shareableSummary="Ringkasan bersama"
          chatHandoff={{ instrumentTab: 'spiral_drawing', instrumentLabel: 'Alat Uji', summary: 'Ringkasan alat uji', measurementId: 'm-1' }}
          saveError="Penyimpanan gagal"
          onRetrySave={() => log('onRetrySave')}
          onRetake={() => log('onRetake')}
        />
      </>
    ),
    play: async (d) => {
      await d.flushMount();
      await d.click('Metodologi & Referensi', 'buka metodologi lengkap');
      await d.click('Tutup', 'tutup lewat tombol Tutup');
      await d.click('Metodologi & Referensi', 'buka lagi');
      await d.click('Tutup Metodologi', 'tutup lewat tombol utama');
      await d.click('Simpan Ulang', 'simpan ulang');
      await d.click('Konsultasikan Hasil Ini ke Chat AI →', 'konsultasi ke Chat AI');
      await d.click('Salin Ringkasan', 'salin ringkasan');
      await d.advance(2000, 'label salin kembali');
      await d.click('Ulangi Tes', 'ulangi tes');
    },
  },
  {
    name: 'katalog: filter kategori, tab riwayat kosong, dan mulai skrining dari riwayat kosong',
    play: async (d) => {
      await d.flushMount();
      await d.clickStarting('Keluhan Ringan (', 'filter keluhan ringan');
      await d.clickStarting('Penyakit Prioritas (', 'filter penyakit prioritas');
      await d.clickStarting('Semua (', 'filter semua');
      await d.click('Riwayat & Tren Risiko', 'tab riwayat kosong');
      await d.click('Penyakit Kronis', 'filter riwayat kronis');
      await d.click('Keluhan Ringan', 'filter riwayat ringan');
      await d.click('Mulai Skrining Mandiri', 'mulai skrining dari riwayat kosong');
      await d.click('Riwayat & Tren Risiko', 'tab riwayat lagi');
      await d.click('Katalog Modul', 'kembali ke katalog');
    },
  },
  {
    name: 'satu modul sampai hasil risiko rendah, lalu ulangi, katalog, dan riwayat',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await d.option('Tidak demam', 'jawab demam');
      await d.click('Batuk', 'pilih gejala batuk');
      await d.clickStarting('Lanjut (1', 'lanjut gejala');
      await d.clickLabel('Tambah hari', 'tambah hari');
      await d.clickLabel('Kurangi hari', 'kurangi hari');
      await d.clickLabel('Tambah hari');
      await d.clickStarting('Simpan & Lanjut', 'hasil risiko rendah');
      await d.click('Cetak Resume', 'cetak resume');
      await d.click('Ulangi Skrining', 'ulangi skrining');
      await d.click('←Pertanyaan Sebelumnya', 'tombol kembali nonaktif tidak bereaksi');
      await d.click('← Kembali', 'riwayat jawaban kosong: keluar ke katalog');
    },
  },
  {
    name: 'hasil risiko tinggi: handoff alat, konfirmasi konteks, lanjut dan keluar sesi',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await answerAll(d, 'Demam tinggi', ['Hasil lab lama'], 2);
      await d.clickStarting('Konsultasikan Hasil Ini ke Dokter AI', 'buka konfirmasi konteks');
      await d.click('Tetap di Sini', 'batal');
      await d.clickStarting('Konsultasikan Hasil Ini ke Dokter AI');
      await d.click('Lanjutkan dalam Konteks Ini', 'lanjutkan konteks');
      await d.clickStarting('Buka Kamera DermaScan', 'konfirmasi derma');
      await d.click('Keluar Sesi Tanpa Simpan ke SOAP', 'mulai segar derma');
      await d.clickStarting('Buka LabScan', 'konfirmasi lab');
      await d.click('Lanjutkan dalam Konteks Ini', 'lanjutkan lab');
      await d.clickStarting('Buka WoundScan', 'konfirmasi wound');
      await d.click('Tetap di Sini', 'batal wound');
      await d.click('Lihat Semua Riwayat', 'buka riwayat dari hasil');
    },
  },
  {
    name: 'red flag opsi tunggal dan ganda, hasil darurat, handshake berhasil, salin ID, dan timer salin',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await d.option('Sesak napas berat', 'opsi red flag tunggal');
      await d.click('Lanjutkan Skrining', 'tutup dialog red flag');
      await d.click('Nyeri dada', 'pilih red flag ganda');
      await d.click('Lanjutkan Skrining', 'tutup dialog red flag ganda');
      await d.click('✓Nyeri dada', 'batalkan pilihan tanpa dialog');
      await d.click('Nyeri dada', 'pilih lagi memunculkan dialog');
      await d.click('Lanjutkan Skrining', 'tutup dialog lagi');
      await d.clickStarting('Lanjut (1', 'lanjut gejala');
      await d.clickStarting('Simpan & Lanjut', 'hasil darurat');
      await d.click('Siapkan PIN Handshake untuk Dokter IGD', 'handshake darurat berhasil');
      await d.click('Salin ID', 'salin ID sesi');
      await d.advance(2000, 'label salin kembali');
      await d.clickLink('Tanya Dokter AI', 'tautan Dokter AI');
    },
  },
  {
    name: 'handshake gagal (Error dan non-Error) lalu berhasil',
    setup: () => {
      state.failures.createHandshakeSession = [new Error('Sesi ditolak server'), 'gagal mentah'];
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await answerAll(d, 'Demam ringan', ['Batuk'], 1);
      await d.click('Serahkan ke Dokter (Doctor Handshake)', 'handshake gagal Error');
      await d.click('Serahkan ke Dokter (Doctor Handshake)', 'handshake gagal non-Error');
      await d.click('Serahkan ke Dokter (Doctor Handshake)', 'handshake berhasil');
      await d.click('Salin ID', 'salin ID');
    },
  },
  {
    name: 'kembali, tidak tahu, lewati, dan draf dilanjutkan',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await d.option('Demam ringan', 'jawab demam');
      await d.click('Saya Tidak Tahu', 'tidak tahu ditolak');
      await d.clickStarting('Lewati Pertanyaan', 'lewati ditolak');
      await d.click('←Pertanyaan Sebelumnya', 'kembali ke demam');
      await d.option('Demam ringan', 'jawab demam lagi');
      await d.click('← Kembali', 'kembali lewat header');
      await d.option('Demam ringan', 'jawab ketiga kali');
      await d.click('Batuk', 'pilih batuk');
      await d.clickStarting('Lanjut (1', 'lanjut gejala');
      await d.click('←Pertanyaan Sebelumnya', 'kembali ke gejala');
      await d.click('←Pertanyaan Sebelumnya', 'kembali ke demam');
      await d.click('← Kembali', 'riwayat kosong: keluar ke katalog');
    },
  },
  {
    name: 'draf tersimpan dilanjutkan saat modul dimulai ulang',
    setup: () => {
      window.sessionStorage.setItem('healty_screening_draft_v1:common_cold', JSON.stringify({ answers: { q_fever: 'mild' }, history: ['q_fever'] }));
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai dengan draf');
      await d.click('Batuk', 'pilih batuk');
      await d.clickStarting('Lanjut (1', 'lanjut gejala');
      await d.clickStarting('Simpan & Lanjut', 'selesai dari draf');
      await d.click('Ulangi Skrining', 'ulangi menghapus draf');
    },
  },
  {
    name: 'konflik journey aktif: lanjutkan sebelumnya atau mulai skrining baru',
    setup: () => {
      seedConflictJourney('diabetes', 'Risiko Diabetes');
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'konflik terdeteksi');
      await d.clickLink('Lanjutkan Sebelumnya', 'tautan lanjutkan sebelumnya');
      await d.click('Mulai Skrining Baru', 'mulai skrining baru');
      await d.option('Tidak demam', 'jawab demam');
    },
  },
  {
    name: 'record= ditemukan: hasil dibuka kembali dan journey dibuat',
    props: { initialRecordId: 'rec-b' },
    setup: () => {
      state.records = RECORDS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickStarting('Konsultasikan Hasil Ini ke Dokter AI', 'buka konfirmasi');
      await d.click('Lanjutkan dalam Konteks Ini', 'lanjutkan konteks');
      await d.click('Lihat Semua Riwayat', 'buka riwayat');
    },
  },
  {
    name: 'record= ditemukan untuk modul di luar katalog: modul dibentuk dari rekaman',
    props: { initialRecordId: 'rec-x' },
    setup: () => {
      state.records = [recordOf({ id: 'rec-x', moduleId: 'tbc', moduleTitle: '', title: 'Risiko TBC', riskLevel: 'medium' })];
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('← Beranda Skrining', 'kembali ke katalog');
    },
  },
  {
    name: 'record= ditemukan dan journey aktif sudah memuat rekaman yang sama',
    props: { initialRecordId: 'rec-b' },
    setup: () => {
      state.records = RECORDS;
      const journey = createJourneyFromScreening({
        recordId: 'rec-b',
        moduleId: 'diabetes',
        moduleTitle: 'Risiko Diabetes',
        riskLevel: 'high',
        score: 12,
        summaryHighlight: 'Ringkasan',
        handoffTriggers: ['lab'],
        knownDurationDays: undefined,
        knownPainScale: undefined,
        redFlags: [],
        triggeredRules: [],
        answeredFacts: [],
      });
      writeActiveJourney(journey);
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickStarting('Buka LabScan', 'handoff lab memakai id journey yang ada');
      await d.click('Lanjutkan dalam Konteks Ini', 'lanjutkan konteks');
    },
  },
  {
    name: 'record= tidak ditemukan: kartu pemulihan dan dua tombolnya',
    props: { initialRecordId: 'rec-hilang' },
    play: async (d) => {
      await d.flushMount();
      await d.click('Lihat Semua Riwayat', 'ke riwayat');
    },
  },
  {
    name: 'record= tidak ditemukan namun journey aktif punya snapshot',
    props: { initialRecordId: 'rec-hilang' },
    setup: () => {
      seedConflictJourney('diabetes', 'Risiko Diabetes');
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('← Beranda Skrining', 'kembali ke katalog');
      await d.click('Riwayat & Tren Risiko', 'tab riwayat');
    },
  },
  {
    name: 'record= tidak ditemukan lalu pilih modul lain',
    props: { initialRecordId: 'rec-hilang' },
    play: async (d) => {
      await d.flushMount();
      await d.click('Pilih Modul Lain', 'kembali ke katalog');
    },
  },
  {
    // Bug lama (tidak diperbaiki): `startModule` bergantung pada `questionLabels`; tiap pertanyaan baru mengganti
    // labelnya sehingga efek pemuatan modul berjalan ulang dan memulai modul lagi, tanpa henti, selama layar
    // terpasang. Dengan jeda repositori 50 ms siklus itu terlihat sebagai getModules/getNextQuestion berulang.
    name: 'initialModuleId langsung memulai wawancara; efek pemuatan berulang tiap label pertanyaan berubah',
    props: { initialModuleId: 'diabetes' },
    setup: () => {
      state.latencyMs = 50;
    },
    play: async (d) => {
      await d.flushMount();
      await d.advance(120, 'modul dan pertanyaan pertama dimuat');
      await d.advance(120, 'siklus pemuatan kedua');
      await d.advance(240, 'siklus berlanjut');
    },
    // Sesudah unmount siklus berhenti: tidak ada panggilan baru.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(1000);
    },
  },
  {
    name: 'initialModuleId tidak dikenal tetap di katalog',
    props: { initialModuleId: 'tidak-ada' },
    play: async (d) => {
      await d.flushMount();
    },
  },
  {
    name: 'modul gagal dimuat (Error)',
    setup: () => {
      state.failures.getModules = [new Error('Server skrining mati')];
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Riwayat & Tren Risiko', 'buka riwayat');
    },
  },
  {
    name: 'modul gagal dimuat dengan galat non-Error',
    setup: () => {
      state.failures.getModules = ['gagal mentah'];
    },
    play: async (d) => {
      await d.flushMount();
    },
  },
  {
    name: 'modul tanpa pertanyaan aktif: kartu pemulihan tanpa galat, lalu galat memulai dan coba muat ulang',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await d.option('Demam ringan', 'jawab demam');
      await d.emit('modul kehilangan pertanyaan aktif', () => {
        state.noQuestions = true;
      });
      await d.click('←Pertanyaan Sebelumnya', 'kembali: pertanyaan tidak ada');
      await d.click('← Kembali ke Katalog Modul', 'kembali ke katalog');
      await d.emit('pertanyaan kembali ada tetapi server gagal', () => {
        state.noQuestions = false;
        state.failures.getNextQuestion = [new Error('Pertanyaan gagal dimuat')];
      });
      await d.clickLabel('Mulai Risiko Diabetes', 'mulai gagal Error');
      await d.click('Pilih Modul Lain', 'pilih modul lain dari kartu galat');
      await d.emit('galat non-Error saat memulai', () => {
        state.failures.getNextQuestion = ['mentah'];
      });
      await d.clickLabel('Mulai Risiko Diabetes', 'mulai gagal non-Error');
      await d.click('Coba Muat Ulang', 'muat ulang berhasil');
    },
  },
  {
    name: 'galat saat menjawab dan kembali tidak mengubah tampilan wawancara',
    setup: () => {
      state.failures.getNextQuestion = [new Error('Pertanyaan gagal dimuat')];
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai gagal');
      await d.click('Coba Muat Ulang', 'muat ulang berhasil');
      await d.emit('galat non-Error saat menjawab', () => {
        state.failures.getNextQuestion = ['mentah'];
      });
      await d.option('Demam ringan', 'jawab gagal');
      await d.emit('galat Error saat kembali', () => {
        state.failures.getNextQuestion = [new Error('Gagal kembali')];
      });
      await d.click('←Pertanyaan Sebelumnya', 'kembali gagal Error');
      await d.option('Demam ringan', 'jawab berhasil');
      await d.emit('galat non-Error saat kembali', () => {
        state.failures.getNextQuestion = ['mentah'];
      });
      await d.click('←Pertanyaan Sebelumnya', 'kembali gagal non-Error');
      await d.click('← Kembali', 'riwayat kosong: keluar ke katalog');
    },
  },
  {
    name: 'pertanyaan tanpa opsi memakai masukan angka',
    setup: () => {
      state.freeTextQuestion = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai');
      await d.clickLabel('Tambah hari', 'tambah');
      await d.clickStarting('Simpan & Lanjut', 'simpan angka');
    },
  },
  {
    name: 'riwayat berisi: filter, detail, Escape, hapus berhasil, dibatalkan, gagal, dan tidak terhapus',
    setup: () => {
      state.records = RECORDS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Riwayat & Tren Risiko', 'tab riwayat berisi');
      await d.click('Lihat Rincian Jawaban', 'buka detail');
      await d.emit('tekan Escape', () => fireEvent.keyDown(window, { key: 'Escape' }));
      await d.click('Penyakit Kronis', 'filter kronis');
      await d.select('#filter-module-select', 'common_cold', 'filter modul tanpa hasil kronis');
      await d.click('Keluhan Ringan', 'filter ringan');
      await d.select('#filter-module-select', 'all', 'semua modul');
      await d.clickStarting('Semua (', 'semua kategori');
      await d.emit('konfirmasi hapus dibatalkan', () => {
        state.confirm = false;
      });
      await d.click('Hapus', 'hapus dibatalkan');
      await d.emit('konfirmasi hapus disetujui', () => {
        state.confirm = true;
      });
      await d.click('Hapus', 'hapus berhasil');
      await d.emit('hapus tidak berhasil di server', () => {
        state.deleteResult = false;
      });
      await d.click('Hapus', 'hapus tidak berhasil');
      await d.emit('hapus melempar galat', () => {
        state.failures.deleteRecord = [new Error('Hapus ditolak'), 'x'];
      });
      await d.click('Hapus', 'hapus galat Error');
      await d.click('Hapus', 'hapus galat non-Error');
    },
  },
  {
    name: 'ganti filter riwayat cepat: respons lama yang datang terlambat diabaikan',
    setup: () => {
      state.records = RECORDS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Riwayat & Tren Risiko', 'tab riwayat');
      let release: () => void = () => undefined;
      await d.emit('tahan respons filter kronis', () => {
        state.queue.getHistory = [
          new Promise<void>((resolve) => {
            release = resolve;
          }),
          null,
        ];
      });
      await d.click('Penyakit Kronis', 'filter kronis (respons ditahan)');
      await d.click('Keluhan Ringan', 'filter ringan (respons langsung)');
      await d.emit('respons kronis lama datang terlambat', () => release());
    },
  },
  {
    name: 'riwayat gagal dimuat lalu muat ulang',
    setup: () => {
      state.records = RECORDS;
      state.failures.getHistory = [new Error('Riwayat gagal'), 'mentah'];
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Riwayat & Tren Risiko', 'tab riwayat gagal');
      await d.click('Coba Muat Ulang', 'coba lagi gagal non-Error');
      await d.click('Coba Muat Ulang', 'coba lagi berhasil');
    },
  },
  {
    name: 'tanpa prop repository: instance repositori dibuat sekali per layar',
    withoutRepository: true,
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await d.option('Tidak demam', 'jawab demam');
      await d.click('← Kembali', 'keluar ke katalog');
    },
  },
  {
    name: 'unmount saat modul dimuat dengan record=: getRecordDetail tidak boleh dipanggil',
    props: { initialRecordId: 'rec-a' },
    setup: () => {
      state.records = RECORDS;
      holdGate('getModules');
    },
    play: async (d) => {
      await d.flushMount();
    },
    afterUnmount: async () => {
      for (const release of gateReleases) release();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'unmount saat getRecordDetail tertunda: tidak ada jurnal ditulis sesudahnya',
    props: { initialRecordId: 'rec-a' },
    setup: () => {
      state.records = RECORDS;
      holdGate('getRecordDetail');
    },
    play: async (d) => {
      await d.flushMount();
    },
    afterUnmount: async () => {
      for (const release of gateReleases) release();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'handshake berhasil lalu ulangi skrining: kartu handshake direset',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await answerAll(d, 'Demam ringan', ['Batuk'], 1);
      await d.click('Serahkan ke Dokter (Doctor Handshake)', 'handshake berhasil');
      await d.click('Ulangi Skrining', 'ulangi skrining');
      await d.flushMount();
      await answerAll(d, 'Demam ringan', ['Batuk'], 1, 'hasil kedua tanpa kartu handshake lama');
    },
  },
  {
    name: 'unmount saat riwayat dimuat lalu dituntaskan',
    setup: () => {
      state.records = RECORDS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.emit('tahan riwayat', () => holdGate('getHistory'));
      await d.click('Riwayat & Tren Risiko', 'tab riwayat menunggu');
    },
    afterUnmount: async () => {
      for (const release of gateReleases) release();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
  {
    name: 'unmount sesudah salin ID: timer 2 detik tersisa',
    play: async (d) => {
      await d.flushMount();
      await d.clickLabel('Mulai Pilek dan Batuk', 'mulai wawancara');
      await answerAll(d, 'Sesak napas berat', ['Batuk'], 1);
      await d.click('Siapkan PIN Handshake untuk Dokter IGD', 'handshake darurat');
      await d.click('Salin ID', 'salin ID');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(5000);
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

export async function runScenario(components: ScreeningComponents, scenario: Scenario): Promise<ScenarioOutput> {
  calls.length = 0;
  state = freshState();
  gateReleases.length = 0;
  repoFake.reset();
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
    const { Screen } = components;
    const build = (): ReactElement =>
      scenario.element
        ? scenario.element(components)
        : scenario.withoutRepository
          ? <Screen {...scenario.props} />
          : <Screen {...scenario.props} repository={repository} />;
    const ssr = renderToString(build());
    rec = renderWithSteps(build());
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
