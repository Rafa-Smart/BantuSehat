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
   - **12 instrumen di Hub Web** ([`early-detection-hub.tsx`](../../web/src/presentation/early-detection/early-detection-hub.tsx)) & **9 instrumen interaktif di Hub Mobile** ([`early_detection_hub_screen.dart`](../../mobile/lib/presentation/screens/early_detection_hub_screen.dart)), mencakup penglihatan (*Adaptive Staircase*), pendengaran (Hughson-Westlake + DIN + THI-25), kognitif (8 tugas), motorik/tremor (Spiral FFT + IMU akselerometer/giroskop + Romberg 2D), dan pemantauan kronis/janin.
   - **3 AI Medical Scanner** (DermaScan, WoundScan, LabScan LOINC) + **Detak Jantung PPG**.
3. **Keselamatan Fail-Closed & Kesinambungan Perawatan:**
   - Triase *red flag* deterministik sebelum LLM, RAG bersumber resmi (Kemenkes, WHO, BPOM), pengingat obat/luka via **Telegram & Web Push**, *Doctor Handshake*, **konsultasi video Daily**, komunitas terverifikasi dokter, serta **SOS Darurat & profil ICE**.

---

## 3. Perbandingan Pendekatan Solusi

| Aspek | Layanan Telemedisin Umum | Aplikasi Catatan Kesehatan Pribadi | BantuSehat (Prototipe) |
|---|---|---|---|
| **Anamnesis Pra-Konsultasi** | Umumnya chat bebas tanpa struktur skrining | Tidak tersedia | 35 modul wawancara deterministik (293 pertanyaan) + *Active Interviewer* |
| **Deteksi Dini Multi-Modal** | Jarang terintegrasi di satu alur | Terbatas pada log manual | 12 instrumen web / 9 mobile + 3 AI Scanner + PPG kamera |
| **Keselamatan Triase** | Bergantung pada respons dokter/LLM | Tidak ada | Aturan *red flag* deterministik *fail-closed* + sitasi korpus resmi |
| **Jembatan ke Perawatan** | Chat / video berbayar | Ekspor catatan pasif | Radar faskes/apotek + pratinjau SOAP + *Doctor Handshake* + SOS 119 |
