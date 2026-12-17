# Alur Pengingat (Resmi, dari kode)

Dokumen ini menjelaskan apa yang benar-benar dilakukan kode, bukan rencana. Sumber utama:

- Backend pengiriman: `backend/app/application/use_cases/telegram/telegram_reminder_dispatch.py`
- Backend preferensi Telegram: `backend/app/application/use_cases/manage_telegram_notifications.py`
- Backend Web Push: `backend/app/application/use_cases/manage_web_notifications.py`
- Router: `backend/app/presentation/api/v1/routers/telegram_router.py`, `web_notifications_router.py`
- Cron: `.github/workflows/notification-dispatch.yml`, `scripts/dispatch_notifications.py`
- Klaim anti-duplikat: `scripts/migration_reminder_dose_state.sql`, `scripts/migration_web_push_notifications.sql`
- Web: `web/src/presentation/settings/notification-preferences-card.tsx`, `web/src/data/notifications/web-push-client.ts`, `web/public/healty-push-sw.js`

## 1. Tiga tahap: buat, kirim, selesai

**Tahap 1: Buat pengingat.** Pasien menambah pengingat di menu Pengingat (web: `/app/pengingat`, mobile: tab Pengingat). Tanggal selesai default 30 hari dari tanggal mulai. Pengingat dari Radar dibuka lewat "Atur Jadwal Minum" dengan nama dan dosis sudah terisi.

Yang benar-benar dicek di mana (diverifikasi dari kode):

| Aturan | Web | Flutter | Server |
|---|---|---|---|
| Nama obat wajib | `use-reminder-form.ts` menolak kosong | form mobile | tidak |
| Minimal satu jam | `use-reminder-form.ts` menolak | `reminder_repository_impl.dart` menolak **hanya** jika pengingat aktif dan notifikasi native aktif | **tidak** (pengingat aktif tanpa jam bisa tersimpan lewat API langsung) |
| Format jam HH:MM | jam dari input waktu | jam dari picker | **dinormalkan**: `8:00` jadi `08:00`, slot rusak dibuang (`reminder_schemas.py`) |
| Tanggal selesai tidak lewat | `use-reminder-form.ts` | form mobile | tidak |

Alur tulis web: form menyimpan ke `localStorage` dulu, lalu `syncRemindersWithCloud()` mengirim **seluruh** pengingat lokal ke `POST /api/healty/reminders/sync`. Jika offline, sync dilewati dan banner ditampilkan. Sync diulang tiap 60 detik saat halaman terbuka, dan saat tab kembali terlihat atau jendela difokus.

Alur tulis mobile: pengingat disimpan ke penyimpanan lokal. Jika notifikasi native aktif, alarm lokal dijadwalkan (`scheduleExactAlarm`) per jam. Lalu `syncReminders()` hanya mengirim entri yang belum `synced`, dan menandainya tersinkron setelah server membalas sukses.

Pengingat yang sudah ada di server dikirim oleh cron ke Telegram dan Web Push. Alarm lokal Flutter hanya berbunyi di perangkat itu, dan tidak ikut dikirim ke Telegram atau browser.

**Tahap 2: Kirim saat jam tiba.** GitHub Actions menjalankan `scripts/dispatch_notifications.py` setiap 5 menit. Script memanggil tiga endpoint dengan header `X-Cron-Secret`:

- `POST /api/v1/telegram/dispatch-due?window_minutes=30`
- `POST /api/v1/notifications/dispatch-due?window_minutes=30`
- `POST /api/v1/notifications/consultations/dispatch-due`

Setiap run memeriksa dosis yang jatuh tempo dalam 30 menit terakhir. Fase untuk obat:

| Fase | Menit relatif ke jam minum | Isi |
|---|---|---|
| `due` | 0 | Waktunya minum (notifikasi pertama, tepat di jamnya) |
| `plus30` | +30 | Pengingat lanjutan |
| `plus60` | +60 | Pengingat lanjutan |
| `plus90` | +90 | Pengingat lanjutan |

Tidak ada notifikasi sebelum jam minum (fase "1 jam sebelum" sudah dihapus). Jarak fase 30 menit, jadi dua fase tidak pernah jatuh di jendela yang sama. Karena jendela 30 menit dan cron 5 menit, satu dosis dicoba beberapa kali. Ini yang membuat run yang telat tetap mengirim.

**Tahap 3: Pasien bertindak.** Dua cara menandai "Sudah diminum":

- Di aplikasi (web beranda atau mobile): tombol "Sudah diminum" hanya aktif untuk jadwal hari ini. Hasilnya tersimpan sebagai `taken` dengan sumber `web` atau `flutter`.
- Di Telegram: tombol inline `dose:<uuid>:<YYYYMMDD>:<HHMM>`. Hasilnya tersimpan dengan sumber `telegram`.

Setelah `taken`, fase lanjutan untuk dosis itu tidak dikirim lagi.

## 2. Saluran pengiriman: dua toggle

Pasien hanya mengatur dua kanal. Keduanya ada di kartu "Kirim pengingat lewat" di Pengaturan.

| Kanal | Syarat aktif | Matikan |
|---|---|---|
| Web Push (browser ini) | Server punya kunci VAPID, browser sudah berlangganan, izin notifikasi diberikan | Hapus langganan di server dan lepas langganan di browser |
| Telegram | Akun sudah terhubung dan bot terkonfigurasi | Set `telegram_notifications_enabled=false`, pengiriman dijeda |

Pengingat obat selalu mengikuti kanal yang aktif. Tidak ada kontrol per kategori (per fase, komunitas, atau engagement). Alasannya: fase dan jadwal sudah ditentukan server, sehingga kontrol tambahan hanya menambah kemungkinan konfigurasi yang tidak sinkron.

Web Push tidak bisa diaktifkan jika server belum punya kunci VAPID. Status `push_configured` dari server menentukan ini. Toggle juga tidak aktif jika izin notifikasi diblokir browser.

## 3. Pengiriman dan anti-duplikat

Setiap fase punya klaim di database sebelum dikirim:

- Telegram: RPC `claim_telegram_reminder_dispatch` dengan kunci `(reminder_id, scheduled_date, scheduled_time, phase)`.
- Web Push: RPC `claim_web_push_dispatch` dengan kunci tambahan `subscription_id`.

Aturan klaim sama untuk keduanya:

- Baris yang sudah `sent` tidak pernah diklaim ulang. Tidak ada pengiriman ganda.
- Baris `failed` boleh diklaim ulang oleh run berikutnya, selama masih dalam jendela 30 menit. Inilah retry.
- Baris `pending` yang lebih tua dari 5 menit dianggap macet dan boleh diklaim ulang.
- Dosis yang sudah `taken` dilewati sebelum klaim.

Langganan Web Push yang sudah kedaluwarsa (HTTP 404 atau 410) dihapus otomatis.

## 4. Status yang dilihat pasien

- Kartu Preferensi: status tiap kanal dan tombol "Kirim tes Web Push". Tes mengirim push sungguhan dari server (`POST /api/healty/notifications/web-test`), bukan notifikasi lokal.
- Kartu Telegram: badge status, dan tautan ke kartu Preferensi untuk mengubah.
- Beranda: banner status sinkronisasi pengingat (offline, perlu persetujuan, atau error server).

## 5. Batasan (tidak bisa dijamin 100%)

Pengiriman bergantung pada layanan di luar kendali aplikasi:

- GitHub Actions cron bisa telat atau dilewati. Jendela 30 menit memberi kelonggaran, tetapi jika cron berhenti lebih dari 30 menit, jam itu hilang. Mitigasi yang belum ada: cron kedua dari layanan eksternal.
- Layanan push browser (FCM, Mozilla, Apple) dan Telegram API bisa gagal sementara.
- Push hanya sampai jika izin notifikasi diberikan dan browser masih berlangganan. Browser yang ditutup sepenuhnya tetap menerima push di perangkat yang mendukung, tetapi tidak ada jaminan di semua platform.
- Alarm native Android belum ada. Pengingat Android bergantung pada sinkronisasi dan push, bukan alarm lokal.

Karena itu, pengingat dianggap "terkirim" hanya jika server sudah mencatat `sent`. Pasien tetap perlu membuka aplikasi untuk memastikan.

## 6. Ringkasan alur

1. Pasien menambah pengingat dengan jam minum.
2. Cron setiap 5 menit memeriksa dosis dalam 30 menit terakhir.
3. Tiap fase diklaim di database, lalu dikirim ke kanal aktif.
4. Gagal: dicoba ulang oleh run berikutnya dalam jendela 30 menit.
5. Pasien menekan "Sudah diminum" di Telegram atau aplikasi, dan fase lanjutan berhenti.

## 7. Prasyarat database (wajib sebelum "Sudah diminum" dan Web Push berfungsi)

Setiap endpoint dengan rate limit memakai bucket yang harus terdaftar di dua tempat: `ALLOWED_BUCKETS` (Python) dan fungsi SQL `consume_patient_api_rate_limit` beserta constraint tabelnya. Bucket asing ditolak, sehingga endpoint selalu gagal.

Ditemukan saat pengujian lokal: `dose_confirm`, `dose_correct` (tombol "Sudah diminum"), `web_push_subscribe`, `web_push_test` (Web Push), serta `skin_history`, `wound_history`, `soap_evidence_preview`, `soap_save_ai` dipakai router tetapi belum terdaftar. Perbaikannya:

1. Kode: `ALLOWED_BUCKETS` sudah diperluas.
2. Database: jalankan `scripts/migration_reminder_push_rate_limits.sql` di Supabase (idempoten, superset dari daftar lama).
3. Penjaga: `backend/tests/test_rate_limit_buckets.py` gagal jika router memakai bucket yang tidak ada di daftar, atau jika migrasi tidak sama dengan daftar Python.

