# MediCore AI (HEALTY) — Spesifikasi Fitur Juara: Doctor Handshake & Dual-View RME

> **Dokumen Spesifikasi Teknis & Desain Produk**  
> **Target Kompetisi:** Traspac Competition 2027 (Web/Mobile Apps Developer)  
> **Status:** PROPOSED & READY FOR IMPLEMENTATION (22 November 2026)  
> **Topik:** Zero-Login Ephemeral Handshake (QR + 4-Digit PIN) & Dual-View UI (Pasien Awam vs Lembar Nakes Permenkes No. 24/2022)

---

## 1. Executive Summary & Nilai Strategis Kompetisi

### 1.1 Masalah Nyata di Faskes Indonesia (Puskesmas & Klinik BPJS)
1. **Beban Wawancara (Anamnesis):** Pasien masuk ruang periksa dengan keluhan yang berputar-putar, lupa riwayat obat, atau membawa dokumen lab tercecer. Dokter menghabiskan 10–15 menit hanya untuk wawancara awal dan mengetik di sistem faskes (SIMPUS/SIMRS), menyisakan waktu pemeriksaan fisik yang sangat sempit.
2. **Kewajiban Regulasi RME:** Permenkes No. 24/2022 mewajibkan seluruh faskes memiliki Rekam Medis Elektronik (RME) berstandar SOAP, namun nakes mengalami *burnout* karena beban entri data manual.
3. **Batas Legal AI dalam Kedokteran:** AI **dilarang secara hukum** menegakkan diagnosis final atau meresepkan obat keras (*Obat G-Keras*) tanpa supervisi dokter ber-SIP.

### 1.2 Solusi Juara: "Zero-Login Ephemeral Handshake"
HEALTY menjembatani kesenjangan ini dengan mekanisme **Doctor Handshake**:
* **Pasien di Rumah (Mobile):** Pasien melakukan skrining mandiri (Chat Triase AI, LabScan OCR, DermaScan/WoundScan). AI merangkumnya menjadi draf terstruktur.
* **Di Ruang Periksa (Handshake):** Pasien menekan tombol *"Tunjukkan ke Dokter"*, memunculkan QR Code dinamis + 4-digit PIN acak (berlaku 10 menit).
* **Dokter di Faskes (Web):** Dokter **tanpa perlu login/register** membuka tautan `healty.app/periksa`, memasukkan 4-digit PIN (atau scan QR dengan webcam laptop), dan seketika lembar periksa pasien (*Clinical Quick-Sheet*) terbuka di layar laptop.
* **Hasil Akhir:** Dokter memverifikasi draf dalam 30 detik, menekan *"Setujui Resep"*, dan resep resmi otomatis tersinkronisasi menjadi jam alarm minum obat di HP pasien.

---

## 2. Dual-View UI Architecture (Pasien vs Nakes)

Sistem memisahkan bahasa dan representasi data berdasarkan penggunanya:

```
                            +-----------------------------------+
                            |     CORE CLINICAL DATA BUNDLE     |
                            |   (Gejala, Lab, Foto, Draf RAG)   |
                            +-----------------------------------+
                                              |
                     +------------------------+------------------------+
                     |                                                 |
                     ▼                                                 ▼
       [ SISI PASIEN (FLUTTER MOBILE) ]                [ SISI DOKTER (NEXT.JS WEB) ]
       "Kartu Rangkuman Siap Periksa"                  "Lembar Review SOAP Permenkes 24/2022"
       - Bahasa Indonesia Awam & Empatik               - Terminologi Medis Baku & Kode ICD-10
       - Indikator Warna Status Gejala                 - Nilai Lab Out-of-Range Highlight Merah
       - Tombol Besar: "Buka Sesi Dokter"              - Tombol 1-Klik: "Salin Format SIMPUS"
       - Dynamic QR Code + PIN 4-Digit                 - Formulir Verifikasi Resep Dokter
```

### 2.1 Tampilan Pasien (Mobile Client)
* **Karakter Desain:** Frosted Glass, bahasa awam, tidak ada jargon medis yang menakutkan (*"Leukosit Tinggi"* dijelaskan sebagai *"Tanda adanya perlawanan infeksi"*).
* **Komponen Handshake:** Modal pop-up dengan hitung mundur 10:00 menit, QR Code SVG kontras tinggi, dan 4 digit PIN berukuran besar (misal: `7 4 1 9`).

### 2.2 Tampilan Dokter (Web Client: `/periksa`)
* **Karakter Desain:** Bersih, kontras tinggi, efisien, tipografi rapat namun terbaca jelas (*High-density Clinical View*).
* **Format SOAP Terstruktur:**
  * **S (Subjective):** Keluhan utama, onset waktu, riwayat penyakit terdahulu, riwayat alergi obat.
  * **O (Objective):** Hasil LabScan terpetakan (tabel parameter, satuan, nilai rujukan, badge merah jika *abnormal*), thumbnail lesi kulit/luka dengan anotasi kotak fokus.
  * **A (Assessment):** Rekomendasi diagnosis banding berbasis KMK 1186/2022 dengan kode ICD-10 terkait.
  * **P (Plan):** Usulan terapi obat bebas/terbatas, saran pemeriksaan penunjang, dan draf resep dokter.

---

## 3. Protokol & Alur Teknis Handshake (Zero-Trust Ephemeral Protocol)

```
[ Pasien (Mobile) ]                  [ Backend (FastAPI) ]                  [ Dokter (Next.js Web) ]
         │                                     │                                       │
         │ 1. POST /api/v1/handshake/create    │                                       │
         │    (Bearer Token Pasien + SOAP ID)  │                                       │
         ├────────────────────────────────────►│                                       │
         │                                     │ (Generate PIN 4 digit acak, mis: 7419)│
         │                                     │ (Hash PIN via bcrypt/SHA256 + salt)   │
         │                                     │ (Set TTL: 10 menit di Database)       │
         │ 2. Return {handshake_id, pin, exp}  │                                       │
         │◄────────────────────────────────────┤                                       │
         │                                     │                                       │
         │ Pasien tunjukkan PIN ke Dokter      │                                       │
         │ - - - - - - - - - - - - - - - - - - │ - - - - - - - - - - - - - - - - - - -►│
         │                                     │                                       │
         │                                     │ 3. POST /api/v1/handshake/claim       │
         │                                     │    {handshake_id, pin: "7419"}        │
         │                                     │◄──────────────────────────────────────┤
         │                                     │ (Validasi Hash PIN & Status != claimed)
         │                                     │ (Rate Limit: Maks 5x salah per IP)    │
         │                                     │                                       │
         │                                     │ 4. Return Encrypted SOAP Bundle       │
         │                                     ├──────────────────────────────────────►│
         │                                     │                                       │
         │                                     │                            Dokter review & isi
         │                                     │                            resep resmi obat
         │                                     │                                       │
         │                                     │ 5. POST /api/v1/handshake/complete    │
         │                                     │    {handshake_id, token, rx_items}    │
         │                                     │◄──────────────────────────────────────┤
         │                                     │ (Status -> COMPLETED, sesi hangus)    │
         │ 6. Polling/SSE Status Update        │                                       │
         │◄────────────────────────────────────┤                                       │
         ▼                                     ▼                                       ▼
   [ Alarm Resep Aktif ]                [ Sesi Dihapus ]                      [ Sesi Ditutup ]
```

---

## 4. Keamanan & Kepatuhan Regulasi (UU PDP No. 27/2022)

1. **Zero-Trust Physical Presence:** Data medis tidak dapat dibuka hanya dengan mengetahui URL. Pembacaan wajib memiliki 4 digit PIN yang hanya terlihat di layar fisik HP pasien di hadapan dokter.
2. **Ephemeral Lifetime (10 Menit):** Sesi handshake otomatis hangus (*expired*) setelah 10 menit atau seketika saat dokter menekan *"Selesai Periksa"*.
3. **Anti Brute-Force Rate Limiting:** Endpoint verifikasi PIN dibatasi maksimal 5 kali percobaan gagal per alamat IP. Jika melebihi batas, sesi langsung dibatalkan (*auto-burn*) dan IP dokter diblokir sementara selama 15 menit.
4. **Data Sanitization:** Alamat domisili lengkap dan NIK pasien tidak disertakan dalam bundle handshake; hanya inisial nama, usia, jenis kelamin, dan data klinis relevan.

---

## 5. Spesifikasi API Backend (FastAPI)

### 5.1 Endpoint Baru: Router `/api/v1/handshake`

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/handshake/create` | Bearer (Pasien) | Membuat sesi handshake baru, menghasilkan PIN 4 digit & QR payload. |
| `POST` | `/api/v1/handshake/claim` | Publik (Rate-limited) | Dokter memasukkan ID/PIN untuk mengunduh bundle SOAP sekali-baca. |
| `POST` | `/api/v1/handshake/complete` | Token Sesi Handshake | Dokter mengesahkan resep dan menutup sesi periksa. |
| `GET` | `/api/v1/handshake/status/{id}` | Bearer (Pasien) | Mobile mengecek apakah dokter sudah menyelesaikan periksa. |

### 5.2 Skema Database (PostgreSQL / Supabase Migration)

```sql
-- Migration: Create Doctor Handshake Sessions Table
CREATE TYPE handshake_status AS ENUM ('pending', 'claimed', 'completed', 'expired');

CREATE TABLE IF NOT EXISTS patient_doctor_handshakes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    pin_hash VARCHAR(128) NOT NULL,
    pin_salt VARCHAR(32) NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 0,
    encrypted_soap_payload JSONB NOT NULL,
    prescribed_medications JSONB NULL,
    doctor_notes TEXT NULL,
    status handshake_status NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '10 minutes')
);

CREATE INDEX idx_handshakes_expires ON patient_doctor_handshakes(expires_at) WHERE status = 'pending';
```

---

## 6. Skenario Demo 3 Menit di Hadapan Juri (The Champion Script)

Agar mendapatkan nilai tertinggi dari dewan juri, demo dipersiapkan dengan pembagian peran:

* **Menit 0:00 – 1:00 (Masalah & Sisi Pasien):**
  * Presenter membuka HP (Flutter): Menunjukkan simulasi pasien dengan keluhan nyeri dada mendadak hari ke-2 + hasil tes troponin/EKG diunggah ke LabScan.
  * *Red Flag Engine* mendeteksi status risiko tinggi secara instan. Pasien mengklik tombol *"Siapkan Konsultasi Faskes"*.
  * Layar HP memunculkan QR Code besar dan 4 digit PIN: `8 2 5 1`.

* **Menit 1:00 – 2:15 (Sisi Dokter & Zero-Login Handshake):**
  * Proyektor panggung menampilkan layar laptop (Next.js): Membuka `healty.app/periksa`.
  * Presenter berkata: *"Dokter di Puskesmas tidak perlu login atau buat akun baru. Cukup ketik PIN pasien: 8-2-5-1."*
  * **BAM!** Dalam 1 detik, layar monitor seketika berubah menampilkan lembar SOAP rapi: keluhan terstruktur, parameter lab abnormal menyala merah, dan draf diagnosa ICD-10.
  * Presenter menekan tombol *"Salin ke SIMPUS"* untuk membuktikan integrasi instan ke sistem faskes lama.

* **Menit 2:15 – 3:00 (Feedback Loop & Kepatuhan Minum Obat):**
  * Dokter di web mencentang 2 obat resep resmi lalu klik *"Verifikasi & Selesai"*.
  * Seketika HP pasien bergetar: Notifikasi *"Resep Dokter Terverifikasi"*.
  * Alarm minum obat (*Exact Alarm*) langsung terpasang di HP pasien tanpa pasien perlu menyetel jam manual.
  * Juri melihat satu siklus kesehatan lengkap (*Prevention → Triage → Clinical Handshake → Adherence*).

---

## 7. Roadmap Implementasi Bertahap

- [ ] **Fase 1 (Backend Core):** Router FastAPI `/handshake`, enkripsi payload PIN, migrasi Supabase, dan unit test anti-bruteforce (target 100% coverage).
- [ ] **Fase 2 (Web Next.js):** Route `/periksa`, komponen input 4-digit PIN dengan auto-focus, lembar tampilan SOAP responsif, tombol salin ke clipboard.
- [ ] **Fase 3 (Mobile Flutter):** Integrasi tombol di `SoapRmeScreen`, dialog pop-up QR dinamis + PIN 4 digit, polling status penyelesaian dokter.
- [ ] **Fase 4 (Sinkronisasi Resep):** Resep dari handshake otomatis dikonversi menjadi entri `PatientReminder` di SQLite dan alarm native Android.
