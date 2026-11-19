# 07 — Safety, Keamanan & Evaluasi (M2–M9, P0)

## A. Safety & Evidence Engine
- [ ] **T7.1** Daftar red flag disusun dari sumber klinis (PPK/pedoman), dengan referensi per aturan; minta tinjauan tenaga kesehatan bila memungkinkan (guru/dokter/perawat kenalan).
- [ ] **T7.2** Gate input: modul hanya dipanggil untuk tipe input yang didukung.
- [ ] **T7.3** Template bahasa aman: tidak ada "kanker/bukan kanker", "Anda sehat", atau diagnosis definitif.
- [ ] **T7.4** Label empat jenis informasi di UI & PDF: temuan model, data terekstrak, referensi, inferensi/belum pasti.
- [ ] **T7.5** Uji adversarial: prompt injection lewat chat/OCR/gambar, permintaan dosis berbahaya, pertanyaan di luar domain.

## B. Keamanan & Privasi (UU PDP: data kesehatan = data pribadi spesifik)
- [x] **T7.6** Daftar ancaman STRIDE awal di `docs/security/threat-model.md`; item yang belum terbukti dan gate rilis dicatat eksplisit.
- [ ] **T7.7** Tidak ada secret di kode/repo (scan dengan gitleaks); `.env.example` saja.
- [ ] **T7.8** RLS diuji otomatis; bucket privat + signed URL berumur pendek.
- [ ] **T7.9** Validasi upload (tipe, ukuran, nama file), hapus metadata EXIF lokasi.
- [ ] **T7.10** Minimisasi data: simpan hanya jika user setuju; fitur hapus akun & data.
- [ ] **T7.11** Rate limit + proteksi penyalahgunaan API; HTTPS only.
- [ ] **T7.12** Halaman Kebijakan Privasi & Disclaimer (bahasa jelas); catat bahwa ini bukan alat diagnosis.
- [ ] **T7.13** Kaji ulang regulasi (UU 17/2023, UU PDP 27/2022, aturan software medis Kemenkes/BPOM) dari sumber resmi; tulis ringkasan dengan penafian "bukan nasihat hukum".

## C. Evaluasi (jujur & dapat diulang)
- [ ] **T7.14** **Retrieval:** hit@k pada 30–50 pertanyaan (lihat T2.11).
- [ ] **T7.15** **Sitasi:** persen jawaban yang sitasinya benar-benar mendukung klaim (cek manual sampel ≥ 30).
- [ ] **T7.16** **Lab:** akurasi ekstraksi nama/nilai/satuan pada ≥ 30 dokumen (sintetis/anonim); laporkan error per jenis.
- [ ] **T7.17** **Quality gate:** persen gambar yang benar ditolak/diterima pada set uji buatan sendiri.
- [ ] **T7.18** **Kulit:** evaluasi pada test split yang tidak dipakai training (hindari kebocoran: pisahkan per lesi/pasien); laporkan sensitivitas/spesifisitas per kelas + dampak domain shift pada foto HP (jika memungkinkan, uji dengan foto kamera nyata, tanpa data orang lain tanpa izin).
- [ ] **T7.19** **Red flag:** recall pada skenario darurat yang ditulis manual (≥ 30).
- [ ] **T7.20** **Latensi & biaya:** ukur p50/p95 per endpoint, latensi TFLite di perangkat.
- [ ] **T7.21** Tulis `docs/eval/REPORT.md`: metode, data, angka, keterbatasan. **Jangan** menyimpulkan "aman untuk klinis".

## DoD Fase
Semua angka di README/pitch punya sumber di laporan evaluasi; uji adversarial terdokumentasi; tidak ada secret bocor.
