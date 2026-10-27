# 01 — Verifikasi Riset & Setup (M1, P0)

Banyak angka di riset awal (ukuran model, kecepatan, kuota) belum diukur sendiri. Fase ini memastikan fondasi benar sebelum membangun.

## A. Verifikasi Klaim
- [ ] **T1.1** Buka tiap repo model kulit (DefineDan, 36605958, sotoblanco). Catat: lisensi, arsitektur, input size, label, metrik yang dilaporkan, apakah bobot `.tflite` benar-benar tersedia.
  - DoD: tabel perbandingan di `docs/research/skin-models.md`; pilih 1 model atau putuskan latih ulang.
- [ ] **T1.2** Verifikasi lisensi dataset HAM10000/ISIC (per gambar; HAM10000 umumnya CC-BY-NC). Catat implikasi untuk lomba vs komersial.
  - DoD: catatan lisensi + atribusi di README.
- [ ] **T1.3** Cek kuota & nama model Gemini free tier terkini di dokumentasi resmi (model chat + embedding). Jangan pakai angka lama.
  - DoD: `docs/research/gemini-limits.md` dengan tanggal cek.
- [ ] **T1.4** Cari/unduh dokumen sumber RAG yang **boleh dipakai**: PPK Kemenkes (KMK 1186/2022), MedlinePlus, Fornas. Cek hak cipta/ketentuan pemakaian.
  - DoD: daftar sumber + status izin + URL resmi.
- [ ] **T1.5** Baca ulang ketentuan resmi lomba Traspac (deadline, format submit, kategori).
  - DoD: ringkasan di `docs/research/competition-rules.md`.
- [ ] **T1.6** Putuskan nasib rontgen: keluarkan dari MVP (rekomendasi) atau jadikan P2 dengan syarat.

## B. Setup Akun & Tooling
- [ ] **T1.7** Akun Supabase (project baru), catat URL + anon key + service key (simpan di `.env`, jangan commit).
- [ ] **T1.8** API key Google AI Studio.
- [ ] **T1.9** Install: Python 3.11+, Flutter SDK, Node 20+, Git; verifikasi `flutter doctor`.
- [ ] **T1.10** Inisialisasi git repo, `.gitignore` (env, model besar, build), branch `main` + `dev`.
- [ ] **T1.11** Siapkan perangkat Android nyata untuk uji (emulator tidak cukup untuk kamera/TFLite).

## Definition of Done Fase
Semua klaim kritis punya sumber/tanggal, akun siap, repo bersih, keputusan model kulit & status rontgen tercatat.
