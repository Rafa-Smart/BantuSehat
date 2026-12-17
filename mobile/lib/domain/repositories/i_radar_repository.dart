import '../entities/facility_entity.dart';
import '../entities/medicine_entity.dart';

class RadarNearbyResultEntity {
  final List<HealthcareFacilityEntity> facilities;
  final HealthcareFacilityEntity? emergencyFacility;
  final List<MedicineEntity> recommendedMedicines;
  final String locationName;
  final List<String> dataWarnings;

  const RadarNearbyResultEntity({
    required this.facilities,
    this.emergencyFacility,
    required this.recommendedMedicines,
    required this.locationName,
    this.dataWarnings = const [],
  });
}

abstract class IRadarRepository {
  Future<GeocodedLocationEntity> geocodeAddress(String query);

  Future<RadarNearbyResultEntity> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  });
}
