# HEALTY — Spesifikasi: Pusat Deteksi Dini (Kartu Skrining + Wawancara Terpandu)

> **Status:** PROPOSED (22 November 2026) — belum ada kode. Menunggu persetujuan sebelum plan implementasi.
> **Slogan:** *Mencegah lebih baik daripada mengobati.*
> **Terhubung ke:** `2026-11-22-doctor-handshake-dual-view-spec.md` (hasil skrining = muatan Handshake).

---

## 1. Tujuan & Batasan Jujur

**Tujuan:** pasien memilih kartu penyakit → dijawab lewat wawancara ala dokter (anamnesis terpandu) → keluar **Kartu Hasil Skrining** (tingkat risiko + alasan + langkah berikut) → satu ketuk **Handshake** ke dokter sehingga dokter tidak mengulang pertanyaan.

**Batasan (wajib tampil di UI & dibela di depan juri):**
1. Ini **skrining risiko, bukan diagnosis**. Keluaran memakai bahasa "perlu pemeriksaan lanjutan", bukan "Anda menderita X".
2. Aturan skor **deterministik & dapat diaudit** (bukan tebakan LLM). LLM hanya dipakai untuk merangkai bahasa penjelasan, tidak menentukan tingkat risiko.
3. Isi pertanyaan & ambang skor harus **bersumber** (KMK 1186/2022, PNPK, pedoman Kemenkes/WHO, FINDRISC) dan **ditinjau tenaga kesehatan** sebelum diklaim valid. Sebelum ditinjau, modul berstatus `draft_unreviewed` dan UI menampilkannya.
4. Tidak ada klaim akurasi (%) tanpa data validasi. Hindari angka seperti "85%" — pakai tingkat: Rendah / Sedang / Tinggi / Darurat.

## 2. Katalog Modul (bertahap)

| Tahap | Modul | Inti skrining | Sumber acuan (verifikasi saat menulis) |
| :-- | :-- | :-- | :-- |
| MVP | **Diabetes** | Skor risiko (usia, lingkar perut, aktivitas, riwayat keluarga) + gejala 3P | FINDRISC / Kemenkes (Posbindu PTM) |
| MVP | **DBD (Dengue)** | Hari demam, nyeri retro-orbital, ruam/perdarahan, **tanda fase kritis** | Pedoman Dengue Kemenkes/WHO |
| MVP | **TBC** | Batuk ≥2 minggu, dahak/darah, keringat malam, BB turun, kontak erat | Pedoman skrining TB Kemenkes |
| MVP | **Malaria** | Riwayat ke daerah endemis, pola demam siklik, gejala penyerta | Pedoman Malaria Kemenkes |
| Lanjut | Hipertensi, Asam lambung/dispepsia, ISPA, Diare/dehidrasi, Stunting anak | — | Dipilih belakangan |

Modul baru = **satu berkas definisi data**, bukan kode baru (lihat §4). Itu menjawab "tinggal diperbanyak modulnya".

## 3. UI — Menjawab "Fitur Lain Kemana?"

Masalah: kartu penyakit jangan jadi satu-satunya isi layar. Solusi: **Beranda = hub**, kartu skrining jadi bagian utama tetapi bukan pengganti fitur lain.

```
┌ Beranda ─────────────────────────────┐
│ [Saya ▾ | Ibu | Ayah | Adik]         │  ← pengalih profil keluarga (tahap lanjut)
│ ⚠ Kartu tindak lanjut / pengingat    │  ← obat hari ini, skrining perlu diulang
│ ── Cek Kesehatan (Deteksi Dini) ──   │
│ [Diabetes][DBD][TBC][Malaria] ›lihat │  ← kartu skrining (fitur baru)
│ ── Alat Cepat ──                     │
│ [Baca Lab][Cek Kulit][Cek Luka]      │  ← LabScan / DermaScan / WoundScan
│ [Faskes Terdekat][SOS][Pengingat]    │
│ ── Ringkasan ──                      │
│ Paspor Kesehatan · Kepatuhan obat    │
└──────────────────────────────────────┘
Dock: Beranda · Cek · Chat · Radar · Catatan
```

- **Tab "Cek"** (menggantikan "Pindai" sebagai pintu): daftar semua kartu skrining + akses alat pindai.
- Fitur lama **dipanggil dari dalam wawancara**, bukan ditinggalkan:
  - Diabetes: "ada luka sulit sembuh?" → buka **WoundScan**; "punya hasil gula darah?" → buka **LabScan**.
  - DBD/TBC bertanda bahaya → tampilkan **SOS + Radar IGD**.
  - Hasil → **Handshake** ke dokter; resep dokter → **Pengingat Obat**.
- **Chat bebas** tetap ada untuk keluhan di luar katalog; bila gejala cocok modul, chat menawarkan "Mulai cek DBD?".

## 4. Arsitektur: Mesin Wawancara Berbasis Data

**Prinsip:** satu mesin generik + definisi modul sebagai data → konsisten dengan Clean Architecture & Ponytail.

```
Definisi modul (JSON/YAML, versi, status review, sumber)
        │
        ▼
Backend: ScreeningEngine (use case gemuk, aturan murni, tanpa LLM)
  - next_question(module, answers) → pertanyaan berikutnya (percabangan)
  - evaluate(module, answers)      → {risk_level, triggered_rules[], red_flags[], next_steps[]}
        │
        ▼
Klien (Flutter & Web): render kartu pertanyaan 1-per-1, tanpa logika medis di klien
```

### 4.1 Skema definisi modul (ringkas)
```
module: { id, title, version, review_status, sources[], disclaimer }
questions[]: { id, text_doctor_style, text_plain, type: single|multi|number|scale|photo|lab,
               options[], show_if: <kondisi atas jawaban>, red_flag_if: <kondisi>, why_asked }
rules[]: { id, when: <kondisi>, points | risk_level, explanation }
outcomes[]: { risk_level: low|medium|high|emergency, message, next_steps[], handoff: [wound|lab|radar|sos|handshake] }
```
- `why_asked`: tiap pertanyaan menjelaskan alasannya (mengurangi rasa diinterogasi, nilai edukasi).
- Red flag **selalu** mengalahkan skor (mis. tanda syok DBD → `emergency` langsung).

### 4.2 Endpoint (tipis)
- `GET /api/v1/screening/modules` — daftar kartu (+ status review).
- `POST /api/v1/screening/{module}/next` — jawaban sejauh ini → pertanyaan berikutnya / selesai.
- `POST /api/v1/screening/{module}/evaluate` — hasil akhir (deterministik).
- Hasil disimpan di rekam pasien (RLS, consent berlaku seperti fitur klinis lain) dan menjadi bagian bundle Handshake.

### 4.3 Integrasi
- **Handshake:** bundle SOAP bertambah bagian "Skrining Terpandu" (S = jawaban terstruktur, A = tingkat risiko + aturan yang terpicu). Dokter melihat *mengapa* risiko tinggi.
- **Reminder:** skrining berulang (mis. cek gula darah 3 bulan lagi) memakai sistem pengingat yang ada.
- **Profil keluarga:** `subject_profile_id` pada hasil (tahap lanjut; jangan blokir MVP).

## 5. Pengalaman Wawancara (UI Kartu)

- Satu pertanyaan per layar, pilihan jawaban besar (cocok lansia), progres "Pertanyaan 3 dari ±8", tombol **Kembali**, **Tidak tahu**, **Lewati**.
- Nada bahasa dokter yang empatik; `why_asked` ditampilkan ringkas.
- Kartu hasil: tingkat risiko (warna + ikon, bukan hanya warna), alasan terpicu, langkah berikut, tombol **Serahkan ke dokter**, **Cari faskes**, **Atur pengingat**.
- Mode darurat: bila red flag, layar langsung beralih ke instruksi darurat (SOS 119, Radar IGD) tanpa menyelesaikan sisa wawancara.
- **Opsional/lanjutan:** wawancara suara (STT/TTS) dan avatar video AI — ditunda, tidak masuk MVP.

## 6. Risiko & Mitigasi

| Risiko | Mitigasi |
| :-- | :-- |
| Konten medis salah/usang | Versi + `review_status`; minta tinjauan dokter/Puskesmas; tampilkan sumber |
| Pengguna menganggap hasil = diagnosis | Bahasa tingkat risiko, disclaimer tetap, tanpa persentase |
| Under-triage (risiko rendah padahal bahaya) | Red flag mengalahkan skor; ambang konservatif; uji kasus batas |
| Scope melebar (banyak penyakit) | MVP 4 modul; sisanya hanya menambah data |
| Privasi | Gunakan consent & RLS yang ada; jangan log jawaban klinis |

## 7. Pengujian

- **Tes kontrak modul:** setiap definisi valid (semua `show_if`/`rules` merujuk pertanyaan yang ada, tidak ada jalur buntu).
- **Tes aturan (tabel kasus):** per modul, kasus tipikal, batas ambang, dan setiap red flag → keluaran yang diharapkan.
- **Tes bahwa LLM tidak mengubah `risk_level`.**
- **Tes UI:** alur kartu penuh, tombol Kembali/Lewati, mode darurat, hasil → Handshake.

## 8. Fase Kerja

- [ ] **F0 — Konten:** tulis definisi 4 modul MVP dengan sumber; minta tinjauan tenaga kesehatan (paralel dengan F1).
- [ ] **F1 — Backend:** skema definisi, `ScreeningEngine`, 3 endpoint, tes tabel kasus.
- [ ] **F2 — Mobile:** tab Cek, layar wawancara kartu, kartu hasil, handoff ke WoundScan/LabScan/Radar/SOS.
- [ ] **F3 — Handshake:** masukkan hasil skrining ke bundle dokter.
- [ ] **F4 — Restrukturisasi Beranda** (hub §3) + saran modul dari Chat.
- [ ] **F5 — Web:** paritas wawancara & hasil di Next.js.
- [ ] **F6 (opsional):** profil keluarga, wawancara suara, modul tambahan.

## 9. Keputusan yang Dibutuhkan

1. Setuju MVP 4 modul (Diabetes, DBD, TBC, Malaria)? Atau ganti salah satu?
2. Apakah ada dokter/nakes (mis. di Puskesmas) yang bisa meninjau konten? Ini paling berpengaruh pada kredibilitas.
3. Urutan: skrining dulu, atau Handshake dulu? (Rekomendasi: skrining F0–F2 lalu Handshake, karena Handshake butuh muatan hasil.)
4. Profil keluarga masuk MVP atau tahap lanjut? (Rekomendasi: tahap lanjut.)
