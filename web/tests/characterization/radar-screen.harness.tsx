// Harness characterization RadarScreen (Task 12): repository radar di-inject lewat prop `repository` (fake perekam),
// navigator.geolocation (granted/denied/absent) dan Leaflet direkam. Jadwal pengingat direkam lewat composition.
import type { IRadarRepository } from '@/domain/repositories/radar-repository';
import type { BpomMedicine, RadarFacility, RadarNearbyResult } from '@/domain/entities/radar';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';

export const calls: RecordedCall[] = [];

export const radarState = {
  geo: 'granted' as 'granted' | 'denied' | 'absent',
  geocodeFails: false,
  nearbyEmpty: false,
  medicinesEmpty: false,
};

const FACILITY: RadarFacility = {
  id: 'f-1', name: 'Puskesmas Menteng', type: 'puskesmas', address: 'Jl. Teuku Umar 1', city: 'Jakarta Pusat',
  latitude: -6.19, longitude: 106.83, distanceKm: 1.2, isOpen24h: true, hasEmergency: true,
  phoneNumber: '021-111', estimatedDurationMins: 8, googleMapsUrl: 'https://maps.example/1', emergencyPhoneUrl: null,
} as RadarFacility;

const MED: BpomMedicine = {
  id: 1, genericName: 'Parasetamol', brandNames: ['Sanmol'], drugClass: 'otc', indication: 'Demam', standardDosage: '500 mg',
  warnings: null, canPurchaseOnline: true, onlineSearchQuery: 'parasetamol', isPrescriptionRequired: false,
} as unknown as BpomMedicine;

export function resetRadar(): void {
  radarState.geo = 'granted';
  radarState.geocodeFails = false;
  radarState.nearbyEmpty = false;
  radarState.medicinesEmpty = false;
  radarFake.reset();
  reminderFake.reset();
  leafletFake.reset();
}

export const radarFake = createRecordingFake(
  'radar',
  {
    getNearbyFacilities: async (query: unknown): Promise<RadarNearbyResult> => ({
      userLatitude: 0, userLongitude: 0, radiusKm: 5,
      totalFound: radarState.nearbyEmpty ? 0 : 1,
      facilities: radarState.nearbyEmpty ? [] : [FACILITY],
      emergencyFacility: radarState.nearbyEmpty ? null : FACILITY,
      recommendedMedicines: radarState.medicinesEmpty ? [] : [MED],
      dataWarnings: ['Data perkiraan'],
      query,
    } as unknown as RadarNearbyResult),
    geocodeAddress: async (q: string) => {
      if (radarState.geocodeFails) throw new Error('alamat tidak ditemukan');
      return { latitude: -6.2, longitude: 106.8, displayName: `Hasil: ${q}` };
    },
    getMedicineDetail: async (_ref: string) => { throw new Error('Detail obat tidak dipakai di harness ini'); },
    searchMedicines: async (query: unknown) => ({ query: '', totalFound: radarState.medicinesEmpty ? 0 : 1, items: radarState.medicinesEmpty ? [] : [MED], q: query }),
  },
  calls,
);

class FakeRadarRepository implements IRadarRepository {
  getNearbyFacilities(query: unknown) {
    return radarFake.exports.getNearbyFacilities(query) as ReturnType<IRadarRepository['getNearbyFacilities']>;
  }
  geocodeAddress(query: string) {
    return radarFake.exports.geocodeAddress(query);
  }
  searchMedicines(query: unknown) {
    return radarFake.exports.searchMedicines(query) as ReturnType<IRadarRepository['searchMedicines']>;
  }
  getMedicineDetail(ref: string): ReturnType<IRadarRepository['getMedicineDetail']> {
    return radarFake.exports.getMedicineDetail(ref) as ReturnType<IRadarRepository['getMedicineDetail']>;
  }
}

export const radarRepository = new FakeRadarRepository();

export const reminderFake = createRecordingFake('reminders', { scheduleLocalReminder: (input: unknown) => ({ id: 'rem-1', ...(input as object) }) }, calls);

// Layer leaflet cukup mendukung rantai `.addTo(...)`, `.bindPopup(...)`, dan `.clearLayers()`
// seperti yang dipakai FacilityMapView; tanpa ini peta jatuh ke keadaan galat "Peta belum tersedia".
const leafletLayer: Record<string, unknown> = {};
leafletLayer.addTo = () => leafletLayer;
leafletLayer.bindPopup = () => leafletLayer;
leafletLayer.clearLayers = () => undefined;
const leafletMapInstance = { fitBounds: () => undefined, remove: () => undefined };

export const leafletFake = createRecordingFake(
  'leaflet',
  {
    map: (_el: unknown) => leafletMapInstance,
    setView: () => undefined,
    tileLayer: () => leafletLayer,
    marker: () => leafletLayer,
    layerGroup: () => leafletLayer,
    circle: () => leafletLayer,
    circleMarker: () => leafletLayer,
    latLng: (lat: number, lng: number) => ({ lat, lng, toBounds: () => ({}) }),
  },
  calls,
);

/** Pasang fake `navigator.geolocation` sesuai `radarState.geo`; kembalikan pemulih. */
export function installGeolocation(): () => void {
  const nav = navigator as unknown as { geolocation?: unknown };
  const had = Object.prototype.hasOwnProperty.call(nav, 'geolocation');
  const original = Object.getOwnPropertyDescriptor(nav, 'geolocation');
  if (radarState.geo === 'absent') {
    delete nav.geolocation;
  } else {
    Object.defineProperty(nav, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: (p: unknown) => void, err: (e: unknown) => void) => {
          calls.push({ fn: 'geolocation.getCurrentPosition', args: [] });
          if (radarState.geo === 'denied') err({ code: 1, message: 'ditolak' });
          else ok({ coords: { latitude: -6.1754, longitude: 106.8272 } });
        },
      },
    });
  }
  return () => {
    if (had && original) Object.defineProperty(nav, 'geolocation', original);
    else delete nav.geolocation;
  };
}
