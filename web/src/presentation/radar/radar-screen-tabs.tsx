'use client';

import type { BpomMedicine, FacilityType, RadarFacility } from '@/domain/entities/radar';
import { RadarCategoryChips } from './radar-category-chips';
import { RadarLocationBanner } from './radar-location-banner';
import { EmergencyFacilityBanner } from './emergency-facility-banner';
import { FacilityCard } from './facility-card';
import { MedicineSearchBar, type DrugClassFilter } from './medicine-search-bar';
import { MedicineCard } from './medicine-card';
import { UiGlyph } from '../components/ui-glyph';
import { FacilityMapView } from './facility-map-view';

export function RadarToast({ reminderToast }: { reminderToast: string | null }) {
  return (
    <>
      {reminderToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1E293B] text-white text-xs sm:text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-top duration-200"
        >
          {reminderToast}
        </div>
      )}
    </>
  );
}

export function RadarFacilityTab({ activeTab, isGpsActive, coords, locationName, isLocating, isSearchingGeocode, geocodeError, handleDetectCurrentLocation, handleSearchManualLocation, selectedCategory, handleCategoryChange, selectedRadiusKm, handleRadiusChange, onlyOpen24h, handleOpen24hToggle, onlyEmergency, handleEmergencyToggle, isLoadingFacilities, facilitiesError, emergencyFacility, facilities, handleBroadenRadius }: { activeTab: number; isGpsActive: boolean; coords: { latitude: number; longitude: number; }; locationName: string | null; isLocating: boolean; isSearchingGeocode: boolean; geocodeError: string | null; handleDetectCurrentLocation: () => void; handleSearchManualLocation: (query: string) => Promise<void>; selectedCategory: FacilityType; handleCategoryChange: (cat: FacilityType) => void; selectedRadiusKm: number; handleRadiusChange: (radius: number) => void; onlyOpen24h: boolean; handleOpen24hToggle: (val: boolean) => void; onlyEmergency: boolean; handleEmergencyToggle: (val: boolean) => void; isLoadingFacilities: boolean; facilitiesError: string | null; emergencyFacility: RadarFacility | null | undefined; facilities: RadarFacility[]; handleBroadenRadius: () => void }) {
  return (
    <>
      {activeTab === 0 && (
        <div className="radar-content">
          {/* Location Banner */}
          <RadarLocationBanner
            className="radar-location"
            isGpsActive={isGpsActive}
            latitude={coords.latitude}
            longitude={coords.longitude}
            locationName={locationName}
            isLocating={isLocating}
            isSearchingGeocode={isSearchingGeocode}
            geocodeError={geocodeError}
            onDetectCurrentLocation={handleDetectCurrentLocation}
            onSearchManualLocation={handleSearchManualLocation}
          />

          {/* Category Chips & Filter Controls */}
          <RadarCategoryChips
            className="radar-filters-panel"
            selectedCategory={selectedCategory}
            onSelectCategory={handleCategoryChange}
            selectedRadiusKm={selectedRadiusKm}
            onSelectRadiusKm={handleRadiusChange}
            onlyOpen24h={onlyOpen24h}
            onToggleOpen24h={handleOpen24hToggle}
            onlyEmergency={onlyEmergency}
            onToggleEmergency={handleEmergencyToggle}
            disabled={isLoadingFacilities}
          />

          {/* Loading Skeleton */}
          {isLoadingFacilities && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-24 h-5 rounded-full bg-slate-200" />
                    <div className="w-16 h-5 rounded-full bg-slate-200" />
                  </div>
                  <div className="w-2/3 h-6 rounded-md bg-slate-200" />
                  <div className="w-full h-4 rounded-md bg-slate-200" />
                </div>
              ))}
            </div>
          )}

          {/* Error Banner */}
          {facilitiesError && !isLoadingFacilities && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-red-800 text-xs sm:text-sm">
              <p className="font-bold">Gagal memuat fasilitas kesehatan:</p>
              <p className="mt-0.5">{facilitiesError}</p>
            </div>
          )}

          {/* Emergency Facility Banner */}
          {!isLoadingFacilities && emergencyFacility && (
            <EmergencyFacilityBanner facility={emergencyFacility} />
          )}

          {!isLoadingFacilities && <FacilityMapView latitude={coords.latitude} longitude={coords.longitude} facilities={facilities} />}

          {/* Facilities List */}
          {!isLoadingFacilities && facilities.length > 0 && (
            <div className="radar-results-list">
              <div className="radar-results-list__heading flex items-center justify-between text-xs text-text-muted px-1">
                <span className="font-bold uppercase tracking-wider">
                  {`Ditemukan ${facilities.length} Fasilitas Kesehatan`}
                </span>
                <span>{`Radius ${selectedRadiusKm} km`}</span>
              </div>

              {facilities.map((facility) => (
                <FacilityCard key={facility.id} facility={facility} />
              ))}
            </div>
          )}

          {/* Empty State */}
          {!isLoadingFacilities && !facilitiesError && facilities.length === 0 && (
            <div className="radar-empty text-center py-12 px-4 rounded-2xl border border-dashed border-slate-300 bg-white/60">
              <UiGlyph name="health" size={30} className="mx-auto text-sky-700" />
              <h3 className="text-base font-bold text-navy-900 mt-2">
                Tidak ada faskes ditemukan dalam radius ini
              </h3>
              <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
                {`Belum ada fasilitas kesehatan terdaftar pada radius ${selectedRadiusKm} km dari koordinat Anda. Coba perluas radius pencarian.`}
              </p>
              {selectedRadiusKm < 50 && (
                <button
                  type="button"
                  onClick={handleBroadenRadius}
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition-all cursor-pointer"
                >
                  Perluas Radius Pencarian
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function RadarMedicineTab({ activeTab, medicineQuery, handleMedicineQueryChange, selectedDrugClass, handleDrugClassChange, isSearchingMedicines, medicinesError, medicinesResult, handleScheduleMedicineReminder, recommendedMedicines }: { activeTab: number; medicineQuery: string; handleMedicineQueryChange: (q: string) => void; selectedDrugClass: DrugClassFilter; handleDrugClassChange: (cls: DrugClassFilter) => void; isSearchingMedicines: boolean; medicinesError: string | null; medicinesResult: { query: string; totalFound: number; items: BpomMedicine[]; } | null; handleScheduleMedicineReminder: (med: BpomMedicine) => void; recommendedMedicines: BpomMedicine[] }) {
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

          {/* Loading Skeleton */}
          {isSearchingMedicines && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-28 h-5 rounded-full bg-slate-200" />
                    <div className="w-20 h-5 rounded-full bg-slate-200" />
                  </div>
                  <div className="w-1/2 h-6 rounded-md bg-slate-200" />
                  <div className="w-full h-12 rounded-xl bg-slate-100" />
                </div>
              ))}
            </div>
          )}

          {/* Error Banner */}
          {medicinesError && !isSearchingMedicines && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-red-800 text-xs sm:text-sm">
              <p className="font-bold">Gagal mencari obat resmi BPOM:</p>
              <p className="mt-0.5">{medicinesError}</p>
            </div>
          )}

          {/* Search Results List */}
          {!isSearchingMedicines && medicinesResult && medicinesResult.items.length > 0 && (
            <div className="radar-results-list radar-results-list--medicines">
              <div className="radar-results-list__heading flex items-center justify-between text-xs text-text-muted px-1">
                <span className="font-bold uppercase tracking-wider">
                  {medicinesResult.query
                    ? `Ditemukan ${medicinesResult.totalFound} Obat`
                    : `Menampilkan ${medicinesResult.totalFound} Obat Katalog BPOM`}
                </span>
                <span>
                  {medicinesResult.query
                    ? `Kata Kunci: "${medicinesResult.query}"`
                    : 'Katalog Lengkap Terverifikasi'}
                </span>
              </div>

              {medicinesResult.items.map((medicine, idx) => (
                <MedicineCard
                  key={medicine.id ?? `${medicine.genericName}-${idx}`}
                  medicine={medicine}
                  onScheduleReminder={handleScheduleMedicineReminder}
                />
              ))}
            </div>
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
                      onScheduleReminder={handleScheduleMedicineReminder}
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
