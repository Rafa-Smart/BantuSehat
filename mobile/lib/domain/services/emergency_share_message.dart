import '../entities/emergency_ice_profile_entity.dart';

/// Pesan darurat untuk WhatsApp/SMS. Sama dengan `buildEmergencyShareMessage`
/// di web (`web/src/domain/entities/emergency-share.ts`): menyertakan tautan
/// peta bila koordinat tersedia.
String buildEmergencyShareMessage({
  required EmergencyIceProfile profile,
  double? latitude,
  double? longitude,
  double? accuracyMeters,
}) {
  final identity =
      'Profil ICE Pasien: ${profile.fullName}, Golongan Darah: ${profile.bloodType}, Alergi: ${profile.allergies}.';
  if (latitude == null || longitude == null) {
    return 'DARURAT MEDIS BantuSehat: Saya membutuhkan bantuan medis segera! $identity';
  }
  final accuracy = accuracyMeters == null
      ? ''
      : ' (Akurasi: ±${accuracyMeters.round()}m)';
  return 'DARURAT MEDIS BantuSehat: Saya membutuhkan ambulans/bantuan darurat medis di lokasi ini: https://maps.google.com/?q=${latitude.toStringAsFixed(6)},${longitude.toStringAsFixed(6)}$accuracy. $identity';
}
