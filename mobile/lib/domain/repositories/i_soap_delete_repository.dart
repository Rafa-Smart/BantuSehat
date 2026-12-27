/// Hapus catatan SOAP milik pasien. Dipisah dari [ISoapGroupRepository] agar
/// pengelolaan grup tetap kecil.
abstract interface class ISoapDeleteRepository {
  /// Hapus permanen satu rekam SOAP beserta keanggotaan grup dan tautan bagi.
  Future<void> deleteRecord(String recordId);

  /// Hapus grup saja; rekam di dalamnya tetap ada dan kembali tanpa grup.
  Future<void> deleteGroup(String groupId);
}
