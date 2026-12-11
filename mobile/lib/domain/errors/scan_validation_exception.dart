/// Kesalahan validasi input scan sebelum unggah; pesan identik dengan web.
class ScanValidationException implements Exception {
  final String message;

  const ScanValidationException(this.message);

  @override
  String toString() => message;
}
