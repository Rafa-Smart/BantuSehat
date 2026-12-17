import Image from 'next/image';
import type { SkinScanHistoryItem, WoundScanHistoryItem } from '@/domain/entities/scanner';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';

type Props = {
  kind: 'skin' | 'wound';
  items: SkinScanHistoryItem[] | WoundScanHistoryItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
};

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function formatDate(value: string | null): string {
  if (!value) return 'Waktu tidak tersedia';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Waktu tidak tersedia'
    : dateTimeFormatter.format(date);
}

export function ScannerHistoryPanel({ kind, items, loading, error, onRefresh }: Props) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white/90 p-4 sm:p-5 shadow-sm" aria-label="Riwayat foto pemindaian">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-extrabold text-navy-900">Riwayat foto {kind === 'skin' ? 'kulit' : 'luka'}</h2>
          <p className="text-xs text-text-muted">Foto tersimpan privat dan tautannya hanya berlaku sementara.</p>
        </div>
        <button type="button" onClick={onRefresh} disabled={loading} className="min-h-11 px-3 rounded-xl border border-slate-200 text-xs font-bold text-navy-800 disabled:opacity-50">
          {loading ? <><BusySkeleton /> Memuat…</> : 'Muat ulang'}
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      {loading && items.length === 0 && <LoadingSkeleton variant="cards" label="Memuat riwayat pemindaian" />}
      {!loading && !error && items.length === 0 && (
        <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-text-muted">Belum ada riwayat pemindaian.</p>
      )}
      {items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((item) => {
            const skin = kind === 'skin' ? item as SkinScanHistoryItem : null;
            const wound = kind === 'wound' ? item as WoundScanHistoryItem : null;
            const title = skin?.predictedClass ?? wound?.woundType ?? 'Hasil scan';
            const badge = skin ? `Risiko ${skin.riskLevel}` : `Triase ${wound?.emergencyLevel ?? 'belum dinilai'}`;
            const imageUrl = item.imageUrl;
            return (
              <article key={item.recordId} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="relative aspect-[4/3] bg-slate-100">
                  {imageUrl ? (
                    <Image src={imageUrl} alt={`Foto riwayat ${title}`} fill unoptimized className="object-cover" loading="lazy" />
                  ) : (
                    <div className="grid h-full place-items-center text-xs text-slate-500">Foto lama tidak tersedia</div>
                  )}
                </div>
                <div className="p-3 space-y-1.5">
                  <p className="font-bold text-sm text-navy-900 line-clamp-2">{title}</p>
                  <span className="inline-flex rounded-full bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800">{badge}</span>
                  {wound?.infectionSigns && <p className="text-xs font-semibold text-amber-700">Ada indikasi visual yang perlu dinilai untuk infeksi</p>}
                  <p className="text-[11px] text-text-muted">{formatDate(item.createdAt)}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
