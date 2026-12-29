# 05 — Kreativitas Ide & Nilai Solusi (Bobot 10%)

---

## 1. Analisis Masalah

Pasien di layanan primer Indonesia menghadapi tiga hambatan utama sebelum berkonsultasi ke faskes:
1. **Keluhan tidak terstruktur:** pasien sulit merangkum gejala awal atau menjawab pertanyaan anamnesis dasar saat datang ke Puskesmas/klinik.
2. **Kurangnya deteksi dini mandiri:** skrining penglihatan, pendengaran, kognitif, motorik/tremor, dan pemantauan kronis jarang tersedia dalam satu ekosistem terpadu.
3. **Risiko informasi medis palsu & keterlambatan gawat darurat:** pencarian gejala di internet sering tidak memisahkan keluhan ringan dari tanda bahaya (*red flag*).

---

## 2. Inovasi Utama di BantuSehat

1. **Ekosistem Wawancara Terpandu + Active Interviewer:**
   - **35 modul wawancara klinis** (**293 pertanyaan**, 23 kategori klinis) dengan logika percabangan `show_if` dan aturan risiko deterministik ([`backend/app/domain/screening/modules/`](../../backend/app/domain/screening/modules)).
   - **Active Interviewer** di chat klinis ([`helpers_mixin.py`](../../backend/app/application/use_cases/clinical_chat/helpers_mixin.py)) yang menggali pertanyaan lanjutan secara aktif lalu menautkan pasien ke modul skrining relevan.
2. **Deteksi Dini Multi-Modal dalam Satu Aplikasi:**
   - **16 alat dalam 5 domain di aplikasi Android** ([`early_detection_catalog.dart`](../../mobile/lib/presentation/widgets/early_detection/early_detection_catalog.dart)) dan katalog setara di web ([`early-detection-catalog.ts`](../../web/src/presentation/early-detection/early-detection-catalog.ts)), mencakup penglihatan (*Adaptive Staircase*, buta warna Ishihara, kontras, astigmatisme), pendengaran (Hughson-Westlake), daya ingat dan berpikir (8 tugas kognitif), gerak dan keseimbangan (Spiral FFT, ketuk jari, Romberg, tremor sensor IMU), serta pencatatan tubuh dan kehamilan (tensi, gula darah, IMT, suhu, SpO₂, tidur, gerakan janin).
   - **3 AI Medical Scanner** (DermaScan, WoundScan, LabScan LOINC) + **Detak Jantung PPG**.
3. **Keselamatan Fail-Closed & Kesinambungan Perawatan:**
   - Triase *red flag* deterministik sebelum LLM, RAG bersumber resmi (Kemenkes, WHO, BPOM), pengingat obat/luka via **Telegram & Web Push**, **konsultasi video Daily**, berbagi SOAP lewat QR, komunitas terverifikasi dokter, serta **SOS Darurat & profil ICE**.

---

## 3. Perbandingan Pendekatan Solusi

| Aspek | Layanan Telemedisin Umum | Aplikasi Catatan Kesehatan Pribadi | BantuSehat (Prototipe) |
|---|---|---|---|
| **Anamnesis Pra-Konsultasi** | Umumnya chat bebas tanpa struktur skrining | Tidak tersedia | 35 modul wawancara deterministik (293 pertanyaan) + *Active Interviewer* |
| **Deteksi Dini Multi-Modal** | Jarang terintegrasi di satu alur | Terbatas pada log manual | 13 modul web / 16 alat mobile + 3 AI Scanner + PPG kamera |
| **Keselamatan Triase** | Bergantung pada respons dokter/LLM | Tidak ada | Aturan *red flag* deterministik *fail-closed* + sitasi korpus resmi |
| **Jembatan ke Perawatan** | Chat / video berbayar | Ekspor catatan pasif | Radar faskes/apotek + pratinjau SOAP + SOAP yang dibagikan lewat QR + konsultasi video terjadwal + SOS 119 |
