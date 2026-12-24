import type { IndicativeStatus, ReliabilityGrade } from './screening-flow-types';

export const STATUS_STYLE: Record<
  IndicativeStatus,
  { badge: string; box: string; text: string }
> = {
  normal: {
    badge: 'Tidak ada tanda pada tes ini',
    box: 'border-emerald-200 bg-emerald-50/90',
    text: 'text-emerald-800',
  },
  monitor: {
    badge: 'Ulangi atau pantau hasil',
    box: 'border-amber-200 bg-amber-50/90',
    text: 'text-amber-800',
  },
  consult: {
    badge: 'Sebaiknya periksa langsung',
    box: 'border-rose-200 bg-rose-50/90',
    text: 'text-rose-800',
  },
};

export const RELIABILITY_STYLE: Record<
  ReliabilityGrade,
  { label: string; badge: string }
> = {
  high: {
    label: 'Jawaban Anda konsisten',
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  medium: {
    label: 'Jawaban Anda kurang konsisten',
    badge: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  low: {
    label: 'Jawaban Anda tidak konsisten',
    badge: 'border-rose-300 bg-rose-50 text-rose-800',
  },
};
