import { useContext } from 'react';
import type { SoapExamEntry } from '@/domain/entities/soap';
import { PatientSummaryCard } from '@/presentation/scanner/patient-summary-card';
import { SoapAnswerSheet } from './soap-answer-sheet';
import { SoapReadOnlyContext } from './soap-section-frame';

const INFO_STATUS = { label: 'Informasi', cls: 'bg-sky-50 text-sky-800 border-sky-200' };
const STATUS: Record<string, { label: string; cls: string }> = {
  normal: { label: 'Normal', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  perhatian: { label: 'Perlu perhatian', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  segera: { label: 'Segera ditangani', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
  info: { label: 'Informasi', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
};

const LEVEL_CLS: Record<string, string> = {
  normal: 'bg-emerald-50 text-emerald-800', perhatian: 'bg-amber-50 text-amber-800', segera: 'bg-rose-50 text-rose-800',
};

function LabRowsTable({ rows }: { rows: NonNullable<SoapExamEntry['labRows']> }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-sky-100">
      <table className="w-full min-w-[30rem] text-left text-xs sm:text-sm">
        <thead className="bg-sky-50 text-navy-900">
          <tr><th className="p-2">Pemeriksaan</th><th className="p-2">Hasil</th><th className="p-2">Batas normal</th><th className="p-2">Keterangan</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-sky-100">
              <td className="p-2 font-semibold text-navy-900">{r.name}</td>
              <td className="p-2">{r.value ? `${r.value} ${r.unit}`.trim() : '-'}</td>
              <td className="p-2 text-text-muted">{r.ref ? `${r.ref} ${r.unit}`.trim() : 'Tidak tercantum'}</td>
              <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${LEVEL_CLS[r.level] ?? 'bg-slate-100 text-slate-700'}`}>{r.statusLabel}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Kartu satu pemeriksaan. [expandSheet]: rincian jawaban langsung terbuka (tampilan dokter). */
export function SoapExamCard({ entry, expandSheet = false }: { entry: SoapExamEntry; expandSheet?: boolean }) {
  const status = STATUS[entry.status ?? 'info'] ?? INFO_STATUS;
  const doctorView = useContext(SoapReadOnlyContext);
  return (
    <article aria-label={entry.title} className="rounded-xl border border-sky-100 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-navy-900">{entry.title}</h3>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>{status.label}</span>
      </div>
      {entry.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- tautan sementara bertanda tangan dari penyimpanan privat
        <img src={entry.imageUrl} alt={`Foto ${entry.title}`} loading="lazy" className="mt-3 max-h-80 w-full rounded-xl border border-sky-100 bg-slate-50 object-contain" />
      )}
      {entry.labRows && <LabRowsTable rows={entry.labRows} />}
      {entry.plain && <div className="mt-3"><PatientSummaryCard summary={entry.plain} /></div>}
      <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs" open={!entry.plain || doctorView}>
        <summary className="cursor-pointer text-xs font-bold text-navy-900">Data pemeriksaan (untuk dokter)</summary>
        <ul className="mt-2 space-y-1 text-xs text-text-body sm:text-sm">
          {entry.lines.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
        {entry.metrics.length > 0 && (
          <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 rounded-lg bg-white p-3 text-xs sm:grid-cols-2">
            {entry.metrics.map((m, i) => (
              <div key={i} className="flex justify-between gap-2"><dt className="text-text-muted">{m.label}</dt><dd className="font-semibold text-navy-900">{m.value}</dd></div>
            ))}
          </dl>
        )}
      </details>
      {entry.answerSheet && <SoapAnswerSheet sections={entry.answerSheet} defaultOpen={expandSheet || doctorView} />}
    </article>
  );
}
