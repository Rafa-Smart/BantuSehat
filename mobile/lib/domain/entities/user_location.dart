/// Posisi pengguna. [isFallback] true bila GPS/izin tidak tersedia.
class UserLocation {
  final double latitude;
  final double longitude;
  final bool isFallback;
  final bool isApproximate;
  final String? label;

  /// Akurasi horizontal dalam meter (null bila tidak diketahui).
  final double? accuracyMeters;

  const UserLocation(
    this.latitude,
    this.longitude, {
    this.isFallback = false,
    this.isApproximate = false,
    this.label,
    this.accuracyMeters,
  });

  /// Sentinel only; callers must not send it as a real location.
  static const fallback = UserLocation(
    0,
    0,
    isFallback: true,
    label: 'Lokasi belum tersedia',
  );
}
