import type { EmergencyIceProfile } from './emergency-ice';

export interface EmergencyShareCoords {
  latitude: number;
  longitude: number;
  accuracy: number;
}

/** Pesan darurat yang dibagikan lewat WhatsApp/SMS; menyertakan tautan peta bila koordinat tersedia. */
export function buildEmergencyShareMessage(
  coords: EmergencyShareCoords | null,
  profile: EmergencyIceProfile,
): string {
  return coords
    ? `DARURAT MEDIS HEALTY: Saya membutuhkan ambulans/bantuan darurat medis di lokasi ini: https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)} (Akurasi: ±${coords.accuracy}m). Profil ICE Pasien: ${profile.fullName}, Golongan Darah: ${profile.bloodType}, Alergi: ${profile.allergies}.`
    : `DARURAT MEDIS HEALTY: Saya membutuhkan bantuan medis segera! Profil ICE Pasien: ${profile.fullName}, Golongan Darah: ${profile.bloodType}, Alergi: ${profile.allergies}.`;
}
