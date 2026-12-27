import type { SoapOverviewItem } from '@/domain/entities/soap';

type Style = { box: string; chip: string; label: string };
const INFO: Style = { box: 'border-sky-200 bg-sky-50/60', chip: 'bg-sky-600 text-white', label: 'Informasi' };
const LEVEL: Record<string, Style> = {
  segera: { box: 'border-rose-300 bg-rose-50/70', chip: 'bg-rose-600 text-white', label: 'Segera ditangani' },
  perhatian: { box: 'border-amber-300 bg-amber-50/70', chip: 'bg-amber-500 text-white', label: 'Perlu perhatian' },
  normal: { box: 'border-emerald-200 bg-emerald-50/60', chip: 'bg-emerald-600 text-white', label: 'Normal' },
  info: INFO,
};

/** Ringkasan jelas semua pemeriksaan di catatan: yang paling penting di atas, bahasa sehari-hari. */
export function SoapOverviewCard({ items }: { items: SoapOverviewItem[] }) {
  if (items.length === 0) return null;
  return (
    <div aria-label="Ringkasan pemeriksaan" className="mb-4 space-y-2.5">
      <h3 className="text-sm font-extrabold text-navy-900">Ringkasan pemeriksaan</h3>
      {items.map((item, i) => {
        const style = LEVEL[item.level] ?? INFO;
        return (
          <div key={i} className={`rounded-2xl border p-3.5 sm:p-4 ${style.box}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style.chip}`}>{style.label}</span>
              <h4 className="text-sm font-bold text-navy-900">{item.title}</h4>
            </div>
            <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-text-body">{item.text}</p>
          </div>
        );
      })}
    </div>
  );
}
