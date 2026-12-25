/// Validasi query radar setara `web/src/domain/usecases/find-nearby-facilities.ts`
/// dan `geocode-address.ts`. Pesan sama huruf per huruf dengan web (dijaga paritas).
class RadarValidationException implements Exception {
  const RadarValidationException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Pilihan radius (km) dari yang terdekat; sama dengan web (`radius-ladder.ts`).
const radarRadiusOptionsKm = [1.0, 3.0, 5.0, 10.0, 25.0, 50.0];
const radarRadiusDefaultKm = 1.0;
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
      'Lokasi tidak terbaca dengan benar (garis lintang harus -90 sampai 90). Coba izinkan GPS lagi atau ketik alamat.',
    );
  }
  if (longitude.isNaN || longitude < -180 || longitude > 180) {
    throw const RadarValidationException(
      'Lokasi tidak terbaca dengan benar (garis bujur harus -180 sampai 180). Coba izinkan GPS lagi atau ketik alamat.',
    );
  }
  if (radiusKm.isNaN ||
      radiusKm < radarRadiusMinKm ||
      radiusKm > radarRadiusMaxKm) {
    throw const RadarValidationException(
      'Jarak pencarian harus antara 0,5 sampai 50 km.',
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

/// Radius yang dicoba berurutan: dari pilihan pengguna, lalu naik ke yang lebih jauh.
List<double> radarRadiusLadderFrom(double startKm) => [
  startKm,
  ...radarRadiusOptionsKm.where((radius) => radius > startKm),
];
