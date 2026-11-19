import '../entities/facility_entity.dart';
import '../repositories/i_radar_repository.dart';

class FindNearbyFacilitiesUseCase {
  final IRadarRepository _repository;

  FindNearbyFacilitiesUseCase(this._repository);

  Future<GeocodedLocationEntity> geocodeAddress(String query) async {
    final cleanQuery = query.trim();
    if (cleanQuery.length < 2 || cleanQuery.length > 160) {
      throw ArgumentError('Masukkan nama kota atau alamat (2–160 karakter).');
    }
    return _repository.geocodeAddress(cleanQuery);
  }

  Future<RadarNearbyResultEntity> execute({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
  }) async {
    // Validasi rentang koordinat geografis bumi
    if (latitude < -90.0 || latitude > 90.0) {
      throw ArgumentError('Latitude tidak valid: $latitude');
    }
    if (longitude < -180.0 || longitude > 180.0) {
      throw ArgumentError('Longitude tidak valid: $longitude');
    }

    final sanitizedRadius = radiusKm.clamp(0.5, 50.0);

    return await _repository.getNearbyFacilities(
      latitude: latitude,
      longitude: longitude,
      radiusKm: sanitizedRadius,
      facilityType: facilityType,
      medicineKeywords: medicineKeywords,
      onlyOpen24h: onlyOpen24h,
      onlyEmergency: onlyEmergency,
    );
  }
}
