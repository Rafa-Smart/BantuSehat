# Kalender Konsultasi + Aturan Chat Dokter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dokter membuka jadwal dengan mengklik tanggal di kalender bergaya Google Calendar, pasien memesan dari halaman profil dokter, dan chat dengan dokter hanya terbuka lewat janji konsultasi, di web, Flutter, dan backend.

**Architecture:** Aturan chat dan ketersediaan dipegang backend (satu fungsi kebijakan murni, dipakai DM service dan payload profil/direktori). Logika tanggal berada di helper domain yang sama bentuknya di web (TypeScript) dan Flutter (Dart); komponen kalender hanya merender. Satu alur pemesanan dibagi pakai ulang oleh kartu Komunitas dan halaman profil dokter.

**Tech Stack:** FastAPI + pytest (`backend/.venv`), Next.js + vitest + Testing Library, Flutter (`healty_mobile`) + `flutter test`, Supabase (project `ygmrbyoebraipdptwloi`), Daily.co.

**Spec:** `docs/superpowers/specs/2026-12-14-konsultasi-kalender-chat-design.md`

## Global Constraints

- Jendela chat dokter: 7 hari setelah `slot.ends_at`, untuk status `confirmed` dan `completed`. Status lain (`requested`, `declined`, `cancelled`) tidak membuka chat.
- Pesan galat chat ditolak persis: `Chat dengan dokter dibuka setelah janji konsultasi disetujui` (HTTP 403).
- Slot: durasi 15, 20, 30, atau 45 menit; jenis `video` atau `in_person`; maks 60 slot per permintaan; rate limit `slot` 100/jam, `book` 10/jam. Jangan ubah.
- Terima janji dan batal hanya bila lebih dari 5 menit sebelum mulai; masuk video mulai 5 menit sebelum jadwal.
- Semua teks UI Bahasa Indonesia. Tanpa dependensi npm/pub baru. Hanya ubah file yang relevan.
- Jangan sentuh akun `rafatesting2@gmail.com`. Akun dokter uji dibuat baru dan dihapus di akhir.
- Jangan commit sebelum pengguna meminta; setiap tugas berakhir dengan langkah verifikasi, bukan commit.
- Perintah uji: `cd backend && .venv/bin/python -m pytest -q -p no:warnings`; `cd web && npx vitest run && npx tsc --noEmit`; `cd mobile && flutter analyze && flutter test`.
- Hari kalender memakai zona waktu perangkat (kunci `YYYY-MM-DD` lokal), bukan UTC.

## Review Focus

- Dokter yang ditangguhkan (`role=doctor_applicant`, `doctor_status=suspended`) tidak boleh jadi celah: DM dengannya tetap digerbang.
- Dua dokter saling DM harus tetap boleh; pasien dengan pasien tidak berubah; pasien dengan admin tidak digerbang.
- Batas tepat 7 hari (`ends_at == now - 7d` diizinkan, 1 detik lebih lama ditolak) dan janji `declined`/`cancelled`/`requested`.
- Slot pukul 23:30 lokal tidak boleh pindah hari; hari tanpa slot, bulan kosong, dan dokter tanpa slot tidak boleh membuat auto-pilih atau kalender error.
- Slot diambil pasien lain saat form terbuka: galat "Jadwal tidak tersedia" tampil, slot hilang dari daftar, tidak ada tombol yang macet.
- Peserta masuk telat atau sendirian lebih dari 5 menit setelah jadwal tidak boleh langsung terdepak.

---

### Task 1: Kebijakan chat dokter di backend

**Files:**
- Create: `backend/app/application/services/community/chat_policy.py`
- Modify: `backend/app/application/services/community/consultations_mixin.py` (tambah `chat_allowed`)
- Modify: `backend/app/application/services/community_dm_service.py` (`start`, `send`)
- Test: `backend/tests/test_community_dm.py`, `backend/tests/test_chat_policy.py`

**Interfaces:**
- Produces: `CHAT_WINDOW = timedelta(days=7)`; `is_doctor_member(member: dict) -> bool` (`role == "doctor"` atau `role == "doctor_applicant"` dengan `doctor_status == "suspended"`); `appointment_opens_chat(status: str, slot_ends_at: str, now: datetime) -> bool`.
- Produces: `CommunityService.chat_allowed(self, actor: str, other: str) -> bool` (async; True bila tidak tepat satu pihak dokter, atau ada janji antara pasangan itu yang lolos `appointment_opens_chat`).

- [ ] **Step 1: Tes murni kebijakan** di `test_chat_policy.py`: `appointment_opens_chat("confirmed", <ends 2 jam lalu>, now)` True; `"completed"` dengan `ends_at = now - 7 hari` True dan `now - 7 hari - 1 detik` False; `"requested"`, `"declined"`, `"cancelled"` False; `is_doctor_member` benar untuk doctor dan suspended applicant, salah untuk patient, admin, applicant pending.
- [ ] **Step 2: Jalankan, pastikan gagal** (`ModuleNotFoundError`).
- [ ] **Step 3: Implementasi `chat_policy.py`** (fungsi murni, tanpa I/O; parse ISO dengan `datetime.fromisoformat`).
- [ ] **Step 4: Tes integrasi DM** di `test_community_dm.py`: perluas `FakeDmStore` dengan tabel `consultation_appointments` dan `doctor_slots`. Kasus: pasien `start` ke dokter tanpa janji → `CommunityError` 403 dengan pesan di Global Constraints; dengan janji `confirmed` → 201; janji `completed` 8 hari lalu → 403; `send` pada thread lama dengan dokter setelah jendela tutup → 403 sedangkan `list_messages` tetap berhasil; dokter ke pasien tanpa janji → 403; dua dokter → 201; pasien↔pasien tidak berubah; dokter ditangguhkan tanpa janji → 403.
- [ ] **Step 5: Implementasi** `chat_allowed` di `consultations_mixin.py` (ambil dua anggota, hitung `is_doctor_member`; bila tepat satu dokter, ambil janji pasangan dengan status `in.(confirmed,completed)` lalu `doctor_slots` terkait dan evaluasi `appointment_opens_chat`). Panggil dari `CommunityDmService.start` (setelah cek blokir, sebelum `limit`) dan `send` (sebelum `limit`); gagal → `CommunityError("Chat dengan dokter dibuka setelah janji konsultasi disetujui", 403)`.
- [ ] **Step 6: Verifikasi:** `.venv/bin/python -m pytest tests/test_chat_policy.py tests/test_community_dm.py tests/test_community_service.py -q` semua lulus.

### Task 2: `chat_allowed` pada profil dan `next_slot_at` pada direktori

**Files:**
- Modify: `backend/app/application/services/community/core_mixin.py` (`public_profile`, `list_doctors`)
- Test: `backend/tests/test_community_service.py` (atau `test_community_schedule_search.py` bila fake store-nya lebih cocok)

**Interfaces:**
- Consumes: `CommunityService.chat_allowed` dari Task 1.
- Produces: `public_profile(...)` menambah `chat_allowed: bool` bila ada `viewer_id` dan bukan diri sendiri (diri sendiri dan anonim: `False`); `list_doctors(...)` menambah `next_slot_at: str | None` per dokter (waktu mulai slot terbuka masa depan paling awal yang belum dipesan, `None` bila tidak ada).

- [ ] **Step 1: Tes** `list_doctors`: dokter A punya dua slot terbuka (dan satu yang sudah `requested`), dokter B tidak punya slot → `next_slot_at` A = slot terawal yang bebas, B = `None`. Tes `public_profile`: viewer pasien ke dokter tanpa janji → `chat_allowed False`, dengan janji `confirmed` → `True`, ke pasien lain → `True`, tanpa viewer → `False`.
- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi.** Satu query slot terbuka (`starts_at > now`, `doctor_id in (...)`, urut naik, limit 500) dan satu query janji aktif untuk id slot itu; hitung minimum per dokter. Tidak boleh N+1.
- [ ] **Step 4: Verifikasi** pytest backend penuh lulus.

### Task 3: Helper kalender bersama (web + Flutter)

**Files:**
- Modify: `web/src/domain/community/schedule-calendar.ts`, `web/src/domain/entities/community.ts` (`CommunityMember` tambah `chat_allowed?: boolean`, `next_slot_at?: string | null`)
- Modify: `mobile/lib/domain/services/schedule_calendar.dart`, `mobile/lib/domain/entities/community_entities.dart` (`CommunityMemberEntity` tambah `chatAllowed`, `nextSlotAt` + parsing JSON)
- Test: `web/tests/unit/schedule-calendar.test.ts`, `mobile/test/schedule_calendar_test.dart`

**Interfaces (nama identik di kedua sisi, gaya masing-masing):**
- `isDayDisabled(dayKey, todayKey, marks, mode)`: `mode` `'patient' | 'doctor'`. Hari sebelum `todayKey` selalu disabled; pada `'patient'` hari tanpa mark juga disabled; pada `'doctor'` hari ini dan masa depan aktif.
- `nextAvailableSlots(slots, now, limit)`: slot terbuka (tanpa `booking_status`) dengan `starts_at > now`, terurut naik, maksimal `limit`.
- `groupSlotsByPeriod(slots)`: `{ pagi: [...], siang: [...], malam: [...] }` berdasar jam lokal mulai (`<12` pagi, `12–16` siang, `>=17` malam).
- `formatNextSlot(iso, now)`: `"Hari ini 14:00"`, `"Besok 09:00"`, selain itu `"Sen, 15 Des 09:00"`.

- [ ] **Step 1: Tes web** untuk keempatnya, termasuk slot 23:30 lokal tetap di hari yang sama dan daftar kosong → hasil kosong/`[]`/pesan tidak ada.
- [ ] **Step 2: Tes Dart** setara di `schedule_calendar_test.dart`.
- [ ] **Step 3: Implementasi** di kedua domain, ditambah field entitas dan parsing.
- [ ] **Step 4: Verifikasi:** `npx vitest run tests/unit/schedule-calendar.test.ts` dan `flutter test test/schedule_calendar_test.dart` lulus; `npx tsc --noEmit` bersih.

### Task 4: Komponen kalender web bergaya Google Calendar

**Files:**
- Modify: `web/src/presentation/community/schedule-calendar.tsx`
- Test: `web/tests/unit/community/schedule-calendar-component.test.tsx` (baru)

**Interfaces:**
- Produces: `ScheduleCalendar({ marks, selectedDay, onSelectDay, mode })` dengan `mode: 'patient' | 'doctor'` (wajib). Sel besar (`min-h-[64px] sm:min-h-[84px]`), angka tanggal di kiri atas, lencana "N slot" bila ada mark, hari disabled lewat `isDayDisabled` (atribut `disabled`), tombol "Hari ini" yang memindah kursor bulan dan memilih hari ini bila tidak disabled. Hapus hanya bulan sebelum bulan berjalan dari navigasi mundur pada mode pasien (tombol mundur disabled di bulan ini).
- Consumes: `isDayDisabled`, `buildMonthGrid`, `toDayKey` dari Task 3.

- [ ] **Step 1: Tes komponen:** mode pasien, mark hanya di dua hari depan → hari lain `disabled`, hari berjadwal punya teks "2 slot", klik memanggil `onSelectDay`; mode dokter → hari depan tanpa mark bisa diklik, hari lampau `disabled`; "Hari ini" memanggil `onSelectDay(todayKey)`.
- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi** komponen. Warna mengikuti `TONE_CLASS` yang ada; jangan ubah `CalendarLegend` dan `DayHeading` selain yang perlu.
- [ ] **Step 4: Verifikasi:** tes lulus; `tsc` bersih.

### Task 5: Alur pemesanan web terpadu

**Files:**
- Create: `web/src/presentation/community/use-doctor-booking.ts`, `web/src/presentation/community/doctor-availability.tsx`
- Modify: `web/src/presentation/community/community-booking-card.tsx`, `web/src/presentation/community/use-community-rail.ts` (hapus keadaan slot/pesan/`book`; sisakan `selectedDoctor`/`openDoctor`/`followDoctor`/profil)
- Test: `web/tests/unit/community/doctor-availability.test.tsx`

**Interfaces:**
- Produces: `useDoctorBooking(doctorId: string)` → `{ slots, loading, error, selectedSlot, setSelectedSlot, note, setNote, busy, book(): Promise<void>, booked: boolean }`. Memuat `GET /doctors/{id}/slots`, `book` memanggil `POST /appointments` `{slot_id, note}`. Saat sukses hapus slot dari daftar, set `booked`. Saat galat (termasuk "Jadwal tidak tersedia") tampilkan galat dan muat ulang slot.
- Produces: `<DoctorAvailability doctorId />`: chip "Terdekat" (maks 3 dari `nextAvailableSlots`), kalender `mode="patient"`, hari terdekat otomatis terpilih, daftar slot dikelompokkan `groupSlotsByPeriod` dengan jam–jam, durasi menit, dan `SlotKindBadge`; ringkasan konfirmasi (dokter, tanggal, jam, durasi, jenis) di atas kolom keluhan dan tombol "Kirim permintaan"; setelah `booked` tampil pesan sukses dengan tautan ke `/app/konsultasi`. Bila `slots` kosong tampil "Belum ada jadwal tersedia." tanpa kalender.
- `CommunityBookingCard` merender `<DoctorAvailability doctorId={selectedDoctor.user_id} />`.

- [ ] **Step 1: Tes** (mock `communityRequest`): tanpa slot → pesan kosong; dengan slot → hari terdekat terpilih dan slotnya tampil; pilih slot → ringkasan terlihat; submit memanggil `POST /appointments` dengan `slot_id` dan `note`; galat 409 → pesan terlihat dan `GET slots` dipanggil ulang.
- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi** hook dan komponen; perbarui semua pemakai keadaan yang dihapus dari `use-community-rail.ts` (biarkan `tsc` menunjukkan).
- [ ] **Step 4: Verifikasi:** `npx vitest run` dan `npx tsc --noEmit` bersih.

### Task 6: Profil dokter dan direktori di web

**Files:**
- Modify: `web/src/presentation/community/member-profile-screen.tsx`, `web/src/presentation/community/community-doctor-directory.tsx`
- Test: `web/tests/unit/community/doctor-directory.test.tsx` (baru)

**Interfaces:**
- Consumes: `DoctorAvailability` (Task 5), `formatNextSlot` (Task 3), `chat_allowed`/`next_slot_at` (Task 2).
- Profil dokter (`role==='doctor' && doctor_status==='approved'`): tombol "Jadwalkan konsultasi" (gulir ke bagian jadwal), tombol "Chat" hanya bila `member.chat_allowed`, bagian "Jadwal tersedia" berisi `DoctorAvailability`. Anggota non-dokter tidak berubah. Pemilik profil dokter tidak melihat bagian jadwal pemesanan.
- Direktori: lencana `Terdekat: <formatNextSlot>` atau `Belum ada jadwal`.

- [ ] **Step 1: Tes direktori:** dua dokter, satu `next_slot_at` terisi, satu `null` → dua lencana yang benar. Tes profil: dokter tanpa `chat_allowed` tidak punya tombol Chat tetapi punya "Jadwalkan konsultasi"; dengan `chat_allowed` ada tombol Chat.
- [ ] **Step 2–4:** gagal, implementasi, verifikasi vitest dan `tsc`.

### Task 7: Panel jadwal dokter web (klik tanggal)

**Files:**
- Modify: `web/src/presentation/community/doctor-schedule-panel.tsx`, `web/src/presentation/community/doctor-slot-form.tsx`, `web/src/presentation/community/use-slot-form.ts`
- Test: `web/tests/unit/community/doctor-schedule-panel.test.tsx` (baru)

**Interfaces:**
- `useSlotForm` tambah `repeatUntil: string` + `setRepeatUntil`, dan `setDay(day: string)` yang mengisi `fromDay`, menyetel `weekdays` ke `[hari-dalam-minggu(day)]`, dan mengosongkan `repeatUntil`. `starts` memakai `toDay = repeatUntil || fromDay`. `toDay`/`setToDay` dan toggle seluruh hari-minggu dipindah ke bawah kotak centang "Ulangi mingguan sampai" yang hanya terbuka bila dicentang.
- `DoctorSchedulePanel`: `ScheduleCalendar mode="doctor"`; klik tanggal memilih hari, memanggil `slotForm.setDay(day)`, dan menampilkan form "Tambah jadwal" bertajuk tanggal itu di bawah daftar slot hari tersebut. Tampilkan ringkasan "N slot akan dibuat" dari `form.starts.length` dan nonaktifkan submit bila 0.

- [ ] **Step 1: Tes** (render dengan `dash` palsu): klik tanggal depan mengisi tajuk form dengan tanggal itu dan menampilkan slot hari tersebut; centang "Ulangi mingguan" memunculkan input tanggal akhir; ubah jam 09:00–10:00 durasi 20 → ringkasan "3 slot akan dibuat".
- [ ] **Step 2–4:** gagal, implementasi, verifikasi.

### Task 8: Perbaikan "terdepak karena telat" (web + Flutter)

**Files:**
- Modify: `web/src/domain/community/video-call-view.ts`, `web/src/presentation/community/use-video-call.ts` (sekitar baris 76), `mobile/lib/domain/services/consultation_timing.dart`, `mobile/lib/presentation/screens/consultation_video_screen.dart` (`_checkNoShowBudgetGuard`, sekitar baris 201)
- Test: `web/tests/unit/community/consultation-video.test.tsx`, `mobile/test/consultation_timing_test.dart` (baru bila belum ada)

**Interfaces:**
- Web: `noShowDeadlineMs(startsAtMs: number, joinedAtMs: number): number = Math.max(startsAtMs, joinedAtMs) + 5 * 60_000`.
- Dart: `DateTime noShowDeadline(DateTime startsAt, DateTime joinedAt)` dengan aturan sama.
- Simpan `joinedAt` saat berhasil `join` pada kedua klien dan pakai fungsi ini di pengawas; perilaku lain (pesan, `leave`) tidak berubah.

- [ ] **Step 1: Tes** (kedua bahasa): masuk 5 menit sebelum jadwal → batas jadwal+5; masuk 7 menit setelah jadwal → batas masuk+5 (bukan jadwal+5).
- [ ] **Step 2–4:** gagal, implementasi, verifikasi.

### Task 9: Kalender Flutter (pasien dan dokter) dan penanganan galat

**Files:**
- Modify: `mobile/lib/presentation/widgets/community/schedule_calendar.dart` (sel besar, `mode`, tombol "Hari ini", hari disabled), `booking_calendar_sheet.dart` (chip terdekat, kelompok pagi/siang/malam, ringkasan konfirmasi), `mobile/lib/presentation/screens/doctor_dashboard_screen.dart` (pakai `DoctorCalendarTab` yang saat ini tidak terpakai, hapus `_addSlot` lama; bungkus `_act`, `_cancel`/aksi lain dengan `try/catch` yang menampilkan `SnackBar`), `mobile/lib/presentation/screens/patient_consultations_screen.dart` (`_cancel` dengan `try/catch` dan `SnackBar`)
- Test: `mobile/test/schedule_calendar_widget_test.dart` (baru)

**Interfaces:**
- `ScheduleCalendar({ marks, selectedDay, onSelectDay, mode })` dengan `enum CalendarMode { patient, doctor }`, aturan disabled dari `isDayDisabled` (Task 3). Sel tinggi minimal 56 dp dengan lencana "N slot".
- `DoctorCalendarTab` sudah mendukung `onCreate`/`onClose`; sambungkan ke `communityRepository.createSlots` dan `closeSlot`, lalu muat ulang. Pastikan `doctor_slot_form_sheet.dart` mendukung durasi 15/20/30/45, jenis, lokasi (bila tatap muka), dan ulang mingguan; lengkapi bila belum.

- [ ] **Step 1: Tes widget:** mode pasien, mark hanya di dua hari → hanya dua sel yang menerima ketukan; mode dokter → hari depan tanpa mark menerima ketukan; hari lampau tidak.
- [ ] **Step 2–4:** gagal, implementasi, verifikasi `flutter analyze` bersih dan `flutter test` lulus.

### Task 10: Profil dokter, direktori, dan chat di Flutter

**Files:**
- Create: `mobile/lib/presentation/widgets/community/doctor_booking_flow.dart` (`Future<void> showDoctorBookingSheet(BuildContext, {required ICommunityRepository repo, required CommunityMemberEntity doctor, required void Function(String) notify})` — pindahan `_openDoctorBooking` + `_confirmBookSlot` dari `community_screen.dart`, termasuk galat 409 yang memuat ulang slot dan memberi pesan)
- Modify: `mobile/lib/presentation/screens/community_screen.dart` (pakai fungsi baru; baris direktori dokter sekitar baris 725 menampilkan `Terdekat: …`/`Belum ada jadwal`), `mobile/lib/presentation/screens/member_profile_screen.dart` (tombol "Jadwalkan konsultasi"; tombol chat hanya bila `chatAllowed`), `mobile/lib/presentation/screens/dm_chats_screen.dart` (tampilkan pesan galat 403 chat dokter dengan jelas)
- Test: `mobile/test/doctor_directory_badge_test.dart` (baru)

- [ ] **Step 1: Tes** pemformat lencana dan keberadaan tombol chat menurut `chatAllowed` (widget test profil dengan repo palsu).
- [ ] **Step 2–4:** gagal, implementasi, verifikasi analyzer dan tes.

### Task 11: Verifikasi end-to-end sungguhan dan pembersihan

**Files:**
- Modify (hanya bila diperlukan temuan): file terkait. Catat hasil di `docs/superpowers/specs/2026-12-14-konsultasi-kalender-chat-design.md` bagian akhir ("Hasil verifikasi").

- [ ] **Step 1: Suite penuh:** backend pytest, web `npx vitest run` + `npx tsc --noEmit`, mobile `flutter analyze` + `flutter test`; semua lulus.
- [ ] **Step 2: Buat akun uji** (email baru, bukan `rafatesting2`): daftar lewat aplikasi lokal; bila verifikasi email menghalangi, buat lewat Supabase Admin API dengan kunci layanan dari `.env` (jangan cetak kunci atau kata sandi). Ajukan jadi dokter, setujui lewat akun admin yang ada atau pembaruan terkontrol pada baris `community_members` milik akun uji saja.
- [ ] **Step 3: Jalankan alur di browser lokal:** dokter klik tanggal di kalender dan membuat slot 15 menit video untuk 10 menit ke depan; pasien (akun uji kedua atau `rafatesting2` hanya sebagai pembaca bila diizinkan) melihat tanggal berwarna dan tanggal lain terkunci, memilih slot, mengirim permintaan; cek bahwa Chat ke dokter ditolak sebelum janji, dokter menerima (lebih dari 5 menit sebelum mulai), Chat terbuka; ubah jadwal uji agar jendela masuk terbuka dan panggil `POST /appointments/{id}/join` sebagai kedua pihak, pastikan kedua mendapat URL room Daily dan token; hapus room uji lewat API Daily.
- [ ] **Step 4: Bersihkan:** hapus janji, slot, thread DM, anggota, dan akun auth uji; verifikasi dengan hitungan 0 baris tersisa untuk akun itu.
- [ ] **Step 5: Laporkan jujur** apa yang terbukti jalan sungguhan, apa yang hanya lulus tes unit, dan apa yang tidak bisa diuji (kamera/mikrofon di panel browser, perangkat Flutter nyata).
