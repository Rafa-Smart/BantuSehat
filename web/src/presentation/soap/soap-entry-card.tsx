'use client';

import { AlertTriangleIcon, DocumentIcon } from '@/presentation/components/icons';
import { formatSoapDateIndonesian, type SoapEntry } from '@/domain/entities/soap';
import { soapSourceLabel } from '@/domain/soap/soap-timeline';

function EntryRangkuman({ entry }: { entry: SoapEntry }) {
  if (!entry.plainSummary) return null;
  return (
    <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs leading-relaxed text-slate-800">
      <p className="mb-1 font-bold text-navy-800">Ringkasan</p>
      <p className="whitespace-pre-line">{entry.plainSummary}</p>
    </div>
  );
}

function EntryBasis({ entry }: { entry: SoapEntry }) {
  if (!entry.basis || entry.basis.length === 0) return null;
  return (
    <details className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
      <summary className="cursor-pointer font-semibold text-navy-800">
        Dari mana isi catatan ini ({entry.basis.length} sumber)
      </summary>
      <ul className="mt-2 space-y-3">
        {entry.basis.map((b, bIdx) => (
          <li key={`${b.label}-${bIdx}`}>
            <p className="font-semibold text-navy-800">{b.label}: {b.title}</p>
            <p>{b.reason}</p>
            <ul className="mt-1 list-disc pl-4">
              {b.taken.map((line, lIdx) => (<li key={lIdx}>{line}</li>))}
            </ul>
            {b.affects.length > 0 && (
              <p className="mt-1 text-slate-600">Dipakai untuk: {b.affects.join('; ')}.</p>
            )}
            {b.limits.length > 0 && (
              <p className="mt-1 text-amber-800">Keterbatasan: {b.limits.join(' ')}</p>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Satu entri klinis bertanggal: rangkuman, dasar penyusunan, lalu narasi S/O/A/P. */
export function SoapEntryCard({ entry, index }: { entry: SoapEntry; index: number }) {
  const idx = index;
  const sourceNames = [...new Set(entry.sources.map((source) => soapSourceLabel(source.source_type)))];
  return (
    <article
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-navy-900">
          <DocumentIcon size={16} className="text-sky-600" />
          <span>
            Catatan ke-{idx + 1} • {formatSoapDateIndonesian(entry.createdAt)}
          </span>
          {sourceNames.length > 0 && (
            <span className="text-[11px] font-semibold text-slate-600">Dari: {sourceNames.join(', ')}</span>
          )}
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            entry.aiStatus === 'fallback'
              ? 'bg-amber-100 text-amber-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {entry.aiStatus === 'fallback' ? 'Ringkasan sederhana' : 'Disusun AI'}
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

      <EntryRangkuman entry={entry} />
    <EntryBasis entry={entry} />

    <div className="grid gap-3 sm:grid-cols-2 text-xs leading-relaxed text-slate-700">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="font-bold text-navy-800 mb-1">Keluhan Anda (S)</p>
          <p className="whitespace-pre-line">{entry.subjectiveNarrative}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="font-bold text-navy-800 mb-1">Hasil pemeriksaan (O)</p>
          <p className="whitespace-pre-line">{entry.objectiveNarrative}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="font-bold text-navy-800 mb-1">Kesimpulan (A)</p>
          <p className="whitespace-pre-line">{entry.assessmentNarrative}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="font-bold text-navy-800 mb-1">Rencana (P)</p>
          <p className="whitespace-pre-line">{entry.planNarrative}</p>
        </div>
      </div>

      {entry.completenessWarnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangleIcon size={14} className="text-amber-600" />
            Data yang masih kurang:
          </div>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            {entry.completenessWarnings.slice(0, 4).map((w, wIdx) => (
              <li key={wIdx}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
