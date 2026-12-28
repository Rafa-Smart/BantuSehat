export type FacilityType = 'hospital' | 'puskesmas' | 'clinic' | 'pharmacy' | 'all';

export type DrugClassification = 'bebas' | 'bebasTerbatas' | 'keras';

export interface RadarFacility {
  id: string;
  name: string;
  type: string;
  address: string;
  city?: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number;
  isOpen24h?: boolean | null;
  hasEmergency?: boolean | null;
  phoneNumber?: string | null;
  estimatedDurationMins?: number | null;
  googleMapsUrl?: string | null;
  emergencyPhoneUrl?: string | null;
  source?: string | null;
}

export interface BpomMedicine {
  id?: number | null;
  genericName: string;
  brandNames: string[];
  drugClass: DrugClassification;
  indication: string;
  standardDosage: string;
  warnings?: string | null;
  canPurchaseOnline: boolean;
  onlineSearchQuery?: string | null;
  isPrescriptionRequired: boolean;
  regulatoryNotice?: string | null;
  k24klikUrl?: string | null;
  goapotikUrl?: string | null;
  bpomRegistrationNumber?: string | null;
  sourceUrl?: string | null;
  verifiedAt?: string | null;
  registrationExpiresAt?: string | null;
}

/** Informasi umum nama dan fungsi obat dari katalog awal: tidak punya nomor izin edar BPOM. */
export function isGeneralInfoMedicine(medicine: BpomMedicine): boolean {
  return !medicine.bpomRegistrationNumber?.trim();
}

export interface GeocodedLocation {
  latitude: number;
  longitude: number;
  displayName: string;
}

export interface RadarNearbyResult {
  userLatitude: number;
  userLongitude: number;
  radiusKm: number;
  totalFound: number;
  facilities: RadarFacility[];
  emergencyFacility?: RadarFacility | null;
  recommendedMedicines: BpomMedicine[];
  dataWarnings: string[];
}

export interface FacilitySourceInfo {
  verified: boolean;
  label: string;
}

/** Label sumber data faskes untuk pasien: resmi Kemenkes vs data komunitas OpenStreetMap. */
export function describeFacilitySource(source: string | null | undefined): FacilitySourceInfo {
  const text = (source ?? '').trim();
  if (text.startsWith('Terverifikasi Kemenkes')) return { verified: true, label: 'Terverifikasi Kemenkes' };
  if (text.startsWith('OpenStreetMap')) return { verified: false, label: 'Data OpenStreetMap, periksa ulang' };
  return { verified: false, label: 'Belum terverifikasi' };
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1.0) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

export function getFacilityTypeLabel(type: string): string {
  const normalized = type.toLowerCase().trim();
  if (normalized === 'hospital' || normalized === 'rumah sakit') {
    return 'Rumah Sakit';
  }
  if (normalized === 'puskesmas') {
    return 'Puskesmas';
  }
  if (normalized === 'clinic' || normalized === 'klinik') {
    return 'Klinik';
  }
  if (normalized === 'pharmacy' || normalized === 'apotek') {
    return 'Apotek';
  }
  return type || 'Fasilitas Kesehatan';
}

export function parseDrugClassification(val: string): DrugClassification {
  const normalized = val.toLowerCase().trim();
  if (normalized.includes('bebas terbatas')) {
    return 'bebasTerbatas';
  }
  if (normalized.includes('bebas')) {
    return 'bebas';
  }
  return 'keras';
}

export function getDrugClassificationLabel(cls: DrugClassification): string {
  switch (cls) {
    case 'bebas':
      return 'Obat Bebas (Hijau)';
    case 'bebasTerbatas':
      return 'Obat Bebas Terbatas (Biru)';
    case 'keras':
      return 'Obat Keras / Resep Dokter (Merah - K)';
  }
}

export function formatBrandNames(brandNames: string[]): string {
  if (!brandNames || brandNames.length === 0) {
    return '-';
  }
  return brandNames.join(', ');
}

export function buildGoogleMapsUrl(latitude: number, longitude: number, name?: string): string {
  if (name && name.trim().length > 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name.trim())}+${latitude},${longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

export function buildOpenStreetMapUrl(latitude: number, longitude: number): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
}

/** Ref produk Cek BPOM: PRODUCT_ID.APPLICATION_ID (sama dengan validasi backend). */
const MEDICINE_REF_PATTERN = /^EREG[A-Za-z0-9]{1,36}\.\d{1,3}$/;
const MEDICINE_SOURCE_PATTERN = /\/produk\/(EREG[A-Za-z0-9]{1,36})\/(\d{1,3})\/detail/;

export function isMedicineRef(ref: string): boolean {
  return MEDICINE_REF_PATTERN.test(ref);
}

/** Mengambil ref dari tautan resmi produk; null bila tautan bukan halaman detail Cek BPOM. */
export function medicineRefFromSourceUrl(sourceUrl: string | null | undefined): string | null {
  if (!sourceUrl) return null;
  let url: URL;
  try {
    url = new URL(sourceUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'cekbpom.pom.go.id') return null;
  const match = MEDICINE_SOURCE_PATTERN.exec(url.pathname);
  return match ? `${match[1]}.${match[2]}` : null;
}
