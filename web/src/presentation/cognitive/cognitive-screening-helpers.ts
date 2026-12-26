import type { ReactNode } from 'react';
import type {
  IndicativeStatus,
  MethodologyReference,
  ReliabilityGrade,
  ScreeningMetricTile,
} from '@/presentation/components/screening-flow-shell';

export type CognitiveTaskType =
  | 'reaction'
  | 'recall'
  | 'trail'
  | 'tmt_b'
  | 'stroop'
  | 'digit_span'
  | 'sdmt'
  | 'clock_drawing';

export const COGNITIVE_TASK_IDS: readonly CognitiveTaskType[] = ['reaction', 'recall', 'trail', 'tmt_b', 'stroop', 'digit_span', 'sdmt', 'clock_drawing'];

export interface CognitiveResultView {
  title: string;
  status: IndicativeStatus;
  reliability: ReliabilityGrade;
  reliabilityNote: string;
  metrics: ScreeningMetricTile[];
  chart?: ReactNode;
  interpretation: string;
  shareableSummary: string;
}

export const COGNITIVE_METHODOLOGY: MethodologyReference = {
  title: 'Tes Daya Ingat & Berpikir (8 Tes, Bukan Diagnosis)',
  protocolSummary:
    'Berisi tes kecepatan reaksi/PVT (2 latihan + 10 percobaan, jeda acak 1,5–4,5 detik), ingat 5 kata (5 set acak + ' +
    '3 soal hitung pengalih + mengingat sendiri & mengenali kembali), sambung titik A (15 titik) & B (16 titik), ' +
    'warna & kata/Stroop (24 percobaan: netral, cocok, berbeda), ingat angka maju/mundur, ' +
    'cocokkan 9 simbol/SDMT dalam 90 detik, serta menggambar jam (gerakan goresan + nilai Shulman 5 poin).',
  metricNotes:
    'Mencatat waktu reaksi tengah (median) & sebarannya (IQR), rasio sambung titik B/A, selisih waktu Stroop, ' +
    'jumlah angka terpanjang yang diingat maju/mundur, kecepatan cocokkan simbol per 30 detik, serta kebulatan & jeda saat menggambar jam.',
  citations: [
    'Dinges DF, Powell JW (1985). Psychomotor Vigilance Task (PVT).',
    'Reitan RM (1958). Trail Making Test A & B. | Golden CJ (1978). Stroop Color-Word Test.',
    'Wechsler D (2008). WAIS-IV Digit Span. | Smith A (1982). SDMT 90s. | Shulman KI (2000). CDT.',
  ],
  limitations:
    'Bukan tes Mini-Cog, MMSE, atau MoCA dan bukan alat diagnosis gangguan daya ingat atau pikun (demensia).',
};

export function nowMs(): number {
  return Date.now();
}

export function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

export function randomSeed(): number {
  return Date.now() % 100000;
}

export function shuffleStrings(items: readonly string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = arr[i];
    const b = arr[j];
    if (a !== undefined && b !== undefined) {
      arr[i] = b;
      arr[j] = a;
    }
  }
  return arr;
}
