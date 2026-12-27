/// Kontrak berbagi beberapa catatan SOAP sekaligus lewat satu tautan.
abstract interface class ISoapBundleSharing {
  /// Membuat satu tautan untuk [recordIds]. Mengembalikan id bundel dan URL.
  Future<({String bundleId, String url})> shareBundle(
    List<String> recordIds, {
    Map<String, Object>? shareOptions,
  });

  /// Mencabut bundel yang sudah dibuat.
  Future<void> revokeBundle(String bundleId);
}
