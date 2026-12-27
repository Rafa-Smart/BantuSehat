import { STROOP_COLORS } from '@/domain/services/cognitive-screening';
import { replaySections } from './replay-sheet';
import { ANSWER_COLUMNS, OBSERVATION_COLUMNS, answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

const LAPSE_MS = 500;

/** Tes reaksi: waktu tiap percobaan, plus berapa kali menekan sebelum lampu hijau. */
export function buildReactionAnswerSheet(samplesMs: readonly number[], falseStarts: number): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Waktu reaksi per percobaan',
      columns: ANSWER_COLUMNS,
      rows: samplesMs.map((ms, i) => [`Percobaan ${i + 1}`, 'Lampu hijau muncul', `${Math.round(ms)} ms`, ms >= LAPSE_MS ? 'Lambat (≥500 ms)' : 'Normal']),
    },
    { title: 'Kontrol', columns: OBSERVATION_COLUMNS, rows: [['Menekan sebelum lampu hijau', `${falseStarts} kali`]] },
    ...replaySections(samplesMs.map((ms) => ({ stim: 'Lampu hijau muncul', resp: 'Menekan', rtMs: ms, ok: ms < LAPSE_MS }))),
  ]);
}

export interface RecallInput {
  readonly targets: readonly string[];
  readonly freeText: string;
  readonly picked: readonly string[];
  readonly mathCorrect: number;
  readonly mathTotal: number;
}

/** Ingat 5 kata: tiap kata target, apakah disebut bebas, apakah dipilih saat dikenali; plus pilihan keliru. */
export function buildRecallAnswerSheet(input: RecallInput): AnswerSheet {
  const free = new Set(input.freeText.toLowerCase().split(/[\s,;.\n]+/).filter(Boolean));
  const wrongPicks = input.picked.filter((w) => !input.targets.includes(w));
  return buildAnswerSheet([
    {
      title: 'Kata yang harus diingat',
      columns: ANSWER_COLUMNS,
      rows: input.targets.map((word, i) => [
        `Kata ${i + 1}`,
        word,
        `${free.has(word.toLowerCase()) ? 'Disebut bebas' : 'Tidak disebut'} · ${input.picked.includes(word) ? 'dipilih saat dikenali' : 'tidak dipilih'}`,
        verdict(free.has(word.toLowerCase()) || input.picked.includes(word)),
      ]),
    },
    {
      title: 'Jawaban lain',
      columns: OBSERVATION_COLUMNS,
      rows: [
        ['Yang diketik pasien', answerText(input.freeText.trim(), 'Tidak mengetik apa pun')],
        ['Kata keliru yang dipilih (bukan target)', wrongPicks.length > 0 ? wrongPicks.join(', ') : 'Tidak ada'],
        ['Hitung selingan benar', `${input.mathCorrect} dari ${input.mathTotal}`],
      ],
    },
    ...replaySections([
      ...input.targets.map((word) => ({ stim: `Ingat kata: ${word}` })),
      { stim: 'Tulis kata yang diingat', resp: answerText(input.freeText.trim(), 'Tidak mengetik apa pun') },
      { stim: 'Pilih kata yang tadi dilihat', resp: input.picked.length > 0 ? input.picked.join(', ') : 'Tidak memilih' },
      { stim: 'Hitung selingan', resp: `${input.mathCorrect} dari ${input.mathTotal} benar` },
    ]),
  ]);
}

export interface StroopLogEntry {
  readonly condition: string;
  readonly word: string;
  readonly inkLabel: string;
  readonly chosenLabel: string;
  readonly rtMs: number;
}

const CONDITION_LABEL: Record<string, string> = { neutral: 'netral', congruent: 'sejalan', incongruent: 'bertentangan' };

/** Stroop: tiap kata, warna tintanya, warna yang dipilih pasien, waktu reaksi. */
export function buildStroopAnswerSheet(log: readonly StroopLogEntry[], images: readonly string[] = []): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Jawaban per butir',
      columns: ['Butir', 'Gambar yang dilihat', 'Kata → warna tinta', 'Jawaban pasien', 'Hasil'],
      rows: log.map((e, i) => [
        `Butir ${i + 1} · ${CONDITION_LABEL[e.condition] ?? e.condition}`,
        images[i] ?? '',
        `${e.word} → tinta ${e.inkLabel}`,
        `${e.chosenLabel} (${Math.round(e.rtMs)} ms)`,
        verdict(e.chosenLabel === e.inkLabel),
      ]),
    },
    ...replaySections(log.map((e) => ({ stim: e.word, ink: STROOP_COLORS.find((c) => c.label === e.inkLabel)?.css, resp: e.chosenLabel, rtMs: e.rtMs, ok: e.chosenLabel === e.inkLabel }))),
  ]);
}

export interface DigitAttempt {
  readonly backward: boolean;
  readonly length: number;
  readonly expected: string;
  readonly input: string;
  readonly correct: boolean;
}

/** Ingat angka: tiap urutan yang diperdengarkan, kunci jawaban, ketikan pasien. */
export function buildDigitSpanAnswerSheet(attempts: readonly DigitAttempt[]): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Jawaban per urutan',
      columns: ['Butir', 'Jawaban yang benar', 'Jawaban pasien', 'Hasil'],
      rows: attempts.map((a, i) => [`Urutan ${i + 1} · ${a.backward ? 'mundur' : 'maju'}, ${a.length} angka`, a.expected, answerText(a.input.trim(), 'Kosong'), verdict(a.correct)]),
    },
    ...replaySections(attempts.map((a) => ({ stim: `${a.backward ? 'Ucapkan mundur' : 'Ucapkan maju'}: ${a.expected.split('').join(' ')}`, resp: answerText(a.input.trim(), 'Kosong'), ok: a.correct }))),
  ]);
}

export interface TrailTap {
  readonly expected: string;
  readonly tapped: string;
  readonly sinceLastMs: number;
}

/** Sambung titik: tiap ketukan (titik yang seharusnya, titik yang diketuk, jeda sejak ketukan sebelumnya). */
export function buildTrailAnswerSheet(taps: readonly TrailTap[]): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Ketukan berurutan',
      columns: ['Butir', 'Titik yang seharusnya', 'Titik yang diketuk', 'Hasil'],
      rows: taps.map((t, i) => [`Ketukan ${i + 1} (+${Math.round(t.sinceLastMs)} ms)`, t.expected, t.tapped, verdict(t.expected === t.tapped)]),
    },
    ...replaySections(taps.map((t) => ({ stim: `Ketuk titik ${t.expected}`, resp: `Mengetuk ${t.tapped}`, rtMs: t.sinceLastMs, ok: t.expected === t.tapped }))),
  ]);
}

/** Simbol-angka: jumlah benar per 30 detik dan ketepatan keseluruhan. */
export interface SdmtAttempt {
  readonly symbol: string;
  readonly expected: number;
  readonly pressed: number;
  readonly sinceLastMs: number;
}

export function buildSdmtAnswerSheet(segments: readonly number[], correct: number, attempts: number, log: readonly SdmtAttempt[] = []): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Jawaban benar per 30 detik',
      columns: OBSERVATION_COLUMNS,
      rows: [
        ...segments.map((n, i) => [`Detik ${i * 30}–${(i + 1) * 30}`, `${n} benar`]),
        ['Total', `${correct} benar dari ${attempts} percobaan`],
      ],
    },
    ...replaySections(log.map((a) => ({ stim: `Simbol ${a.symbol} (kunci: ${a.expected})`, resp: `Menekan ${a.pressed}`, rtMs: a.sinceLastMs, ok: a.pressed === a.expected }))),
  ]);
}
