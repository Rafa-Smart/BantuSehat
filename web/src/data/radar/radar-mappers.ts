import {
  type BpomMedicine,
  type GeocodedLocation,
  type RadarFacility,
  type RadarNearbyResult,
  parseDrugClassification,
} from '@/domain/entities/radar';

interface RawFacility {
  id?: unknown;
  name?: unknown;
  type?: unknown;
  address?: unknown;
  city?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  distance_km?: unknown;
  is_24_hours?: unknown;
  has_emergency_room?: unknown;
  phone_number?: unknown;
  estimated_duration_mins?: unknown;
  google_maps_url?: unknown;
  emergency_phone_url?: unknown;
  source?: unknown;
}

interface RawProductLink {
  generic_name?: unknown;
  brand_names?: unknown;
  drug_class?: unknown;
  can_purchase_online?: unknown;
  is_prescription_required?: unknown;
  regulatory_notice?: unknown;
  k24klik_url?: unknown;
  goapotik_url?: unknown;
  bpom_registration_number?: unknown;
  source_url?: unknown;
  verified_at?: unknown;
  registration_expires_at?: unknown;
}

export interface RawMedicineItem {
  id?: unknown;
  generic_name?: unknown;
  brand_names?: unknown;
  drug_class?: unknown;
  indication?: unknown;
  standard_dosage?: unknown;
  warnings?: unknown;
  can_purchase_online?: unknown;
  online_search_query?: unknown;
  is_prescription_required?: unknown;
  bpom_registration_number?: unknown;
  source_url?: unknown;
  verified_at?: unknown;
  registration_expires_at?: unknown;
}

function parseFacility(raw: RawFacility): RadarFacility {
  return {
    id: typeof raw.id === 'string' ? raw.id : String(raw.id ?? ''),
    name: typeof raw.name === 'string' ? raw.name : 'Fasilitas Kesehatan',
    type: typeof raw.type === 'string' ? raw.type : 'hospital',
    address: typeof raw.address === 'string' ? raw.address : '',
    city: typeof raw.city === 'string' ? raw.city : null,
    latitude: typeof raw.latitude === 'number' ? raw.latitude : 0,
    longitude: typeof raw.longitude === 'number' ? raw.longitude : 0,
    distanceKm: typeof raw.distance_km === 'number' ? raw.distance_km : 0,
    isOpen24h: typeof raw.is_24_hours === 'boolean' ? raw.is_24_hours : null,
    hasEmergency: typeof raw.has_emergency_room === 'boolean' ? raw.has_emergency_room : null,
    phoneNumber: typeof raw.phone_number === 'string' ? raw.phone_number : null,
    estimatedDurationMins:
      typeof raw.estimated_duration_mins === 'number' ? raw.estimated_duration_mins : null,
    googleMapsUrl: typeof raw.google_maps_url === 'string' ? raw.google_maps_url : null,
    emergencyPhoneUrl:
      typeof raw.emergency_phone_url === 'string' ? raw.emergency_phone_url : null,
    source: typeof raw.source === 'string' ? raw.source : null,
  };
}

function parseProductLink(raw: RawProductLink): BpomMedicine {
  const brandNames = Array.isArray(raw.brand_names)
    ? raw.brand_names.filter((b): b is string => typeof b === 'string')
    : [];

  return {
    genericName: typeof raw.generic_name === 'string' ? raw.generic_name : '',
    brandNames,
    drugClass: parseDrugClassification(
      typeof raw.drug_class === 'string' ? raw.drug_class : 'keras',
    ),
    indication: '',
    standardDosage: '',
    warnings: null,
    canPurchaseOnline: Boolean(raw.can_purchase_online),
    onlineSearchQuery: null,
    isPrescriptionRequired: Boolean(raw.is_prescription_required),
    regulatoryNotice: typeof raw.regulatory_notice === 'string' ? raw.regulatory_notice : null,
    k24klikUrl: typeof raw.k24klik_url === 'string' ? raw.k24klik_url : null,
    goapotikUrl: typeof raw.goapotik_url === 'string' ? raw.goapotik_url : null,
    bpomRegistrationNumber:
      typeof raw.bpom_registration_number === 'string' ? raw.bpom_registration_number : null,
    sourceUrl: typeof raw.source_url === 'string' ? raw.source_url : null,
    verifiedAt: typeof raw.verified_at === 'string' ? raw.verified_at : null,
    registrationExpiresAt:
      typeof raw.registration_expires_at === 'string' ? raw.registration_expires_at : null,
  };
}

export function parseMedicineItem(raw: RawMedicineItem): BpomMedicine {
  const brandNames = Array.isArray(raw.brand_names)
    ? raw.brand_names.filter((b): b is string => typeof b === 'string')
    : [];

  return {
    id: typeof raw.id === 'number' ? raw.id : null,
    genericName: typeof raw.generic_name === 'string' ? raw.generic_name : '',
    brandNames,
    drugClass: parseDrugClassification(
      typeof raw.drug_class === 'string' ? raw.drug_class : 'keras',
    ),
    indication: typeof raw.indication === 'string' ? raw.indication : '',
    standardDosage: typeof raw.standard_dosage === 'string' ? raw.standard_dosage : '',
    warnings: typeof raw.warnings === 'string' ? raw.warnings : null,
    canPurchaseOnline: Boolean(raw.can_purchase_online),
    onlineSearchQuery: typeof raw.online_search_query === 'string' ? raw.online_search_query : null,
    isPrescriptionRequired: Boolean(raw.is_prescription_required),
    regulatoryNotice: null,
    k24klikUrl: null,
    goapotikUrl: null,
    bpomRegistrationNumber:
      typeof raw.bpom_registration_number === 'string' ? raw.bpom_registration_number : null,
    sourceUrl: typeof raw.source_url === 'string' ? raw.source_url : null,
    verifiedAt: typeof raw.verified_at === 'string' ? raw.verified_at : null,
    registrationExpiresAt:
      typeof raw.registration_expires_at === 'string' ? raw.registration_expires_at : null,
  };
}

export function parseRadarNearbyResponse(raw: unknown): RadarNearbyResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data fasilitas terdekat dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;

  const facilities = Array.isArray(data.facilities)
    ? data.facilities.map((item) => parseFacility(item as RawFacility))
    : [];

  const emergencyFacility =
    data.emergency_facility && typeof data.emergency_facility === 'object'
      ? parseFacility(data.emergency_facility as RawFacility)
      : null;

  const recommendedMedicines = Array.isArray(data.recommended_medicines)
    ? data.recommended_medicines.map((item) => parseProductLink(item as RawProductLink))
    : [];

  const dataWarnings = Array.isArray(data.data_warnings)
    ? data.data_warnings.filter((w): w is string => typeof w === 'string')
    : [];

  return {
    userLatitude: typeof data.user_latitude === 'number' ? data.user_latitude : 0,
    userLongitude: typeof data.user_longitude === 'number' ? data.user_longitude : 0,
    radiusKm: typeof data.radius_km === 'number' ? data.radius_km : 5.0,
    totalFound: typeof data.total_found === 'number' ? data.total_found : facilities.length,
    facilities,
    emergencyFacility,
    recommendedMedicines,
    dataWarnings,
  };
}

export function parseGeocodeResponse(raw: unknown): GeocodedLocation {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data geocoding dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;
  if (typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
    throw new Error('Data geocoding tidak memiliki koordinat latitude/longitude valid.');
  }

  return {
    latitude: data.latitude,
    longitude: data.longitude,
    displayName: typeof data.display_name === 'string' ? data.display_name : 'Lokasi Terpilih',
  };
}

export function parseMedicineSearchResponse(raw: unknown): {
  query: string;
  totalFound: number;
  items: BpomMedicine[];
} {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data direktori obat dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;
  const query = typeof data.query === 'string' ? data.query : '';
  const items = Array.isArray(data.items)
    ? data.items.map((item) => parseMedicineItem(item as RawMedicineItem))
    : [];
  const totalFound = typeof data.total_found === 'number' ? data.total_found : items.length;

  return {
    query,
    totalFound,
    items,
  };
}
