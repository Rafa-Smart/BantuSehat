import type { RadarFacility, RadarNearbyResult } from '@/domain/entities/radar';
import { mapTrustedMedicine } from './trusted-medicine-mapper';

/**
 * Pemetaan respons Radar fasilitas terdekat; aturan sama dengan Flutter
 * `mobile/lib/data/repositories/radar_repository_impl.dart` (kontrak `radar_nearby_response`).
 * - Fasilitas tanpa data lokasi/sumber yang sah disembunyikan, bukan diisi nilai bawaan
 *   (dulu web memakai koordinat 0,0).
 * - Rute peta dibangun dari koordinat, bukan dari URL kiriman server.
 * - Penanda IGD hanya untuk fasilitas IGD 24 jam terverifikasi Kemenkes yang ada di daftar.
 * - Rekomendasi obat hanya yang provenance BPOM-nya lengkap dan masih berlaku.
 */
export interface NearbyRequestEcho {
  latitude: number;
  longitude: number;
  radiusKm: number;
}

const FACILITY_TYPES = new Set(['hospital', 'puskesmas', 'clinic', 'pharmacy']);
const OFFICIAL_SOURCE_PREFIX = 'Terverifikasi Kemenkes;';
const EPSILON = 0.000001;

export const RADAR_INCONSISTENT_RESPONSE = 'Respons Radar tidak lengkap atau tidak konsisten.';
export const RADAR_INVALID_WARNINGS = 'Daftar peringatan sumber radar tidak valid.';
export const HIDDEN_FACILITIES_WARNING =
  'Sebagian fasilitas disembunyikan karena data lokasi atau sumbernya tidak lengkap.';
export const HIDDEN_MEDICINES_WARNING =
  'Sebagian rekomendasi obat disembunyikan karena provenance BPOM tidak lengkap atau sudah kedaluwarsa.';
export const REMOVED_EMERGENCY_WARNING =
  'Penanda IGD dihapus karena status IGD 24 jam, kecocokan daftar, atau verifikasi Kemenkes tidak lengkap.';

const nonBlank = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const optionalOf = (v: unknown, type: 'string' | 'boolean') => v === null || v === undefined || typeof v === type;

export function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: `${latitude},${longitude}` })}`;
}

export function mapRadarFacility(value: unknown): RadarFacility | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const { id, name, address, type, latitude, longitude, distance_km: distance, source } = row;
  const valid =
    nonBlank(id) && nonBlank(name) && nonBlank(address) &&
    typeof type === 'string' && FACILITY_TYPES.has(type) &&
    finite(latitude) && latitude >= -90 && latitude <= 90 &&
    finite(longitude) && longitude >= -180 && longitude <= 180 &&
    finite(distance) && distance >= 0 &&
    nonBlank(source) &&
    optionalOf(row.phone_number, 'string') && optionalOf(row.city, 'string') &&
    optionalOf(row.emergency_phone_url, 'string') &&
    optionalOf(row.is_24_hours, 'boolean') && optionalOf(row.has_emergency_room, 'boolean');
  if (!valid) return null;
  const duration = row.estimated_duration_mins;
  return {
    id,
    name: name.trim(),
    type,
    address: address.trim(),
    city: typeof row.city === 'string' ? row.city : null,
    latitude,
    longitude,
    distanceKm: distance,
    isOpen24h: typeof row.is_24_hours === 'boolean' ? row.is_24_hours : null,
    hasEmergency: typeof row.has_emergency_room === 'boolean' ? row.has_emergency_room : null,
    phoneNumber: typeof row.phone_number === 'string' ? row.phone_number : null,
    estimatedDurationMins: Number.isInteger(duration) && (duration as number) >= 0 ? (duration as number) : null,
    googleMapsUrl: directionsUrl(latitude, longitude),
    emergencyPhoneUrl: null,
    source,
  };
}

function isConsistentEnvelope(data: Record<string, unknown>, request: NearbyRequestEcho): boolean {
  const { user_latitude: lat, user_longitude: lon, radius_km: radius, total_found: total, facilities, recommended_medicines: meds } = data;
  return (
    finite(lat) && lat >= -90 && lat <= 90 && Math.abs(lat - request.latitude) <= EPSILON &&
    finite(lon) && lon >= -180 && lon <= 180 && Math.abs(lon - request.longitude) <= EPSILON &&
    finite(radius) && radius > 0 && Math.abs(radius - request.radiusKm) <= EPSILON &&
    Number.isInteger(total) && (total as number) >= 0 &&
    Array.isArray(facilities) && total === facilities.length &&
    Array.isArray(meds)
  );
}

export function parseRadarNearbyResponse(
  raw: unknown,
  request: NearbyRequestEcho,
  now: Date = new Date(),
): RadarNearbyResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(RADAR_INCONSISTENT_RESPONSE);
  const data = raw as Record<string, unknown>;
  if (!isConsistentEnvelope(data, request)) throw new Error(RADAR_INCONSISTENT_RESPONSE);

  const rawFacilities = data.facilities as unknown[];
  const rawMedicines = data.recommended_medicines as unknown[];
  const rawWarnings = data.data_warnings;
  if (rawWarnings !== null && rawWarnings !== undefined &&
    (!Array.isArray(rawWarnings) || rawWarnings.some((w) => typeof w !== 'string'))) {
    throw new Error(RADAR_INVALID_WARNINGS);
  }

  const facilities = rawFacilities.map(mapRadarFacility).filter((f): f is RadarFacility => f !== null);
  const rawEmergency = data.emergency_facility;
  const candidate = rawEmergency === null || rawEmergency === undefined ? null : mapRadarFacility(rawEmergency);
  const emergencyFacility =
    candidate &&
    candidate.hasEmergency === true &&
    candidate.isOpen24h === true &&
    facilities.some((f) => f.id === candidate.id) &&
    (candidate.source ?? '').startsWith(OFFICIAL_SOURCE_PREFIX)
      ? candidate
      : null;
  const recommendedMedicines = rawMedicines
    .map((m) => mapTrustedMedicine(m, now))
    .filter((m): m is NonNullable<typeof m> => m !== null);

  const dataWarnings = [...((rawWarnings as string[] | undefined) ?? [])];
  if (facilities.length !== rawFacilities.length) dataWarnings.push(HIDDEN_FACILITIES_WARNING);
  if (recommendedMedicines.length !== rawMedicines.length) dataWarnings.push(HIDDEN_MEDICINES_WARNING);
  if (rawEmergency !== null && rawEmergency !== undefined && emergencyFacility === null) {
    dataWarnings.push(REMOVED_EMERGENCY_WARNING);
  }

  return {
    userLatitude: data.user_latitude as number,
    userLongitude: data.user_longitude as number,
    radiusKm: data.radius_km as number,
    totalFound: facilities.length,
    facilities,
    emergencyFacility,
    recommendedMedicines,
    dataWarnings,
  };
}
