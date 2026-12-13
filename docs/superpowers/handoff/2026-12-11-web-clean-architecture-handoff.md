# Serah terima: Clean Architecture web (rencana 2 dari 3), berhenti setelah Task 5

Tanggal: 2026-12-11. Cabang: `claude/determined-wright-6e29sk`. Commit terakhir yang sudah direview: `84dbe3a`.

## Status

- **Rencana 1 (backend): selesai.** Hasilnya 4068 tes lulus dan regresi offline OK (398 tes). Gate tanpa pengecualian. Review akhir seluruh branch bersih. Bug lama yang ditemukan: `docs/superpowers/reports/2026-12-11-backend-temuan-bug-lama.md`.
- **Rencana 2 (web):** `docs/superpowers/plans/2026-12-11-clean-architecture-web.md`

  | Task | Commit | Status | Tes lulus |
  |---|---|---|---|
  | 1. Alat uji dan gate ratchet | `30993df..6662c82` | selesai, review bersih | 707 |
  | 2. Composition root dan BFF auth | `6662c82..d104948` | selesai, review bersih | 763 |
  | 3. Presentation lewat composition, bagian 1 | `d104948..56a4214` | selesai, review bersih | 787 |
  | 4. Presentation lewat composition, bagian 2 | `56a4214..21464bb` | selesai, review bersih | 818 |
  | 5. Skrining kognitif | `21464bb..84dbe3a` | selesai, review disetujui | 837 |
  | 6–15 | | belum dikerjakan | |

  Setelah Task 4, `IMPORT_ALLOWLIST` sudah kosong. Tidak ada lagi file presentation atau app yang mengimpor `@/data` langsung.
- **Rencana 3 (mobile):** belum ditulis.

## Pekerjaan yang terputus

Putaran perapian harness setelah Task 5 dihentikan di tengah jalan. Perubahan setengah jadinya tidak di-commit. Mulai lagi dari `84dbe3a` dan kerjakan putaran itu dulu sebelum Task 6, karena Task 6–14 akan meniru harness ini:

1. Panggil `freezeEnvironment()` di file tes sebelum dynamic import di `beforeAll`. Freeze per skenario tetap dipertahankan. Dokumentasikan di README.
2. Bandingkan `ssr`, `calls`, dan `storage` secara terpisah. Bandingkan juga tiap langkah satu per satu dengan pesan berisi label langkahnya, ditambah satu cek panjang. Ketatnya harus sama dengan sekarang.
3. `RECORD_GOLDEN=1` menolak menimpa golden yang sudah ada, kecuali `RECORD_GOLDEN_FORCE=1` juga diset.
4. Golden disimpan dengan alamat konten: `{ html: { <sha1>: string }, scenarios: { <nama>: { ssr: <sha1>, steps: [{label, html: <sha1>}], calls, storage } } }`.
   - Ubah `cognitive-screening.json` dengan skrip sekali jalan, jangan direkam ulang.
   - Buktikan hasil ekspansinya `deepEqual` dengan JSON lama.
   - HTML tidak di-pretty-print.
5. `RecordingFake.use()` menggabungkan override atau mendokumentasikan bahwa ia me-reset. Pilih salah satu dan konsisten.
6. Docstring `clearTaskTimers` di `use-cognitive-session.ts` menjelaskan bahwa warning exhaustive-deps di sana false positive: cleanup memang butuh id timer terbaru.
7. README mencatat batas ≤ 30 langkah terekam per skenario.

## Cara melanjutkan di Claude Code lokal

```bash
git fetch origin claude/determined-wright-6e29sk
git checkout claude/determined-wright-6e29sk && git pull
python3 -m pip install -r backend/requirements.txt pytest-cov
(cd web && npm ci)
# Verifikasi keadaan awal
PYTHONPATH=.:backend python3 -m pytest backend/tests -q   # 4068 passed
(cd web && npx vitest run && node scripts/check-architecture.mjs && npx tsc --noEmit && npx eslint . | tail -1)
# Hasil yang diharapkan: 837 passed, gate OK, tsc OK, ESLint 30 errors / 7 warnings
```

Lalu di Claude Code: jalankan `/superpowers:subagent-driven-development` dengan rencana `docs/superpowers/plans/2026-12-11-clean-architecture-web.md`. Ledger lama ada di `.superpowers/` yang di-gitignore, jadi tidak ikut terbawa. Buat ledger baru, lalu tempel bagian "Status", "Keputusan", dan "Ditunda" dari dokumen ini sebagai isi awalnya. Kerjakan perapian harness di atas lebih dulu, baru Task 6.

## Keputusan yang diambil (bisa dikoreksi)

1. **ESLint:** total error dan warning tidak boleh naik. Diagnostik boleh pindah atau berganti aturan hanya bila kodenya dipindah apa adanya. Alasannya, memperbaiki lint bisa mengubah perilaku.
2. **Baseline tes web:** 684/684 lulus. Catatan "9 merah" di spec sudah usang.
3. **Lapisan composition:** hanya merakit dan me-re-export, tanpa logika bercabang. Logika I/O tetap di `data/` dengan dependensi diinjeksi, logika murni masuk `domain/`.
4. **Fungsi murni:** aturan pindah ke `domain/` berlaku untuk setiap fungsi, tidak terbatas pada modul yang disebut di brief.
5. **Nama modul API komunitas:** `src/data/community/api/{shared,members,posts,comments,dm,doctor,admin}.ts`. Tidak ada `moderation`, karena memang tidak ada resource moderasi.
6. **Format golden:** untuk task berikutnya golden disimpan dengan alamat konten (lihat poin 4 di "Pekerjaan yang terputus").

## Ditunda (minor, untuk review akhir)

- **Gate:**
  - Ratchet belum memaksa nilai allowlist mengecil.
  - Nama arrow function dengan properti computed atau numerik masih `<anonymous>`.
- **Pengujian:**
  - Serialisasi `set-cookie` BFF tidak dikarakterisasi. Log jar cookie sudah mencakupnya.
  - Tes identitas untuk konstanta lemah: URL APK bernilai `null` di tes, dan nama event berupa string.
- **Lain-lain:**
  - Chunk lazy `app-shell` sekarang memuat `composition/soap`. Tidak ada efek samping saat dimuat.
  - `isRecord` sekarang diekspor di `domain/scanner/scanner-parse-guards.ts`.
  - `CognitiveReliabilityGrade` di domain menduplikasi union `ReliabilityGrade` di presentation.

## Bug lama web yang ditemukan (dikunci tes, tidak diperbaiki)

- **Auth:**
  - `switch-account` dengan `userId` tidak valid menghasilkan 500 generik.
  - `account-label` GET meneruskan `?userId` ke upstream.
  - Cabang `writeSession` di akhir `accountAccess` tampaknya tidak terjangkau.
- **Komunitas:**
  - `communityRequest` membuang header yang diberikan sebagai objek `Headers`.
  - `uploadPostVideo` memakai nama field form kosong.
- **Skrining kognitif:**
  - Galat untuk gambar jam yang hanya berisi titik tidak pernah tampil.
  - Penghapusan riwayat yang gagal tetap menghapus baris dari tampilan.
  - Timeout SDMT menyimpan data demografi lama.
  - Tiga lainnya ada di laporan Task 5.
