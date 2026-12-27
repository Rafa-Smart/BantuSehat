import type { PatientScanSummary, PatientSummaryLevel } from '@/domain/scanner/patient-summary';

const LEVEL_STYLE: Record<PatientSummaryLevel, { box: string; chip: string; label: string }> = {
  tenang: { box: 'border-emerald-300 bg-emerald-50/70', chip: 'bg-emerald-600 text-white', label: 'Cenderung aman' },
  perhatian: { box: 'border-amber-300 bg-amber-50/70', chip: 'bg-amber-500 text-white', label: 'Perlu perhatian' },
  segera: { box: 'border-rose-400 bg-rose-50/80', chip: 'bg-rose-600 text-white', label: 'Segera diperiksa' },
};

function ListBlock({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="text-sm font-bold text-navy-900">{title}</h4>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((text, idx) => (
          <li key={idx} className="flex items-start gap-2 text-sm sm:text-base leading-relaxed text-text-body">
            <span aria-hidden="true" className={`mt-2 size-1.5 shrink-0 rounded-full ${tone}`} />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Hasil scan dalam bahasa awam: kesimpulan, arti, langkah, dan tanda bahaya, tanpa istilah teknis. */
export function PatientSummaryCard({ summary }: { summary: PatientScanSummary }) {
  const style = LEVEL_STYLE[summary.level];
  return (
    <section aria-label="Penjelasan hasil untuk Anda" className={`space-y-4 rounded-3xl border-2 p-5 sm:p-6 ${style.box}`}>
      <div className="space-y-2">
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${style.chip}`}>{style.label}</span>
        <h3 className="font-heading text-lg sm:text-xl font-extrabold leading-snug text-navy-900">{summary.headline}</h3>
        <p className="text-sm sm:text-base leading-relaxed text-text-body">{summary.summary}</p>
      </div>
      {summary.points.length > 0 && (
        <div className="space-y-2.5">
          {summary.points.map((point, idx) => (
            <div key={idx} className="rounded-2xl bg-white/80 p-3.5 sm:p-4">
              {point.title && <h4 className="text-sm font-bold text-navy-900">{point.title}</h4>}
              <p className="mt-0.5 text-sm sm:text-base leading-relaxed text-text-body">{point.text}</p>
            </div>
          ))}
        </div>
      )}
      <ListBlock title="Yang sebaiknya Anda lakukan" items={summary.actions} tone="bg-navy-800" />
      <ListBlock title="Segera ke dokter bila muncul" items={summary.warningSigns} tone="bg-rose-500" />
      <p className="text-xs leading-relaxed text-text-muted">
        {summary.source === 'ai' ? 'Dijelaskan oleh AI dari hasil pemeriksaan foto/dokumen Anda. ' : ''}
        Ini bukan diagnosis; dokter yang memastikan.
      </p>
    </section>
  );
}
