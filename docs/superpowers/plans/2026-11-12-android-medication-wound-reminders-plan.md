# 📋 Rencana Implementasi: Smart Patient Care Companion (Android Native Exact Alarm & Interactive Medication/Wound Care Reminders with Cloud Sync)

> **Fitur:** Android Native Exact Alarm & Interactive Reminders dengan Dual-Tier Offline-First & Supabase Cloud Sync  
> **Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controllers <40 baris, Pure Domain, Zero Regression)  
> **Kepatuhan:** UU PDP No. 27/2022 (Patient Consent Gate), Row-Level Security (RLS), Kemenkes Standar Informasi Pasien  
> **Desain Terkait:** [docs/superpowers/specs/2026-11-12-android-medication-wound-reminders-design.md](../specs/2026-11-12-android-medication-wound-reminders-design.md)  

---

## 1. Daftar Komponen yang Akan Dibuat / Dimodifikasi

```
backend/
├── app/
│   ├── domain/
│   │   ├── entities/patient_reminder.py
│   │   └── repositories/base_reminder_repository.py
│   ├── application/use_cases/sync_patient_reminders.py
│   ├── infrastructure/database/supabase_reminder_repository.py
│   └── presentation/api/v1/
│       ├── schemas/reminder_schemas.py
│       └── routers/reminder_router.py
├── tests/test_reminder_sync_router.py
└── scripts/migration_patient_reminders.sql

mobile/
├── android/app/src/main/AndroidManifest.xml (Permissions: POST_NOTIFICATIONS, EXACT_ALARM, BOOT_COMPLETED)
└── lib/
    ├── domain/
    │   ├── entities/reminder_entity.dart
    │   ├── entities/adherence_log_entity.dart
    │   ├── repositories/i_reminder_repository.dart
    │   └── usecases/
    │       ├── schedule_medication_reminder_usecase.dart
    │       ├── schedule_wound_care_reminder_usecase.dart
    │       ├── record_adherence_usecase.dart
    │       ├── sync_reminders_usecase.dart
    │       └── get_active_reminders_usecase.dart
    ├── data/
    │   ├── services/android_alarm_service.dart
    │   ├── datasources/local_reminder_datasource.dart
    │   └── repositories/reminder_repository_impl.dart
    └── presentation/
        ├── widgets/
        │   ├── reminder_card_widget.dart
        │   └── reminder_suggestion_dialog.dart
        ├── screens/reminder_screen.dart
        └── state/healty_app_state.dart (Extension / Injection)
```

---

## 2. Rencana Tahapan Eksekusi (Bite-Sized Tasks)

### Task 1: Backend Domain, Database Migration & Repository
- **File**: `backend/app/domain/entities/patient_reminder.py`
- **File**: `backend/app/domain/repositories/base_reminder_repository.py`
- **File**: `scripts/migration_patient_reminders.sql` (RLS + multi-tenant isolation)
- **File**: `backend/app/infrastructure/database/supabase_reminder_repository.py`
- **Verifikasi**: `python -m compileall -q backend/app`

### Task 2: Backend Application Use Case, Schemas & Thin Router
- **File**: `backend/app/presentation/api/v1/schemas/reminder_schemas.py`
- **File**: `backend/app/application/use_cases/sync_patient_reminders.py` (Fat Use Case)
- **File**: `backend/app/presentation/api/v1/routers/reminder_router.py` (Thin Router <40 baris)
- **File**: `backend/app/main.py` (Mount router)
- **Verifikasi**: `python -m compileall -q backend/app`

### Task 3: Backend Pytest Testing Suite (TDD / Regression)
- **File**: `backend/tests/test_reminder_sync_router.py` (Auth token, consent check, batch upsert, idempotency)
- **Verifikasi**: `pytest backend/tests/test_reminder_sync_router.py` & regresi 255/255 tes eksisting.

### Task 4: Mobile Domain Layer (Entities, Repo Contract & Fat Usecases)
- **File**: `mobile/lib/domain/entities/reminder_entity.dart`
- **File**: `mobile/lib/domain/entities/adherence_log_entity.dart`
- **File**: `mobile/lib/domain/repositories/i_reminder_repository.dart`
- **File**: `mobile/lib/domain/usecases/schedule_medication_reminder_usecase.dart`
- **File**: `mobile/lib/domain/usecases/schedule_wound_care_reminder_usecase.dart`
- **File**: `mobile/lib/domain/usecases/record_adherence_usecase.dart`
- **File**: `mobile/lib/domain/usecases/sync_reminders_usecase.dart`
- **File**: `mobile/lib/domain/usecases/get_active_reminders_usecase.dart`
- **Verifikasi**: Dart analyzer pada domain files.

### Task 5: Mobile Data Layer (Local Store, Native Alarm Service & Repo Impl)
- **File**: `mobile/lib/data/services/android_alarm_service.dart`
- **File**: `mobile/lib/data/datasources/local_reminder_datasource.dart` (JSON/SQLite local store)
- **File**: `mobile/lib/data/repositories/reminder_repository_impl.dart`
- **File**: `mobile/lib/data/datasources/medical_remote_datasource.dart` (Tambah sync endpoint)
- **Verifikasi**: Dart analyzer pada data files.

### Task 6: Mobile Presentation Layer (Widget Cantik, Layar Manajemen & Integrasi)
- **File**: `mobile/lib/presentation/widgets/reminder_card_widget.dart` (Card di HomeScreen)
- **File**: `mobile/lib/presentation/widgets/reminder_suggestion_dialog.dart` (1-Tap suggestion modal)
- **File**: `mobile/lib/presentation/screens/reminder_screen.dart` (Layar manajemen jadwal lengkap)
- **File**: `mobile/lib/presentation/state/healty_app_state.dart` (Wire-up use cases)
- **File**: `mobile/lib/presentation/screens/home_screen.dart` (Sematkan kartu pengingat)
- **File**: `mobile/lib/presentation/screens/chat_screen.dart` (1-Tap AI trigger)
- **File**: `mobile/lib/presentation/screens/scanner_hub_screen.dart` (1-Tap WoundScan trigger)
- **Verifikasi**: Dart analyzer pada presentation files.

### Task 7: Android Manifest & Verifikasi Akhir
- **File**: `mobile/android/app/src/main/AndroidManifest.xml` (Update permissions)
- **Verifikasi**:
  - `python backend/tests/run_offline_regression.py`
  - `git diff --check`
