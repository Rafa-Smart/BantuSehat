class HealthcareFacilityModel {
  final String id;
  final String name;
  final String type; // 'hospital', 'puskesmas', 'clinic', 'pharmacy'
  final bool? is24Hours;
  final bool? hasEmergencyRoom;
  final String? phoneNumber;
  final String address;
  final String? city;
  final double latitude;
  final double longitude;
  final double distanceKm;
  final int? estimatedDurationMins;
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
    this.estimatedDurationMins,
    required this.googleMapsUrl,
    this.emergencyPhoneUrl,
    required this.source,
  });

  factory HealthcareFacilityModel.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final name = json['name'];
    final type = json['type'];
    final latitude = json['latitude'];
    final longitude = json['longitude'];
    final distance = json['distance_km'];
    final address = json['address'];
    final duration = json['estimated_duration_mins'];
    final mapsUrl = json['google_maps_url'];
    final source = json['source'];
    if (id is! String ||
        id.trim().isEmpty ||
        name is! String ||
        name.trim().isEmpty ||
        type is! String ||
        !{'hospital', 'puskesmas', 'clinic', 'pharmacy'}.contains(type) ||
        latitude is! num ||
        !latitude.toDouble().isFinite ||
        latitude < -90 ||
        latitude > 90 ||
        longitude is! num ||
        !longitude.toDouble().isFinite ||
        longitude < -180 ||
        longitude > 180 ||
        distance is! num ||
        !distance.toDouble().isFinite ||
        distance < 0 ||
        address is! String ||
        address.trim().isEmpty ||
        (duration != null && (duration is! int || duration < 0)) ||
        mapsUrl is! String ||
        mapsUrl.trim().isEmpty ||
        source is! String ||
        source.trim().isEmpty ||
        (json['is_24_hours'] != null && json['is_24_hours'] is! bool) ||
        (json['has_emergency_room'] != null &&
            json['has_emergency_room'] is! bool)) {
      throw const FormatException(
        'Data fasilitas tidak lengkap atau koordinatnya tidak valid.',
      );
    }
    return HealthcareFacilityModel(
      id: id,
      name: name,
      type: type,
      is24Hours: json['is_24_hours'] as bool?,
      hasEmergencyRoom: json['has_emergency_room'] as bool?,
      phoneNumber: json['phone_number'],
      address: address,
      city: json['city'],
      latitude: latitude.toDouble(),
      longitude: longitude.toDouble(),
      distanceKm: distance.toDouble(),
      estimatedDurationMins: duration as int?,
      googleMapsUrl: mapsUrl,
      emergencyPhoneUrl: json['emergency_phone_url'],
      source: source,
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
    final rawFac = json['facilities'];
    final rawMeds = json['recommended_medicines'];
    final latitude = json['user_latitude'];
    final longitude = json['user_longitude'];
    final radius = json['radius_km'];
    final totalFound = json['total_found'];
    if (rawFac is! List ||
        rawMeds is! List ||
        latitude is! num ||
        !latitude.toDouble().isFinite ||
        latitude < -90 ||
        latitude > 90 ||
        longitude is! num ||
        !longitude.toDouble().isFinite ||
        longitude < -180 ||
        longitude > 180 ||
        radius is! num ||
        !radius.toDouble().isFinite ||
        radius <= 0 ||
        totalFound is! int ||
        totalFound < 0 ||
        totalFound != rawFac.length) {
      throw const FormatException(
        'Respons Radar fasilitas tidak lengkap atau tidak valid.',
      );
    }
    return RadarNearbyResultModel(
      userLatitude: latitude.toDouble(),
      userLongitude: longitude.toDouble(),
      radiusKm: radius.toDouble(),
      totalFound: totalFound,
      facilities: rawFac.map((f) {
        if (f is! Map<String, dynamic>) {
          throw const FormatException('Item fasilitas Radar tidak valid.');
        }
        return HealthcareFacilityModel.fromJson(f);
      }).toList(),
      emergencyFacility: json['emergency_facility'] != null
          ? (json['emergency_facility'] is Map<String, dynamic>
                ? HealthcareFacilityModel.fromJson(
                    json['emergency_facility'] as Map<String, dynamic>,
                  )
                : throw const FormatException(
                    'Fasilitas darurat Radar tidak valid.',
                  ))
          : null,
      recommendedMedicines: rawMeds
          .map((m) => PharmacyProductModel.fromJson(m))
          .toList(),
    );
  }
}
