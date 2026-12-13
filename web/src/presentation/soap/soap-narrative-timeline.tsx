'use client';

import React from 'react';
import { DocumentIcon } from '@/presentation/components/icons';
import {
  formatSoapDateIndonesian,
  type SoapRecord,
} from '@/domain/entities/soap';

import { SoapEntryCard } from './soap-entry-card';

interface SoapNarrativeTimelineProps {
  record: SoapRecord;
}

export function SoapNarrativeTimeline({ record }: SoapNarrativeTimelineProps) {
  const entries = record.entries ?? [];
  const unifiedSummary = record.unifiedSummary?.trim() ?? '';
  const regularMeds =
    record.regularMedications ?? record.subjective.regularMedications ?? [];

  if (!unifiedSummary && entries.length === 0 && regularMeds.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {regularMeds.length > 0 && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-900">
            <DocumentIcon size={16} className="text-indigo-600" />
            <span>Obat Rutin Tercatat di Profil</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {regularMeds.map((med, i) => (
              <span
                key={`${med}-${i}`}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-900"
              >
                {med}
              </span>
            ))}
          </div>
        </section>
      )}

      {unifiedSummary && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <DocumentIcon size={16} className="text-sky-600" />
              <span>Ringkasan Klinis Terpadu (Versi {record.version ?? 1})</span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                record.aiStatus === 'fallback'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-sky-100 text-sky-800'
              }`}
            >
              {record.aiStatus === 'fallback'
                ? 'Mode Cadangan Deterministik'
                : 'Ringkasan AI • Perlu Konfirmasi Dokter'}
            </span>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">
            {unifiedSummary}
          </p>
        </section>
      )}

      {entries.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-900">
              Linimasa Entri Klinis ({entries.length} entri)
            </h3>
          </div>

          <div className="space-y-3">
            {entries.map((entry, idx) => (
              <SoapEntryCard key={entry.entryId || idx} entry={entry} index={idx} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
