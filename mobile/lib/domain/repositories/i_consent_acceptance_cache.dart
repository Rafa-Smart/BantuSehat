/// Ingatan lokal bahwa akun tertentu sudah menyetujui versi pemberitahuan privasi tertentu.
///
/// Hanya mempercepat startup (beranda tampil tanpa menunggu jaringan). Status tetap diperiksa
/// ulang ke server di latar; backend tetap menolak data pasien tanpa persetujuan.
abstract interface class IConsentAcceptanceCache {
  /// Versi pemberitahuan yang tersimpan sebagai disetujui untuk [userId], atau null.
  Future<({String noticeVersion, String? acceptedAt})?> read(String userId);
  Future<void> remember(
    String userId,
    String noticeVersion,
    String? acceptedAt,
  );
  Future<void> forget(String userId);
}

/// Untuk tes dan mode tanpa penyimpanan berkas.
class InMemoryConsentAcceptanceCache implements IConsentAcceptanceCache {
  final _entries = <String, ({String noticeVersion, String? acceptedAt})>{};

  @override
  Future<({String noticeVersion, String? acceptedAt})?> read(
    String userId,
  ) async => _entries[userId];

  @override
  Future<void> remember(
    String userId,
    String noticeVersion,
    String? acceptedAt,
  ) async {
    _entries[userId] = (noticeVersion: noticeVersion, acceptedAt: acceptedAt);
  }

  @override
  Future<void> forget(String userId) async => _entries.remove(userId);
}
