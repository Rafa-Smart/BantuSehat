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
  title: 'Suite Pemantauan Kognitif (8 Tugas Non-Diagnostik)',
  protocolSummary:
    'Mencakup PVT Reaksi (2 latihan + 10 trial, ISI 1,5–4,5 dtk), Memori Tertunda 5 kata (5 set acak + ' +
    '3 pengalih hitung + ingatan bebas & rekognisi), TMT-A 15 titik & TMT-B 16 titik pada kanvas 2D spasial, ' +
    'Stroop 24 trial seimbang (Netral/Kongruen/Inkongruen), tugas rentang digit maju/mundur, ' +
    'SDMT 9-simbol 90 detik, serta Digital Clock Drawing (kinematika + Rubrik Shulman 5-poin).',
  metricNotes:
    'Mengukur median & IQR waktu reaksi, rasio TMT-B/A, Stroop Interference Cost, ' +
    'panjang maksimum Digit Span Maju/Mundur, laju SDMT per 30 detik, serta sirkularitas & jeda menggambar jam.',
  citations: [
    'Dinges DF, Powell JW (1985). Psychomotor Vigilance Task (PVT).',
    'Reitan RM (1958). Trail Making Test A & B. | Golden CJ (1978). Stroop Color-Word Test.',
    'Wechsler D (2008). WAIS-IV Digit Span. | Smith A (1982). SDMT 90s. | Shulman KI (2000). CDT.',
  ],
  limitations:
    'Bukan instrumen Mini-Cog, MMSE, atau MoCA dan bukan alat diagnosis gangguan kognitif atau demensia.',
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
