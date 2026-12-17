/// Akses SOAP yang dibagikan pasien lewat token (`/soap/share#token=…`).
abstract interface class ISharedSoapRepository {
  /// Mengambil dokumen bersama. Endpoint ini publik, tanpa login.
  Future<Map<String, dynamic>> fetchShared(String token);

  /// Menyalin dokumen ke riwayat dokter. Perlu login sebagai dokter.
  Future<void> saveToHistory(String token);
}
