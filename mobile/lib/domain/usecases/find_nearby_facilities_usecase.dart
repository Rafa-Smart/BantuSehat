import '../entities/facility_entity.dart';
import '../repositories/i_radar_repository.dart';
import '../services/radar_query_validation.dart';

class FindNearbyFacilitiesUseCase {
  final IRadarRepository _repository;

  FindNearbyFacilitiesUseCase(this._repository);

  Future<GeocodedLocationEntity> geocodeAddress(String query) async {
    return _repository.geocodeAddress(validateGeocodeQuery(query));
  }

  Future<RadarNearbyResultEntity> execute({
    required double latitude,
    required double longitude,
    double radiusKm = radarRadiusDefaultKm,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  }) async {
    validateNearbyQuery(
      latitude: latitude,
      longitude: longitude,
      radiusKm: radiusKm,
    );
    return await _repository.getNearbyFacilities(
      latitude: latitude,
      longitude: longitude,
      radiusKm: radiusKm,
      facilityType: facilityType,
      medicineKeywords: medicineKeywords,
      onlyOpen24h: onlyOpen24h,
      onlyEmergency: onlyEmergency,
      nameQuery: nameQuery,
    );
  }

  /// Cari dari radius terkecil dulu; bila belum ada fasilitas, coba radius berikutnya.
  /// Hasil memuat radius yang akhirnya dipakai ([RadarNearbyResultEntity.radiusKm]).
  Future<RadarNearbyResultEntity> executeNearestFirst({
    required double latitude,
    required double longitude,
    double radiusKm = radarRadiusDefaultKm,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  }) async {
    RadarNearbyResultEntity? result;
    for (final radius in radarRadiusLadderFrom(radiusKm)) {
      result = (await execute(
        latitude: latitude,
        longitude: longitude,
        radiusKm: radius,
        facilityType: facilityType,
        medicineKeywords: medicineKeywords,
        onlyOpen24h: onlyOpen24h,
        onlyEmergency: onlyEmergency,
        nameQuery: nameQuery,
      )).withRadius(radius);
      if (result.facilities.isNotEmpty) break;
    }
    return result!;
  }
}
