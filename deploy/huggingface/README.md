---
title: MediCore AI HEALTY Backend
emoji: 🏥
colorFrom: blue
colorTo: green
sdk: gradio
sdk_version: 5.20.0
app_file: run.py
python_version: "3.12"
pinned: false
---

# MediCore AI - HEALTY Backend API (Gradio + FastAPI)

Backend API Terpadu Layanan Kesehatan Berstandar Nasional Kemenkes RI, BPOM, dan Permenkes No. 24/2022. API dijalankan sebagai FastAPI pada port 7860.

## Fitur Utama
1. **Pre-LLM Emergency Triage Gate & Anamnesis RAG** (KMK 1186/2022)
2. **LabScan LOINC Master & Nilai Kritis PIDK Kemenkes**, termasuk OCR gambar dan PDF hasil scan secara offline (PDF OCR dibatasi 10 halaman)
3. **DermaScan skrining lesi dengan perkiraan kotak fokus model** (bukan Grad-CAM; belum tervalidasi klinis independen)
4. **WoundScan 8-Tipe Luka, Derajat Luka Bakar, & P3K DOs/DON'Ts**
5. **Radar Faskes OpenStreetMap & Katalog Obat BPOM (FTS & Hybrid RRF)**
6. **Pratinjau ringkasan SOAP otomatis dengan fingerprint SHA-256 lokal** (bukan RME resmi, tanda tangan digital, atau verifikasi daring)

Hasil visi adalah skrining berbantuan AI dan dapat keliru. Fitur memerlukan kredensial Gemini dan Supabase yang dikonfigurasi di Secrets Space; tanpa provider, analisis gambar mengembalikan layanan tidak tersedia. Data fasilitas OSM adalah data komunitas. Jalankan hanya sebagai prototipe sampai sumber data, akurasi klinis, dan konfigurasi produksi diverifikasi.

## Endpoint Dokumentasi
- Swagger UI: `/docs`
- ReDoc: `/redoc`
- Healthcheck: `/health`
- Readiness: `/ready`

Komunitas dan konsultasi video memerlukan migrasi
`scripts/migration_community_consultation.sql` di Supabase. Tambahkan
`DAILY_API_KEY` hanya ke Secrets backend sebelum menguji ruang video. Tanpa
key tersebut endpoint masuk video mengembalikan 503; forum tetap dapat berjalan.
