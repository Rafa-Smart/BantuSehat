# Spesifikasi Desain Arsitektur: Smart Patient Care Companion (Android Native Exact Alarm & Interactive Reminders with Cloud Sync)

- **Tanggal Dokumen**: 12 November 2026
- **Status**: Draft Terverifikasi (Menuju Implementasi)
- **Target Platform**: Android (Flutter Client + Native Alarm Service) & FastAPI Backend (Supabase PostgreSQL)
- **Kategori**: Architectural Subsystem (Zero Regression)

---

## 1. Ringkasan Eksekutif & Tujuan

Fitur ini melengkapi ekosistem HEALTY (MediCore AI) dengan kapabilitas native Android untuk mendukung kepatuhan pengobatan dan perawatan mandiri pasien pasca-konsultasi:
1. **Interactive Lockscreen & Heads-up Notification**: Notifikasi alarm berbunyi tepat waktu di Android (*Exact Alarm*) dengan tombol aksi langsung: `[Sudah Minum]` dan `[Tunda 15 Menit]`.
2. **1-Tap AI Suggestion**: Saran pengingat otomatis muncul di akhir sesi Chat Triase (untuk obat bebas/terapi anjuran) dan WoundScan (untuk jadwal ganti perban luka).
3. **Dual-Tier Offline-First & Cloud Sync**: Berjalan 100% andal secara lokal di HP tanpa internet, dan otomatis tersinkronisasi ke Supabase saat perangkat terhubung jaringan.
4. **Zero Regression**: Modul terisolasi penuh dengan Clean Architecture & Ponytail; tidak mengubah atau merusak 6 pilar klinis yang telah lulus 255/255 tes regresi.

---

## 2. Arsitektur Komponen

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FLUTTER CLIENT (ANDROID)                        │
│                                                                        │
│  [Presentation Layer]                                                  │
│    - HomeScreen: "Jadwal Perawatan Hari Ini" Widget Card               │
│    - ReminderManagementScreen: Sheet/Layar daftar & edit jam alarm     │
│    - 1-Tap Trigger Widgets: di ChatScreen & ScannerHubScreen           │
│    - State: ReminderState / HealtyAppState extension                   │
│                                                                        │
│  [Domain Layer] (Pure Dart)                                            │
│    - Entities: ReminderEntity, AdherenceLogEntity                      │
│    - Repositories Contract: IReminderRepository                        │
│    - Use Cases:                                                        │
│        * ScheduleMedicationReminderUseCase                             │
│        * ScheduleWoundCareReminderUseCase                              │
│        * RecordAdherenceUseCase                                        │
│        * SyncRemindersUseCase                                          │
│        * GetActiveRemindersUseCase                                     │
│                                                                        │
│  [Data Layer]                                                          │
│    - SQLite Local Store: local_reminders, local_adherence_logs         │
│    - Android Native Service: AlarmManager (setExactAndAllowWhileIdle)  │
│    - BroadcastReceiver: Menangani action button [Sudah Minum] / [Tunda]│
│    - Remote DataSource: Sync ke FastAPI /api/v1/reminders/sync         │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS (Bearer Token + UU PDP Gate)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         FASTAPI BACKEND CORE                           │
│                                                                        │
│  [Router: /api/v1/reminders]                                           │
│    - POST /sync: Batch upsert jadwal & log kepatuhan (last_synced_at)  │
│    - GET /: Ambil semua jadwal aktif pasien                            │
│                                                                        │
│  [Security Guards]                                                     │
│    - enforce_patient_consent: Wajib lolos verifikasi UU PDP            │
│    - verify_patient_identity: Isolasi data multi-tenant                │
│                                                                        │
│  [Database: Supabase PostgreSQL]                                      │
│    - Table: patient_reminders (RLS enabled)                            │
│    - Table: patient_adherence_logs (RLS enabled)                       │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Spesifikasi Model Data

### A. Domain Entities (Mobile)

```dart
enum ReminderType { medication, woundCare }
enum AdherenceAction { taken, snoozed, skipped }
enum ReminderSource { triageChat, woundScan, manual }

class ReminderEntity {
  final String id;
  final String patientId;
  final String title;
  final ReminderType type;
  final String dosageInstructions;
  final List<String> scheduledTimes; // format "HH:mm"
  final DateTime startDate;
  final DateTime? endDate;
  final bool isActive;
  final ReminderSource source;
  final DateTime updatedAt;
  final bool synced;
}

class AdherenceLogEntity {
  final String id;
  final String reminderId;
  final String scheduledTime;
  final DateTime recordedAt;
  final AdherenceAction action;
  final bool synced;
}
```

### B. Database Schema (Supabase PostgreSQL)

```sql
CREATE TABLE IF NOT EXISTS public.patient_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    reminder_type TEXT NOT NULL CHECK (reminder_type IN ('medication', 'wound_care')),
    dosage_instructions TEXT,
    scheduled_times JSONB NOT NULL DEFAULT '[]'::jsonb,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.patient_adherence_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reminder_id UUID NOT NULL REFERENCES public.patient_reminders(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    scheduled_time TEXT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    action TEXT NOT NULL CHECK (action IN ('taken', 'snoozed', 'skipped')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- RLS Enforcement
ALTER TABLE public.patient_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_adherence_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patient can access own reminders"
    ON public.patient_reminders FOR ALL
    USING (auth.uid() = patient_id);

CREATE POLICY "Patient can access own adherence logs"
    ON public.patient_adherence_logs FOR ALL
    USING (auth.uid() = patient_id);
```

---

## 4. Alur Interaksi Pengguna (User Journey)

### Alur 1: 1-Tap Trigger dari Chat Triase
1. Pasien menyelesaikan percakapan triase medis.
2. AI menyarankan obat bebas berizin (misal: *Parasetamol 500mg 3x1 sehari*).
3. Di bawah balon percakapan, muncul kartu cerdas:
   - **Teks**: *"Jadwalkan pengingat minum Parasetamol 3x sehari?"*
   - **Tombol**: `[Pasang Pengingat Otomatis (07:00, 13:00, 19:00)]`.
4. Pasien klik tombol -> sistem langsung mendaftarkan alarm native di Android dan mencatat ke database lokal & antrean sinkronisasi.

### Alur 2: 1-Tap Trigger dari WoundScan
1. Pasien memindai foto luka, model mendeteksi luka lecet/sayat dan menyajikan panduan P3K.
2. Di bagian akhir anjuran, muncul kartu:
   - **Teks**: *"Ingatkan ganti perban & antiseptik berkala?"*
   - **Tombol**: `[Ingatkan Setiap 24 Jam (Pukul 08:00)]`.
3. Pasien klik -> alarm berkala aktif.

### Alur 3: Notifikasi Interaktif di Lockscreen / Heads-up
1. Saat jam yang ditentukan tiba:
   - Android membunyikan notifikasi prioritas tinggi (*Heads-up Notification*).
   - Layar kunci menampilkan:
     - **Judul**: *Waktunya Pengobatan: Parasetamol 500mg*
     - **Subjudul**: *1 tablet setelah makan*
     - **Aksi 1**: `[✓ Sudah Diminum]` -> menutup notifikasi, menandai status di local store, memperbarui streak kepatuhan.
     - **Aksi 2**: `[⏰ Tunda 15 Menit]` -> menjadwalkan ulang alarm 15 menit ke depan.

### Alur 4: Layar Manajemen Pengingat di Aplikasi
1. Di `HomeScreen`, terdapat kartu ringkas: *"Jadwal Hari Ini: 2 Belum Diminum, 1 Selesai"*.
2. Mengetuk kartu membuka modal/layar lengkap:
   - Daftar semua obat dan perawatan aktif.
   - Tombol tambah jadwal baru manual (`[+ Tambah Pengingat]`).
   - Saklar aktif/non-aktifkan alarm.
   - Statistik kepatuhan mingguan.

---

## 5. Sinkronisasi & Ketahanan Offline (Resilience)

1. **Prinsip Single Source of Truth**:
   - Data lokal di perangkat selalu menjadi acuan utama alarm fisik.
   - Setiap perubahan (buat jadwal, hapus, catat konsumsi) langsung ditulis ke SQLite lokal dengan status `synced = false`.
2. **Sync Trigger**:
   - Sinkronisasi dipicu saat:
     - Pembuatan/perubahan jadwal baru (jika online).
     - Aplikasi pertama kali dibuka (di `_initializeAuth()` setelah token pulih).
     - Pasien manual menekan tombol *Refresh/Sync* di layar pengingat.
3. **Resolusi Konflik**:
   - Strategi *Last-Write-Wins* berbasis `updated_at`.
   - Log kepatuhan bersifat *append-only* (tidak akan pernah menimpa log sebelumnya).
4. **Android Reboot Recovery**:
   - Mendaftarkan receiver `BOOT_COMPLETED`.
   - Saat ponsel dinyalakan ulang, receiver membaca SQLite lokal dan menjadwalkan kembali semua alarm aktif ke `AlarmManager`.

---

## 6. Rencana Pengujian & Verifikasi (Test Strategy)

1. **Backend Tests (Pytest)**:
   - Tes endpoint `POST /api/v1/reminders/sync` dengan token valid & consent valid.
   - Tes penolakan endpoint tanpa consent (403 Forbidden).
   - Tes isolasi tenant (pasien A tidak bisa membaca/mengubah jadwal pasien B).
   - Tes idempotensi batch sync (mengirim payload yang sama dua kali tidak menduplikasi data).
2. **Mobile Unit & Contract Tests**:
   - Tes serialisasi/deserialisasi `ReminderEntity` dan `AdherenceLogEntity`.
   - Tes usecase `ScheduleMedicationReminderUseCase` dan `RecordAdherenceUseCase`.
   - Tes mock sync offline ke online.
3. **Regresi Penuh**:
   - Memastikan seluruh 255/255 tes backend eksisting tetap lulus 100%.
