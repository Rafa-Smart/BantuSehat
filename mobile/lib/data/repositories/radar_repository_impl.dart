import '../../domain/entities/facility_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class RadarRepositoryImpl implements IRadarRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  RadarRepositoryImpl(this._remoteDataSource);

  @override
  Future<RadarNearbyResultEntity> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
  }) async {
    final res = await _remoteDataSource.getNearbyFacilities(
      latitude: latitude,
      longitude: longitude,
      radiusKm: radiusKm,
      facilityType: facilityType,
      medicineKeywords: medicineKeywords,
      onlyOpen24h: onlyOpen24h,
      onlyEmergency: onlyEmergency,
    );

    final rawFacs = res['facilities'] as List<dynamic>? ?? [];
    final facilities = rawFacs.map((f) {
      return HealthcareFacilityEntity(
        id: f['id'] ?? '',
        name: f['name'] ?? '',
        facilityType: f['type'] ?? 'clinic',
        address: f['address'] ?? '',
        latitude: (f['latitude'] as num?)?.toDouble() ?? 0.0,
        longitude: (f['longitude'] as num?)?.toDouble() ?? 0.0,
        distanceKm: (f['distance_km'] as num?)?.toDouble() ?? 0.0,
        phone: f['phone_number'],
        isOpen24h: f['is_24_hours'] ?? false,
        hasEmergency: f['has_emergency_room'] ?? false,
        gmapsUrl: f['google_maps_url'],
      );
    }).toList();

    HealthcareFacilityEntity? emergencyFacility;
    if (res['emergency_facility'] != null) {
      final ef = res['emergency_facility'];
      emergencyFacility = HealthcareFacilityEntity(
        id: ef['id'] ?? '',
        name: ef['name'] ?? '',
        facilityType: ef['type'] ?? 'hospital',
        address: ef['address'] ?? '',
        latitude: (ef['latitude'] as num?)?.toDouble() ?? 0.0,
        longitude: (ef['longitude'] as num?)?.toDouble() ?? 0.0,
        distanceKm: (ef['distance_km'] as num?)?.toDouble() ?? 0.0,
        phone: ef['phone_number'],
        isOpen24h: ef['is_24_hours'] ?? true,
        hasEmergency: ef['has_emergency_room'] ?? true,
        gmapsUrl: ef['google_maps_url'],
      );
    }

    final rawMeds = res['recommended_medicines'] as List<dynamic>? ?? [];
    final medicines = rawMeds.map((m) {
      return MedicineEntity(
        id: 0,
        genericName: m['generic_name'] ?? '',
        brandNames: List<String>.from(m['brand_names'] ?? []),
        drugClass: DrugClassification.fromString(m['drug_class'] ?? 'Bebas'),
        indication: m['regulatory_notice'] ?? '',
        standardDosage: '-',
        canPurchaseOnline: m['can_purchase_online'] ?? false,
        isPrescriptionRequired: m['is_prescription_required'] ?? false,
        onlineSearchQuery: m['k24klik_url'] ?? m['goapotik_url'],
      );
    }).toList();

    return RadarNearbyResultEntity(
      facilities: facilities,
      emergencyFacility: emergencyFacility,
      recommendedMedicines: medicines,
      locationName: res['location_name'] ?? 'Lokasi Saat Ini',
    );
  }
}
