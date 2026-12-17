# Perbaikan 5 Bug BantuSehat (Web + Flutter + Backend) — Rencana Implementasi

> **Untuk agen pelaksana:** WAJIB pakai `superpowers:subagent-driven-development` atau `superpowers:executing-plans`. Langkah memakai checkbox (`- [ ]`). Tiap Workstream (WS) berdiri sendiri dan bisa dirilis terpisah.

**Tujuan:** Memperbaiki 5 masalah yang dilaporkan: hasil scan sulit dipahami orang awam, fitur "perjalanan" tidak terpakai optimal, halaman Catatan Flutter lambat/gagal, tautan Telegram Flutter lewat browser, dan Radar hanya menampilkan faskes terverifikasi.

**Arsitektur:** Tetap Clean Architecture + Ponytail (lihat `ARCHITECTURE.md`). Logika bisnis ke domain/use case, router/screen tipis, dependensi hanya lewat composition root. File > batas dipecah per tanggung jawab.

**Stack:** FastAPI (Python), Next.js 15 + TypeScript (vitest), Flutter/Dart (flutter_test), Supabase.

**Spec:** Pesan pengguna 2026-12-17 (lima poin). Hasil analisis akar masalah ada di bagian "Akar Masalah" tiap WS.

## Global Constraints

- Bahasa pasien: Indonesia sehari-hari. Dilarang di layar pasien: "ABCDE", "HAM10000", "Sp.DVE", "LOINC", "kelas", "melanosit", singkatan klinis tanpa penjelasan.
- Backend gate (`backend/tests/test_ponytail_architecture.py`): fungsi ≤ 60 baris, file `.py` ≤ 400 baris, handler router ≤ 40 baris, `domain`/`application` tanpa `httpx|PIL|supabase|app.infrastructure|app.presentation`, `presentation` tanpa `app.infrastructure`.
- Web gate (`web/scripts/check-architecture.mjs`): `domain` tanpa `react|next|@/data|@/presentation`, tanpa `fetch`/`localStorage`; tanpa dependensi npm baru.
- Mobile: `domain` Dart murni (tanpa Flutter/HTTP), akses data lewat `i_*.dart` + `ServiceLocator`. Tanpa paket pub baru kecuali disebut eksplisit (tidak ada di rencana ini).
- Konvensi: file baru satu tanggung jawab, target < 250 baris; file yang disentuh dan sudah > 400 baris (`scanner_hub_screen.dart` 2275, `radar_screen.dart` 1369) dipecah di task yang menyentuhnya, bukan ditambah.
- Hanya ubah file yang relevan. Jangan commit/push tanpa diminta; langkah "Commit" di bawah dijalankan hanya bila pengguna setuju.
- Prompt vision (`skin_prompts.py`, `wound_prompts.py`) adalah kontrak keselamatan "byte-for-byte stable": mengubahnya wajib memperbarui tes yang mengunci isinya dan dicatat di PR.

Perintah verifikasi (dari root repo):
```bash
PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/ -q
cd web && node scripts/check-architecture.mjs && npm test
cd mobile && flutter analyze && flutter test
```

## Review Focus (kasus yang paling mungkin menggigit dan belum tertulis di spec)

1. Foto bukan kulit/luka/dokumen (kucing, pemandangan, layar hitam, selfie wajah): harus menghasilkan kartu "tidak bisa dinilai + cara memotret ulang", bukan error merah atau diagnosis paksa. (WS1 T1, T3)
2. PDF/foto lab tanpa parameter terbaca: pesan ramah + tips, tidak membuang file tanpa penjelasan, tidak tersimpan ke DB. (WS1 T2)
3. Dua scan tab sama dalam satu perjalanan (derma dua kali): ID rekam lama tidak boleh hilang diam-diam. (WS2 T1)
4. Pengguna menutup pill saat chat sedang berjalan atau SOAP sedang disimpan: konteks tidak boleh terhapus di tengah proses. (WS2 T3)
5. Overpass mengembalikan HTTP 200 berisi XML error (terbukti terjadi pada `overpass.private.coffee`): harus dianggap gagal dan pindah mirror. (WS5 T1)

---

## Akar Masalah (hasil analisis kode; belum direproduksi di perangkat)

| # | Temuan | Bukti |
|---|--------|-------|
| 1 | Hasil scan disusun untuk klinisi: panel ABCDE, "Kelas terdekat menurut model: nv", skor %, disclaimer UU, `kemenkes_triage` berisi "Sp.DVE/biopsi/Mohs". Foto non-medis: wound `not_wound` memicu `ValueError` bila deskripsi < 20 huruf (`analyze_wound._extract_wound_description`, dipanggil dua kali termasuk di `_explain`); lab tanpa parameter melempar `ValueError` mentah. | `analyze_skin_lesion.py`, `scan_explanation.py`, `dermascan_taxonomy.py`, `normalize_lab_report.py:40`, web `derma-results-view.tsx`, Flutter `scanner_result_cards.dart` |
| 2 | Pill perjalanan di Flutter hanyalah `Card+ListTile` besar yang ditempel terpisah di 3 layar (chat, hub scan, SOAP), tanpa X di hub scan & SOAP. `attachScanToJourney` hanya menyimpan `tab,label,urgency`: **tidak ada `recordIds`**, jadi SOAP tidak bisa menarik hasil scan; chat hanya menerima `label` singkat. `consultationId` chat tidak ditautkan ke perjalanan. Web: banner `flex-col` + 3 tombol `min-h-11` + konfirmasi 2 langkah = besar di ponsel. | `scanner_hub_screen.dart:2225`, `soap_rme_screen.dart:260`, `chat_screen.dart:654`, `journey_nav_part.dart:54`, `active-journey-banner.tsx` |
| 3 | Layar Catatan Flutter saat dibuka memanggil `loadSoapPreview()` = `POST /soap/preview` (menyusun & **menyimpan** dokumen baru tiap dibuka, tanpa ID scan) dengan timeout default 25 dtk (`ApiClient.timeoutDuration`); error `e.toString()` ditampilkan di kartu merah. Web justru membuka dengan `GET /soap/history` + `GET /soap/history/{id}` (ringan). | `soap_rme_screen.dart:34-40`, `radar_medicine_soap_part.dart:210`, `medical_remote_datasource.dart:306`, `use-soap-screen.ts:95-112` |
| 4 | Flutter membuka `webSettingsTelegramUrl` di browser eksternal: Telegram Login Widget hanya jalan di web dan memakai sesi web (akun bisa berbeda / belum login). Webhook sudah punya pola `/start sos_<token>` yang bisa dipakai ulang. | `profile_settings_screen.dart:160`, `telegram_router.py:166-180` |
| 5 | Uji langsung 2026-12-17: `maps.vk.com` → HTTP 504; `overpass.private.coffee` → HTTP 200 berisi XML "runtime error ... osm3s_osm_base" (gateway memanggil `resp.json()` → gagal → lanjut); hanya 2 mirror, timeout 10 dtk, bbox min 10 km. Saat OSM gagal, yang tampil hanya baris direktori Kemenkes (`is_verified`, host `kemkes.go.id`, umur ≤ 180 hari) yang memang sedikit. Tidak ada pencarian nama faskes. | `osm_overpass_gateway.py:14-17,73-100`, `supabase_facility_repository.py:91-97`, `find_nearby_facilities.py` |

---

# WS1 — Hasil scan bahasa awam (Kulit, Luka, Lab; Web + Flutter)

**Keputusan pengguna (2026-12-17):** panel teknis (ABCDE dll.) DILIPAT di "Detail untuk dokter", tidak dihapus.

**Desain:** satu objek baru `plain_result` dikirim backend untuk ketiga scan. Klien menampilkannya di atas; panel teknis lama dipindah ke bagian "Detail untuk dokter" yang tertutup secara default.

```
plain_result = {
  "outcome": "assessed" | "not_applicable" | "unreadable",
  "headline": str,            # "Terlihat seperti tahi lalat biasa"
  "confidence_text": str|None,# "Aplikasi sekitar 72% yakin. Ini perkiraan dari foto, bukan pemeriksaan."
  "level": "aman"|"pantau"|"periksa"|"segera"|"tidak_bisa_dinilai",
  "why": [str],               # 2-4 butir, tanpa istilah dokter
  "next_steps": [str],        # 2-4 butir, kalimat perintah
  "warning_signs": [str],     # kapan harus segera ke dokter/IGD
  "photo_tips": [str]         # hanya bila outcome != assessed
}
```

### Task 1.1: Domain `scan_plain_result` (kulit & luka)

**Files:**
- Create: `backend/app/domain/entities/plain_scan_result.py` (dataclass `PlainScanResult`, `to_dict()`)
- Create: `backend/app/domain/services/plain_language_glossary.py` (peta kode → nama awam)
- Create: `backend/app/domain/services/plain_skin_result.py`, `plain_wound_result.py`
- Modify: `backend/app/application/dtos/skin_dtos.py`, `wound_dtos.py` (tambah `plain_result: dict`)
- Modify: `backend/app/application/use_cases/analyze_skin_lesion.py`, `analyze_wound.py` (panggil builder; panjang file tidak bertambah: pindahkan helper `_triage_guideline`/`_explain` ke modul domain bila melewati 400 baris)
- Test: `backend/tests/test_plain_skin_result.py`, `test_plain_wound_result.py`

**Interfaces:**
- Produces: `build_plain_skin_result(*, predicted_code: str, confidence: float, final_risk: str, scope_passed: bool, visual_description: str, evolving_signs: bool | None) -> PlainScanResult`
- Produces: `build_plain_wound_result(*, wound_key: str, emergency_level: str, infection_signs: bool, tetanus_flag: bool, confidence_known: bool) -> PlainScanResult`
- Produces: `PLAIN_SKIN_NAMES: dict[str, str]` (mis. `nv→"tahi lalat biasa"`, `mel/bcc/akiec→"bercak kulit yang perlu diperiksa dokter"` — tidak pernah menyebut "kanker" pada hasil ber-risiko; `bkl→"bintik/kutil menua jinak"`, `wound→"luka atau lecet"`, `inflammatory→"ruam atau kulit iritasi"`, `not_assessable→"belum bisa dinilai"`).

- [ ] **Step 1: Tes gagal** (`test_plain_skin_result.py`):
  - `test_not_assessable_returns_photo_tips_and_no_percentage`: `outcome=="not_applicable"`, `level=="tidak_bisa_dinilai"`, `confidence_text is None`, `photo_tips` ≥ 2.
  - `test_high_risk_headline_has_no_cancer_word`: `"kanker"` dan `"melanoma"` tidak ada di seluruh `to_dict()`.
  - `test_no_jargon_anywhere` (parametrik semua kode): tidak mengandung `ABCDE`, `HAM10000`, `Sp.DVE`, `biopsi`, `kelas`.
  - `test_confidence_text_format`: conf 0.72 → `"72%"` ada, kalimat menyebut "perkiraan".
  - `test_low_confidence_downgrades_to_pantau`: conf < 0.5 dan risiko rendah → `level=="pantau"`, `why` menyebut foto kurang meyakinkan.
  - Wound (`test_plain_wound_result.py`): `test_not_wound_is_not_applicable`, `test_infection_signs_escalate_level_and_warning_signs`, `test_burn_degree_3_level_segera_with_119`.
- [ ] **Step 2:** Jalankan `pytest backend/tests/test_plain_skin_result.py backend/tests/test_plain_wound_result.py -q` → FAIL (modul belum ada).
- [ ] **Step 3:** Implementasi dua builder + glosarium. Aturan: level dari `final_risk`/`emergency_level` yang SUDAH dihitung use case (jangan hitung ulang risiko); builder hanya menerjemahkan. Satu fungsi ≤ 60 baris; data kalimat di tabel (`dict`), bukan `if` panjang.
- [ ] **Step 4:** Sambungkan ke use case (`plain_result=build_...(...).to_dict()`); perbaiki `_extract_wound_description`: bila `wound_key=="not_wound"` jangan melempar, pakai deskripsi taksonomi (Review Focus #1).
- [ ] **Step 5:** `pytest backend/tests -q -k "skin or wound or ponytail"` → PASS.
- [ ] **Step 6:** Commit `feat(scan): plain_result bahasa awam untuk kulit dan luka` (jika disetujui).

### Task 1.2: Domain `plain_lab_result` + hasil "tidak terbaca"

**Files:**
- Create: `backend/app/domain/services/plain_lab_result.py`
- Modify: `backend/app/application/dtos/lab_dtos.py` (`plain_result: dict`), `backend/app/application/use_cases/normalize_lab_report.py`
- Modify: lab router/schema di `presentation/api/v1` (tambah field respons)
- Test: `backend/tests/test_plain_lab_result.py`

**Interfaces:**
- Produces: `build_plain_lab_result(items: list[LabTestItem], has_panic: bool) -> PlainScanResult`; `build_unreadable_lab_result() -> PlainScanResult` (`outcome="unreadable"`, tips: unggah PDF asli / foto lurus & terang / pastikan ada nama tes + angka + satuan).
- Consumes: `PlainScanResult` (T1.1).

- [ ] **Step 1: Tes gagal:** `test_zero_items_returns_unreadable_not_exception` (use case mengembalikan `total_tests==0` + `plain_result.outcome=="unreadable"`, `record_ids==[]`, tidak memanggil `save_lab_records`); `test_all_normal_headline`; `test_panic_value_level_segera_mentions_igd`; `test_abnormal_lists_names_in_plain_words` (tanpa "LOINC", status `low/high` → "di bawah/di atas batas normal").
- [ ] **Step 2:** FAIL; **Step 3:** implementasi + ubah `execute` agar `total_tests == 0` tidak `raise ValueError` melainkan mengembalikan output kosong dengan `plain_result` unreadable (validasi umur/ukuran tetap `ValueError`).
- [ ] **Step 4:** `pytest backend/tests -q -k "lab or ponytail"` → PASS; update tes lama yang mengharapkan `ValueError` (jelaskan di PR).
- [ ] **Step 5:** Commit `feat(lab): hasil lab bahasa awam dan jalur dokumen tidak terbaca`.

### Task 1.3: Web — `PlainResultCard` + detail dokter tertutup

**Files:**
- Create: `web/src/domain/scanner/plain-result.ts` (tipe `PlainResult`, `parsePlainResult(raw: unknown): PlainResult | null`)
- Create: `web/src/presentation/scanner/plain-result-card.tsx` (≤ 120 baris), `doctor-details-disclosure.tsx`
- Modify: `skin-scan-parser.ts`, `wound-scan-parser.ts`, `lab-scan-parser.ts`; `derma-results-view.tsx`, `wound-results-view.tsx`, `lab-results-view.tsx`; `web/src/domain/scanner/scan-chat-handoff.ts`; entitas `scanner.ts`
- Test: `web/tests/scanner/plain-result.test.ts`, `plain-result-card.test.tsx`

**Interfaces:**
- Consumes: kunci JSON `plain_result` dari T1.1/1.2.
- Produces: `parsePlainResult` (tolak bentuk salah → `null`; UI jatuh balik ke teks lama), `PlainResultCard({ result }: { result: PlainResult })`.

- [ ] **Step 1: Tes gagal:** `parsePlainResult` menerima contoh valid, mengembalikan `null` untuk `level` tak dikenal; `PlainResultCard` untuk `not_applicable` menampilkan `photo_tips` dan **tidak** menampilkan teks "%"; urutan DOM: headline → persen → why → next_steps → warning_signs; teks ABCDE tidak ada di luar `<details>`.
- [ ] **Step 2:** `cd web && npx vitest run tests/scanner` → FAIL.
- [ ] **Step 3:** Implementasi. Ketiga `*-results-view.tsx`: render `PlainResultCard` lebih dulu; `AbcdeCard`, `ProbabilityBar`, `ScanExplanationPanel`, `ScanTracePanel`, sitasi, disclaimer hukum → di dalam `DoctorDetailsDisclosure` (tertutup). Disclaimer atas dipangkas menjadi satu kalimat: "Ini hasil perkiraan dari foto, bukan diagnosis."
- [ ] **Step 4:** `buildSkinChatHandoff/buildWoundChatHandoff/buildLabChatHandoff`: ganti isi dengan `headline`, `why`, `level` dari `plain_result` (tetap sertakan `recordId`).
- [ ] **Step 5:** `node scripts/check-architecture.mjs && npm test` → PASS. Commit `feat(web): hasil scan bahasa awam`.

### Task 1.4: Flutter — pecah `scanner_hub_screen.dart` + `PlainResultCard`

**Files:**
- Create: `mobile/lib/domain/entities/plain_scan_result_entity.dart`, `mobile/lib/data/mappers/plain_scan_result_mapper.dart`
- Create: `mobile/lib/presentation/widgets/scanner/plain_result_card.dart`, `doctor_details_section.dart`
- Create (hasil pecahan): `mobile/lib/presentation/screens/scanner/lab_scan_tab.dart`, `derma_scan_tab.dart`, `wound_scan_tab.dart`; `scanner_hub_screen.dart` tersisa kerangka tab (< 400 baris)
- Modify: `skin_scan_mapper.dart`, wound/lab mapper & entity, `scan_chat_handoff_builder.dart`, `scanner_result_cards.dart`
- Test: `mobile/test/plain_scan_result_mapper_test.dart`, `mobile/test/widgets/plain_result_card_test.dart`

**Interfaces:** `PlainScanResultEntity.fromJson(Map<String, dynamic>)`; `PlainResultCard({required PlainScanResultEntity result})`; `ExpansionTile` "Detail untuk dokter" memuat panel lama.

- [ ] **Step 1: Tes gagal:** mapper (valid / `plain_result` hilang → `null` aman); widget (`not_applicable` menampilkan tips, tanpa persen; tidak ada teks "ABCDE" di luar tile tertutup).
- [ ] **Step 2:** `flutter test test/plain_scan_result_mapper_test.dart test/widgets/plain_result_card_test.dart` → FAIL.
- [ ] **Step 3:** Pecah `scanner_hub_screen.dart` per tab tanpa mengubah perilaku (refactor dulu, `flutter test` hijau), baru tambahkan kartu baru. Pindahkan `_JourneyContextCard` ke WS2 (dihapus di sana).
- [ ] **Step 4:** `flutter analyze && flutter test` → PASS. Commit `feat(mobile): hasil scan bahasa awam + pecah scanner hub`.

---

# WS2 — Fitur Perjalanan: pill ringkas, bisa ditutup, konteks terbawa

**Desain:** satu komponen pill per platform. Isi: ikon + 1 baris teks ("Skrining Nyeri Dada → DermaScan") + tombol **X**. Ketuk pill → bottom sheet: ringkasan (bahasa awam), tombol **Tanya Chat AI**, **Simpan ke Catatan** (membuka sheet "catatan lama atau baru" yang SUDAH ada), **Akhiri perjalanan**. X = akhiri perjalanan (konfirmasi ringan + "Urungkan" 5 detik, bukan dialog dua langkah).

### Task 2.1: Domain perjalanan membawa `recordIds` + ringkasan awam (Flutter)

**Files:**
- Modify: `mobile/lib/domain/entities/clinical_journey.dart` (`JourneyScanItem` + `recordIds: List<String>`, `plainSummary: String?`; `chatConsultationId` di `ClinicalJourney`; `copyWith`; JSON back-compat: field lama tanpa kunci baru tetap terbaca)
- Create: `mobile/lib/domain/services/journey_soap_sources_builder.dart`
- Modify: `mobile/lib/presentation/state/parts/journey_nav_part.dart` (`attachScanToJourney({tab,label,urgency,recordIds,plainSummary})`: **tambah** ke daftar, simpan maksimal 3 per tab, jangan timpa ID lama — Review Focus #3), `scanner_part.dart` (3 pemanggilan: kirim `result.recordId`), `chat_part.dart` (setelah balasan pertama: `setJourneyConsultationId`)
- Test: `mobile/test/journey_entity_test.dart`, `journey_soap_sources_builder_test.dart`

**Interfaces:**
- Produces: `SoapSources buildSoapSourcesFromJourney(ClinicalJourney j, {String? consultationId})` (isi `labRecordIds/skinRecordIds/woundRecordIds/screeningRecordId/consultationId`).
- Produces: `Map<String,dynamic>? ClinicalJourney.toScreeningContextPayload()` kini menyertakan `scans[].summary` dan `scans[].record_ids`.

- [ ] **Step 1: Tes gagal:** `fromJson` JSON lama (tanpa `record_ids`) tidak crash; `attachScanToJourney` dua kali tab `derma` → dua `recordIds` terkumpul; builder memetakan tab `lab|derma|wound` ke daftar yang benar dan mengabaikan tab deteksi dini; payload memuat `summary`.
- [ ] **Step 2–4:** FAIL → implementasi → `flutter test` PASS.
- [ ] **Step 5:** Commit `feat(mobile): perjalanan menyimpan recordIds dan ringkasan`.

### Task 2.2: Backend chat memakai ringkasan scan & tidak mengulang pertanyaan

**Files:**
- Modify: `backend/app/application/dtos/chat_dtos.py` (`JourneyScanContextDTO` + `summary: str = ""`, `record_ids: List[str]`), `presentation/api/v1/schemas/chat_schemas.py` (`JourneyScanContextSchema` + dua field, `max_length` ketat), `clinical_chat/stage_generation.py` (serialisasi `summary`), `stage_context.py` / `follow_up_questions.py` (pertanyaan tentang hal yang sudah ada di `scans[].summary`—durasi/nyeri/jenis lesi—dianggap sudah diketahui)
- Test: `backend/tests/test_chat_journey_scans.py`

**Interfaces:** Consumes `scans[].summary` dari T2.1/T2.4. Produces payload `serialize_screening_context` dengan `scans[*].summary`.

- [ ] **Step 1: Tes gagal:** `test_scan_summary_reaches_ai_payload`; `test_followup_not_asked_when_scan_summary_covers_it` (konteks derma memuat "sudah 3 hari" → tidak ada pertanyaan durasi); `test_summary_is_length_capped_and_untrusted` (>500 huruf dipotong; diperlakukan sebagai data, bukan instruksi).
- [ ] **Step 2–4:** FAIL → implementasi → `pytest backend/tests -q -k "chat or ponytail"` PASS.
- [ ] **Step 5:** Commit `feat(chat): konteks scan perjalanan dipakai AI`.

### Task 2.3: Flutter `JourneyPill` + sheet aksi, hapus Card lama

**Files:**
- Create: `mobile/lib/presentation/widgets/journey/journey_pill.dart` (tinggi ≤ 40, `Row`, `Expanded(Text ellipsis)`, `IconButton` X dengan area sentuh 40×40), `journey_actions_sheet.dart`, `journey_pill_label.dart` (fungsi murni pembuat label)
- Modify: `mobile/lib/app/main_shell.dart` (pill dipasang sekali di bawah header untuk semua tab pasien kecuali SOS), hapus `_JourneyContextCard` (`scanner_hub_screen.dart`), Card di `chat_screen.dart:654` dan `soap_rme_screen.dart:260`
- Modify: `chat_part.dart` (aksi "Tanya Chat AI": `setTabIndex(1)` + draft awal "Tolong jelaskan langkah selanjutnya berdasarkan hasil saya" memakai konteks yang sudah menempel)
- Test: `mobile/test/widgets/journey_pill_test.dart`

**Interfaces:** `JourneyPill({required HealtyAppState appState})`; `String journeyPillLabel(ClinicalJourney j, {int maxChars = 40})`.

- [ ] **Step 1: Tes gagal:** tinggi pill ≤ 44 pada lebar 320; label panjang dipotong dengan "…"; ketuk X → `activeJourney == null` setelah "Ya"; ketuk pill → sheet berisi tombol "Tanya Chat AI", "Simpan ke Catatan", "Akhiri perjalanan"; saat `isChatLoading` atau `isSavingSoap` X dinonaktifkan (Review Focus #4).
- [ ] **Step 2–4:** FAIL → implementasi → `flutter analyze && flutter test` PASS.
- [ ] **Step 5:** Commit `feat(mobile): pill perjalanan ringkas dengan aksi dan tombol tutup`.

### Task 2.4: "Simpan ke Catatan" dari pill memakai sheet yang ada

**Files:** Modify `journey_actions_sheet.dart` (panggil `showSaveToSoapSheet(sources: buildSoapSourcesFromJourney(...))`; sheet itu sudah menawarkan catatan lama vs baru); Modify `mobile/lib/presentation/state/parts/radar_medicine_soap_part.dart` (`hasSoapSource` dari journey; setelah sukses tandai `journey.savedToSoapAt` agar pill menampilkan "Tersimpan ✓", perjalanan TIDAK dihapus otomatis).
- Test: `mobile/test/widgets/journey_save_to_soap_test.dart` — `buildSoapSourcesFromJourney` yang dipakai sheet memuat ID scan; "Tersimpan" muncul setelah sukses; gagal simpan menampilkan pesan awam + coba lagi.
- [ ] Langkah: tes gagal → implementasi → `flutter test` → commit `feat(mobile): simpan perjalanan ke catatan dari pill`.

### Task 2.5: Web — `JourneyPill` ringkas (paritas)

**Files:**
- Create: `web/src/presentation/journey/journey-pill.tsx` (satu baris, `h-9`, teks `truncate`, tombol X `size-9`), `journey-actions-sheet.tsx`, `web/src/domain/entities/journey-soap-sources.ts` (`buildSoapSourcesFromJourney(journey): SoapSourcesPayload`)
- Modify: `active-journey-banner.tsx` (di breakpoint < `sm` render pill; layar lebar tetap banner tetapi dengan dua aksi "Chat AI" dan "Simpan ke Catatan" yang membuka `SaveToSoapDialog` dengan sumber dari perjalanan), `app-shell-sections.tsx`
- Test: `web/tests/journey/journey-pill.test.tsx`, `journey-soap-sources.test.ts`

- [ ] Tes gagal: pill 1 baris pada 360px (tanpa `flex-col`), X langsung mengakhiri + "Urungkan" memulihkan dalam 5 dtk, `buildSoapSourcesFromJourney` memetakan ID lab/derma/wound. → implementasi → `node scripts/check-architecture.mjs && npm test` → commit `feat(web): pill perjalanan ringkas`.

---

# WS3 — Catatan Flutter: cepat dan tidak merah

**Perbaikan akar:** buka layar Catatan = baca riwayat (ringan), bukan menyusun dokumen baru. Penyusunan hanya lewat aksi eksplisit.

### Task 3.1: Reproduksi + ukur (jangan menebak)

- [ ] Jalankan backend lokal (`make` target di `Makefile`) dan app Flutter; buka Catatan dengan jurnal aktif; catat durasi `POST /soap/preview` dari log backend dan teks error asli. Simpan hasil di `docs/reports/2026-12-17-soap-flutter-repro.md` (3–5 baris). Bila hipotesis (timeout 25 dtk / penyusunan serial) salah, perbarui WS3 sebelum lanjut.

### Task 3.2: Backend — kumpulkan data SOAP paralel

**Files:** Modify `backend/app/application/use_cases/generate_soap_preview.py` (langkah 1–4 yang independen dijalankan dengan `asyncio.gather`; radar tetap `wait_for(2.0)`); Test `backend/tests/test_generate_soap_preview_concurrency.py` (`test_independent_sources_load_concurrently`: dengan repo palsu `sleep(0.2)` ×5, total < 0.6 dtk; `test_radar_timeout_does_not_fail_preview`).
- [ ] Tes gagal → implementasi (tetap ≤ 60 baris per fungsi; ekstrak `_collect_objective()`) → `pytest backend/tests -q -k "soap or ponytail"` → commit.

### Task 3.3: Flutter — alur buka Catatan = riwayat dulu

**Files:**
- Create: `mobile/lib/domain/usecases/open_latest_soap_usecase.dart` (`Future<SoapRecordEntity?> execute()`: `loadHistory()` → rekam terbaru → `getSoapRecord(id)`), `mobile/lib/presentation/state/parts/soap_load_part.dart` (state: `SoapLoadPhase {idle, loadingHistory, loadingRecord, ready, empty, failed}` + pesan awam)
- Modify: `soap_rme_screen.dart` (hapus auto-`loadSoapPreview` di `initState`; panggil use case baru; kosong → tombol "Buat catatan dari hasil saya" yang membuka `SaveToSoapSheet` dengan `buildSoapSourcesFromJourney`), `radar_medicine_soap_part.dart` (`loadSoapPreview` kirim `lab/skin/wound` IDs bila ada; `ApiClient` timeout AI 75 dtk untuk `getSoapPreview`), pecah `soap_rme_screen.dart` bila > 400 baris ke `soap_screen_body.dart` + `soap_error_card.dart`
- Test: `mobile/test/open_latest_soap_usecase_test.dart`, `mobile/test/soap_screen_load_test.dart`

**Interfaces:** `OpenLatestSoapUseCase(ISoapHistoryRepository, ISoapRepository)`; error → `String friendlySoapError(Object e)` (timeout → "Koneksi lambat, coba lagi"; 401 → "Masuk ulang"; lainnya → pesan umum; tidak pernah `e.toString()`).

- [ ] **Step 1: Tes gagal:** `test_open_screen_does_not_call_preview`; `test_empty_history_shows_create_button`; `test_failure_shows_friendly_message_and_retry`; `test_history_failure_keeps_screen_usable` (daftar riwayat gagal tidak menghalangi tombol buat baru).
- [ ] **Step 2–4:** FAIL → implementasi → `flutter analyze && flutter test` PASS; uji manual di perangkat: buka Catatan < 3 dtk pada jaringan normal, tidak ada dokumen baru terbentuk tiap dibuka.
- [ ] **Step 5:** Commit `fix(mobile): catatan membuka riwayat dulu, error ramah`.

---

# WS4 — Telegram di dalam aplikasi Flutter (tanpa browser)

**Jawaban atas pertanyaan "bisakah widget muncul di mobile?":** Telegram Login Widget adalah JavaScript web yang butuh domain terdaftar di BotFather dan sesi web; tidak bisa dipasang native, dan penyebab "akun siapa" adalah sesi browser berbeda dari akun aplikasi. Pengganti native yang resmi: **deep link `/start <token>` ke bot** — aplikasi membuat token sekali pakai atas nama akun yang sedang login, membuka aplikasi Telegram, pengguna menekan Start, bot mengikat chat ke akun tersebut. Pola ini sudah dipakai untuk undangan SOS (`/start sos_...`).

### Task 4.1: Backend — token tautan sekali pakai

**Files:**
- Create: `backend/app/domain/entities/telegram_link_token.py`, `backend/app/domain/services/telegram_link_token_policy.py` (buat token acak 32 byte, simpan hanya SHA-256, TTL 10 menit, sekali pakai), `backend/app/application/ports/telegram_link_token_store.py`
- Create: `backend/app/infrastructure/database/supabase_telegram_link_token_store.py`; migrasi `supabase/migrations/<ts>_telegram_link_tokens.sql` (tabel `telegram_link_tokens(token_hash pk, user_id, expires_at, used_at)` + RLS: tanpa akses klien)
- Modify: `manage_telegram_notifications.py` (`create_link_token(user_id) -> dict`, `bind_link_start_command(start_arg, chat_id, username, first_name) -> dict`; ekstrak ke `telegram/telegram_link_flow.py` agar file ≤ 400 baris), `telegram_router.py` (`POST /telegram/link-token` dengan `patient_rate_limit("telegram_link_token", per_minute=5, per_hour=20)`; cabang webhook `/start link_<token>`), `composition/telegram*` (wiring store)
- Test: `backend/tests/test_telegram_link_token.py`

**Interfaces:**
- Produces `POST /api/v1/telegram/link-token` → `{ "deep_link": "https://t.me/BantuSehatBot?start=link_<token>", "app_link": "tg://resolve?domain=BantuSehatBot&start=link_<token>", "expires_in": 600 }`.
- Produces `ManageTelegramNotificationsUseCase.bind_link_start_command(...)`: sukses → `linked_profile_fields(...)` + pesan sambutan; token kedaluwarsa/terpakai → balasan bot ramah.

- [ ] **Step 1: Tes gagal:** `test_token_is_single_use`, `test_expired_token_rejected`, `test_only_hash_is_stored`, `test_bind_sets_chat_id_and_enables_notifications`, `test_chat_already_linked_to_other_user_is_refused`, `test_webhook_link_branch_requires_secret_header`, `test_start_without_token_is_ignored`.
- [ ] **Step 2–4:** FAIL → implementasi → `pytest backend/tests -q -k "telegram or ponytail"` PASS.
- [ ] **Step 5:** Terapkan migrasi di Supabase hanya atas persetujuan pengguna. Commit `feat(telegram): tautan akun via deep link sekali pakai`.

### Task 4.2: Flutter — tombol "Hubungkan Telegram" tanpa browser

**Files:**
- Create: `mobile/lib/domain/usecases/link_telegram_usecase.dart` (`requestLink()`, `waitUntilLinked({Duration timeout})`), `mobile/lib/presentation/controllers/telegram_link_controller.dart` (state `idle|opening|waiting|linked|failed`; polling `GET /telegram/status` tiap 2 dtk maks 90 dtk, dilanjutkan saat `AppLifecycleState.resumed`)
- Create: `mobile/lib/presentation/widgets/profile/telegram_card.dart` (pindahan `_buildTelegramReminderCard`), `telegram_link_button.dart`
- Modify: `telegram_notification_service.dart` (`createLinkToken()`), `api_endpoints.dart`, `profile_settings_screen.dart` (hapus `_openTelegramWebConnect` dan semua logika Telegram; nomor HP jadi opsional dan tidak lagi prasyarat tautan)
- Test: `mobile/test/telegram_link_controller_test.dart`

**Interfaces:** `TelegramLinkController(TelegramNotificationService, UrlOpener)`; `UrlOpener` = antarmuka tipis di atas `launchUrl` agar bisa dites (coba `app_link`, bila gagal `deep_link`, bila gagal tampilkan pesan "Pasang Telegram dulu" + tombol salin tautan).

- [ ] **Step 1: Tes gagal:** `test_opens_app_link_then_polls_until_linked`, `test_falls_back_to_https_link`, `test_timeout_shows_retry`, `test_resume_triggers_immediate_status_check`, `test_never_opens_web_settings_url`.
- [ ] **Step 2–4:** FAIL → implementasi → `flutter analyze && flutter test` PASS; uji manual di perangkat dengan Telegram terpasang & tidak terpasang.
- [ ] **Step 5:** Commit `feat(mobile): tautkan Telegram langsung dari aplikasi`.

### Task 4.3 (opsional, web): pakai alur deep link yang sama sebagai alternatif Login Widget — tunda sampai WS4 T4.2 terbukti di perangkat.

---

# WS5 — Radar: semua faskes, pencarian nama, OSM andal

### Task 5.1: Gateway Overpass tahan gagal

**Files:**
- Create: `backend/app/infrastructure/spatial/overpass_mirror_pool.py` (daftar mirror dari settings, urutan acak-berbobot, circuit breaker 60 dtk per mirror, `async def fetch_json(query) -> dict`), `overpass_query_builder.py` (query `around:` dengan radius pengguna, bukan bbox min 10 km; `nwr` hanya tag yang dibutuhkan; pencarian nama `["name"~"<escaped>",i]`)
- Modify: `osm_overpass_gateway.py` (pakai pool; ≤ 150 baris), `backend/app/core/config.py` (`OVERPASS_MIRRORS: list[str]`, default: `overpass-api.de`, `overpass.kumi.systems`, `overpass.private.coffee`, `maps.vk.com`; `OVERPASS_TIMEOUT_SECONDS=12`)
- Test: `backend/tests/test_overpass_mirror_pool.py`

**Interfaces:** `OverpassMirrorPool.fetch_json(query: str) -> dict` — melempar `ThirdPartyServiceError` hanya bila SEMUA mirror gagal. Respons dianggap sah bila body JSON dengan `elements: list` dan tanpa `remark` runtime error; **HTTP 200 berisi XML/HTML = gagal** (Review Focus #5).

- [ ] **Step 1: Tes gagal:** `test_http_200_with_xml_error_is_failure_and_next_mirror_used`, `test_504_then_success`, `test_breaker_skips_failed_mirror_for_60s`, `test_all_fail_raises_third_party_error`, `test_stale_cache_served_when_all_fail` (perilaku `IncompleteFacilityCoverage` yang ada tetap), `test_query_uses_user_radius_not_min_10km`, `test_name_filter_is_regex_escaped` (`"RS (A.B)"` tidak merusak query).
- [ ] **Step 2–4:** FAIL → implementasi (tes memakai `httpx.MockTransport`, tanpa jaringan nyata) → `pytest backend/tests -q -k "overpass or radar or ponytail"` PASS.
- [ ] **Step 5:** Verifikasi nyata satu kali: panggil `/radar/nearby` lokal untuk koordinat Bandung, hasil mencakup baris dengan `source` berawalan "OpenStreetMap". Commit `fix(radar): pool mirror Overpass dengan circuit breaker`.

### Task 5.2: Tampilkan semua faskes; pencarian nama

**Files:**
- Modify: `application/dtos/radar_dtos.py` (`RadarQueryInput.name_query: Optional[str] = None`), `find_nearby_facilities.py` (filter nama normalisasi `casefold` + substring; `only_emergency` tetap hanya IGD terverifikasi, tetapi hasil OSM dengan `emergency=yes` ditandai `has_emergency_room=True` & `source` OSM, dan `nearest_emergency` tetap hanya yang terverifikasi), `osm_element_parser.py` (baca tag `emergency`), `presentation/.../radar_schemas.py` (`name_query` 2–60 huruf), `radar_router.py`
- Modify web: `domain/entities/radar.ts`, `data/radar/*`, `use-radar-facilities.ts` (`nameQuery` + debounce 400 ms), `radar-header.tsx` kolom cari; Create `facility-source-badge.tsx` ("Terverifikasi Kemenkes" vs "Data OpenStreetMap — periksa ulang")
- Modify Flutter: entity/mapper/repository radar, `find_nearby_facilities_usecase.dart`, `radar_screen.dart` (pecah ke `radar_facility_tab.dart` + `radar_medicine_tab.dart` + `radar_search_bar.dart`; sasaran < 400 baris/file), badge sumber
- Test: `backend/tests/test_find_nearby_name_query.py`, `web/tests/radar/radar-name-search.test.ts`, `mobile/test/radar_name_search_test.dart`

- [ ] **Step 1: Tes gagal:** `test_name_query_filters_both_sources`; `test_osm_only_results_are_listed_with_badge_data`; `test_nearest_emergency_never_osm_only`; `test_only_emergency_filter_keeps_verified_semantics`; UI: kolom cari memicu satu query setelah debounce; badge sesuai `source`.
- [ ] **Step 2–4:** FAIL → implementasi → gate ketiga platform PASS.
- [ ] **Step 5:** Commit `feat(radar): cari nama faskes dan tampilkan semua sumber dengan badge`.

### Task 5.3: Peta OSM gagal (verifikasi dulu)

- [ ] Reproduksi di perangkat: apakah yang "gagal" ubin peta (`tile.openstreetmap.org`) atau data faskes? Periksa `facility_map_view.dart:205` dan `facility-map-view.tsx:60`. Bila ubin: tambahkan `errorTileCallback` + banner "Peta sedang tidak tersedia, daftar tetap bisa dipakai" dan atribusi; bila data: sudah ditangani T5.1. Tulis temuan di `docs/reports/2026-12-17-radar-osm-repro.md` lalu putuskan sub-langkah.

---

## Urutan & Ketergantungan

1. **WS5 T5.1** (mandiri, bukti nyata sedang rusak, risiko kecil) → WS5 T5.2.
2. **WS3** (T3.1 → T3.2 → T3.3) — mandiri.
3. **WS4** — mandiri (butuh migrasi DB; minta persetujuan).
4. **WS1** (T1.1 → T1.2 → T1.3/T1.4 paralel) — T1.4 memecah `scanner_hub_screen.dart`, harus selesai **sebelum** WS2 T2.3 (menghapus `_JourneyContextCard`).
5. **WS2** (T2.1 → T2.2 → T2.3 → T2.4; T2.5 paralel setelah T2.1) — memakai `plain_result` WS1 untuk `plainSummary`.

## Self-Review

- **Cakupan spek:** (1) scan awam + foto non-medis + %, alasan, langkah → WS1; Web & Flutter → T1.3/T1.4. (2) pill kecil + X + konteks ke chat + simpan ke catatan (lama/baru) + rangkuman → WS2. (3) Catatan Flutter → WS3. (4) Telegram native → WS4. (5) Radar semua faskes + cari + OSM → WS5. Clean code/pecah file → Global Constraints + task pemecahan (T1.4, T3.3, T5.2).
- **Konsistensi tipe:** `PlainScanResult`/`plain_result` (T1.1→1.2→1.3→1.4→2.1 `plainSummary`); `buildSoapSourcesFromJourney` (T2.1 Flutter, T2.5 web) → dipakai T2.4 dan T3.3.
- **Risiko yang diakui:** akar masalah #3 dan #5(peta) belum direproduksi; T3.1 dan T5.3 ada untuk memverifikasi sebelum implementasi lanjut.
