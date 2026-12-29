# 01 — Logika Code (Bobot 15%)

Dokumen ini memetakan algoritma inti, *decision tree*, penanganan *edge case*, dan validasi pada BantuSehat beserta pengujian otomatis yang memverifikasinya.

---

## 1. Decision Tree Triase Red-Flag (Fail-Closed)

Sebelum memanggil LLM atau RAG, [`conduct_clinical_chat.py`](../../backend/app/application/use_cases/conduct_clinical_chat.py) mengevaluasi gejala darurat secara deterministik. Jika gejala darurat terdeteksi atau layanan eksternal gagal, sistem melakukan eskalasi aman (*fail-closed*).

```mermaid
flowchart TD
    IN["Input Keluhan Pasien + Riwayat"] --> RED{"Deteksi Red-Flag Deterministik"}
    RED -- "Ya (nyeri dada, sesak berat, pingsan, dll.)" --> SOS["Level: EMERGENCY / IGD Segera + Instruksi 119"]
    RED -- "Tidak" --> RAG["Pencarian Vektor Korpus Klinis (pgvector)"]
    RAG --> LLM{"Panggil Gemini + Active Interviewer"}
    LLM -- "Sukses" --> CITE["Validasi & Bind Sitasi Resmi + Pertanyaan Tindak Lanjut"]
    LLM -- "Gagal / Timeout" --> FB["Fallback Aman Terstruktur + Tandai Keterbatasan"]
```

---

## 2. Mesin Wawancara Klinis (`ScreeningEngine`) & Active Interviewer

### A. 35 Modul Wawancara Deterministik (293 Pertanyaan)
[`ScreeningEngine`](../../backend/app/application/use_cases/screening/screening_engine.py) memuat **35 modul JSON** di [`backend/app/domain/screening/modules/`](../../backend/app/domain/screening/modules) yang mencakup **23 kategori klinis** dengan total **293 pertanyaan** (**9 pertanyaan bercabang adaptif `show_if`**):

```mermaid
flowchart LR
    MOD["Pilih Modul (31 approved_clinical, 4 public_preview)"] --> GATE{"Cek PUBLIC_REVIEW_STATUSES"}
    GATE -- "Tidak Lolos" --> ERR["409 ScreeningModuleUnavailable"]
    GATE -- "Lolos" --> NEXT["next_question(): Evaluasi show_if (all/any/not/equals/in/gte/lte)"]
    NEXT -- "Ada Pertanyaan Aktif" --> ASK["Tampilkan Pertanyaan Berikutnya"]
    NEXT -- "Selesai" --> VAL["validate_screening_answers()"]
    VAL --> RISK["Evaluasi risk_rules Deterministik -> Tingkat Risiko + Langkah Lanjut"]
```

- **Operator kondisi `show_if`:** `all`, `any`, `not`, `equals`, `not_equals`, `in`, `contains`, `contains_any`, `contains_all`, `greater_than_or_equal`, `less_than_or_equal`.
- **Active Interviewer di Chat Klinis:** [`helpers_mixin.py`](../../backend/app/application/use_cases/clinical_chat/helpers_mixin.py) melacak konteks pasien yang sudah diketahui (`_collect_known_context`), mengekstrak & menduplikasi pertanyaan tindak lanjut terstruktur (`_augment_and_dedup_follow_up_questions`), dan merekomendasikan modul skrining yang relevan (`_match_screening_action`).

---

## 3. Algoritma Deteksi Dini Multi-Modal

| Instrumen | Lokasi Kode | Algoritma Inti |
|---|---|---|
| **Ketajaman Penglihatan** | [`visual-acuity-staircase.ts`](../../web/src/domain/services/visual-acuity-staircase.ts) | *Adaptive Staircase* 1-up 2-down logMAR (Tumbling E & Landolt C) + konversi Snellen |
| **Pendengaran (nada murni)** | [`hearing-screening.ts`](../../web/src/domain/services/hearing-screening.ts), [`hearing_screening_service.dart`](../../mobile/lib/domain/services/hearing_screening_service.dart) | Prosedur Hughson-Westlake (250–8000 Hz, *catch trials*) dengan kalibrasi perangkat ([`hearing_calibration.dart`](../../mobile/lib/domain/services/hearing_calibration.dart)) |
| **Kognitif (8 Tugas)** | [`cognitive-screening.ts`](../../web/src/domain/services/cognitive-screening.ts) | PVT reaksi, memori 5 kata, TMT-A/B, Stroop, rentang digit, pencocokan simbol, gambar jam |
| **Motorik & Tremor IMU** | [`motor-assessment.ts`](../../web/src/domain/services/motor-assessment.ts), [`hand_tremor_screen.dart`](../../mobile/lib/presentation/screens/hand_tremor_screen.dart) | Spiral Archimedes FFT (3–12 Hz), *fatigue slope* 5-bin, *Hann-windowed PSD* (1–15 Hz) akselerometer/giroskop |
| **Pencarian RAG** | [`stage_retrieval.py`](../../backend/app/application/use_cases/clinical_chat/stage_retrieval.py) | Kesamaan kosinus `pgvector` (`match_medical_guidelines`), ambang 0,65 lalu 0,50, maksimal 4 pedoman yang sudah disetujui |

---

## 4. Matriks Edge Case → Validasi → Pengujian

| Edge Case | Mekanisme Validasi | Berkas Tes |
|---|---|---|
| Jawaban wajib skrining belum lengkap saat evaluasi | `validate_screening_answers()` menolak sebelum hitung risiko | [`test_screening.py`](../../backend/tests/test_screening.py) |
| Pertanyaan bersyarat `show_if` tidak aktif ikut terkirim | `active_screening_answers()` mengabaikan jawaban non-aktif | [`test_screening_wave2.py`](../../backend/tests/test_screening_wave2.py) |
| Modul belum lolos review klinis | `ScreeningModuleUnavailable` (HTTP 409) | [`test_screening_audit_regressions.py`](../../backend/tests/test_screening_audit_regressions.py) |
| LLM chat gagal / mengarang sitasi | `_sanitize_and_bind_citations()` & `_build_safe_fallback_reply()` | [`test_chat_active_interviewer.py`](../../backend/tests/unit/test_chat_active_interviewer.py) |
| Input nilai penglihatan/pendengaran/kognitif ekstrem | Boundary checks di domain services web | `web/src/domain/services/__tests__/` |
