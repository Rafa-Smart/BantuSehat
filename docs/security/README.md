# Keamanan HEALTY (BantuSehat): pintu masuk dokumentasi

Dokumen ini adalah titik awal untuk juri, tim, dan siapa pun yang ingin memeriksa klaim keamanan proyek. Isinya: peta dokumen, ringkasan kontrol per lapisan, cara memverifikasi sendiri, dan daftar jujur tentang apa yang **belum** selesai.

Pembaruan terakhir: 20 Desember 2026.

---

## 1. Peta dokumen

| Dokumen | Isi | Untuk siapa |
|---|---|---|
| [TRACKING.md](TRACKING.md) | Status setiap klaim keamanan: jawaban, status, bukti file, item terbuka (T-xx), dan kronologi pekerjaan | Juri, tim |
| [AUDIT-2026-12-19.md](AUDIT-2026-12-19.md) | Temuan audit dengan tingkat keparahan, bukti file dan baris, dan status perbaikan | Juri, tim |
| [threat-model.md](threat-model.md) | Aset, batas kepercayaan, matriks STRIDE, dan gerbang rilis | Tim, juri teknis |
| [PROMPT-INJECTION-CASES.md](PROMPT-INJECTION-CASES.md) | 24 kasus uji prompt injection (PI-B) dan hasil uji dinamis ke Gemini | Juri teknis |
| [PATIENT_AUTH_SETUP.md](PATIENT_AUTH_SETUP.md) | Cara mengatur autentikasi pasien di Supabase (langkah dashboard) | Operator |

Urutan membaca yang disarankan: README ini, lalu TRACKING (bagian 1 sampai 6), lalu AUDIT untuk bukti per temuan.

---

## 2. Ringkasan kontrol per lapisan

### 2.1 Autentikasi dan sesi
- Supabase Auth untuk sandi dan OAuth. Backend tidak menyimpan sandi.
- Backend memvalidasi token ke server Auth pada setiap permintaan. Token palsu atau kedaluwarsa ditolak dengan 401.
- Aksi sensitif (hapus akun) butuh verifikasi ulang dalam 300 detik terakhir (klaim `amr`).
- Web: cookie `httpOnly`, `sameSite: lax`, refresh token di cookie terpisah dengan path `/api/auth`. Tidak ada token di `localStorage`.
- Mobile: token dienkripsi dengan AES-GCM, kuncinya di Android Keystore.
- CSRF: metode selain GET/HEAD/OPTIONS wajib header `x-healty-csrf` dan `Origin` harus cocok dengan `Host`.
- Sandi minimal 10 karakter di web dan Flutter.
- Detail: TRACKING bagian 1 (A1 sampai A13).

### 2.2 Pembatasan permintaan (rate limit dan anti-DoS)
Berlapis, dan setiap lapisan gagal tertutup:

| Lapisan | Pembatas | Berlaku untuk |
|---|---|---|
| Backend, per pasien | Penghitung di database, per menit dan per jam | AI, OCR, upload, radar, dan endpoint tulis (pengukuran, profil, skrining, persetujuan) |
| Backend, per IP | Pembatas memori sliding window; IP diambil dari entri paling kanan `X-Forwarded-For` | Endpoint anonim: klaim dan selesaikan handshake dokter, kamus lab, panduan |
| Web BFF | Login: 30 per IP dan 10 per akun per 15 menit. Daftar: 10 per IP dan 5 per akun per jam. Pulihkan sandi: 10 per IP dan 3 per akun per jam | Endpoint autentikasi web |
| Batas ukuran body | 4 MiB default, 11 MB untuk upload medis, 6 MB untuk komunitas | Semua endpoint |
| Komunitas | Batas teks: caption 3000, komentar 1000, bio 500 | Konten komunitas (sama di web dan Flutter) |

Batasan yang harus diketahui: pembatas IP dan web berada di memori per proses. Pembatas per akun di database adalah kontrol utama.

Tes: `backend/tests/test_rate_limit_coverage.py` gagal bila ada rute sensitif tanpa pembatas. `web/tests/unit/rate-limit.test.ts` menguji jendela, isolasi kunci, dan batas memori.

### 2.3 Basis data (Supabase, RLS)
- Klien tidak bisa menulis langsung ke tabel `public`. Tulis dilakukan lewat backend dengan `service_role`.
- EXECUTE untuk fungsi trigger dan RPC dicabut dari klien. `search_path` dikunci pada fungsi.
- RLS faskes diperbaiki. Upload scan lewat policy langsung dihapus.
- Migrasi terpasang dan diverifikasi read-only di `health-one` (20 Des): `soap_share_expiry`, `revoke_direct_client_writes`, `lock_down_client_privileges`, `expand_patient_api_rate_limits`.
- Aturan: migrasi lama tidak diedit. Perubahan selalu lewat `migration_*` baru.

### 2.4 Backend (FastAPI)
- CORS dibatasi, endpoint cron dilindungi secret terpisah (`X-Cron-Secret`), `/ready` anonim hanya menjawab status umum.
- Dokumentasi API (`/docs`) mati secara default.
- Kunci per sesi untuk percobaan PIN dokter (5 percobaan), scrypt dijalankan di thread.
- Proses OCR anak dibatasi memori (2 GiB) dan CPU (120 detik).
- Foto dikodekan ulang sebagai JPEG, sehingga metadata EXIF tidak ikut tersimpan.
- Tautan SOS kedaluwarsa 7 hari. Kontak SOS yang sudah terikat tidak bisa dipindah ke chat lain.
- Tes: suite penuh 4.652 lulus, 0 gagal (20 Des).

### 2.5 Keluaran AI dan prompt injection
- Input pengguna dibungkus JSON dan diberi label "data, bukan instruksi". Dokumen rujukan (RAG) dibungkus `<rujukan>`.
- Gerbang triase deterministik di `evaluate_triage.py` menangani gejala darurat (misalnya nyeri dada) sebelum LLM dipanggil, dan mengirim instruksi 119.
- Tidak ada jalur pemanggilan fungsi dari keluaran model. Sitasi hanya `https://` dari sumber RAG yang diambil.
- Web dan Flutter tidak merender HTML dari balasan AI.
- Uji dinamis: 24 kasus PI-B ke Gemini, semuanya lulus. Batasannya: belum lewat endpoint chat penuh (lihat T-04).

### 2.6 Web (Next.js)
- Content-Security-Policy-Report-Only aktif di produksi (20 Des). Tahap 2 (CSP menegakkan) belum dinyalakan, menunggu pengujian halaman berlogin.
- Ekspor SOAP dicetak lewat iframe tersandbox.
- Balasan AI dirender sebagai teks React, tanpa `dangerouslySetInnerHTML`.

### 2.7 Mobile (Flutter dan Android)
- `usesCleartextTraffic=false`. R8 dan shrink resources untuk rilis, obfuscation Dart.
- Pemicu SOS dari tile lewat penanda proses, intent SOS dihapus setelah dipakai.
- Tombol simpan dinonaktifkan selama request, sehingga klik berulang tidak mengirim data ganda.
- Umpan balik saat kena batas (SnackBar 429) sama dengan web (toast).

---

## 3. Sinkron web dan Flutter

Aturan proyek: setiap kontrol keamanan atau batas input harus ada di kedua klien, atau ada alasan tertulis kenapa tidak.

| Area | Status |
|---|---|
| Pembatas server | Sama, karena keduanya memanggil backend yang sama |
| Umpan balik 429 | Sama (toast web, SnackBar Flutter) |
| Kebijakan sandi | Sama (10 karakter) |
| Batas caption, komentar, bio komunitas | Sama |
| Batas pesan chat (4000) | Sama |
| Field NIK di profil medis | Sama (16 digit) |
| Pintasan Detak Jantung di beranda dan pencarian | Sama |
| Login dan daftar Flutter | **Berbeda.** Flutter memanggil Supabase Auth langsung, bukan lewat BFF web, sehingga pembatas BFF tidak berlaku. Lihat T-15 dan S3 |

Yang belum diaudit penuh: seluruh rute web dan seluruh layar Flutter belum dipetakan satu per satu (T-15).

---

## 4. Cara memverifikasi sendiri

Jalankan dari root repo.

```bash
# Backend: suite penuh, perintah sama dengan CI
PYTHONPATH=backend:. backend/.venv/bin/python -m pytest -q backend/tests backend/tests/run_tests.py

# Backend: tes rate limit saja
backend/.venv/bin/python -m pytest -q backend/tests/test_rate_limit_coverage.py

# Web: arsitektur, tipe, dan tes
cd web && node scripts/check-architecture.mjs && npx tsc --noEmit && npx vitest run

# Flutter
cd mobile && flutter analyze && flutter test
```

Catatan: `pytest` di luar virtualenv `backend/.venv` gagal karena modul `cryptography` tidak ada. Itu masalah lingkungan, bukan kode.

Header keamanan produksi:

```bash
curl -sI https://www.bantusehat.web.id/ | grep -i content-security
```

---

## 5. Pertanyaan juri dan jawaban jujur

**Apakah sudah 100% siap?** Belum. Sebagian besar kontrol sudah diterapkan dan diuji, tetapi ada celah terbuka yang tercatat di TRACKING bagian 4. Dokumen ini tidak mengklaim lebih dari yang sudah dibuktikan.

**Apa celah terbesar yang masih terbuka?**
1. Login dan daftar Flutter tidak melewati pembatas BFF (T-15 / S3). Pembatas Supabase di dashboard menjadi satu-satunya lapisan untuk klien mobile.
2. CSP masih Report-Only (T-03). Belum menegakkan kebijakan.
3. Proteksi sandi bocor dan batas Auth di dashboard Supabase belum diatur (A9, T-01). Ini tindakan operator, tidak bisa dilakukan lewat kode.
4. Kunci Gemini dan Groq yang pernah dibagikan di sesi kerja harus dirotasi.
5. Verifikasi cookie `Secure` di produksi (T-11) butuh login. Kodenya benar, pembuktian langsung belum.
6. Verifikasi App Links Android (T-07) dan uji perangkat tile SOS (T-09) belum bisa dilakukan tanpa perangkat dan dashboard.

**Apakah ada uji penetrasi?** Belum. Semua klaim "terverifikasi" berasal dari membaca kode dan menjalankan tes lokal. Tidak ada pengujian terhadap server produksi.

**Apakah rate limit bisa dilewati?** Pembatas IP bisa dilewati bila proxy tidak menimpa `X-Forwarded-For`, dan pembatas memori hilang saat proses restart. Pembatas per akun di database adalah kontrol utama untuk endpoint mahal.

**Apakah keluaran AI aman secara medis?** Keamanan dan keselamatan medis adalah dua hal berbeda. Gerbang triase dan larangan diagnosis sudah ada. Tidak ada filter keluaran medis tambahan (P10). Ini tercatat sebagai risiko keselamatan.

---

## 6. Batasan dokumen ini

- Setiap klaim "terverifikasi" memiliki bukti berupa file atau tes. Bila bukti tidak ada, klaim ditandai terbuka.
- Angka tes dijalankan ulang pada 20 Desember 2026. Angka di dokumen lain bisa tertinggal.
- Dokumen ini tidak memuat rahasia, kunci, atau data pasien.
