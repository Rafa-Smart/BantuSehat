'use client';

import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { RadarCategoryChips } from './radar-category-chips';
import { RadarLocationBanner } from './radar-location-banner';
import { EmergencyFacilityBanner } from './emergency-facility-banner';
import { FacilityCard } from './facility-card';
import { UiGlyph } from '../components/ui-glyph';
import { FacilityMapView } from './facility-map-view';
import { RadarNameSearch } from './radar-name-search';

type RadarState = ReturnType<typeof import('./use-radar-screen').useRadarScreen>;
type FacilityTabProps = Pick<RadarState,
  'activeTab' | 'coords' | 'isGpsActive' | 'accuracyMeters' | 'locationName' | 'isLocating'
  | 'isSearchingGeocode' | 'geocodeError' | 'handleDetectCurrentLocation' | 'handleSearchManualLocation'
  | 'selectedCategory' | 'handleCategoryChange' | 'selectedRadiusKm' | 'handleRadiusChange'
  | 'onlyOpen24h' | 'handleOpen24hToggle' | 'onlyEmergency' | 'handleEmergencyToggle'
  | 'isLoadingFacilities' | 'expandedRadiusKm' | 'facilitiesError' | 'emergencyFacility' | 'facilities'
  | 'handleBroadenRadius' | 'dataWarnings' | 'handleRetryFacilities' | 'nameQuery' | 'handleNameQueryChange'
>;

export function RadarFacilityTab({
  activeTab, coords, isGpsActive, accuracyMeters, locationName, isLocating,
  isSearchingGeocode, geocodeError, handleDetectCurrentLocation, handleSearchManualLocation,
  selectedCategory, handleCategoryChange, selectedRadiusKm, handleRadiusChange,
  onlyOpen24h, handleOpen24hToggle, onlyEmergency, handleEmergencyToggle,
  isLoadingFacilities, expandedRadiusKm, facilitiesError, emergencyFacility, facilities,
  handleBroadenRadius, dataWarnings, handleRetryFacilities, nameQuery, handleNameQueryChange,
}: FacilityTabProps) {
  return (
    <>
      {activeTab === 0 && (
        <div className="radar-content">
          {/* Location Banner */}
          <RadarLocationBanner
            className="radar-location"
            isGpsActive={isGpsActive}
            latitude={coords?.latitude}
            longitude={coords?.longitude}
            locationName={locationName}
            accuracyMeters={accuracyMeters}
            isLocating={isLocating}
            isSearchingGeocode={isSearchingGeocode}
            geocodeError={geocodeError}
            onDetectCurrentLocation={handleDetectCurrentLocation}
            onSearchManualLocation={handleSearchManualLocation}
          />

          <RadarNameSearch value={nameQuery} onChange={handleNameQueryChange} disabled={!coords} />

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
            disabled={!coords}
          />

          {(isLocating || isSearchingGeocode || isLoadingFacilities) && <LoadingSkeleton variant="cards" label="Mencari fasilitas kesehatan" />}

          {/* Error Banner */}
          {facilitiesError && !isLoadingFacilities && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-red-800 text-xs sm:text-sm">
              <p className="font-bold">Gagal memuat fasilitas kesehatan:</p>
              <p className="mt-0.5">{facilitiesError}</p>
              <button type="button" className="mt-2 min-h-10 font-semibold underline" onClick={handleRetryFacilities}>Coba lagi</button>
            </div>
          )}

          {dataWarnings.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
              {dataWarnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          )}

          {/* Emergency Facility Banner */}
          {!isLoadingFacilities && emergencyFacility && (
            <EmergencyFacilityBanner facility={emergencyFacility} />
          )}

          {coords && <FacilityMapView {...coords} radiusKm={expandedRadiusKm ?? selectedRadiusKm} facilities={facilities} />}

          {/* Facilities List */}
          {!isLoadingFacilities && facilities.length > 0 && (
            <div className="radar-results-list">
              <div className="radar-results-list__heading flex items-center justify-between text-xs text-text-muted px-1">
                <span className="font-bold uppercase tracking-wider">
                  {`Ditemukan ${facilities.length} Fasilitas Kesehatan`}
                </span>
                <span>{`Radius ${expandedRadiusKm ?? selectedRadiusKm} km`}</span>
              </div>

              {expandedRadiusKm !== null && (
                <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-950">
                  {`Tidak ada fasilitas dalam ${selectedRadiusKm} km, jadi pencarian diperluas ke ${expandedRadiusKm} km. Yang terdekat tampil paling atas.`}
                </p>
              )}

              {facilities.map((facility) => (
                <FacilityCard key={facility.id} facility={facility} />
              ))}
            </div>
          )}

          {/* Empty State */}
          {coords && !isLocating && !isSearchingGeocode && !isLoadingFacilities && !facilitiesError && facilities.length === 0 && (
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
