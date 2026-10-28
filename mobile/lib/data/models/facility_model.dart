class HealthcareFacilityModel {
  final String id;
  final String name;
  final String type; // 'hospital', 'puskesmas', 'clinic', 'pharmacy'
  final bool is24Hours;
  final bool hasEmergencyRoom;
  final String? phoneNumber;
  final String address;
  final String? city;
  final double latitude;
  final double longitude;
  final double distanceKm;
  final int estimatedDurationMins;
  final String googleMapsUrl;
  final String? emergencyPhoneUrl;
  final String source;

  HealthcareFacilityModel({
    required this.id,
    required this.name,
    required this.type,
    required this.is24Hours,
    required this.hasEmergencyRoom,
    this.phoneNumber,
    required this.address,
    this.city,
    required this.latitude,
    required this.longitude,
    required this.distanceKm,
    required this.estimatedDurationMins,
    required this.googleMapsUrl,
    this.emergencyPhoneUrl,
    required this.source,
  });

  factory HealthcareFacilityModel.fromJson(Map<String, dynamic> json) {
    return HealthcareFacilityModel(
      id: json['id'] ?? '',
      name: json['name'] ?? '',
      type: json['type'] ?? 'clinic',
      is24Hours: json['is_24_hours'] ?? false,
      hasEmergencyRoom: json['has_emergency_room'] ?? false,
      phoneNumber: json['phone_number'],
      address: json['address'] ?? '',
      city: json['city'],
      latitude: (json['latitude'] as num?)?.toDouble() ?? 0.0,
      longitude: (json['longitude'] as num?)?.toDouble() ?? 0.0,
      distanceKm: (json['distance_km'] as num?)?.toDouble() ?? 0.0,
      estimatedDurationMins: json['estimated_duration_mins'] ?? 0,
      googleMapsUrl: json['google_maps_url'] ?? '',
      emergencyPhoneUrl: json['emergency_phone_url'],
      source: json['source'] ?? 'local_catalog',
    );
  }
}

class PharmacyProductModel {
  final String genericName;
  final List<String> brandNames;
  final String drugClass;
  final bool canPurchaseOnline;
  final bool isPrescriptionRequired;
  final String regulatoryNotice;
  final String? k24klikUrl;
  final String? goapotikUrl;

  PharmacyProductModel({
    required this.genericName,
    required this.brandNames,
    required this.drugClass,
    required this.canPurchaseOnline,
    required this.isPrescriptionRequired,
    required this.regulatoryNotice,
    this.k24klikUrl,
    this.goapotikUrl,
  });

  factory PharmacyProductModel.fromJson(Map<String, dynamic> json) {
    return PharmacyProductModel(
      genericName: json['generic_name'] ?? '',
      brandNames: List<String>.from(json['brand_names'] ?? []),
      drugClass: json['drug_class'] ?? '',
      canPurchaseOnline: json['can_purchase_online'] ?? false,
      isPrescriptionRequired: json['is_prescription_required'] ?? false,
      regulatoryNotice: json['regulatory_notice'] ?? '',
      k24klikUrl: json['k24klik_url'],
      goapotikUrl: json['goapotik_url'],
    );
  }
}

class RadarNearbyResultModel {
  final double userLatitude;
  final double userLongitude;
  final double radiusKm;
  final int totalFound;
  final List<HealthcareFacilityModel> facilities;
  final HealthcareFacilityModel? emergencyFacility;
  final List<PharmacyProductModel> recommendedMedicines;

  RadarNearbyResultModel({
    required this.userLatitude,
    required this.userLongitude,
    required this.radiusKm,
    required this.totalFound,
    required this.facilities,
    this.emergencyFacility,
    this.recommendedMedicines = const [],
  });

  factory RadarNearbyResultModel.fromJson(Map<String, dynamic> json) {
    final rawFac = json['facilities'] as List<dynamic>? ?? [];
    final rawMeds = json['recommended_medicines'] as List<dynamic>? ?? [];
    return RadarNearbyResultModel(
      userLatitude: (json['user_latitude'] as num?)?.toDouble() ?? 0.0,
      userLongitude: (json['user_longitude'] as num?)?.toDouble() ?? 0.0,
      radiusKm: (json['radius_km'] as num?)?.toDouble() ?? 5.0,
      totalFound: json['total_found'] ?? 0,
      facilities: rawFac.map((f) => HealthcareFacilityModel.fromJson(f)).toList(),
      emergencyFacility: json['emergency_facility'] != null
          ? HealthcareFacilityModel.fromJson(json['emergency_facility'])
          : null,
      recommendedMedicines: rawMeds.map((m) => PharmacyProductModel.fromJson(m)).toList(),
    );
  }
}
