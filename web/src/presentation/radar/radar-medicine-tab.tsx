'use client';

import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { BpomMedicine } from '@/domain/entities/radar';
import { UiGlyph } from '../components/ui-glyph';
import { MedicineCard } from './medicine-card';
import { MedicineCatalogList } from './medicine-catalog-list';
import { MedicineSearchBar, type DrugClassFilter } from './medicine-search-bar';

export function RadarMedicineTab({ activeTab, medicineQuery, handleMedicineQueryChange, selectedDrugClass, handleDrugClassChange, isSearchingMedicines, medicinesError, medicinesResult, recommendedMedicines }: { activeTab: number; medicineQuery: string; handleMedicineQueryChange: (q: string) => void; selectedDrugClass: DrugClassFilter; handleDrugClassChange: (cls: DrugClassFilter) => void; isSearchingMedicines: boolean; medicinesError: string | null; medicinesResult: { query: string; totalFound: number; items: BpomMedicine[]; } | null; recommendedMedicines: BpomMedicine[] }) {
  return (
    <>
      {activeTab === 1 && (
        <div className="radar-content">
          {/* Medicine Search Bar */}
          <MedicineSearchBar
            className="radar-medicine-search"
            query={medicineQuery}
            onQueryChange={handleMedicineQueryChange}
            selectedClass={selectedDrugClass}
            onSelectClass={handleDrugClassChange}
            isSearching={isSearchingMedicines}
          />

          {isSearchingMedicines && <LoadingSkeleton variant="cards" label="Memuat katalog obat" />}

          {/* Error Banner */}
          {medicinesError && !isSearchingMedicines && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-red-800 text-xs sm:text-sm">
              <p className="font-bold">Gagal mencari obat resmi BPOM:</p>
              <p className="mt-0.5">{medicinesError}</p>
            </div>
          )}

          {!isSearchingMedicines && medicinesResult && medicinesResult.items.length > 0 && (
            <MedicineCatalogList query={medicinesResult.query} totalFound={medicinesResult.totalFound} items={medicinesResult.items} />
          )}

          {/* Empty Search Result */}
          {!isSearchingMedicines &&
            medicinesResult &&
            medicinesResult.items.length === 0 &&
            medicineQuery.trim().length > 0 && (
              <div className="radar-empty text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 bg-white/60">
                <UiGlyph name="medicine" size={30} className="mx-auto text-sky-700" />
                <h3 className="text-base font-bold text-navy-900 mt-2">
                  Obat tidak ditemukan
                </h3>
                <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
                  {`Tidak ada obat terdaftar BPOM yang cocok dengan kata kunci "${medicineQuery}". Periksa ejaan atau cari nama generik bahan aktifnya.`}
                </p>
              </div>
            )}

          {/* Initial State when no query entered yet */}
          {!isSearchingMedicines && !medicinesResult && medicineQuery.trim().length === 0 && (
            <div>
              {recommendedMedicines.length > 0 ? (
                <div className="radar-results-list radar-results-list--medicines">
                  <div className="flex items-center gap-2 px-1 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Obat &amp; Suplemen Terverifikasi dari Faskes Sekitar
                    </span>
                  </div>
                  {recommendedMedicines.map((med, idx) => (
                    <MedicineCard
                      key={med.id ?? `${med.genericName}-${idx}`}
                      medicine={med}
                    />
                  ))}
                </div>
              ) : (
                <div className="radar-empty text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 bg-white/60">
                  <UiGlyph name="search" size={30} className="mx-auto text-sky-700" />
                  <h3 className="text-base font-bold text-navy-900 mt-2">
                    Pencarian Katalog Obat Resmi BPOM
                  </h3>
                  <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
                    Ketik nama obat, merk dagang, atau indikasi pada kolom pencarian di atas untuk memeriksa legalitas Nomor Izin Edar (NIE), golongan obat, dan dosis acuan resmi.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
