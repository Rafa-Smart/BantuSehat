import type {
  BpomMedicine,
  FacilityType,
  GeocodedLocation,
  RadarNearbyResult,
} from '../entities/radar';

export interface NearbyFacilitiesQuery {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  facilityType?: FacilityType | null;
  medicineKeywords?: string[] | null;
  onlyOpen24h?: boolean;
  onlyEmergency?: boolean;
  nameQuery?: string | null;
}

export interface MedicineSearchQuery {
  query: string;
  limit?: number;
  drugClass?: 'Bebas' | 'Bebas Terbatas' | 'Keras' | null;
}

export interface IRadarRepository {
  getNearbyFacilities(query: NearbyFacilitiesQuery): Promise<RadarNearbyResult>;
  geocodeAddress(query: string): Promise<GeocodedLocation>;
  searchMedicines(
    query: MedicineSearchQuery,
  ): Promise<{ query: string; totalFound: number; items: BpomMedicine[] }>;
  getMedicineDetail(ref: string): Promise<BpomMedicine>;
}
