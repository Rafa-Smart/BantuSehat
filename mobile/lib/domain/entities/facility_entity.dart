class HealthcareFacilityEntity {
  final String id;
  final String name;
  final String facilityType; // Rumah Sakit, Klinik, Puskesmas, Apotek
  final String address;
  final double latitude;
  final double longitude;
  final double distanceKm;
  final String? phone;
  final bool? isOpen24h;
  final bool? hasEmergency;
  final String? gmapsUrl;
  final String? source;

  const HealthcareFacilityEntity({
    required this.id,
    required this.name,
    required this.facilityType,
    required this.address,
    required this.latitude,
    required this.longitude,
    required this.distanceKm,
    this.phone,
    required this.isOpen24h,
    required this.hasEmergency,
    this.gmapsUrl,
    this.source,
  });

  String get formattedDistance {
    if (distanceKm < 1.0) {
      return '${(distanceKm * 1000).toInt()} m';
    }
    return '${distanceKm.toStringAsFixed(1)} km';
  }
}

class GeocodedLocationEntity {
  final double latitude;
  final double longitude;
  final String displayName;

  const GeocodedLocationEntity({
    required this.latitude,
    required this.longitude,
    required this.displayName,
  });
}
