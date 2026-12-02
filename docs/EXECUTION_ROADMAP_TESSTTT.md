# Roadmap Eksekusi Audit `tessttt.md`

Dokumen ini adalah koreksi operasional atas snapshot audit di
`/home/rafasmart/Downloads/tessttt.md`. Status di bawah harus dibuktikan oleh
tes dan kode saat ini; angka pada audit lama tidak diperlakukan sebagai fakta
yang selalu mutakhir.

## Keputusan keselamatan

- Modul `dengue`, `diabetes`, `hypertension`, dan `malaria` tetap
  `draft_unreviewed`. Status ini bukan bug teknis yang boleh dibuka otomatis.
  Katalog sudah mengekspos `review_status`, sedangkan mesin menolak modul yang
  belum `approved_clinical`. Perubahan status memerlukan reviewer klinis yang
  dapat dicatat dan bertanggung jawab atas kontennya.
- Data obat dari OpenFDA/RxNav hanya informasi sumber luar. Dosis dan tautan
  pembelian tetap disembunyikan sampai terdapat dasar BPOM dan aturan pemberian
  yang sesuai konteks pasien.
- Hasil alat mandiri adalah skrining, bukan diagnosis. Perubahan ambang klinis
  harus disertai rujukan, versi protokol, dan pengujian regresi.

## Koreksi terhadap snapshot audit

- Validator dan tes backend untuk `spiral_drawing`, `finger_tapping`,
  `balance_romberg`, `tinnitus_screening`, dan rangkaian vision sudah tersedia
  di `manage_measurements.py` dan `test_measurements.py`.
- Visual Field web serta Contrast dan Visual Field mobile saat ini sudah
  memanggil penyimpanan measurement. Temuan *silent non-persistence* harus
  dibuktikan ulang lewat tes E2E sebelum dinyatakan masih aktif.
- Daftar kegagalan backend berubah setelah perbaikan berjalan; sumber kebenaran
  adalah hasil suite penuh terbaru, bukan angka `402 passed, 5 failed`.

## Status eksekusi

### Selesai pada tahap stabilisasi

- Logging exception provider tidak lagi mencatat pesan mentah yang dapat berisi
  data pasien, query, URL, atau kredensial.
- Seeder RAG tidak memakai pola pembacaan error provider yang rawan tercetak.
- Runbook Supabase mencantumkan `migration_community_media_v3.sql` dalam urutan
  setelah community social v2.
- Kebijakan katalog obat gagal-tertutup untuk dosis dan pembelian daring sudah
  diselaraskan dengan pengujian provider.
- Crash log JVM diabaikan oleh Git; artefak sementara yang disebut audit telah
  dipindahkan ke Trash.
- CI GitHub Actions menjalankan backend, web, dan mobile secara terpisah.

### Ditahan sampai ada bukti/reviewer

- Persetujuan klinis empat modul draft.
- Norma usia/pendidikan untuk tes kognitif.
- Perubahan psikometrik atau ambang klinis pada instrumen vision, hearing,
  cognitive, dan motor.

### Tahap implementasi berikutnya

1. Tambahkan tes E2E persistensi dan handoff Chat untuk semua 17 measurement.
2. Bangun Unified Health Timeline dari `screening_records` dan `measurements`
   tanpa menggabungkan skor yang tidak sebanding menjadi satu nilai klinis.
3. Tambahkan profil demografi sebagai konteks opsional; jangan melewati
   pertanyaan sensitif hanya dari asumsi profil tanpa konfirmasi pengguna.
4. Pecah god files setelah alur kritis memiliki coverage, agar refactor tidak
   mengubah perilaku klinis secara tidak sengaja.
5. Modul PHQ-9/GAD-7, ANC, dan risiko kardiovaskular harus masuk sebagai draft,
   memiliki red-flag escalation, provenance, versi, lalu melewati review klinis.

## Gerbang selesai

- Backend: seluruh `backend/tests` lulus.
- Web: token check, architecture check, TypeScript, dan Vitest lulus.
- Mobile: `flutter analyze` dan `flutter test` lulus.
- Tidak ada modul atau RAG klinis yang diubah menjadi approved oleh otomasi.
- Perubahan database memiliki migration terurut dan tercantum tepat satu kali
  dalam runbook setup Supabase.
