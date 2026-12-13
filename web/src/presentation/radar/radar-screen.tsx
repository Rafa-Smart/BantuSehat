'use client';

import { RadarHeader } from './radar-header';
import { RadarSegmentedControl } from './radar-segmented-control';

import './radar-screen.css';
import { useRadarScreen } from './use-radar-screen';
import { RadarFacilityTab, RadarMedicineTab, RadarToast } from './radar-screen-tabs';

export type { RadarScreenProps } from './use-radar-screen';

import type { RadarScreenProps } from './use-radar-screen';

export function RadarScreen({ repository, initialTab = 0, initialCoords, onScheduleReminder, className = '' }: RadarScreenProps) {
  const { activeTab, setActiveTab, reminderToast, coords, isGpsActive, locationName, isLocating, isSearchingGeocode, geocodeError, selectedCategory, selectedRadiusKm, onlyOpen24h, onlyEmergency, isLoadingFacilities, facilitiesResult, facilitiesError, medicineQuery, selectedDrugClass, isSearchingMedicines, medicinesResult, medicinesError, handleCategoryChange, handleRadiusChange, handleOpen24hToggle, handleEmergencyToggle, handleDetectCurrentLocation, handleSearchManualLocation, handleBroadenRadius, handleMedicineQueryChange, handleDrugClassChange, handleScheduleMedicineReminder, facilities, emergencyFacility, recommendedMedicines } = useRadarScreen({ repository, initialTab, initialCoords, onScheduleReminder });
  return (
    <div className={`radar-page ${className}`}>
      {/* Toast Feedback */}
      <RadarToast reminderToast={reminderToast} />

      {/* Header */}
      <RadarHeader />

      {/* Segmented Tab Control */}
      <div className="radar-mode-panel">
        <div className="radar-mode-panel__heading">
          <div>
            <span className="radar-section-label">JELAJAHI RADAR</span>
            <h2>Yang ingin Anda cari</h2>
          </div>
          <p>Lihat layanan kesehatan di sekitar lokasi atau periksa informasi obat.</p>
        </div>
        <RadarSegmentedControl
          selectedIndex={activeTab}
          onChanged={setActiveTab}
          facilitiesCount={facilitiesResult ? facilities.length : undefined}
          medicinesCount={medicinesResult ? medicinesResult.items.length : undefined}
        />
      </div>

      {/* TAB 0: RADAR FASKES */}
      <RadarFacilityTab activeTab={activeTab} isGpsActive={isGpsActive} coords={coords} locationName={locationName} isLocating={isLocating} isSearchingGeocode={isSearchingGeocode} geocodeError={geocodeError} handleDetectCurrentLocation={handleDetectCurrentLocation} handleSearchManualLocation={handleSearchManualLocation} selectedCategory={selectedCategory} handleCategoryChange={handleCategoryChange} selectedRadiusKm={selectedRadiusKm} handleRadiusChange={handleRadiusChange} onlyOpen24h={onlyOpen24h} handleOpen24hToggle={handleOpen24hToggle} onlyEmergency={onlyEmergency} handleEmergencyToggle={handleEmergencyToggle} isLoadingFacilities={isLoadingFacilities} facilitiesError={facilitiesError} emergencyFacility={emergencyFacility} facilities={facilities} handleBroadenRadius={handleBroadenRadius} />

      {/* TAB 1: DIREKTORI OBAT BPOM */}
      <RadarMedicineTab activeTab={activeTab} medicineQuery={medicineQuery} handleMedicineQueryChange={handleMedicineQueryChange} selectedDrugClass={selectedDrugClass} handleDrugClassChange={handleDrugClassChange} isSearchingMedicines={isSearchingMedicines} medicinesError={medicinesError} medicinesResult={medicinesResult} handleScheduleMedicineReminder={handleScheduleMedicineReminder} recommendedMedicines={recommendedMedicines} />
    </div>
  );
}

