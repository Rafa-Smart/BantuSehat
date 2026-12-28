import type { BpomMedicine } from '@/domain/entities/radar';
import { MedicineCard } from './medicine-card';

const GENERAL_INFO_NOTICE =
  'Daftar ini informasi umum nama dan fungsi obat, bukan produk terverifikasi BPOM dan bukan pengganti resep dokter. Cari nama obat untuk melihat produk dengan nomor izin edar resmi.';

function groupByInitial(items: BpomMedicine[]): [string, BpomMedicine[]][] {
  const groups = new Map<string, BpomMedicine[]>();
  for (const item of items) {
    const initial = item.genericName.trim().charAt(0).toUpperCase() || '#';
    groups.set(initial, [...(groups.get(initial) ?? []), item]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'id'));
}

function cardKey(medicine: BpomMedicine, index: number): string {
  return medicine.id != null ? String(medicine.id) : `${medicine.genericName}-${index}`;
}

/** Daftar obat: katalog awal dikelompokkan per huruf; hasil pencarian tampil sebagai satu daftar. */
export function MedicineCatalogList({ query, totalFound, items }: { query: string; totalFound: number; items: BpomMedicine[] }) {
  const isCatalog = query.trim() === '';

  return (
    <div className="radar-results-list radar-results-list--medicines">
      <div className="radar-results-list__heading flex flex-wrap items-center justify-between gap-1 px-1 text-xs text-text-muted">
        <span className="font-bold">{isCatalog ? `${totalFound} obat umum, urut abjad` : `Ditemukan ${totalFound} obat`}</span>
        {!isCatalog && <span>{`Kata kunci: "${query}"`}</span>}
      </div>

      {isCatalog && <p className="radar-medicine-notice">{GENERAL_INFO_NOTICE}</p>}

      {isCatalog
        ? groupByInitial(items).map(([initial, group]) => (
            <section key={initial} aria-label={`Obat berawalan ${initial}`} className="radar-letter-group">
              <h3 className="radar-letter-group__initial">{initial}</h3>
              <div className="radar-letter-group__items">
                {group.map((medicine, idx) => <MedicineCard key={cardKey(medicine, idx)} medicine={medicine} />)}
              </div>
            </section>
          ))
        : items.map((medicine, idx) => <MedicineCard key={cardKey(medicine, idx)} medicine={medicine} />)}
    </div>
  );
}
