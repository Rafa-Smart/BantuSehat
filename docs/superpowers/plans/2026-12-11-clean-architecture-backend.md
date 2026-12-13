# Clean Architecture Backend (Rencana 1 dari 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Backend FastAPI patuh penuh pada aturan dependensi Clean Architecture/Ponytail, tanpa fungsi di atas 60 baris dan file di atas 400 baris, dibuktikan oleh gate yang diperketat dan tes, tanpa perubahan perilaku.

**Architecture:** Gate dulu dengan daftar pengecualian (ratchet) yang hanya boleh menyusut. Lalu kebocoran lapisan ditutup (httpx, PIL, `get_settings`, probe runtime, import infrastruktur di `main.py`) lewat port di `application/ports/` dan adapter di `infrastructure/` yang dirakit di `composition/`. Setelah itu fungsi dan file raksasa dipecah per area. Setiap pemecahan diawali characterization test sampai baris target tercakup.

**Tech Stack:** Python 3.13, FastAPI, pydantic, httpx, Pillow, pytest (+ pytest-cov lokal, tidak ditambahkan ke requirements).

**Spec:** `docs/superpowers/specs/2026-12-11-clean-architecture-full-compliance-design.md`

Rencana 2 (web) dan rencana 3 (mobile) ditulis setelah rencana ini selesai.

## Global Constraints

- Cabang: `claude/determined-wright-6e29sk`. Commit per task, push setelah task hijau. Tidak ada PR.
- Tidak ada perubahan pada path route, status code, isi respons/galat, teks berbahasa Indonesia yang tampil ke pengguna, skema database, migrasi SQL, atau fixture `contracts/parity/`.
- Tidak menambah dependensi runtime. `pytest-cov` hanya dipasang lokal.
- Tidak ada tes yang dihapus, di-skip, atau dilonggarkan. Tes lama hanya boleh berubah pada import path, target `patch(...)`, dan cara merakit objek yang diuji (wiring). Asersinya tidak berubah.
- Baseline: `PYTHONPATH=.:backend python3 -m pytest backend/tests -q` menghasilkan `469 passed`. Jumlah lulus hanya boleh naik.
- Baseline regresi offline: `PYTHONPATH=.:backend python3 backend/tests/run_offline_regression.py` menghasilkan `Ran 386 tests`, `FAILED (errors=3)`. Ketiganya `ModuleNotFoundError: No module named 'backend'` di `test_community_doctor_admin`, `test_screening`, dan `test_screening_audit_regressions`, dan sudah ada sebelum pekerjaan ini. Hasil akhir tidak boleh lebih buruk.
- Batas: fungsi ≤ 60 baris (baris `def` sampai akhir, termasuk docstring), file `.py` ≤ 400 baris, handler router ≤ 40 baris (aturan lama).
- Application dan domain tidak boleh mengimpor: `httpx`, `requests`, `PIL`, `supabase`, `subprocess`, `shutil`, `pydantic_settings`, `app.core.config`, `app.core.encryption`, `app.infrastructure`, `app.presentation`. `app.core.errors` dan `app.core.supabase_credentials` (fungsi murni) tetap boleh.
- Presentation tidak boleh mengimpor `httpx`, `PIL`, `supabase`, atau `app.infrastructure`.
- `app/main.py` tidak boleh mengimpor `app.infrastructure`.
- Pemecahan hanya berupa extract function/module. Urutan efek samping (pemanggilan repo, AI, notifikasi, urutan `yield`) harus identik.

## Review Focus

1. Supabase menolak aksi komunitas dengan 409 → pengguna tetap melihat 409 "Data sudah berubah. Muat ulang lalu coba lagi." (Task 2).
2. RPC DM gagal dengan kode Postgres `P0001` atau `22023` → 403 "Percakapan tidak tersedia untuk tindakan ini.", dan respons non-JSON tetap diteruskan sebagai galat semula (Task 2).
3. Chat klinis mendeteksi darurat atau krisis → stream berhenti setelah langkah gate, tanpa langkah RAG atau LLM, dan urutan event identik (Task 5).
4. Preview SOAP tanpa konsultasi, tanpa lokasi, dan tanpa data lab → keluaran sama, dan hash SHA-256 sama untuk masukan yang sama (Task 6).
5. `PUBLIC_WEB_URL` berakhiran `/` → tautan Telegram dan notifikasi konsultasi identik dengan sebelumnya, tanpa `//` (Task 3).

---

### Task 1: Baseline dan gate ratchet

**Files:**
- Create: `backend/tests/architecture_allowlist.py`
- Modify: `backend/tests/test_ponytail_architecture.py`

**Interfaces:**
- Produces: `FUNCTION_LENGTH_ALLOWLIST: dict[str, int]` dengan key `"app/<path>.py::<Kelas.method atau fungsi>"` dan nilai panjang saat ini; `FILE_LENGTH_ALLOWLIST: dict[str, int]` dengan key `"app/<path>.py"`; `IMPORT_ALLOWLIST: dict[str, set[str]]` dengan key path file dan nilai modul terlarang yang masih diimpor. Setiap task berikutnya menghapus entri dari sini.

- [ ] **Step 1: Pasang alat ukur dan catat baseline**

Run: `python3 -m pip install -q -r backend/requirements.txt pytest-cov && PYTHONPATH=.:backend python3 -m pytest backend/tests -q -p no:cacheprovider | tail -1`
Expected: `469 passed, 184 subtests passed`

- [ ] **Step 2: Tulis tes gate baru di `test_ponytail_architecture.py`**

Tambahkan lima tes. Setiap tes menghitung pelanggaran saat ini lalu membandingkannya dengan allowlist:
- `test_application_and_domain_avoid_io_and_config_modules`: daftar modul terlarang dari Global Constraints.
- `test_presentation_avoids_io_libraries`: `httpx`, `PIL`, `supabase`.
- `test_main_does_not_import_infrastructure`.
- `test_functions_stay_within_60_lines`
- `test_files_stay_within_400_lines`

Aturan ratchet untuk setiap tes:
- Pelanggaran yang tidak ada di allowlist membuat tes gagal.
- Entri allowlist yang ukurannya bertambah membuat tes gagal.
- Entri allowlist yang sudah patuh (stale) membuat tes gagal, dengan pesan `"hapus entri <key> dari architecture_allowlist.py"`.

- [ ] **Step 3: Isi allowlist dari keadaan sekarang**

Tulis skrip satu kali yang memakai fungsi hitung yang sama dengan tes. Hasil yang diharapkan: 50 fungsi di atas 60 baris, 10 file di atas 400 baris, dan pelanggaran import (`httpx` di enam file `application/services/community*`, `suggest_medical_terms.py`, `check_system_readiness.py`; `app.core.config` di `dispatch_consultation_notifications.py` dan `manage_telegram_notifications.py`; `httpx`/`PIL` di `presentation/api/v1/routers/community/shared.py` dan `PIL` di `presentation/api/v1/upload_validation.py`; `app.infrastructure` di `main.py`).

- [ ] **Step 4: Verifikasi gate hijau dan ratchet benar-benar menggigit**

Run: `PYTHONPATH=.:backend python3 -m pytest backend/tests/test_ponytail_architecture.py -q`
Expected: semua lulus.

Tambahkan sementara `import httpx` ke `app/domain/entities/clinical_sources.py`. Tes harus gagal. Kembalikan perubahan itu.

- [ ] **Step 5: Commit dan push**

```bash
git add backend/tests/architecture_allowlist.py backend/tests/test_ponytail_architecture.py
git commit -m "test(arch): gate ratchet untuk import I/O, panjang fungsi, dan panjang file"
git push
```

### Task 2: httpx keluar dari layanan komunitas

**Files:**
- Modify: `backend/app/application/ports/community_store.py`
- Create: `backend/app/infrastructure/database/supabase_community_store.py`
- Modify: `backend/app/application/services/community/{core,posts,comments,moderation,consultations}_mixin.py`, `constants.py`, `backend/app/application/services/community_dm_service.py`
- Modify: `backend/app/presentation/api/v1/routers/community/shared.py`, `backend/app/composition/container.py` (`presentation/dependencies.py` me-re-export container lewat `import *`, jadi tidak perlu diubah)
- Test: `backend/tests/characterization/test_community_store_errors.py`

**Interfaces:**
- Produces: `class StoreRequestError(Exception)` di `community_store.py`, dengan atribut `status_code: int` dan `code: str | None` (kode Postgres dari body JSON, `None` bila body bukan JSON atau tanpa `code`).
- Produces: `class SupabaseCommunityStore` (memenuhi `CommunityStore`) yang membungkus `SupabaseClient`. Setiap metode meneruskan panggilan, lalu mengubah `httpx.HTTPStatusError` menjadi `StoreRequestError(...) from exc`. Atribut `is_configured` dan `base_url` diteruskan apa adanya.
- Produces: `get_community_store() -> CommunityStore` di composition root. `service()` dan `dm_service()` di `shared.py` memakai fungsi ini.

- [ ] **Step 1: Tulis characterization test sebelum mengubah kode**

Fake client melempar `httpx.HTTPStatusError` dengan status atau body tertentu. Tes merakit layanan lewat `make_store(fake_client)`. Saat ini fungsi itu mengembalikan `fake_client` apa adanya. Setelah refactor, fungsi itu mengembalikan `SupabaseCommunityStore(fake_client)`, dan hanya baris itu yang berubah. Tes yang perlu ditulis:
- `test_book_conflict_409_maps_to_already_booked`: `CommunityError` 409 "Jadwal baru saja dipesan. Pilih waktu lain."
- `test_book_400_maps_to_quota`: 409 "Jadwal atau kuota bulan ini sudah tidak tersedia."
- `test_close_slot_400_maps_to_booked`: 409 "Jadwal sudah dipesan. Proses janji terlebih dahulu."
- `test_dm_rpc_p0001_and_22023_map_to_403`
- `test_dm_rpc_non_json_error_reraises`
- `test_list_posts_rpc_400_or_404_falls_back_to_table_query`
- `test_list_posts_rpc_500_propagates`
- `test_translate_409_and_other_store_errors`: `translate()` di `shared.py` menghasilkan `HTTPException` 409 dengan teks konflik, 503 dengan "Penyimpanan komunitas belum siap. Periksa migrasi Supabase.", dan 503 dengan "Layanan komunitas sementara tidak tersedia." untuk galat lain.

Cari juga semua pemanggil `translate()`. Jika layanan lain di jalur itu (misalnya `ConsultationVideoService`) bisa melempar `httpx.HTTPStatusError`, tambahkan tes untuk pemetaannya.

- [ ] **Step 2: Jalankan dan pastikan semua lulus terhadap kode lama**

Run: `PYTHONPATH=.:backend python3 -m pytest backend/tests/characterization/test_community_store_errors.py -q`
Expected: PASS.

- [ ] **Step 3: Implementasikan `StoreRequestError` dan `SupabaseCommunityStore`, lalu ubah pemakaiannya**

Di layanan komunitas, `except httpx.HTTPStatusError as exc` menjadi `except StoreRequestError as exc`, dan `exc.response.status_code` menjadi `exc.status_code`. Di DM, parsing `code` pindah ke adapter. `translate()` memeriksa `StoreRequestError`. Hapus semua `import httpx` di application dan presentation komunitas. Jalur galat lain yang ditemukan di Step 1 dipetakan di adapternya masing-masing.

- [ ] **Step 4: Ubah `make_store` lalu jalankan semua tes**

Run: `PYTHONPATH=.:backend python3 -m pytest backend/tests -q`
Expected: semua lulus. Hapus entri `httpx` komunitas dari `IMPORT_ALLOWLIST`, lalu gate tetap hijau.

- [ ] **Step 5: Commit dan push**

### Task 3: Konfigurasi, probe runtime, istilah medis, dan startup Telegram keluar dari application dan `main.py`

**Files:**
- Modify: `backend/app/application/use_cases/dispatch_consultation_notifications.py`, `manage_telegram_notifications.py`
- Create: `backend/app/infrastructure/health/__init__.py`, `backend/app/infrastructure/health/runtime_probes.py`
- Modify: `backend/app/application/use_cases/check_system_readiness.py`, `backend/app/presentation/api/v1/routers/health_router.py`
- Create: `backend/app/application/ports/medical_term_lookup.py`, `backend/app/infrastructure/external/nlm_clinical_tables_client.py`
- Modify: `backend/app/application/use_cases/suggest_medical_terms.py`
- Create: `backend/app/composition/telegram_startup.py`
- Modify: `backend/app/main.py`, `backend/app/composition/container.py`
- Modify (path patch saja): `backend/tests/test_readiness_endpoint.py`, `backend/tests/test_gemini_readiness_probe.py`, dan tes lain yang merakit use case di atas
- Test: `backend/tests/characterization/test_settings_injection.py`

**Interfaces:**
- Produces: `DispatchConsultationNotificationsUseCase(..., public_web_url: str)` dan `ManageTelegramNotificationsUseCase(..., public_web_url: str)`. Keduanya keyword-only dan wajib. Container mengisinya dengan `get_settings().PUBLIC_WEB_URL`.
- Produces: `runtime_probes.is_gemini_runtime_ready(api_key: str, chat_model: str = "gemini-2.5-flash") -> Awaitable[bool]` dan `runtime_probes.is_ocr_runtime_ready() -> bool`, dipindah utuh dari `check_system_readiness.py`. Parameter `ocr_probe` dan `gemini_probe` di `CheckSystemReadinessUseCase` menjadi wajib. Container membaca atribut modul `runtime_probes` saat request supaya `patch()` di tes tetap berlaku. Fallback `CheckSystemReadinessUseCase()` di `health_router.py` diganti dengan pemanggilan fungsi container.
- Produces: `class MedicalTermLookup(Protocol)` dengan `async def search(self, source: Literal["rxterms", "conditions"], query: str) -> list[str]`. `NlmClinicalTablesClient` memegang kedua URL, timeout 2.0, dan parsing yang sama. `SuggestMedicalTermsUseCase(supabase_client=None, term_lookup: MedicalTermLookup | None = None)`; bila `term_lookup` bernilai None, hasilnya `[]`.
- Produces: `async def verify_telegram_bot_on_startup(settings) -> None` di `composition/telegram_startup.py`, berisi blok startup Telegram dari `main.py` dengan pesan log yang identik.

- [ ] **Step 1: Tulis characterization test sebelum mengubah kode**

- `test_telegram_links_use_public_web_url_without_double_slash` untuk tiga tautan, yaitu `/komunitas`, `/app`, dan `/app/pengingat`, dengan `PUBLIC_WEB_URL="https://contoh.id/"`.
- `test_consultation_dispatch_link_uses_public_web_url`
- `test_suggest_returns_local_only_when_nlm_fails`
- `test_suggest_merges_nlm_results`

Sebelum refactor, tes ini mem-patch `get_settings` dan `httpx`. Setelah refactor, yang berubah hanya cara merakitnya (url dan lookup diinjeksi).

- [ ] **Step 2: Jalankan dan pastikan semua lulus terhadap kode lama**

- [ ] **Step 3: Pindahkan kode sesuai Interfaces dan perbarui target patch di tes lama**

- [ ] **Step 4: Jalankan semua tes dan gate**

Run: `PYTHONPATH=.:backend python3 -m pytest backend/tests -q`
Expected: semua lulus. Hapus entri allowlist import untuk `app.core.config`, `httpx` di readiness dan suggest, serta `app.infrastructure` di `main.py`.

- [ ] **Step 5: Commit dan push**

### Task 4: PIL keluar dari presentation

**Files:**
- Create: `backend/app/application/ports/image_inspector.py`, `backend/app/infrastructure/media/__init__.py`, `backend/app/infrastructure/media/pillow_image_inspector.py`
- Modify: `backend/app/presentation/api/v1/upload_validation.py`, `backend/app/presentation/api/v1/routers/community/shared.py`, dan router yang memanggil `validate_image_signature` / `clean_image`
- Test: `backend/tests/characterization/test_image_validation.py` (lengkapi `test_upload_validation.py` yang sudah ada bila cakupannya kurang)

**Interfaces:**
- Produces: `class InvalidImageError(Exception)` dengan `status_code: int` dan `detail: str`; `class ImageInspector(Protocol)` dengan `def verify_signature(self, data: bytes, extension: str) -> None` dan `def sanitize_community_photo(self, raw: bytes) -> bytes`. `sanitize_community_photo` tetap melempar `CommunityError` dengan pesan yang sama.
- Produces: `get_image_inspector() -> ImageInspector` di composition root.
- Presentation mengubah `InvalidImageError` menjadi `HTTPException(status_code, detail)` yang identik dengan sebelumnya.

- [ ] **Step 1: Tulis characterization test**

- Untuk `validate_image_signature`: gambar valid, bukan gambar, ekstensi tidak cocok, dan decompression bomb.
- Untuk `clean_image`: lebih dari 5 MB, kosong, format GIF menghasilkan 415, piksel lebih dari 20 juta menghasilkan 413, dan PNG transparan menghasilkan JPEG/RGB dengan ukuran maksimal 1600.
- Asersi memeriksa status dan detail yang persis sama.

- [ ] **Step 2: Jalankan terhadap kode lama**
Expected: PASS.

- [ ] **Step 3: Pindahkan logika Pillow ke `PillowImageInspector`, lalu ubah pemanggilnya**

- [ ] **Step 4: Jalankan semua tes, lalu hapus entri allowlist `PIL` dan `httpx` di presentation**
Expected: allowlist import kosong.

- [ ] **Step 5: Commit dan push**

### Aturan umum Task 5–12 (pemecahan fungsi dan file raksasa)

Setiap task di bawah mengikuti langkah yang sama untuk daftar targetnya:

1. **Ukur cakupan.** `PYTHONPATH=.:backend python3 -m pytest backend/tests -q --cov=app --cov-report=term-missing:skip-covered | grep <modul>`. Untuk setiap baris target yang tidak tercakup, tulis characterization test di `backend/tests/characterization/test_<area>.py`. Target cakupan: ≥ 95% baris pada fungsi target. Sisanya harus dijelaskan di pesan commit, misalnya cabang yang hanya terjadi saat jaringan mati sungguhan.
2. **Jalankan characterization test terhadap kode lama.** Expected: PASS.
3. **Pecah dengan extract function/module ke nama yang ditentukan task.** Helper yang tidak memakai `self` menjadi fungsi modul murni. Nama publik dan path modul yang diimpor router dan tes tetap ada. Bila tidak bisa, tes lama diperbarui import path-nya saja.
4. **Jalankan semua tes dan gate,** lalu hapus entri allowlist target. Expected: lulus, dan tidak ada entri stale.
5. **Commit dan push.**

### Task 5: Chat klinis

**Target:** `ConductClinicalChatUseCase.execute_stream` (470), `helpers_mixin.py` (557 baris), `ClinicalChatHelpersMixin._augment_and_dedup_follow_up_questions` (81), `ClinicalChatHelpersMixin._build_suggested_actions` (68), `conduct_clinical_chat.py` (538 baris).

**Files:** Create di `backend/app/application/use_cases/clinical_chat/`: `turn_state.py`, `stage_context.py`, `stage_emergency_gate.py`, `stage_retrieval.py`, `stage_generation.py`, `stage_follow_up.py`, `citations.py`, `follow_up_questions.py`, `suggested_actions.py`. Modify: `conduct_clinical_chat.py`, `helpers_mixin.py`.

**Interfaces:**
- `@dataclass class ChatTurnState`: masukan turn, konteks yang terkumpul, hasil triase/krisis, hasil RAG, balasan AI, pertanyaan lanjutan, dan `finished: bool`.
- Setiap tahap: `async def run(uc: ConductClinicalChatUseCase, state: ChatTurnState) -> AsyncIterator[dict]`, dipetakan 1:1 ke komentar `LANGKAH 1`…`LANGKAH 5` dan blok sitasi.
- `execute_stream` hanya berisi validasi awal, `async for event in stage.run(...): yield event`, `if state.finished: return`, dan event akhir.

**Characterization wajib:** urutan dan isi seluruh event stream untuk (a) turn normal, (b) darurat red-flag, (c) krisis, (d) kegagalan RAG, (e) kegagalan LLM sehingga balasan fallback aman, dan (f) mode "dalami". Event dibandingkan sebagai list `dict` utuh. Tes yang sudah ada (`test_chat_*`, `unit/test_chat_active_interviewer.py`) tetap tidak diubah.

### Task 6: Preview SOAP

**Target:** `GenerateSoapPreviewUseCase.execute` (393), `_summarize_measurements` (125), `generate_soap_preview.py` (612 baris), `generate_soap_narrative._build_deterministic_fallback` (77), `save_to_soap._create_new_record` (68).

**Files:** Create di `backend/app/application/use_cases/soap_preview/`: `subjective.py` (langkah 1–2), `objective_labs.py` (langkah 3), `objective_scans.py` (langkah 4, kulit dan luka), `measurement_summary.py` (`_summarize_measurements` dipecah per instrumen), `assessment_plan.py` (langkah 5–6, termasuk radar non-blocking), `integrity.py` (langkah 7, masking NIK dan hash SHA-256). Modify: `generate_soap_preview.py`, `generate_soap_narrative.py`, `save_to_soap.py`.

**Characterization wajib:**
- `SoapPreviewDTO` utuh untuk: data lengkap; tanpa konsultasi, lokasi, dan lab (Review Focus 4); `require_clinical_data=True` tanpa data klinis.
- Hash identik untuk masukan identik.
- Masking NIK.
- Galat repo radar tidak menggagalkan preview.

### Task 7: SOAP di presentation, repositori, dan renderer

**Target:** `soap_router.py` (435 baris), `_soap_record_response` (70), `supabase_soap_repository.py` (665 baris), `SupabaseSoapRepository._validate_soap_payload` (98), `SupabaseSoapRepository._from_jsonable` (69), `medical_document_renderer.render_html_document` (337).

**Files:**
- Pecah `soap_router.py` menjadi paket `routers/soap/`: `session.py` (send/get/save sesi), `sharing.py` (share/status/revoke/view/save shared), `history.py` (riwayat, record, preview, export, doctor history), `evidence.py` (preview evidence, save-to-soap), dan `mappers.py` (`_soap_record_response`, `_to_sources_input`). Daftarkan prefix dan urutan route yang sama di router aggregator.
- Pecah repositori menjadi `soap_record_store.py` (simpan/ubah/ambil/daftar + enkripsi), `soap_payload_codec.py` (`_to_jsonable`, `_from_jsonable`, `_validate_soap_payload`), dan `soap_source_reader.py` (profil, konsultasi, lab, kulit, luka, skrining, pengukuran, pengingat). `SupabaseSoapRepository` tetap menjadi fasad dengan nama dan metode yang sama.
- Renderer dipecah per bagian dokumen (header, S, O, A, P, footer dan integritas).

**Characterization wajib:**
- Snapshot `app.routes` sebelum dan sesudah, berisi path, metode, dan nama endpoint dalam urutan yang sama.
- HTML hasil render untuk SOAP lengkap dan SOAP minimal dibandingkan byte-per-byte.
- Round-trip codec untuk payload lengkap dan payload berisi tanggal/UUID.

### Task 8: Scanner

**Target:** `AnalyzeSkinLesionUseCase.execute` (187), `AnalyzeWoundUseCase.execute` (155), `GeminiSkinClassifier._infer_single_pass` (133), `GeminiSkinClassifier.classify_and_locate` (62), `GroqSkinClassifier._classify_with_groq` (119), `GeminiWoundClassifier.classify_wound` (109), `GroqWoundClassifier._classify_with_groq` (78), `wound_taxonomy.generate_first_aid_steps` (102).

**Arah pemecahan:** use case dipecah menjadi validasi masukan, pemanggilan klasifier, penerapan guard akurasi, pemetaan hasil, dan penyimpanan. Klasifier dipecah menjadi pembangun prompt/payload, pemanggilan HTTP, dan parser respons. Parser bersama untuk Gemini dan Groq dipakai bersama hanya bila keduanya identik. `generate_first_aid_steps` menjadi tabel data per kategori plus fungsi perakit.

**Characterization wajib:** respons sukses, respons rusak/JSON tidak valid, timeout (fail-closed), dan setiap kategori luka untuk `generate_first_aid_steps`. Tes `test_vision_*`, `test_skin_focus_overlay_contract.py`, dan `unit/test_vision_accuracy_guards.py` tetap tidak diubah.

### Task 9: Lab, OCR, dan layanan AI

**Target:** `document_extractor.py` (628 baris), `DocumentExtractor.parse_lab_text` (107), `_extract_scanned_pdf_text` (80), `convert_document_to_markdown` (74), `NormalizeLabReportUseCase.execute` (89), `gemini_clinical_service.py` (448 baris), `GeminiClinicalService.generate_lab_interpretation` (117), `GeminiClinicalService.generate_clinical_response` (108), `GroqClinicalService._call_groq_chat` (71), `SupabaseLabRepository.get_user_lab_history` (79).

**Arah pemecahan:** `infrastructure/ocr/` dipecah menjadi `document_conversion.py`, `pdf_ocr.py`, `image_ocr.py`, dan `lab_text_parser.py` (parsing nilai, satuan, dan rentang rujukan). `DocumentExtractor` tetap menjadi fasad. `GeminiClinicalService` dipecah menjadi `gemini_prompts.py`, `gemini_http.py`, dan `gemini_response_parser.py`.

**Characterization wajib:** `parse_lab_text` untuk contoh laporan lab di repo (`data/` atau fixture tes yang ada) dibandingkan baris-per-baris; prompt yang dikirim ke Gemini dibandingkan string utuh (`test_chat_prompt_bounds.py` sebagian sudah mencakup).

### Task 10: Radar dan obat

**Target:** `FindNearbyFacilitiesUseCase.execute` (132), `_generate_bpom_medicine_links` (79), `OsmOverpassGateway._parse_elements` (104), `SupabaseMedicineRepository._map_row_to_entity` (80), `OpenFdaMedicineClient._map_openfda_row` (61).

**Characterization wajib:** respons Overpass contoh sampai daftar fasilitas utuh, urutan jarak (Haversine), fallback OSM saat Supabase kosong, dan tautan BPOM untuk nama obat dengan spasi dan karakter khusus. `test_facility_status_provenance.py` tetap tidak diubah.

### Task 11: Notifikasi, SOS, dan komunitas

**Target:** `manage_telegram_notifications.py` (461 baris), `ManageTelegramNotificationsUseCase.dispatch_due_reminders` (104), `ManageTelegramNotificationsUseCase.link_telegram` (68), `DispatchConsultationNotificationsUseCase.dispatch_due` (83), `ManageEmergencySosUseCase.upsert_contacts_and_settings` (67), `ManageEmergencySosUseCase.trigger_sos_alert` (66), `posts_mixin.py` (455 baris), `CommunityPostsMixin._hydrate_posts` (72), `CommunityCommentsMixin.list_comments` (63), `SyncPatientRemindersUseCase.execute` (88).

**Arah pemecahan:** use case Telegram dipecah menjadi `telegram_linking.py`, `telegram_messages.py` (pembangun HTML pesan), dan `telegram_reminder_dispatch.py` (fase jatuh tempo dan idempoten). Kelas `ManageTelegramNotificationsUseCase` tetap menjadi titik masuk dengan metode yang sama. Posts dipecah menjadi `posts_query_mixin.py` (list, get, saved, liked, followed), `posts_media_mixin.py` (upload, URL, confirm), dan `post_hydration.py` (fungsi murni).

**Characterization wajib:** zona waktu dan idempotensi pengingat (sebagian sudah di `test_telegram_notifications.py`), isi HTML pesan SOS, dan hasil hydrate post dengan media campuran foto dan video.

### Task 12: Skrining, triase, profil, dan sisanya

**Target:** `ScreeningEngine._evaluate_answered_subset` (116), `ScreeningEngine.evaluate_condition` (70), `SupabaseScreeningCatalogRepository.load_all_modules` (93), `EvaluateTriageUseCase.execute` (86), `SupabaseTriageRepository.save_triage_session` (66), `validate_instrument_result` (64), `SupabasePatientProfileRepository.get_medical_profile` (77), `SupabasePatientProfileRepository.save_medical_profile` (72), `SupabaseClient.list_owned_storage_objects` (64), `SupabaseWoundRepository._map_row_to_record` (61), `composition/container.py` (494 baris).

**Arah pemecahan:**
- `evaluate_condition` menjadi tabel operator (`dict[str, Callable]`) dengan semantik yang sama, termasuk perilaku untuk operator yang tidak dikenal.
- `validate_instrument_result` menjadi dispatch tabel ke validator yang sudah ada.
- `container.py` dipecah menjadi `composition/{core,clinical,scanners,soap,radar,community,notifications,screening,health}.py`. Ketiga importer (`presentation/dependencies.py`, `patient_security.py`, `routers/soap/*`) diubah agar mengimpor dari modul baru.

**Characterization wajib:**
- Seluruh 35 modul × jawaban contoh yang sudah ada di tes skrining harus menghasilkan skor identik (`test_screening*.py` sudah banyak mencakup).
- `evaluate_condition` untuk setiap operator dan nilai `None`.
- Triase dengan setiap level urgensi.

### Task 13: Penutup

**Files:** Modify `backend/tests/architecture_allowlist.py`, `ARCHITECTURE.md`, dan `docs/rubric/09-code-quality.md`.

- [ ] **Step 1: Hapus ketiga allowlist dari kode**

Ubah tes gate agar memeriksa nol pelanggaran tanpa pengecualian, lalu hapus `architecture_allowlist.py`.

Run: `PYTHONPATH=.:backend python3 -m pytest backend/tests -q`
Expected: semua lulus. Jumlahnya 469 ditambah tes baru.

- [ ] **Step 2: Jalankan regresi offline**

Run: `PYTHONPATH=.:backend python3 backend/tests/run_offline_regression.py`
Expected: tidak lebih buruk dari baseline (3 error import yang sama, tidak ada kegagalan baru).

- [ ] **Step 3: Perbarui dokumentasi**

Di `ARCHITECTURE.md` bagian Backend dan `docs/rubric/09-code-quality.md`, tambahkan aturan gate baru (import terlarang, ≤ 60 baris per fungsi, ≤ 400 baris per file) dan port baru (`StoreRequestError`, `MedicalTermLookup`, `ImageInspector`, probe runtime).

- [ ] **Step 4: Commit dan push**
