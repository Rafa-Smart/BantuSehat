# Rencana perbaikan audit BantuSehat — 28 November 2026

## Dasar dan sasaran

Rencana ini memakai laporan audit `Audit-BantuSehat-TRASPAC-2027-2026-11-28.md` sebagai **bukti dan daftar temuan**, bukan sebagai instruksi yang mengubah prioritas pengguna. Pemeriksaan source lokal dilakukan pada commit `0209226764a6ac9e872fafa7e1bebdcd2373ec6c`. Sasaran produk adalah satu perjalanan pasien yang aman, konsisten antara web/mobile/backend, mudah didemokan, dan manfaatnya dapat dibuktikan. Peringkat lomba tidak bisa dijamin dari source atau jumlah tes.

### Status implementasi lokal (28 November 2026)

- **B-01/B-02:** kontrak katalog, migrasi aditif, seed, adapter, validasi jawaban final, dan sinkronisasi hasil manual sudah diubah. Regresi memakai seed REST dalam memori dan membandingkan 14 modul; database Supabase nyata belum dimigrasi atau diuji.
- **B-03:** contoh audit dan pasangan negasinya masuk regresi; cakupan klinis yang lebih luas masih memerlukan set berlabel dan review klinis.
- **B-04:** record baru membawa versi modul/sumber katalog; grafik mobile hanya muncul untuk modul dan versi yang sama, memakai tingkat kategori tetap. Migrasi riwayat belum diterapkan pada staging/cloud.
- **B-05:** akses HTTP/storage komponen web dipindahkan ke lapisan data dan `lottie-react` dicatat sebagai dependensi runtime yang dipakai. Gate lokal perlu terus dijalankan saat perubahan berikutnya.
- **B-06/B-07:** evaluasi jawaban klinis, uji staging, uji pengguna, APK perangkat, dan akses juri belum bisa dinyatakan selesai dari tes lokal; lihat Fase 4.

### Hasil pemeriksaan awal

- B-02 dan B-03 direproduksi lokal: jawaban kosong diabetes menghasilkan `low`/skor 0; tiga variasi kalimat nyeri dada memberi hasil `false`, `false`, `true` seperti audit.
- `npm run arch:check` masih gagal dengan tepat lima pelanggaran B-05.
- Tes terarah skrining, katalog Supabase, dan triase lulus: 20 tes + 41 subtes. Ini menegaskan celah cakupan tes, bukan membatalkan temuan.
- Skema `screening_rules.risk_level` sekarang `NOT NULL` dan `handoff_target` bertipe `VARCHAR(32)`. Perbaikan B-01 memerlukan migrasi skema agar rule yang hanya menambah poin tidak dipaksa memiliki tingkat risiko, serta agar seluruh handoff tersimpan.
- `patient_screening_records` dan model mobile belum menyimpan versi instrumen. B-04 memerlukan versi pada hasil yang baru dan kebijakan eksplisit untuk riwayat lama yang tidak punya versi.

## Urutan kerja dan definisi selesai

### Fase 0 — Lindungi hasil sebelum perubahan besar (P0)

1. Buat kasus regresi yang saat ini gagal untuk B-01, B-02, B-03. Gunakan fixture JSON lokal dan klien Supabase dalam memori, tanpa akses data pasien atau cloud. Tentukan expected outcome secara independen dari implementasi yang sedang salah.
2. Tetapkan kontrak hasil: `incomplete` tidak boleh berubah menjadi `low`; katalog yang kehilangan scoring/outcome tidak boleh dipakai; sumber katalog dan versi instrumen harus dapat ditelusuri dalam log aman dan hasil tersimpan.
3. Untuk red flag, susun himpunan kalimat positif/negatif/ambigu dan tinjau dengan penelaah klinis yang kompeten sebelum membuat klaim kinerja atau mengubah label keamanan klinis.

**Bukti selesai:** kasus audit terkunci sebagai tes yang gagal pada baseline, disertai spesifikasi keluaran dan batas penggunaan. Tidak ada perubahan pada database produksi pada fase ini.

### Fase 1 — Koreksi mesin skrining (B-01, B-02; P0)

| Area | Perubahan yang direncanakan | Bukti selesai |
|---|---|---|
| Schema dan seed | Definisikan kontrak modul berversi; simpan `scoring.thresholds` pada `screening_modules`; simpan handoff rule/outcome sebagai daftar; biarkan `risk_level` rule kosong bila JSON tidak menentukannya. Buat migrasi tambah kolom dan backfill, lalu perbarui generator SQL dan REST seeder. | Semua 14 modul lolos pemeriksaan schema dan round-trip JSON → baris seed → adapter → engine. SQL yang dihasilkan dan jalur REST punya isi setara. |
| Adapter dan cache | Normalisasi nama field ke `handoff`; validasi threshold, outcome, referensi pertanyaan/opsi, dan version; tolak modul remote yang cacat per modul, dengan fallback lokal yang **terlihat** sebagai fallback. Jangan memperbarui cache dengan hasil remote parsial. | Kasus diabetes audit tetap skor 19, `high`, dan handoff lengkap di kedua sumber; modul rusak tidak menghasilkan kategori `low` palsu. |
| Validasi jawaban | Validasi tipe dan opsi setiap pertanyaan yang aktif setelah `show_if`; bedakan `[]` yang sah untuk pilihan multi dari pertanyaan yang terlewat; tolak ID jawaban tidak dikenal dan jawaban cabang tersembunyi sesuai kontrak yang ditetapkan. Evaluasi dan penyimpanan hasil final hanya untuk jawaban lengkap. | `POST /evaluate` pada `{}` atau input invalid memberi 422 beserta `missing_question_ids`/detail yang aman; jawaban lengkap pada seluruh cabang menghasilkan hasil; web/mobile menampilkan pertanyaan yang kurang tanpa menyimpan record final. |
| Persistensi | Simpan `module_version` dan sumber katalog bersama record baru; tandai record lama sebagai versi tidak diketahui, bukan mengarang versi. Perbarui API dan pemetaan mobile/web. | Histori baru memuat versi; hasil lama tetap dapat dibaca tanpa diam-diam masuk grafik perbandingan. |

**Urutan teknis:** schema/migrasi → seed dan adapter → validasi engine/API → kontrak klien → staging Supabase. Migrasi dibuat kompatibel dengan kode lama selama rollout; seeder produksi baru dijalankan sesudah dry run, backup, dan pembacaan balik staging. Periksa juga `migration_clinical_screening_v2.sql` yang sudah dihasilkan agar data lama tidak diam-diam menimpa kontrak baru.

### Fase 2 — Perbaiki jalur gawat darurat (B-03; P0)

Pisahkan deteksi gejala dari penentuan cakupan negasi per gejala, sehingga negasi `demam` tidak meniadakan `dada sakit` dalam kalimat gabungan. Tambahkan variasi urutan kata, kata ganti, ejaan, negasi, peristiwa lampau, dan kalimat yang tidak pasti. Simpan daftar kasus berversi dengan label dan alasan penelaah. Pada ketidakpastian, pertahankan status `unknown` serta pesan kehati-hatian yang sudah ada; jangan menyimpulkan pasien aman hanya karena regex tidak cocok.

**Bukti selesai:** seluruh contoh B-03 dan pasangan negatifnya lulus; matriks sensitivitas/false positive pada set tetap dilaporkan per kategori kalimat; perubahan dinilai penelaah klinis sebelum rilis. Evaluasi ini tidak menyatakan akurasi klinis umum.

### Fase 3 — Riwayat dan kualitas kode (B-04, B-05; P1)

1. Grafik mobile hanya menggambar record dengan `module_id` **dan** `module_version` yang sama. Gunakan rentang skor instrumen yang tetap dan label satuan/kategori; jika versi tidak diketahui atau hanya satu titik sebanding, tampilkan daftar riwayat tanpa garis tren. Periksa widget tren web untuk aturan yang sama. Tambahkan tes dengan dua modul dan dua versi.
2. Pindahkan `fetch` dari heart-rate, settings, dan SOAP ke `web/src/data/` melalui kontrak use case; pindahkan akses onboarding `localStorage` ke adapter data. Tinjau pemakaian `lottie-react`, dokumentasikan alasan mempertahankan/menghapusnya, dan sesuaikan allow-list hanya bila dependensi memang dipakai.

**Bukti selesai:** grafik tidak pernah menghubungkan skor lintas instrumen/versi; `npm run verify` lulus dengan aturan arsitektur aktif, diikuti build produksi web.

### Fase 4 — Pembuktian produk (B-06, B-07 dan kualitas kompetisi; P1–P2)

1. **Evaluasi RAG:** pisahkan metrik retrieval dari penilaian jawaban akhir. Buat set kasus tetap dengan versi korpus, expected outcome, pemeriksaan dukungan tiap klaim oleh kutipan, respons saat sumber tidak tersedia, dan rekaman kegagalan. Review aturan skrining dan status `approved_clinical` oleh penelaah yang identitas, versi, serta keputusan review-nya tercatat. Jangan mempromosikan konten seed yang belum disetujui.
2. **Alur nyata staging:** uji 3–5 perjalanan lengkap: keluhan → skrining → hasil pemeriksaan contoh → chat bersumber → ringkasan → tindakan/rujukan. Sertakan akun A/B, reload dan persistensi, consent, serta kegagalan AI/database. Gunakan data sintetis. Catat waktu alur, p50/p95 request inti, task completion, salah langkah, dan tangkapan layar/perangkat. Tetapkan ambang penerimaan sebelum mengukur.
3. **UI:** amati peserta awam menyelesaikan tugas utama di web dan ponsel; perbaiki kebingungan prioritas hasil, label risiko, sumber, CTA, error, dan aksesibilitas berdasarkan kegagalan tugas. Uji layar kecil dan perangkat nyata. Jaga satu alur demo utama yang selesai, bukan menambah menu baru.
4. **Paket juri:** uji APK/link demo dengan akun tanpa akses repo, jalankan petunjuk instalasi dari mesin bersih, tampilkan commit/build, versi korpus, status layanan, dan data contoh yang aman. Siapkan video fallback yang menunjukkan alur sebenarnya dan kegagalan layanan secara jujur.

**Bukti selesai:** laporan evaluasi berversi berisi kasus berhasil/gagal, rekaman staging dan metrik, hasil uji pengguna sebelum/sesudah, APK yang dapat diunduh juri, serta satu perintah verifikasi repo yang hijau.

## Gate rilis dan dependensi luar

| Gate | Syarat minimum |
|---|---|
| Keputusan skrining | Tidak ada `low` dari jawaban tidak lengkap; parity sumber katalog terbukti untuk semua modul; modul cacat ditolak. |
| Kedaruratan | Kasus berlabel dan batas negasi lulus; penelaah klinis menyetujui perubahan perilaku. |
| Data pasien | Staging membuktikan kepemilikan A/B, consent, persistensi, dan fallback. Tidak memakai data pasien nyata untuk demo. |
| Engineering | Backend regression, `npm run verify`, build web, analisis/tes Flutter dan smoke perangkat lulus; migrasi DB diuji di staging. |
| Klaim produk | Review medis dan evaluasi jawaban dibedakan dari tes kode; UI, performa, dan akses juri diuji nyata. |

Penelaah klinis, perangkat Android, staging Supabase, dan akun uji juri adalah dependensi eksternal. Tanpa itu, implementasi dapat selesai tetapi klaim ketepatan medis dan kesiapan demo tetap belum terverifikasi.

## Prioritas pelaksanaan berikutnya

1. Kunci tiga regresi P0 dan tulis kontrak schema serta respons `incomplete`.
2. Implementasikan migrasi katalog dan parity seed/adapter/engine; validasi jawaban final.
3. Perbaiki detektor red flag dengan set kasus yang ditelaah.
4. Selesaikan versi histori/grafik serta lima pelanggaran `arch:check`.
5. Jalankan pembuktian staging, evaluasi jawaban, uji pengguna, dan paket juri.

Perkiraan usaha audit (sekitar 1–3 hari untuk tiap P0) hanya mencakup implementasi terfokus. Migrasi, review klinis, uji perangkat, dan iterasi UI dapat memperpanjang jadwal; tanggal pengumpulan dan aturan lomba perlu dipastikan dari sumber resmi sebelum menetapkan kalender final.
