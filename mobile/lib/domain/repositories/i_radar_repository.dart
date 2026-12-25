import '../entities/facility_entity.dart';
import '../entities/medicine_entity.dart';

class RadarNearbyResultEntity {
  final List<HealthcareFacilityEntity> facilities;
  final HealthcareFacilityEntity? emergencyFacility;
  final List<MedicineEntity> recommendedMedicines;
  final String locationName;
  final List<String> dataWarnings;

  /// Radius (km) yang akhirnya dipakai; null bila tidak diketahui.
  final double? radiusKm;

  const RadarNearbyResultEntity({
    required this.facilities,
    this.emergencyFacility,
    required this.recommendedMedicines,
    required this.locationName,
    this.dataWarnings = const [],
    this.radiusKm,
  });

  RadarNearbyResultEntity withRadius(double radiusKm) =>
      RadarNearbyResultEntity(
        facilities: facilities,
        emergencyFacility: emergencyFacility,
        recommendedMedicines: recommendedMedicines,
        locationName: locationName,
        dataWarnings: dataWarnings,
        radiusKm: radiusKm,
      );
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
