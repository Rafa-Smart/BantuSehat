import type { SoapExamEntry } from '@/domain/entities/soap';
import { SoapAnswerSheet } from './soap-answer-sheet';

const INFO_STATUS = { label: 'Informasi', cls: 'bg-sky-50 text-sky-800 border-sky-200' };
const STATUS: Record<string, { label: string; cls: string }> = {
  normal: { label: 'Normal', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  perhatian: { label: 'Perlu perhatian', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  segera: { label: 'Segera ditangani', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
  info: { label: 'Informasi', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
};

/** Kartu satu pemeriksaan. [expandSheet]: rincian jawaban langsung terbuka (tampilan dokter). */
export function SoapExamCard({ entry, expandSheet = false }: { entry: SoapExamEntry; expandSheet?: boolean }) {
  const status = STATUS[entry.status ?? 'info'] ?? INFO_STATUS;
  return (
    <article aria-label={entry.title} className="rounded-xl border border-sky-100 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-navy-900">{entry.title}</h3>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>{status.label}</span>
      </div>
      <ul className="mt-2 space-y-1 text-xs text-text-body sm:text-sm">
        {entry.lines.map((line, i) => <li key={i}>{line}</li>)}
      </ul>
      {entry.metrics.length > 0 && (
        <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-2">
          {entry.metrics.map((m, i) => (
            <div key={i} className="flex justify-between gap-2"><dt className="text-text-muted">{m.label}</dt><dd className="font-semibold text-navy-900">{m.value}</dd></div>
          ))}
        </dl>
      )}
      {entry.answerSheet && <SoapAnswerSheet sections={entry.answerSheet} defaultOpen={expandSheet} />}
    </article>
  );
}
