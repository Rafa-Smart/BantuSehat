'use client';

import React from 'react';
import { AlertTriangleIcon, DocumentIcon } from '@/presentation/components/icons';
import {
  formatSoapDateIndonesian,
  type SoapRecord,
} from '@/domain/entities/soap';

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
              <article
                key={entry.entryId || idx}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-navy-900">
                    <DocumentIcon size={16} className="text-sky-600" />
                    <span>
                      Entri #{idx + 1} • {formatSoapDateIndonesian(entry.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      entry.aiStatus === 'fallback'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {entry.aiStatus === 'fallback' ? 'Cadangan' : 'Narasi AI'}
                  </span>
                </div>

                {entry.sources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {entry.sources.map((src, sIdx) => (
                      <span
                        key={`${src.source_type}-${src.source_id}-${sIdx}`}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        {src.title}
                        {src.captured_at
                          ? ` (${formatSoapDateIndonesian(src.captured_at)})`
                          : ''}
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 text-xs leading-relaxed text-slate-700">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-bold text-navy-800 mb-1">[S] Subjective</p>
                    <p className="whitespace-pre-line">{entry.subjectiveNarrative}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-bold text-navy-800 mb-1">[O] Objective</p>
                    <p className="whitespace-pre-line">{entry.objectiveNarrative}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-bold text-navy-800 mb-1">[A] Assessment</p>
                    <p className="whitespace-pre-line">{entry.assessmentNarrative}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-bold text-navy-800 mb-1">[P] Plan</p>
                    <p className="whitespace-pre-line">{entry.planNarrative}</p>
                  </div>
                </div>

                {entry.completenessWarnings.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangleIcon size={14} className="text-amber-600" />
                      Keterbatasan Data pada Entri Ini:
                    </div>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {entry.completenessWarnings.slice(0, 4).map((w, wIdx) => (
                        <li key={wIdx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
