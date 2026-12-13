/// Validasi query radar setara `web/src/domain/usecases/find-nearby-facilities.ts`
/// dan `geocode-address.ts`. Pesan sama huruf per huruf dengan web (dijaga paritas).
class RadarValidationException implements Exception {
  const RadarValidationException(this.message);

  final String message;

  @override
  String toString() => message;
}

const radarRadiusDefaultKm = 5.0;
const radarRadiusMinKm = 0.5;
const radarRadiusMaxKm = 50.0;

/// Web menolak (tidak meng-clamp) koordinat dan radius di luar rentang.
void validateNearbyQuery({
  required double latitude,
  required double longitude,
  required double radiusKm,
}) {
  if (latitude.isNaN || latitude < -90 || latitude > 90) {
    throw const RadarValidationException(
      'Koordinat latitude tidak valid (-90 hingga 90).',
    );
  }
  if (longitude.isNaN || longitude < -180 || longitude > 180) {
    throw const RadarValidationException(
      'Koordinat longitude tidak valid (-180 hingga 180).',
    );
  }
  if (radiusKm.isNaN ||
      radiusKm < radarRadiusMinKm ||
      radiusKm > radarRadiusMaxKm) {
    throw const RadarValidationException(
      'Radius pencarian harus berada antara 0.5 hingga 50.0 km.',
    );
  }
}

/// Mengembalikan query yang sudah dipangkas spasi. Web tidak punya batas atas panjang.
String validateGeocodeQuery(String query) {
  final trimmed = query.trim();
  if (trimmed.length < 2) {
    throw const RadarValidationException(
      'Masukkan nama kota atau alamat minimal 2 karakter.',
    );
  }
  return trimmed;
}
