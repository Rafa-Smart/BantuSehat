# Reviewer Guide — BantuSehat (HEALTY)

Dokumen ini menyajikan indeks terstruktur untuk meninjau arsitektur, logika klinis, keamanan, basis data, dan pengujian repositori BantuSehat secara cepat dan dapat diverifikasi langsung melalui perintah terminal.

---

## Alur Baca yang Disarankan (~10 Menit)

0. **Jalankan aplikasinya (1 perintah, ~2 menit):** `docker compose up`, lalu buka http://localhost:3000 dan masuk sebagai `pasien.demo@example.com` / `DemoLokal123!`. Supabase lokal, 66 migrasi, dan data klinis disiapkan otomatis ([`docs/LOCAL_DOCKER.md`](LOCAL_DOCKER.md)).
1. **Gambaran Sistem & Peta Rubrik (2 menit):** [`README.md`](../README.md) & [`ARCHITECTURE.md`](../ARCHITECTURE.md)
2. **Logika Inti, Wawancara & Deteksi Dini (3 menit):** [`docs/rubric/01-logic.md`](rubric/01-logic.md)
3. **Keamanan & Akses Ilegal (2 menit):** [`docs/rubric/03-security.md`](rubric/03-security.md) & [`backend/tests/test_unauthorized_access_matrix.py`](../backend/tests/test_unauthorized_access_matrix.py)
4. **Skema Database & ERD (2 menit):** [`docs/database/ERD.md`](database/ERD.md) & [`docs/rubric/08-database.md`](rubric/08-database.md)
5. **Verifikasi Otomatis (1 menit):** Jalankan `make test` atau `.venv/bin/python scripts/verify_docs.py`

---

## Matriks Kriteria → Bukti → Verifikasi

| Kriteria | Dokumen Utama | Lokasi Kode / Tes Kunci | Perintah Verifikasi |
|---|---|---|---|
| **Logika Code (15%)** | [`docs/rubric/01-logic.md`](rubric/01-logic.md) | [`screening_engine.py`](../backend/app/application/use_cases/screening/screening_engine.py), [`conduct_clinical_chat.py`](../backend/app/application/use_cases/conduct_clinical_chat.py), `web/src/domain/services/` | `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/test_screening.py backend/tests/unit/test_chat_active_interviewer.py -q` |
| **User Interface (15%)** | [`docs/rubric/02-ui-ux.md`](rubric/02-ui-ux.md) | [`web/src/presentation/`](../web/src/presentation), [`mobile/lib/presentation/screens/`](../mobile/lib/presentation/screens) | `cd mobile && flutter test` |
| **Keamanan Aplikasi (10%)** | [`docs/rubric/03-security.md`](rubric/03-security.md) | `scripts/migration_*rls*.sql`, [`patient_security.py`](../backend/app/presentation/patient_security.py), [`test_unauthorized_access_matrix.py`](../backend/tests/test_unauthorized_access_matrix.py) | `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/test_patient_security.py backend/tests/test_unauthorized_access_matrix.py -q` |
| **Easy Development (10%)** | [`docs/rubric/04-easy-development.md`](rubric/04-easy-development.md) | [`docker-compose.yml`](../docker-compose.yml), [`docker/`](../docker), [`bantusehat`](../bantusehat), [`scripts/bantusehat_setup/`](../scripts/bantusehat_setup) | `docker compose up` lalu `curl localhost:8000/api/v1/ready`; `.venv/bin/python -m pytest scripts/bantusehat_setup/tests -q` |
| **Kreativitas Ide (10%)** | [`docs/rubric/05-creativity.md`](rubric/05-creativity.md) | [`backend/app/domain/screening/modules/`](../backend/app/domain/screening/modules), [`early-detection-hub.tsx`](../web/src/presentation/early-detection/early-detection-hub.tsx) | `.venv/bin/python scripts/verify_docs.py` |
| **Performa Sistem (10%)** | [`docs/rubric/06-performance.md`](rubric/06-performance.md) | [`pooled_client.py`](../backend/app/infrastructure/http/pooled_client.py), [`supabase_jwks_token_verifier.py`](../backend/app/infrastructure/auth/supabase_jwks_token_verifier.py), [`session-gate.ts`](../web/src/data/session/session-gate.ts), [`scripts/measure_latency.py`](../scripts/measure_latency.py) | `PYTHONPATH=backend:. .venv/bin/python -m pytest backend/tests/test_performance_plumbing.py backend/tests/test_cached_patient_consent_repository.py -q` |
| **Pengetahuan Dasar (10%)** | [`docs/rubric/07-technical-knowledge.md`](rubric/07-technical-knowledge.md) | [`ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/CODING_STANDARDS.md`](CODING_STANDARDS.md) | `.venv/bin/python scripts/verify_docs.py` |
| **Penggunaan Database (10%)** | [`docs/rubric/08-database.md`](rubric/08-database.md) | [`docs/database/ERD.md`](database/ERD.md), `scripts/migration_*.sql` | `.venv/bin/python scripts/generate_erd.py --check` |
| **Kerapihan Code (10%)** | [`docs/rubric/09-code-quality.md`](rubric/09-code-quality.md) | [`test_ponytail_architecture.py`](../backend/tests/test_ponytail_architecture.py), [`web/scripts/check-architecture.mjs`](../web/scripts/check-architecture.mjs), [`backend/pyproject.toml`](../backend/pyproject.toml) | `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/test_ponytail_architecture.py -q` |

---

## Inventaris Lengkap Fitur & Lokasi Kode

### 1. Sistem Wawancara Klinis (35 Modul / 293 Pertanyaan + Active Interviewer)
- **Mesin Skrining Deterministik:** [`backend/app/application/use_cases/screening/screening_engine.py`](../backend/app/application/use_cases/screening/screening_engine.py)
- **35 Modul JSON (23 kategori klinis, 293 pertanyaan, 9 kondisi `show_if`):** [`backend/app/domain/screening/modules/`](../backend/app/domain/screening/modules)
- **Active Interviewer (anamnesis dinamis di chat):** [`backend/app/application/use_cases/clinical_chat/helpers_mixin.py`](../backend/app/application/use_cases/clinical_chat/helpers_mixin.py)
- **UI Wawancara:** [`web/src/presentation/screening/screening-screen.tsx`](../web/src/presentation/screening/screening-screen.tsx) & [`mobile/lib/presentation/screens/screening_interview_screen.dart`](../mobile/lib/presentation/screens/screening_interview_screen.dart)

### 2. Ekosistem Deteksi Dini Multi-Modal
- **Hub Web (12 Instrumen):** [`web/src/presentation/early-detection/early-detection-hub.tsx`](../web/src/presentation/early-detection/early-detection-hub.tsx)
- **Hub Mobile (9 Instrumen + Sensor IMU/Audio):** [`mobile/lib/presentation/screens/early_detection_hub_screen.dart`](../mobile/lib/presentation/screens/early_detection_hub_screen.dart)
- **AI Medical Scanner (DermaScan, WoundScan, LabScan):** [`web/src/presentation/scanner/scanner-hub-screen.tsx`](../web/src/presentation/scanner/scanner-hub-screen.tsx), [`mobile/lib/presentation/screens/scanner_hub_screen.dart`](../mobile/lib/presentation/screens/scanner_hub_screen.dart)
- **Detak Jantung PPG:** [`web/src/app/app/detak-jantung/page.tsx`](../web/src/app/app/detak-jantung/page.tsx), [`mobile/lib/presentation/screens/heart_rate_screen.dart`](../mobile/lib/presentation/screens/heart_rate_screen.dart)

### 3. Layanan Klinis, Komunitas & Keselamatan
- **Konsultasi Video (Daily):** [`backend/app/application/services/community/consultations_mixin.py`](../backend/app/application/services/community/consultations_mixin.py)
- **Radar Faskes & Apotek:** [`web/src/presentation/radar/`](../web/src/presentation/radar), [`mobile/lib/presentation/screens/radar_screen.dart`](../mobile/lib/presentation/screens/radar_screen.dart)
- **Komunitas & DM:** [`backend/app/presentation/api/v1/routers/community/`](../backend/app/presentation/api/v1/routers/community)
- **Pengingat Obat/Luka (Telegram & Web Push):** [`backend/app/application/use_cases/manage_telegram_notifications.py`](../backend/app/application/use_cases/manage_telegram_notifications.py), [`backend/app/application/use_cases/manage_web_notifications.py`](../backend/app/application/use_cases/manage_web_notifications.py)
- **SOS Darurat, SOAP/RME & Doctor Handshake:** [`mobile/lib/presentation/screens/emergency_sos_screen.dart`](../mobile/lib/presentation/screens/emergency_sos_screen.dart), [`mobile/lib/presentation/screens/soap_rme_screen.dart`](../mobile/lib/presentation/screens/soap_rme_screen.dart), [`backend/app/domain/entities/doctor_handshake.py`](../backend/app/domain/entities/doctor_handshake.py)
