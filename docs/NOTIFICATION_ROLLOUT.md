# Mengaktifkan pengingat dan notifikasi BantuSehat

## Urutan penerapan

1. Jalankan migrasi Supabase sesuai `docs/NEW_SUPABASE_PROJECT_SETUP.md`. Untuk proyek lama, jalankan tiga migrasi baru setelah tabel pengingat, Telegram, dan konsultasi sudah ada: `scripts/migration_reminder_dose_state.sql`, `scripts/migration_web_push_notifications.sql`, lalu `scripts/migration_consultation_notification_dispatch.sql`.
2. Buat VAPID dengan `python scripts/generate_web_push_keys.py`. Simpan isi berkas PEM sebagai secret backend `WEB_PUSH_VAPID_PRIVATE_KEY` dan nilai public yang dicetak sebagai `WEB_PUSH_VAPID_PUBLIC_KEY`. Kunci harus tetap sama setelah deploy ulang agar langganan browser tidak putus.
3. Set secret backend `TELEGRAM_BOT_TOKEN`, `TELEGRAM_DISPATCH_SECRET`, dan `TELEGRAM_WEBHOOK_SECRET_TOKEN`. Secret webhook harus berupa karakter `A-Z`, `a-z`, `0-9`, `_`, atau `-` dengan panjang 1–256 sesuai aturan Telegram. Set `PUBLIC_WEB_URL` ke URL situs produksi dan `TELEGRAM_WEBHOOK_PUBLIC_URL` ke URL HTTPS backend. Backend mendaftarkan webhook saat startup setelah identitas bot valid.
4. Deploy backend. Periksa `GET /api/v1/health` dan `GET /api/v1/notifications/status` sebagai pengguna yang login. Endpoint status harus mengembalikan kunci VAPID publik tanpa kunci privat.
5. Di GitHub repository, set Actions secrets `HEALTY_BACKEND_URL` (misalnya URL Space), `HEALTY_NOTIFICATION_CRON_SECRET` (= `TELEGRAM_DISPATCH_SECRET`), `HEALTY_WEB_PUSH_DISPATCH_SECRET` (= `WEB_PUSH_DISPATCH_SECRET`), dan `HEALTY_CONSULTATION_DISPATCH_SECRET` (= `CONSULTATION_DISPATCH_SECRET`). Tiap dispatcher memeriksa secret-nya sendiri; `./bantusehat setup prod` memasang keempatnya. Workflow `.github/workflows/notification-dispatch.yml` memanggil tiga dispatcher setiap lima menit. Jalankan workflow manual sekali setelah deploy dan periksa respons `sent`, `failed`, dan `skipped`.
6. Deploy web, lalu bangun ulang Flutter dari sumber terbaru. Aktifkan izin browser/native, tautkan Telegram, dan uji satu jadwal obat dengan satu akun di ketiga kanal.

## Uji penerimaan produksi

- Klik **Sudah diminum** di Telegram dua kali. Hanya satu status dosis tersimpan dan web/Flutter menampilkan hasil yang sama setelah sinkronisasi.
- Koreksi catatan di halaman Pengingat. Status kembali belum dikonfirmasi dan klik tombol yang sama dapat mencatatnya lagi sebagai tindakan baru.
- Tutup semua tab web; tes web push dari Pengaturan harus muncul jika browser/perangkat mendukung. Isi di layar terkunci hanya judul umum.
- Batalkan konsultasi terkonfirmasi sebelum H−1 hari atau H−1 jam. Dispatcher tidak mengirim pengingat untuk janji yang dibatalkan.
- Nonaktifkan kanal web, native, dan Telegram satu per satu. Kanal yang dimatikan tidak mengirim lagi, sedangkan status dosis tetap sama di semua aplikasi.

Penjadwalan GitHub Actions adalah upaya terbaik dan dapat tertunda; untuk jaminan waktu yang lebih kuat, jalankan `scripts/dispatch_notifications.py` pada scheduler server yang tetap aktif setiap lima menit dengan secret yang sama. Tanpa migrasi dan secret di atas, fitur push dan tombol Telegram belum aktif di produksi.
