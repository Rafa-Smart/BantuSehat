import '../../domain/entities/facility_entity.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../datasources/medical_remote_datasource.dart';
import '../mappers/radar_nearby_mapper.dart';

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

    return mapRadarNearbyResponse(
      res,
      latitude: latitude,
      longitude: longitude,
      radiusKm: radiusKm,
    );
  }
}
