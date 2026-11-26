'use client';

import React from 'react';
import type { ScreeningRecord, ScreeningRiskLevel } from '@/domain/entities/screening';
import { FrostedGlassCard } from '../../components/frosted-glass-card';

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
        bg: 'bg-rose-500/15',
        text: 'text-rose-400',
        border: 'border-rose-500/30',
        label: 'Gawat Darurat',
      };
    case 'high':
      return {
        bg: 'bg-rose-500/10',
        text: 'text-rose-400',
        border: 'border-rose-500/20',
        label: 'Risiko Tinggi',
      };
    case 'medium':
      return {
        bg: 'bg-amber-500/10',
        text: 'text-amber-400',
        border: 'border-amber-500/20',
        label: 'Risiko Sedang',
      };
    case 'low':
    default:
      return {
        bg: 'bg-emerald-500/10',
        text: 'text-emerald-400',
        border: 'border-emerald-500/20',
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
    <FrostedGlassCard className="p-5 flex flex-col justify-between transition-all duration-200 hover:border-slate-700/80">
      <div>
        {/* Header: Title & Badges */}
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`text-[11px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full border ${
                  isChronic
                    ? 'bg-purple-500/10 border-purple-500/20 text-purple-300'
                    : 'bg-sky-500/10 border-sky-500/20 text-sky-300'
                }`}
              >
                {isChronic ? 'Penyakit Kronis' : 'Keluhan Ringan'}
              </span>
              <span className="text-xs text-slate-400">
                {formatDate(record.createdAt)}
              </span>
            </div>
            <h4 className="text-base font-medium text-slate-100">
              {record.moduleTitle || record.moduleId.replace('_', ' ').toUpperCase()}
            </h4>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${risk.bg} ${risk.text} ${risk.border}`}
            >
              {risk.label}
            </span>
            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-mono bg-slate-800 text-slate-300 border border-slate-700">
              Skor: {record.score}
            </span>
          </div>
        </div>

        {/* Summary text */}
        <p className="text-sm text-slate-300 line-clamp-2 mb-3 leading-relaxed">
          {record.summary || 'Pemeriksaan skrining mandiri telah selesai dievaluasi.'}
        </p>

        {/* Red flags indicator if present */}
        {record.redFlags && record.redFlags.length > 0 && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-rose-950/30 border border-rose-900/40 flex items-start gap-2">
            <span className="text-rose-400 text-sm font-bold">⚠️</span>
            <div className="text-xs text-rose-300 leading-tight">
              <span className="font-semibold">Tanda Bahaya: </span>
              {record.redFlags.join(', ')}
            </div>
          </div>
        )}
      </div>

      {/* Footer: Actions */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 mt-2">
        <button
          type="button"
          onClick={() => onViewDetail(record)}
          className="text-xs font-medium text-sky-400 hover:text-sky-300 flex items-center gap-1.5 transition-colors"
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
          className="text-xs text-slate-500 hover:text-rose-400 disabled:opacity-50 transition-colors p-1"
          title="Hapus Rekam Riwayat Ini (UU PDP)"
        >
          {isDeleting ? 'Menghapus...' : 'Hapus'}
        </button>
      </div>
    </FrostedGlassCard>
  );
}
