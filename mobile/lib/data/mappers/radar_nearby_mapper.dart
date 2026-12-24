import '../../domain/entities/facility_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../../domain/services/js_number_format.dart';
import 'trusted_medicine_mapper.dart';

/// Pemetaan respons Radar fasilitas terdekat; aturan sama dengan web
/// `web/src/data/radar/radar-nearby-mapper.ts` (kontrak `radar_nearby_response`).
/// - Fasilitas tanpa data lokasi/sumber yang sah disembunyikan dan diberi peringatan
///   (dulu satu item rusak menggagalkan seluruh daftar).
/// - Rute peta dibangun dari koordinat, bukan dari URL kiriman server.
/// - Penanda IGD hanya untuk fasilitas IGD 24 jam terverifikasi Kemenkes yang ada di daftar.
/// - Rekomendasi obat hanya yang provenance BPOM-nya lengkap dan masih berlaku.
const radarInconsistentResponse =
    'Respons Radar tidak lengkap atau tidak konsisten.';
const radarInvalidWarnings = 'Daftar peringatan sumber radar tidak valid.';
const hiddenFacilitiesWarning =
    'Sebagian fasilitas disembunyikan karena data lokasi atau sumbernya tidak lengkap.';
const hiddenMedicinesWarning =
    'Sebagian rekomendasi obat disembunyikan karena provenance BPOM tidak lengkap atau sudah kedaluwarsa.';
const removedEmergencyWarning =
    'Penanda IGD dihapus karena status IGD 24 jam, kecocokan daftar, atau verifikasi Kemenkes tidak lengkap.';

const _facilityTypes = {'hospital', 'puskesmas', 'clinic', 'pharmacy'};
const _officialSourcePrefix = 'Terverifikasi Kemenkes;';
const _epsilon = 0.000001;

bool _nonBlank(Object? v) => v is String && v.trim().isNotEmpty;
bool _finite(Object? v) => v is num && v.toDouble().isFinite;
bool _optionalString(Object? v) => v == null || v is String;
bool _optionalBool(Object? v) => v == null || v is bool;

/// Rute Google Maps dari koordinat (angka ditulis seperti JS agar sama dengan web).
String directionsUrl(double latitude, double longitude) {
  final destination = Uri.encodeQueryComponent(
    '${formatJsNumber(latitude)},${formatJsNumber(longitude)}',
  );
  return 'https://www.google.com/maps/dir/?api=1&destination=$destination';
}

/// Null bila item tidak sah (disembunyikan oleh pemanggil).
HealthcareFacilityEntity? mapRadarFacility(Object? value) {
  if (value is! Map) return null;
  final row = Map<String, dynamic>.from(value);
  final id = row['id'];
  final name = row['name'];
  final address = row['address'];
  final type = row['type'];
  final latitude = row['latitude'];
  final longitude = row['longitude'];
  final distance = row['distance_km'];
  final source = row['source'];
  final valid =
      _nonBlank(id) &&
      _nonBlank(name) &&
      _nonBlank(address) &&
      type is String &&
      _facilityTypes.contains(type) &&
      _finite(latitude) &&
      (latitude as num) >= -90 &&
      latitude <= 90 &&
      _finite(longitude) &&
      (longitude as num) >= -180 &&
      longitude <= 180 &&
      _finite(distance) &&
      (distance as num) >= 0 &&
      _nonBlank(source) &&
      _optionalString(row['phone_number']) &&
      _optionalString(row['city']) &&
      _optionalString(row['emergency_phone_url']) &&
      _optionalBool(row['is_24_hours']) &&
      _optionalBool(row['has_emergency_room']);
  if (!valid) return null;
  final lat = latitude.toDouble();
  final lon = longitude.toDouble();
  return HealthcareFacilityEntity(
    id: id as String,
    name: (name as String).trim(),
    facilityType: type,
    address: (address as String).trim(),
    latitude: lat,
    longitude: lon,
    distanceKm: distance.toDouble(),
    phone: row['phone_number'] as String?,
    isOpen24h: row['is_24_hours'] as bool?,
    hasEmergency: row['has_emergency_room'] as bool?,
    gmapsUrl: directionsUrl(lat, lon),
    source: source as String,
  );
}

bool _isConsistentEnvelope(
  Map<String, dynamic> res, {
  required double latitude,
  required double longitude,
  required double radiusKm,
}) {
  final lat = res['user_latitude'];
  final lon = res['user_longitude'];
  final radius = res['radius_km'];
  final total = res['total_found'];
  final facilities = res['facilities'];
  return _finite(lat) &&
      (lat as num) >= -90 &&
      lat <= 90 &&
      (lat.toDouble() - latitude).abs() <= _epsilon &&
      _finite(lon) &&
      (lon as num) >= -180 &&
      lon <= 180 &&
      (lon.toDouble() - longitude).abs() <= _epsilon &&
      _finite(radius) &&
      (radius as num) > 0 &&
      (radius.toDouble() - radiusKm).abs() <= _epsilon &&
      total is int &&
      total >= 0 &&
      facilities is List &&
      total == facilities.length &&
      res['recommended_medicines'] is List;
}

RadarNearbyResultEntity mapRadarNearbyResponse(
  Object? raw, {
  required double latitude,
  required double longitude,
  required double radiusKm,
  DateTime? now,
}) {
  if (raw is! Map) throw const FormatException(radarInconsistentResponse);
  final res = Map<String, dynamic>.from(raw);
  if (!_isConsistentEnvelope(
    res,
    latitude: latitude,
    longitude: longitude,
    radiusKm: radiusKm,
  )) {
    throw const FormatException(radarInconsistentResponse);
  }
  final rawFacilities = res['facilities'] as List;
  final rawMedicines = res['recommended_medicines'] as List;
  final rawWarnings = res['data_warnings'];
  if (rawWarnings != null &&
      (rawWarnings is! List || rawWarnings.any((w) => w is! String))) {
    throw const FormatException(radarInvalidWarnings);
  }

  final facilities = rawFacilities
      .map(mapRadarFacility)
      .whereType<HealthcareFacilityEntity>()
      .toList(growable: false);
  final rawEmergency = res['emergency_facility'];
  final candidate = rawEmergency == null
      ? null
      : mapRadarFacility(rawEmergency);
  final emergencyFacility =
      candidate != null &&
          candidate.hasEmergency == true &&
          candidate.isOpen24h == true &&
          facilities.any((f) => f.id == candidate.id) &&
          (candidate.source ?? '').startsWith(_officialSourcePrefix)
      ? candidate
      : null;
  final medicines = rawMedicines
      .map((m) => mapTrustedMedicine(m, now: now))
      .whereType<MedicineEntity>()
      .toList();

  final warnings = List<String>.from(rawWarnings as List? ?? const []);
  if (facilities.length != rawFacilities.length) {
    warnings.add(hiddenFacilitiesWarning);
  }
  if (medicines.length != rawMedicines.length) {
    warnings.add(hiddenMedicinesWarning);
  }
  if (rawEmergency != null && emergencyFacility == null) {
    warnings.add(removedEmergencyWarning);
  }

  return RadarNearbyResultEntity(
    facilities: facilities,
    emergencyFacility: emergencyFacility,
    recommendedMedicines: medicines,
    locationName: res['location_name']?.toString() ?? 'Lokasi Saat Ini',
    dataWarnings: warnings,
  );
}
