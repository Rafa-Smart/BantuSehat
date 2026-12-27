'use client';

import React from 'react';
import type { ScreeningRecord, ScreeningRiskLevel } from '@/domain/entities/screening';

export interface ScreeningHistoryCardProps {
  record: ScreeningRecord;
  onViewDetail: (record: ScreeningRecord) => void;
  onDelete: (recordId: string) => void;
  isDeleting?: boolean;
}

function getRiskBadgeStyle(level: ScreeningRiskLevel): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  switch (level) {
    case 'emergency':
      return {
        bg: 'bg-rose-100',
        text: 'text-rose-700',
        border: 'border-rose-300',
        label: 'Gawat Darurat',
      };
    case 'high':
      return {
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        label: 'Risiko Tinggi',
      };
    case 'medium':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        label: 'Risiko Sedang',
      };
    case 'low':
    default:
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        border: 'border-emerald-200',
        label: 'Risiko Rendah',
      };
  }
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return isoString;
  }
}

export function ScreeningHistoryCard({
  record,
  onViewDetail,
  onDelete,
  isDeleting = false,
}: ScreeningHistoryCardProps) {
  const risk = getRiskBadgeStyle(record.riskLevel);
  const isChronic = record.category === 'chronic';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 sm:p-6 flex flex-col justify-between transition-colors hover:border-sky-300">
      <div>
        {/* Header: Title & Badges */}
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                  isChronic
                    ? 'bg-purple-50 border-purple-200 text-purple-700'
                    : 'bg-sky-50 border-sky-200 text-sky-700'
                }`}
              >
                {isChronic ? 'Penyakit Kronis' : 'Keluhan Ringan'}
              </span>
              <span className="text-sm text-text-muted">
                {formatDate(record.createdAt)}
              </span>
            </div>
            <h4 className="text-lg font-bold text-navy-800">
              {record.moduleTitle || record.moduleId.replace('_', ' ').toUpperCase()}
            </h4>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold border ${risk.bg} ${risk.text} ${risk.border}`}
            >
              {risk.label}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-sm font-bold bg-slate-100 text-navy-800 border border-slate-200">
              Skor: {record.score}
            </span>
          </div>
        </div>

        {/* Summary text */}
        <p className="text-base text-text-body line-clamp-3 mb-3 leading-relaxed">
          {record.summary || 'Pemeriksaan skrining mandiri telah selesai dievaluasi.'}
        </p>

        {/* Red flags indicator if present */}
        {record.redFlags && record.redFlags.length > 0 && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2">
            <span className="text-rose-400 text-sm font-bold">⚠️</span>
            <div className="text-sm text-rose-800 leading-snug">
              <span className="font-semibold">Tanda Bahaya: </span>
              {record.redFlags.join(', ')}
            </div>
          </div>
        )}
      </div>

      {/* Footer: Actions */}
      <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2 mt-2">
        <button
          type="button"
          onClick={() => onViewDetail(record)}
          className="min-h-11 text-sm font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1.5 transition-colors"
        >
          <span>Lihat Rincian Jawaban</span>
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => onDelete(record.id)}
          disabled={isDeleting}
          className="min-h-11 px-2 text-sm font-semibold text-slate-500 hover:text-rose-600 disabled:opacity-50 transition-colors"
          title="Hapus Rekam Riwayat Ini (UU PDP)"
        >
          {isDeleting ? 'Menghapus...' : 'Hapus'}
        </button>
      </div>
    </div>
  );
}
