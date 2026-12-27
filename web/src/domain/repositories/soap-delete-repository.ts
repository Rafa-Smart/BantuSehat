/** Hapus catatan SOAP milik pasien. Dipisah dari ISoapGroupRepository agar pengelolaan grup tetap kecil. */
export interface ISoapDeleteRepository {
  /** Hapus permanen satu rekam SOAP beserta keanggotaan grup dan tautan bagi. */
  deleteRecord(recordId: string): Promise<void>;
  /** Hapus grup saja; rekam di dalamnya tetap ada dan kembali tanpa grup. */
  deleteGroup(groupId: string): Promise<void>;
}
