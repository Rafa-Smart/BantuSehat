'use client';

import { RadarHeader } from './radar-header';
import { RadarSegmentedControl } from './radar-segmented-control';

import './radar-screen.css';
import { useRadarScreen } from './use-radar-screen';
import { RadarFacilityTab } from './radar-screen-tabs';
import { RadarMedicineTab } from './radar-medicine-tab';

export type { RadarScreenProps } from './use-radar-screen';

import type { RadarScreenProps } from './use-radar-screen';

export function RadarScreen({ repository, initialTab = 0, initialCoords, className = '' }: RadarScreenProps) {
  const radar = useRadarScreen({ repository, initialTab, initialCoords });
  const { activeTab, setActiveTab, facilitiesResult, facilities, medicinesResult } = radar;
  return (
    <div className={`radar-page ${className}`}>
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
      <RadarFacilityTab {...radar} />

      {/* TAB 1: DIREKTORI OBAT BPOM */}
      <RadarMedicineTab {...radar} />
    </div>
  );
}

