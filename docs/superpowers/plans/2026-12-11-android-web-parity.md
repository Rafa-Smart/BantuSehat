# Paritas Android–Web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menutup 12 celah logika Android vs web (spec bagian 5) dengan bukti tes paritas yang membaca contoh data yang sama di kedua sisi.

**Architecture:** Contoh data di `contracts/parity/<fitur>/<kasus>.json` dibaca oleh `web/tests/contract/parity/*.test.ts` dan `mobile/test/parity/*_test.dart`. Logika Android baru di `lib/domain` (entity, interface, use case, layanan murni), mapper murni di `lib/data/mappers`, satu `ChangeNotifier` per fitur di `lib/presentation/controllers` yang dibuat lewat `ServiceLocator`. `HealtyAppState` tidak mendapat field baru.

**Tech Stack:** Flutter (ChangeNotifier, `flutter_test`), Next.js + Vitest, JSON fixtures.

**Spec:** `docs/superpowers/specs/2026-12-11-android-web-parity-design.md`

## Global Constraints

- Web = sumber kebenaran. Web hanya mendapat tes baru (+ ekspor fungsi bila perlu); perilaku web tidak berubah.
- Domain Dart murni: tanpa `package:flutter`, `package:http`, impor `data/`, `presentation/`, `core/` (dijaga `architecture_boundary_test.dart`).
- Presentation tidak mengimpor `data/` atau `package:http`; controller mendapat dependensi lewat `core/di/service_locator.dart`.
- Tidak ada field baru di `HealtyAppState` (mengubah signature method yang ada atau memanggil method lama diperbolehkan).
- Teks prompt, pesan error, dan label yang punya padanan web harus identik huruf per huruf.
- Fixture memakai JSON netral snake_case `{ "description", "input", "expected" }`; tiap sisi punya `toParityJson`.
- Konten klinis `draft_unreviewed` tidak pernah ditandai approved.
- Commit hanya file yang ditulis sendiri (`git add <path>` eksplisit). File yang sudah punya perubahan lokal rafa dicatat sebagai Ruling sebelum di-stage; bila hanya sebagian hunk milik kita, stage dengan `git apply --cached` patch hunk sendiri.
- Tanpa push, merge, naik versi APK, atau rilis.
- Gate per tahap: tes paritas kedua sisi, `flutter test`, `flutter analyze`, `architecture_boundary_test.dart`, `node scripts/check-architecture.mjs`, `npm run typecheck`, `npm test`.
  **Baseline (2026-12-11, sebelum perubahan):** flutter 202 lulus, analyze bersih; web `npm run verify` sudah merah: lint 30 error di file presentation rafa yang tidak disentuh, dan 9 tes vitest gagal (527 lulus). Gate web = tidak ada error lint di file baru, jumlah tes gagal tetap 9, typecheck/arch/tokens hijau.
- Aturan stop: beda logika baru dari Fase 0 (poin 13+) dilaporkan, tidak dikerjakan.

## Review Focus

1. **Angka JSON integral sebagai double** (`5.0`, `"value": 12.0`): JS `Number.isInteger(5.0)` benar dan `${5.0}` = `"5"`; Dart `5.0.toString()` = `"5.0"`. Pin: fixture `chat_actions/patch_integral_double.json` dan `scan_handoff/lab_integral_value.json`; helper Dart `formatJsNumber(num)`.
2. **Zona waktu di teks SOAP**: `formatSoapDateIndonesian` memakai jam lokal. Fixture memakai timestamp tanpa offset (`2026-12-01T08:30:00`) agar kedua sisi parse sebagai lokal; fixture terpisah untuk tanggal tidak valid → `Waktu pembuatan belum dapat ditampilkan.`
3. **Nama file tanpa ekstensi / ekstensi huruf besar** (`FOTO.JPG`, `scan`): web pakai `lastIndexOf('.')` + lowercase. Pin: fixture `scan_upload/uppercase_ext.json`, `scan_upload/no_extension.json`.
4. **Href tidak aman atau href web lama** (`/sos`, `https://evil`, `tel:112`): web membuang `navigate`/`emergency_call` tanpa href aman. Pin: fixture `chat_actions/unsafe_href_dropped.json`.
5. **Rujukan scan basi / dipakai dua kali**: >15 menit atau consume kedua → null. Pin: tes controller dengan jam tiruan di `scan_chat_handoff_controller_test.dart`.

---

### Task 0: Fase 0 audit + kerangka paritas

**Files:**
- Create: `contracts/parity/README.md`, `contracts/parity/_smoke/echo.json`
- Create: `web/tests/contract/parity/parity-fixtures.ts`, `web/tests/contract/parity/smoke.test.ts`
- Create: `mobile/test/parity/parity_fixtures.dart`, `mobile/test/parity/smoke_test.dart`
- Create: `docs/superpowers/parity/2026-12-11-fase0-findings.md`

**Interfaces:**
- Produces (web): `loadParityCases(feature: string): ParityCase[]` dengan `ParityCase = { file: string; description: string; input: any; expected: any }`, membaca `../contracts/parity/<feature>/*.json` relatif ke `web/`, urut nama file.
- Produces (Dart): `List<ParityCase> loadParityCases(String feature)`; `class ParityCase { String file; String description; dynamic input; dynamic expected; }`; mencari `../contracts/parity` lalu `contracts/parity` (pola `_resolveLibDir`); `String formatJsNumber(num v)` (integral → tanpa `.0`).

- [ ] Step 1: Tulis `smoke` test di kedua sisi: memuat `_smoke`, `expect(cases.length, 1)` dan `expected == input`.
- [ ] Step 2: Jalankan, pastikan gagal (loader belum ada).
- [ ] Step 3: Implement loader kedua sisi + fixture echo.
- [ ] Step 4: Jalankan `npx vitest run tests/contract/parity` dan `flutter test test/parity` → PASS.
- [ ] Step 5: Audit Fase 0 (radar, pengingat, SOS, skrining, deteksi dini, komunitas, konsultasi, handshake): bandingkan mapper/use case/payload; tulis temuan bernomor 13+ (berkas web, berkas Android, beda, dampak) ke dokumen temuan. Tidak ada perbaikan.
- [ ] Step 6: Commit `test(parity): kerangka contracts/parity + temuan Fase 0`.

### Task 1: Validasi unggah scan + umur LabScan (poin 1, 3)

**Files:**
- Create: `mobile/lib/domain/services/medical_upload_policy.dart`
- Create: `mobile/lib/domain/errors/scan_validation_exception.dart`
- Modify: `mobile/lib/domain/usecases/analyze_{lab_document,skin_lesion,wound}_usecase.dart`, `mobile/lib/domain/repositories/i_lab_repository.dart`, `mobile/lib/data/repositories/lab_repository_impl.dart`, `mobile/lib/data/datasources/medical_remote_datasource.dart` (field `patient_age_years`), `mobile/lib/presentation/state/parts/scanner_part.dart` (parameter `patientAgeYears`, pesan `ScanValidationException`), `mobile/lib/presentation/state/healty_app_state.dart` (`_scanErrorMessage` mengenali `ScanValidationException`), `mobile/lib/presentation/screens/scanner_hub_screen.dart` (hapus validasi lokal, tambah input umur)
- Create fixtures: `contracts/parity/scan_upload/*.json`
- Test: `web/tests/contract/parity/scan-upload.test.ts`, `mobile/test/parity/scan_upload_test.dart`

**Interfaces:**
- Produces: `abstract final class MedicalUploadPolicy { static const int maxBytes = 10485760; static String? validateLab({required String fileName, required int sizeBytes, required String? gender, int? patientAgeYears}); static String? validateImage({required String fileName, required int sizeBytes}); static String? sanitizeNotes(String? notes); static int? parseAge(String raw); }` — `parseAge('')` → null, non-integer → throws `ScanValidationException` dengan pesan umur web.
- Produces: `class ScanValidationException implements Exception { final String message; }`.
- Produces: `AnalyzeLabDocumentUseCase.execute({required File file, required String gender, int? patientAgeYears, String? consultationId})`; `ILabRepository.uploadAndAnalyzeLabDocument` + `int? patientAgeYears`.

Fixture `input`: `{ "kind": "lab"|"skin"|"wound", "file_name", "size_bytes", "gender"?, "patient_age_years"?, "notes"? }`; `expected`: `{ "error": string|null, "notes": string|null }`. Web test membuat `new File([new Uint8Array(size_bytes)], file_name)` (size besar memakai `Object.defineProperty(file,'size')`), memanggil use case dengan repository tiruan yang merekam argumen; error = `err.message`, notes = argumen `patientNotes` ke repo (`undefined`→null).

Kasus minimal: lab sukses; lab tanpa gender; umur 121; umur 7.5; file 0 byte; tepat 10485760 (sukses); 10485761 (error); `.exe`; `FOTO.JPG` gambar sukses; `scan` tanpa ekstensi; `.webp` untuk lab (error) dan gambar (sukses); notes 2001 karakter dipotong ke 2000; notes spasi saja → null.

- [ ] Step 1: Tulis fixtures + kedua tes paritas (Dart memanggil `MedicalUploadPolicy` langsung dan use case dengan file sementara untuk satu kasus sukses).
- [ ] Step 2: Jalankan → web PASS (web sudah benar), Dart FAIL.
- [ ] Step 3: Implement policy, exception, use case, plumbing umur, input umur di layar (TextField angka, opsional, label "Umur pasien (opsional)").
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-scan): validasi unggah identik web + umur pasien LabScan`.

### Task 2: Rujukan scan ke chat (poin 2)

**Files:**
- Create: `mobile/lib/domain/entities/scan_chat_handoff.dart`, `mobile/lib/domain/services/scan_chat_handoff_builder.dart`, `mobile/lib/domain/services/js_number_format.dart` (`formatJsNumber`, dipakai builder; loader tes mengimpornya)
- Create: `mobile/lib/presentation/controllers/scan_chat_handoff_controller.dart`
- Modify: `mobile/lib/domain/entities/skin_entity.dart` (+`visualDescription`, default `''`), `mobile/lib/data/models/derma_model.dart` (baca `visual_description`), `mobile/lib/core/di/service_locator.dart`, `scanner_hub_screen.dart` (3 tombol "Diskusikan di Chat" → builder + controller), `chat_screen.dart` (consume handoff saat tab chat aktif; tampilkan label rujukan), layar deteksi dini yang di web memakai `buildEarlyDetectionChatHandoff` (cek padanan Android saat eksekusi; sisanya tetap `prepareChatDraft`)
- Create fixtures: `contracts/parity/scan_handoff/*.json`
- Test: `web/tests/contract/parity/scan-handoff.test.ts`, `mobile/test/parity/scan_handoff_test.dart`, `mobile/test/scan_chat_handoff_controller_test.dart`

**Interfaces:**
- Produces: `class ScanChatHandoff { final String prompt; final String referralSource; }`.
- Produces: `abstract final class ScanChatHandoffBuilder { static ScanChatHandoff skin(SkinScanResultEntity r); static ScanChatHandoff wound(WoundScanResultEntity r); static ScanChatHandoff lab(LabScanResultEntity r); static ScanChatHandoff earlyDetection({required String instrumentLabel, required String summary, String? status, String? reliability, String? measurementId}); }`.
- Produces: `class ScanChatHandoffController extends ChangeNotifier { ScanChatHandoffController({DateTime Function()? clock}); static const maxAge = Duration(minutes: 15); void write(ScanChatHandoff h); ScanChatHandoff? consume(); bool get hasPending; }`; `ServiceLocator.scanChatHandoffController()` mengembalikan satu instance (singleton malas).

Fixture `input`: `{ "kind": "skin"|"wound"|"lab"|"early", "result": {...snake_case field entity...} }`; `expected`: `{ "prompt", "referral_source" }`. Kasus: skin tanpa temuan ABCDE, skin dengan evolving=true, wound infeksi, lab tanpa abnormal & tanpa record_id, lab dengan nilai integral (`5.0` → `5`), early detection minimal dan lengkap.

- [ ] Step 1: Fixtures + tes paritas kedua sisi + tes controller (consume dua kali → null; jam +15m+1ms → null; tepat 15m → masih ada).
- [ ] Step 2: Jalankan → web PASS, Dart FAIL.
- [ ] Step 3: Implement builder, controller, registrasi, wiring layar.
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-scan): rujukan scan→chat identik web (15 menit, sekali pakai)`.

### Task 3: Tombol saran AI lengkap (poin 4)

**Files:**
- Create: `mobile/lib/domain/entities/chat_suggested_action.dart` (ganti `SuggestedActionEntity` lama di `chat_entity.dart`), `mobile/lib/data/mappers/chat_suggested_action_mapper.dart`, `mobile/lib/domain/services/chat_action_resolver.dart`, `mobile/lib/domain/services/app_route_mapper.dart`
- Modify: `mobile/lib/domain/entities/chat_entity.dart`, `mobile/lib/data/repositories/chat_repository_impl.dart` (blok pemetaan saran diganti panggilan mapper, juga untuk pesan riwayat bila ada), `mobile/lib/presentation/screens/chat_screen.dart` (render per `kind`/`tone`; quick_reply hanya di pesan AI terakhir; open_parameters membuka dialog nyeri/durasi yang sudah ada; emergency_call → `launchUrl(tel:119)`)
- Create fixtures: `contracts/parity/chat_actions/*.json`
- Test: `web/tests/contract/parity/chat-actions.test.ts`, `mobile/test/parity/chat_actions_test.dart`, `mobile/test/chat_action_resolver_test.dart`

**Interfaces:**
- Produces: `enum ChatSuggestedActionKind { quickReply, navigate, openParameters, emergencyCall }`, `enum ChatSuggestedActionTone { primary, secondary, danger }`, `class ChatSuggestedAction { id, label, kind, tone, String? replyText, int? patchPainScale, int? patchDurationDays, String? href, int? deepenRound }`.
- Produces: `ChatSuggestedAction? mapChatSuggestedAction(Object? raw)` (port 1:1 dari `chat-mappers.ts`, termasuk `isSafeActionHref`).
- Produces: `sealed class ChatActionIntent` → `OpenParametersIntent`, `SendQuickReplyIntent(text, mode, deepenRound, painScale, durationDays)`, `NavigateIntent(AppDestination)`, `CallIntent(Uri)`, `NoopIntent`; `ChatActionIntent resolveChatAction(ChatSuggestedAction a, {int? currentPainScale, int? currentDurationDays})` (port `handleSuggestedAction`; quick_reply tanpa replyText → Noop).
- Produces: `class AppDestination { final AppSection section; final String? scanTab; final String? screeningModule; }`, `enum AppSection { home, chat, scanner, radar, soap, reminders, screening, sos }`, `AppDestination appDestinationFromHref(String href)` (`/app/scan?tab=` lab|derma|wound, `/app/radar`, `/app/catatan`, `/app/pengingat`, `/app/skrining?module=`, lainnya → home).

Fixture `input` = objek `suggested_actions` mentah; `expected` = `toParityJson` atau `null`. Kasus: tiap kind valid; tone asing → secondary; href `/sos` dibuang (navigate → null); `tel:112` dibuang; label kosong → null; `patch_pain_scale: 5.0` → 5; `patch_pain_scale: 5.5` → null; `deepen_round: 0` → null.

- [ ] Step 1: Fixtures + tes paritas + tes resolver/route mapper.
- [ ] Step 2: Jalankan → web PASS, Dart FAIL.
- [ ] Step 3: Implement + wiring layar (hapus pemetaan `target` lama; tes lama yang memakai `target` diperbarui).
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-chat): model tombol saran AI identik web`.

### Task 4: Krisis & darurat (poin 5)

**Files:**
- Create: `mobile/lib/domain/services/crisis_sos_throttle.dart`, `mobile/lib/presentation/controllers/sos_countdown_controller.dart`, `mobile/lib/presentation/widgets/sos_countdown_sheet.dart`
- Modify: `chat_entity.dart` (`ChatMessageEntity.crisisDetected`, `ChatConversationSummaryEntity.isEmergency`), `chat_repository_impl.dart` (parse `crisis_detected`, `is_emergency` di daftar), `i_sos_config_repository.dart` + `sos_config_repository.dart` (`triggerSource` default `'manual_sos'`, `customMessage`), `service_locator.dart`, `chat_screen.dart` (buka sheet saat pesan AI baru `crisisDetected` dan throttle mengizinkan; badge darurat di daftar riwayat)
- Create fixtures: `contracts/parity/chat_history_list/*.json`
- Test: `web/tests/contract/parity/chat-history-list.test.ts`, `mobile/test/parity/chat_history_list_test.dart`, `mobile/test/sos_countdown_controller_test.dart`

**Interfaces:**
- Produces: `class CrisisSosThrottle { CrisisSosThrottle({DateTime Function()? clock}); static const window = Duration(minutes: 15); bool tryAcquire(); }`.
- Produces: `enum SosCountdownPhase { counting, sending, sent, failed, cancelled }`; `class SosCountdownController extends ChangeNotifier { SosCountdownController({required ISosConfigRepository repository, required Future<({double? lat, double? lng, double? accuracy})> Function() readLocation, String triggerSource = 'manual_sos', int initialSeconds = 7}); int secondsLeft; SosCountdownPhase phase; Map<String,dynamic>? result; String? error; Future<void> start(); void tick(); Future<void> dispatchNow(); void cancel(); }` — detik di-clamp 5..10 dari config; `tick()` dipanggil Timer di widget (tes memanggilnya langsung); dispatch sekali saja.
- Produces: `ServiceLocator.crisisSosThrottle()` (singleton), `ServiceLocator.sosCountdownController({required String triggerSource})`.
- Judul/teks sheet identik modal web (`Deteksi Krisis — Mengirim Sinyal SOS`, `Mengirim otomatis dalam`, `Batalkan`, `Kirim Sekarang`, `Telepon 119`, `Tutup`, dll).

- [ ] Step 1: Fixtures daftar riwayat (`is_emergency` true/absen, `consultation_id` kosong dibuang, title default `Konsultasi Klinis`) + tes controller (tick sampai 0 → dispatch sekali dengan `trigger_source: crisis_chat`; cancel → tanpa dispatch; error → phase failed).
- [ ] Step 2: Jalankan → Dart FAIL.
- [ ] Step 3: Implement + wiring.
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-chat): panel SOS krisis + penanda darurat di riwayat`.

### Task 5: Simpan ke SOAP (poin 6)

**Files:**
- Create: `mobile/lib/domain/entities/soap_save_entities.dart` (`SoapSources`, `SoapEvidenceItem`, `SoapEvidencePreview`, `SoapSaveMode`), `mobile/lib/domain/repositories/i_soap_save_repository.dart`, `mobile/lib/data/mappers/soap_evidence_mapper.dart`, `mobile/lib/data/repositories/soap_save_repository_impl.dart`, `mobile/lib/presentation/controllers/save_to_soap_controller.dart`, `mobile/lib/presentation/widgets/save_to_soap_sheet.dart`
- Modify: `mobile/lib/core/network/api_endpoints.dart` (`soapEvidencePreview`, `soapSave`), `service_locator.dart`, `soap_entity.dart` + `soap_model.dart` (`recordNumber`, `version`, `aiStatus`, `entries`, `unifiedSummary`, `regularMedications`, `legalDisclaimer` bila belum ada — semua opsional), tombol "Simpan ke SOAP" di `screening_result_screen.dart`, `scanner_hub_screen.dart`, `heart_rate_screen.dart`, `chat_screen.dart`
- Create fixtures: `contracts/parity/soap_evidence/*.json`, `contracts/parity/soap_save_request/*.json`
- Test: `web/tests/contract/parity/soap-evidence.test.ts`, `mobile/test/parity/soap_evidence_test.dart`, `mobile/test/save_to_soap_controller_test.dart`

**Interfaces:**
- Produces: `class SoapSources { String? consultationId; String? screeningRecordId; List<String> measurementRecordIds, labRecordIds, skinRecordIds, woundRecordIds; String? manualNote; Map<String,dynamic> toJson(); bool get isEmpty; }` — `toJson` hanya menyertakan kunci yang terisi (sama dengan objek web).
- Produces: `SoapEvidencePreview parseSoapEvidencePreview(Map<String,dynamic> raw)`; `Map<String,dynamic> buildSoapSaveBody({required SoapSaveMode mode, String? targetRecordId, required SoapSources sources, required String manualNote})` (manual note di-trim, kosong → tidak dikirim; `target_record_id` hanya untuk append).
- Produces: `abstract interface class ISoapSaveRepository { Future<SoapEvidencePreview> previewEvidence(SoapSources s); Future<SoapRecordEntity> save(Map<String,dynamic> body); Future<List<SoapHistoryItemEntity>> listHistory(); }`.
- Produces: `class SaveToSoapController extends ChangeNotifier { SaveToSoapController({required ISoapSaveRepository repository, required SoapSources sources}); Future<void> load(); SoapSaveMode mode; String? targetRecordId; String manualNote; bool loading, saving; String? error; SoapRecordEntity? saved; SoapEvidencePreview? evidence; List<SoapHistoryItemEntity> history; void selectMode(SoapSaveMode); void selectTarget(String id); void setManualNote(String); Future<void> save(); }` — aturan identik dialog web: riwayat ada → default append ke riwayat pertama; append tanpa target → `Pilih dokumen SOAP tujuan terlebih dahulu.`; riwayat gagal dimuat → daftar kosong.
- Teks sheet identik dialog web (judul, label Lengkap/Sebagian, `Catatan Kelengkapan Data` maks 5, label mode cadangan).

- [ ] Step 1: Fixtures (evidence lengkap, `quality` asing → complete, item non-objek dibuang; body save new/append/manual note kosong) + tes paritas kedua sisi (web memanggil `parseSoapEvidencePreviewResponse`; body web direplikasi dari `handleSave` via fungsi uji kecil yang menyalin logika — dicatat sebagai Ruling bila tidak ada fungsi yang bisa diekspor) + tes controller.
- [ ] Step 2: Jalankan → Dart FAIL.
- [ ] Step 3: Implement + wiring 4 layar.
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-soap): simpan ke SOAP dari skrining, scanner, detak jantung, chat`.

### Task 6: Layar SOAP (poin 11)

**Files:**
- Create: `mobile/lib/domain/services/soap_text_formatter.dart` (`formatSoapDateIndonesian`, `formatSoapFullText`, `isSha256Valid`), `mobile/lib/presentation/controllers/soap_document_controller.dart`, `mobile/lib/domain/repositories/i_file_share_service.dart`, `mobile/lib/data/services/file_share_service.dart` (share_plus + path_provider)
- Modify: `mobile/pubspec.yaml` (+`share_plus`), `service_locator.dart`, `soap_rme_screen.dart` (tombol Salin Teks SOAP, Salin Hash, Unduh/Bagikan berkas, form catatan manual, lencana mode cadangan per record/entry), `radar_medicine_soap_part.dart` bila preview perlu `manualNote` (parameter saja)
- Create fixtures: `contracts/parity/soap_full_text/*.json`
- Test: `web/tests/contract/parity/soap-full-text.test.ts`, `mobile/test/parity/soap_full_text_test.dart`, `mobile/test/soap_document_controller_test.dart`

**Interfaces:**
- Produces: `String formatSoapDateIndonesian(String value)`, `String formatSoapFullText(SoapRecordEntity r)` (baris kosong dibuang seperti `filter(Boolean)` web), `bool isSha256Valid(String)`.
- Produces: `abstract interface class IFileShareService { Future<void> shareTextFile({required String filename, required String content, required String mimeType, String? subject}); }`.
- Produces: `class SoapDocumentController extends ChangeNotifier { SoapDocumentController({required ExportSoapRecordUseCase exportUseCase, required IFileShareService share}); Future<void> shareExport(String recordId); bool busy; String? error; }`.
- Ruling spec §8: backend hanya mengekspor HTML (`render_soap_document.py`), jadi "Cetak/Unduh" = bagikan berkas `.html` lewat menu berbagi Android.

- [ ] Step 1: Fixtures (record minimal, record lengkap dengan entries & regular meds, tanggal tak valid) + tes paritas + tes controller (share dipanggil dengan filename/content dari export).
- [ ] Step 2: Jalankan → Dart FAIL.
- [ ] Step 3: Implement + wiring layar + dependensi.
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-soap): salin teks/hash, bagikan berkas, catatan manual, lencana cadangan`.

### Task 7: Wizard profil medis (poin 7)

**Files:**
- Create: `mobile/lib/domain/entities/medical_profile_entity.dart`, `mobile/lib/domain/repositories/i_medical_profile_repository.dart`, `mobile/lib/domain/services/medical_profile_onboarding.dart`, `mobile/lib/data/mappers/medical_profile_mapper.dart`, `mobile/lib/data/repositories/medical_profile_repository_impl.dart`, `mobile/lib/presentation/controllers/medical_profile_wizard_controller.dart`, `mobile/lib/presentation/screens/medical_profile_wizard_screen.dart`
- Modify: `service_locator.dart`, `mobile/lib/app/healty_app.dart` atau titik setelah consent (arahkan ke wizard saat `needs_onboarding` untuk role patient; cek saat eksekusi — file ini punya perubahan lokal rafa → Ruling)
- Create fixtures: `contracts/parity/profile_onboarding/*.json`
- Test: `web/tests/contract/parity/profile-onboarding.test.ts`, `mobile/test/parity/profile_onboarding_test.dart`, `mobile/test/medical_profile_wizard_controller_test.dart`

**Interfaces:**
- Produces: `class MedicalProfileDraft { fullName, birthDate, gender, phone, emergencyContact, address, allergies, chronicConditions, regularMedications }`; `bool hasAnyFilled(MedicalProfileDraft d)`; `Map<String,dynamic> buildMedicalProfileUpdatePayload(MedicalProfileDraft d, {String? nik})` (port `finishAndSave`).
- Web: ekspor `hasAnyFilled`/payload builder belum ada sebagai fungsi → tes web memanggil wizard? Tidak. Ruling: ekstrak fungsi murni `buildMedicalProfileUpdatePayload` + `hasAnyMedicalProfileField` ke `web/src/data/profile/medical-profile-payload.ts` dan pakai di wizard (refactor tanpa ubah perilaku) — diperbolehkan spec §8 "ekspor fungsi".
- Produces: `abstract interface class IMedicalProfileRepository { Future<MedicalProfileEntity> get(); Future<MedicalProfileEntity> update(Map<String,dynamic> payload); Future<void> skip(); Future<List<String>> suggest(String kind, {String query = '', int limit = 12}); }`.
- Produces: `class MedicalProfileWizardController extends ChangeNotifier { static const totalSteps = 7; static const stepMeta = [...]; int step; bool busy, loading; String? error; MedicalProfileDraft draft; Future<bool> load(); void next(); void back(); Future<bool> finish(); Future<void> skipAll(); }` — `load()` mengembalikan false bila `needs_onboarding` false. Judul/subjudul 7 langkah disalin dari web.

- [ ] Step 1: Fixtures (draft kosong → skip; draft sebagian → payload dengan null untuk string kosong, gender asing → null) + tes paritas + tes controller.
- [ ] Step 2: Jalankan → web FAIL (fungsi belum diekspor), Dart FAIL.
- [ ] Step 3: Ekstrak fungsi web; implement Android; wiring redirect.
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit `feat(mobile-profile): wizard profil medis 7 langkah`.

### Task 8: Dokter, admin, komunitas (poin 8–10)

**Files:**
- Create: `mobile/lib/domain/services/doctor_application_status.dart`, `mobile/lib/domain/services/community_query.dart`, `mobile/lib/presentation/controllers/doctor_profile_controller.dart`, `mobile/lib/presentation/controllers/admin_applications_controller.dart`, `mobile/lib/presentation/controllers/community_feed_search_controller.dart`, `mobile/lib/presentation/controllers/dm_messages_controller.dart`
- Modify: `i_community_repository.dart` + `community_repository.dart` (`fetchPostsTyped(... String search = '')`, `fetchApplicationsTyped()`), `doctor_dashboard_screen.dart` (perubahan lokal rafa → Ruling), `admin_dashboard_screen.dart`, `community_screen.dart` (kolom cari), widget kartu posting (Salin tautan `${ApiEndpoints.webBaseUrl}/komunitas/<id>`, pesan `Tautan cerita disalin ke papan klip.`), `dm_chats_screen.dart` (tombol `Muat pesan lama`)
- Create fixtures: `contracts/parity/community_query/*.json`, `contracts/parity/doctor_status/*.json`, `contracts/parity/admin_filter/*.json`
- Test: `web/tests/contract/parity/community.test.ts`, `mobile/test/parity/community_test.dart`, controller tests

**Interfaces:**
- Produces: `String buildCommunityPostsQuery({String sort = 'new', int limit = 20, int offset = 0, String search = ''})` (port `listCommunityPosts` URLSearchParams; urutan `sort, limit, q, offset`).
- Produces: `enum DoctorApplicationView { form, pending, rejected, suspended, approved }`, `DoctorApplicationView resolveDoctorApplicationView({required String role, String? doctorStatus, required bool reapplying})`, `String rejectedNote(String? note)` / `String suspendedNote(String? note)` (fallback teks web).
- Produces: `List<T> filterApplications<T>(List<T> apps, String filter, String Function(T) status)`; DM: `List<DmMessageEntity> mergeOlderMessages(List older, List current)`, `bool hasMoreMessages(int pageLength) => pageLength == 50`.
- Web: ekspor yang perlu (`listCommunityPosts` sudah; status view logic di `doctor-dashboard.tsx` inline → Ruling: tes web memakai salinan logika di tes? Tidak — ekstrak `resolveDoctorApplicationView` ke `web/src/data/community/doctor-application-view.ts` dan pakai di dashboard).

- [ ] Step 1: Fixtures + tes paritas + tes controller.
- [ ] Step 2: Jalankan → FAIL.
- [ ] Step 3: Implement + wiring.
- [ ] Step 4: Gate tahap.
- [ ] Step 5: Commit per poin (8, 9, 10) bila ukurannya besar.

### Task 9: Panduan (poin 12)

**Files:**
- Create: `contracts/parity/panduan/sections.json` (daftar judul h2/h3 web), `mobile/lib/presentation/screens/guide_screen.dart` (teks disalin dari `web/src/app/panduan/page.tsx`), `mobile/lib/domain/entities/guide_content.dart` (data struktur judul + isi)
- Modify: `profile_settings_screen.dart` / `clinical_info_screen.dart` (tautan ke layar Panduan)
- Test: `web/tests/contract/parity/panduan.test.ts` (ekstrak judul dari sumber page.tsx dengan regex `<h[23][^>]*>\s*([^<]+)` dan bandingkan fixture), `mobile/test/parity/panduan_test.dart` (judul `guideContent` == fixture)

- [ ] Step 1–5: fixture + tes → FAIL → implement → gate → commit `feat(mobile): halaman Panduan setara web`.

### Task 10: Review akhir & laporan

- [ ] Gate penuh kedua sisi; review seluruh branch oleh subagent reviewer; perbaiki temuan penting; laporan ke rafa (commit, angka tes, Rulings, Deferred minors, temuan Fase 0, uji di HP asli: kamera, telepon 119, bagikan berkas SOAP).
