# HEALTY — Spesifikasi Ekosistem Lanjutan: Optical PPG Pulse, Multi-Profil Keluarga, Voice Chat, & Offline Emergency

> **Dokumen Spesifikasi Arsitektur & Desain Produk**  
> **Tanggal:** 23 November 2026  
> **Status:** PROPOSED & TERINTEGRASI (Siap Dieksekusi Bertahap)  
> **Prinsip Utama:** *Zero-Gimmick Clinical Utility & 100% Scientific Grounding.*

---

## 1. Executive Summary & Integrasi Ekosistem

Dokumen ini melengkapi spesifikasi sebelumnya (`2026-11-22-doctor-handshake-dual-view-spec.md` dan `2026-11-22-guided-screening-cards-spec.md`) dengan 5 pilar fitur pendukung yang memperkuat HEALTY sebagai platform kesehatan komprehensif:

```
                            +-----------------------------------------------+
                            |              HEALTY APP CORE                  |
                            +-----------------------------------------------+
                                                    |
         +------------------+-----------------------+-----------------------+------------------+
         |                  |                       |                       |                  |
         ▼                  ▼                       ▼                       ▼                  ▼
[ 1. OPTICAL PPG ]   [ 2. MULTI-PROFIL ]    [ 3. VOICE/VISION CHAT ]  [ 4. BENTROK OBAT ] [ 5. CPR OFFLINE ]
Sensor Denyut Nadi   1 Akun Induk, Banyak   Bicara Santai + Foto      Deteksi Interaksi   Metronome 110 BPM
Kamera + Flash       Profil Anggota         di Dalam Obrolan          Obat Bahaya BPOM    Panduan Siaga P3K
(Integrasi Klinis)   (Saya, Ibu, Ayah)      (Empatik Dokter)          (PIONAS Engine)     (Tanpa Internet)
```

---

## 2. PILAR 1: Optical PPG Pulse Sensor (Cek Denyut Nadi via Flash Kamera)

### 2.1 Landasan Ilmiah (Bebas Gimmick)
* **Klaim yang Valid:** Mengukur **Denyut Nadi Istirahat (Resting Heart Rate dalam BPM)** dan mendeteksi keteraturan irama denyut nadi (*pulse rhythm regularity*).
* **Batasan Medis (Anti-Hoaks):** Sistem **TIDAK PERNAH** mengklaim mengukur tekanan darah (hipertensi mmHg). Hal ini ditegaskan secara eksplisit pada disclaimer layar.
* **Tingkat Akurasi:** Menggunakan metode ekstraksi kanal merah (*Red Channel Photoplethysmography*) dengan margin error $\le \pm 2$ BPM dibandingkan pulse oximeter medis dalam kondisi jari diam stabil selama 15–20 detik.

### 2.2 Penempatan Klinis: Kapan Fitur Ini Muncul di Kartu Skrining?
Fitur ini **tidak muncul sembarangan**, melainkan otomatis dipanggil saat pasien mengisi kartu penyakit yang secara medis membutuhkan data denyut nadi:

1. **Pada Kartu Demam Berdarah (DBD) — Deteksi Dini Tanda Syok (DSS):**
   * *Alasan Medis:* Pada fase kritis DBD (hari ke-3 s.d. 5), kebocoran plasma memicu penurunan tekanan darah yang dikompensasi tubuh dengan denyut jantung cepat tetapi lemah (*Takikardia Kompensatorik* > 100–120 BPM).
   * *Pemicu Wawancara:* *"Demam anak Anda turun di hari ke-4 dan tampak lemas? Mari tempelkan jari pada kamera untuk memeriksa apakah detak nadinya terlalu cepat."*
2. **Pada Kartu Skrining Jantung & Kecemasan (Palpitasi / Aritmia):**
   * *Alasan Medis:* Pasien mengeluh dada berdebar-debar tidak beraturan.
   * *Pemicu Wawancara:* Pasien langsung diarahkan mengukur denyut nadi 20 detik untuk memverifikasi apakah irama detak jantung teratur atau ireguler.
3. **Pada Pasien Demam Tinggi (Deteksi Dehidrasi / Toksisitas Sistemik):**
   * Menilai rasio peningkatan denyut nadi terhadap suhu tubuh.

### 2.3 Pipeline Algoritma Pemrosesan Sinyal (Flutter Native)
```
[ Kamera Belakang + LED Flash Menyala ]
                  │
                  ▼
[ Stream Frame Kamera (30 FPS, Format YUV420 / BGRA) ]
                  │
                  ▼
[ Hitung Rata-rata Intensitas Kanal Merah per Frame: I(t) ]
                  │
                  ▼
[ Quality Gate / Deteksi Jari ]:
  - Jika rata-rata Merah < 0.85 ──► Peringatan: "Tutup kamera & flash sepenuhnya"
  - Jika Motion Variance > Ambang  ──► Peringatan: "Tahan jari Anda, jangan goyang"
                  │
                  ▼
[ Digital Bandpass Filter (Butterworth 0.7 Hz – 3.5 Hz) ]
  (Menghilangkan getaran tangan & noise frekuensi tinggi, rentang 42 – 210 BPM)
                  │
                  ▼
[ Peak Detection dengan Dynamic Threshold & Moving Average ]
                  │
                  ▼
[ Keluaran Real-Time ]:
  - Live Pulsating Waveform (Grafik EKG-like berdenyut halus)
  - Angka BPM Stabil (dihitung dari rata-rata 10 interval puncak terakhir)
  - Klasifikasi Klinis: Normal (60–100 BPM), Bradikardia (<60 BPM), Takikardia (>100 BPM)
```

---

## 3. PILAR 2: Multi-Profil Keluarga (Family Health Vault)

### 3.1 Masalah Nyata
Pengguna aplikasi di Indonesia umumnya adalah anak muda atau ibu rumah tangga, namun yang sering memerlukan pemantauan kesehatan adalah orang tua (lansia) atau anak kecil (balita).

### 3.2 Arsitektur Data (1 Akun Induk, Multi Anggota)
* Login master tetap menggunakan **Supabase Auth (Google OAuth / Email)**.
* Di bawah akun master, terdapat tabel `patient_family_profiles`:
  ```sql
  CREATE TABLE IF NOT EXISTS patient_family_profiles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      account_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      name VARCHAR(100) NOT NULL,
      relationship VARCHAR(30) NOT NULL, -- 'self', 'mother', 'father', 'child', 'spouse', 'other'
      birth_date DATE NOT NULL,
      gender VARCHAR(10) NOT NULL,
      blood_type VARCHAR(5) NULL,
      known_allergies TEXT[] DEFAULT '{}',
      is_default BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT now()
  );
  ```
* **Isolasi Penuh:** Catatan rekam medis SOAP, riwayat hasil lab, dan alarm pengingat obat terikat pada `profile_id`, sehingga riwayat obat hipertensi Ibu tidak bercampur dengan pengingat vitamin anak.
* **UX Switcher:** Tombol avatar di sudut kanan atas memungkinkan pergantian profil 1-klik dengan transisi instan tanpa logout.

---

## 4. PILAR 3: Multimodal Voice & Photo Clinical Chatbot

### 4.1 Voice-to-Voice Empatik Dokter
* **Speech-to-Text (STT):** Memanfaatkan Web Speech API di Web dan `speech_to_text` native di Android dengan lokalisasi Bahasa Indonesia (`id-ID`). Pasien dapat bercerita keluhan secara lisan dengan bahasa sehari-hari.
* **Text-to-Speech (TTS):** Respons anamnesis dari Gemini dibacakan dengan nada suara dokter yang hangat, tenang, dan empatik (`flutter_tts`), sangat ramah bagi pasien lansia atau yang sedang pusing berat.

### 4.2 Lampiran Foto di Dalam Obrolan (Vision Chat)
* Di kolom input chat, tersedia tombol kamera/galeri untuk melampirkan:
  1. Foto kemasan/strip obat yang sedang diminum.
  2. Foto ruam kulit / luka.
  3. Foto struk/lembar hasil lab.
* Backend mengirim gambar dan prompt ke model Gemini Flash Vision secara terenkripsi, lalu menyajikan interpretasi terpadu di dalam gelembung obrolan yang sama.

---

## 5. PILAR 4: Smart Drug Conflict Checker (Pemeriksa Bentrok Obat BPOM)

### 5.1 Mekanisme Deteksi Bahaya Polifarmasi
Sistem memanfaatkan basis data interaksi obat yang telah di-seed dari **BPOM PIONAS & Fornas Kemenkes**:
* Pengguna memasukkan 2 atau lebih nama obat (atau memilih dari daftar obat aktifnya).
* Rule Engine memeriksa matriks interaksi obat (*Drug-Drug Interaction*):
  * 🟢 **Aman:** Tidak ditemukan interaksi klinis yang signifikan.
  * 🟡 **Peringatan Waktu Konsumsi:** Wajib diberi jeda minimal 2 jam (contoh: *Antasida/Susu* mengikat *Ciprofloxacin/Tetrasiklin* sehingga penyerapan antibiotik gagal).
  * 🔴 **Bahaya Kontraindikasi Fatal:** Contoh: *Aspirin / NSAID* bersamaan dengan *Warfarin/Pengencer Darah* (risiko tinggi perdarahan saluran cerna masif), atau dobel dosis *Parasetamol* dari obat flu berbeda (risiko gagal hati akut).

---

## 6. PILAR 5: Offline Emergency First-Aid & CPR Metronome

### 6.1 Bantuan Hidup Dasar (BHD) Tanpa Internet
Saat perangkat berada di daerah tanpa sinyal (blank spot) atau saat koneksi terputus:
* Modul darurat beralih 100% ke aset lokal (*SQLite + local assets*).
* **Buku Saku P3K Interaktif:** Panduan terarah bergambar untuk penanganan darurat:
  * Orang tersedak (*Heimlich Maneuver* pada dewasa dan bayi).
  * Pertolongan pertama gigitan ular berbisa (imobilisasi tanpa menyayat/mengisap luka).
  * Penanganan luka bakar & patah tulang.
* **CPR Metronome Interaktif:**
  * Menghasilkan ketukan audio ritmis frekuensi stabil **110 BPM** (rentang rekomendasi AHA/Kemenkes: 100–120 kompresi per menit).
  * Dilengkapi panduan visual denyut warna kontras tinggi dan instruksi teks: *"Tekan dada sedalam 5–6 cm di tengah tulang dada, biarkan dada mengembang sempurna setiap ketukan."*

---

## 7. Roadmap Implementasi Bertahap (Superpowers TDD)

- [ ] **Fase 1 (PPG Pulse Sensor):** Buat service ekstraksi frame kamera di Flutter, algoritma filter Butterworth, pengujian konsistensi BPM dengan simulator sinyal sintetis, dan integrasikan kartu pemicu denyut nadi di skrining DBD/Jantung.
- [ ] **Fase 2 (Multi-Profil Keluarga):** Migrasi DDL Supabase `patient_family_profiles`, update RLS, buat UI Family Switcher di AppBar, dan tambahkan parameter `profile_id` pada setiap alur rekam medis.
- [ ] **Fase 3 (Voice & Vision Chat):** Integrasikan STT/TTS pada `ChatScreen`, aktifkan upload gambar langsung di percakapan, dan format respons ramah pendengaran.
- [ ] **Fase 4 (Drug Conflict Checker):** Endpoint backend `/api/v1/pharmacy/check-conflicts`, integrasi rule BPOM PIONAS, dan kartu peringatan interaksi obat.
- [ ] **Fase 5 (Offline CPR & P3K):** Halaman lokal BHD offline, audio generator metronome 110 BPM, dan tombol dial cepat darurat 119.
