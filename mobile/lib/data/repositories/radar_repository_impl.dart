import '../../domain/entities/facility_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../datasources/medical_remote_datasource.dart';
import '../mappers/trusted_medicine_mapper.dart';

class RadarRepositoryImpl implements IRadarRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  RadarRepositoryImpl(this._remoteDataSource);

  @override
  Future<GeocodedLocationEntity> geocodeAddress(String query) async {
    final result = await _remoteDataSource.geocodeAddress(query);
    final latitude = result['latitude'];
    final longitude = result['longitude'];
    if (latitude is! num ||
        longitude is! num ||
        !latitude.toDouble().isFinite ||
        !longitude.toDouble().isFinite ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180) {
      throw const FormatException(
        'Server geocoding mengembalikan koordinat tidak valid.',
      );
    }
    return GeocodedLocationEntity(
      latitude: latitude.toDouble(),
      longitude: longitude.toDouble(),
      displayName: result['display_name']?.toString() ?? query,
    );
  }

  @override
  Future<RadarNearbyResultEntity> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  }) async {
    if (!latitude.isFinite ||
        latitude < -90 ||
        latitude > 90 ||
        !longitude.isFinite ||
        longitude < -180 ||
        longitude > 180 ||
        !radiusKm.isFinite ||
        radiusKm < 0.5 ||
        radiusKm > 50) {
      throw const FormatException('Parameter lokasi Radar tidak valid.');
    }
    final res = await _remoteDataSource.getNearbyFacilities(
      latitude: latitude,
      longitude: longitude,
      radiusKm: radiusKm,
      facilityType: facilityType,
      medicineKeywords: medicineKeywords,
      onlyOpen24h: onlyOpen24h,
      onlyEmergency: onlyEmergency,
      nameQuery: nameQuery,
    );

    final responseLatitude = res['user_latitude'];
    final responseLongitude = res['user_longitude'];
    final responseRadius = res['radius_km'];
    final totalFound = res['total_found'];
    final rawFacs = res['facilities'];
    final rawMeds = res['recommended_medicines'];
    if (responseLatitude is! num ||
        !responseLatitude.toDouble().isFinite ||
        responseLatitude < -90 ||
        responseLatitude > 90 ||
        responseLongitude is! num ||
        !responseLongitude.toDouble().isFinite ||
        responseLongitude < -180 ||
        responseLongitude > 180 ||
        (responseLatitude.toDouble() - latitude).abs() > 0.000001 ||
        (responseLongitude.toDouble() - longitude).abs() > 0.000001 ||
        responseRadius is! num ||
        !responseRadius.toDouble().isFinite ||
        responseRadius <= 0 ||
        (responseRadius.toDouble() - radiusKm).abs() > 0.000001 ||
        totalFound is! int ||
        totalFound < 0 ||
        rawFacs is! List ||
        totalFound != rawFacs.length ||
        rawMeds is! List) {
      throw const FormatException(
        'Respons Radar tidak lengkap atau tidak konsisten.',
      );
    }
    final facilities = rawFacs.map(_mapFacility).toList(growable: false);

    final rawEmergency = res['emergency_facility'];
    final emergencyCandidate = rawEmergency == null
        ? null
        : _mapFacility(rawEmergency);
    final emergencyFacility =
        emergencyCandidate != null &&
            emergencyCandidate.hasEmergency == true &&
            emergencyCandidate.isOpen24h == true &&
            facilities.any(
              (facility) => facility.id == emergencyCandidate.id,
            ) &&
            emergencyCandidate.source?.startsWith('Terverifikasi Kemenkes;') ==
                true
        ? emergencyCandidate
        : null;

    final medicines = rawMeds
        .map(mapTrustedMedicine)
        .whereType<MedicineEntity>()
        .toList();
    final rawWarnings = res['data_warnings'];
    if (rawWarnings != null &&
        (rawWarnings is! List || rawWarnings.any((item) => item is! String))) {
      throw const FormatException(
        'Daftar peringatan sumber radar tidak valid.',
      );
    }

    final warnings = List<String>.from(rawWarnings as List<dynamic>? ?? []);
    if (medicines.length != rawMeds.length) {
      warnings.add(
        'Sebagian rekomendasi obat disembunyikan karena provenance BPOM tidak lengkap atau sudah kedaluwarsa.',
      );
    }
    if (emergencyCandidate != null && emergencyFacility == null) {
      warnings.add(
        'Penanda IGD dihapus karena status IGD 24 jam, kecocokan daftar, atau verifikasi Kemenkes tidak lengkap.',
      );
    }

    return RadarNearbyResultEntity(
      facilities: facilities,
      emergencyFacility: emergencyFacility,
      recommendedMedicines: medicines,
      locationName: res['location_name'] ?? 'Lokasi Saat Ini',
      dataWarnings: warnings,
    );
  }

  HealthcareFacilityEntity _mapFacility(dynamic value) {
    if (value is! Map) {
      throw const FormatException('Item fasilitas Radar bukan object.');
    }
    final row = Map<String, dynamic>.from(value);
    final id = row['id'];
    final name = row['name'];
    final address = row['address'];
    final type = row['type'];
    final latitude = row['latitude'];
    final longitude = row['longitude'];
    final distance = row['distance_km'];
    final source = row['source'];
    if (id is! String ||
        id.trim().isEmpty ||
        name is! String ||
        name.trim().isEmpty ||
        address is! String ||
        address.trim().isEmpty ||
        type is! String ||
        !{'hospital', 'puskesmas', 'clinic', 'pharmacy'}.contains(type) ||
        latitude is! num ||
        longitude is! num ||
        distance is! num ||
        !latitude.toDouble().isFinite ||
        !longitude.toDouble().isFinite ||
        !distance.toDouble().isFinite ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180 ||
        distance < 0 ||
        source is! String ||
        source.trim().isEmpty ||
        (row['phone_number'] != null && row['phone_number'] is! String) ||
        (row['city'] != null && row['city'] is! String) ||
        (row['emergency_phone_url'] != null &&
            row['emergency_phone_url'] is! String) ||
        (row['is_24_hours'] != null && row['is_24_hours'] is! bool) ||
        (row['has_emergency_room'] != null &&
            row['has_emergency_room'] is! bool)) {
      throw const FormatException(
        'Item fasilitas Radar tidak lengkap atau tidak valid.',
      );
    }
    final lat = latitude.toDouble();
    final lon = longitude.toDouble();
    final route = Uri.https('www.google.com', '/maps/dir/', {
      'api': '1',
      'destination': '$lat,$lon',
    }).toString();
    return HealthcareFacilityEntity(
      id: id,
      name: name.trim(),
      facilityType: type,
      address: address.trim(),
      latitude: lat,
      longitude: lon,
      distanceKm: distance.toDouble(),
      phone: row['phone_number']?.toString(),
      isOpen24h: row['is_24_hours'] as bool?,
      hasEmergency: row['has_emergency_room'] as bool?,
      gmapsUrl: route,
      source: source,
    );
  }
}
