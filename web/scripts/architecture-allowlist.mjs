// Ratchet arsitektur: pelanggaran yang sudah ada saat gate dipasang (Task 1 rencana clean architecture web).
// Entri hanya boleh dihapus atau dikecilkan. Pelanggaran baru, entri yang bertambah panjang,
// dan entri stale membuat scripts/check-architecture.mjs gagal.

// Impor lapisan terlarang yang masih ada: path file -> spec import.
export const IMPORT_ALLOWLIST = {};

// Fungsi di atas 150 baris: src/<path>::<nama> -> panjang saat ini.
export const FUNCTION_LENGTH_ALLOWLIST = {};

// File di atas 400 baris: path file -> panjang saat ini.
export const FILE_LENGTH_ALLOWLIST = {
  'src/domain/entities/clinical-journey.ts': 426,
};
