/// Asal data faskes untuk pasien (paritas `describeFacilitySource` web).
class FacilitySourceInfo {
  final bool verified;
  final String label;

  const FacilitySourceInfo({required this.verified, required this.label});
}

FacilitySourceInfo describeFacilitySource(String? source) {
  final text = (source ?? '').trim();
  if (text.startsWith('Terverifikasi Kemenkes')) {
    return const FacilitySourceInfo(
      verified: true,
      label: 'Terverifikasi Kemenkes',
    );
  }
  if (text.startsWith('OpenStreetMap')) {
    return const FacilitySourceInfo(
      verified: false,
      label: 'Data OpenStreetMap, periksa ulang',
    );
  }
  return const FacilitySourceInfo(
    verified: false,
    label: 'Belum terverifikasi',
  );
}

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

  /// Rute Google Maps: pakai URL dari backend bila ada, jika tidak buat dari koordinat
  /// (paritas `facility.googleMapsUrl || buildGoogleMapsUrl` web). Null bila tanpa koordinat.
  String? get routeUrl {
    final provided = gmapsUrl?.trim();
    if (provided != null && provided.isNotEmpty) return provided;
    if (latitude == 0 && longitude == 0) return null;
    return buildGoogleMapsUrl(latitude, longitude, name);
  }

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

/// URL pencarian Google Maps dari koordinat (paritas `buildGoogleMapsUrl` web).
String buildGoogleMapsUrl(double latitude, double longitude, [String? name]) {
  final trimmed = name?.trim() ?? '';
  if (trimmed.isNotEmpty) {
    return 'https://www.google.com/maps/search/?api=1&query=${Uri.encodeComponent(trimmed)}+$latitude,$longitude';
  }
  return 'https://www.google.com/maps/search/?api=1&query=$latitude,$longitude';
}
