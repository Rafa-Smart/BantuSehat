# Desain: Kalender Konsultasi + Aturan Chat Dokter

Tanggal: 2026-12-14 · Status: disetujui pengguna (pilihan A, chat 7 hari) · Cakupan: web + Flutter + backend

## Tujuan dan alasan

Pasien yang mencari dokter harus bisa melihat kapan dokter tersedia dan mengajukan konsultasi tanpa buntu.
Dokter harus bisa membuka jadwal dengan mudah, cukup mengklik tanggal. Percakapan medis dengan dokter
hanya terjadi di bawah janji konsultasi resmi, bukan lewat DM bebas. Semuanya harus benar-benar berjalan
di web dan Flutter dengan perilaku backend yang sama; hanya tampilan yang boleh berbeda.

## Tujuan / bukan tujuan / anti-tujuan

Tujuan:
- Kalender bulanan bergaya Google Calendar (sel besar per tanggal) untuk dokter dan pasien.
- Dokter mengklik tanggal untuk membuka jadwal; pasien hanya bisa mengklik tanggal yang punya slot terbuka.
- Halaman profil dokter menjadi pusat: tombol "Jadwalkan konsultasi", slot terdekat, kalender.
- Direktori dokter menampilkan ketersediaan terdekat.
- Aturan chat dokter ditegakkan server (A): DM ke/dari dokter hanya jika ada janji berstatus `confirmed`,
  atau `completed` dengan sesi berakhir paling lama 7 hari lalu.
- DM antarpasien tidak berubah (alur permintaan lalu terima/tolak yang sudah ada).
- Bug yang memengaruhi panggilan: peserta yang telat bergabung tidak boleh langsung terdepak.

Bukan tujuan (ditawarkan terpisah): kedaluwarsa otomatis janji `requested`, polling/notifikasi pemesanan
dan konfirmasi, perluasan jendela pengingat konsultasi, ubah aturan kuota.

Anti-tujuan: aturan chat yang hanya ada di UI (harus server); logika tanggal berbeda antara web dan Flutter;
tombol yang tampak aktif tetapi gagal diam-diam.

## Batasan yang sudah ada (diverifikasi di kode)

- Slot: durasi 15–45 menit, jenis `video`/`in_person`, maks 60 slot per permintaan, rate limit `slot` 100/jam,
  constraint database mencegah slot tumpang tindih. Endpoint pasien hanya mengembalikan slot terbuka;
  endpoint dokter menyertakan `booking_status`.
- Pemesanan: RPC `book_community_consultation`, kuota 220 per bulan, rate limit `book` 10/jam.
- Terima janji hanya lebih dari 5 menit sebelum mulai; batal juga; gabung video mulai 5 menit sebelum jadwal.
- DM: tabel `community_dm_threads` (status pending/active/declined) dan service `community_dm_service.py`.
  Tidak membedakan peran. Dokter = `role == 'doctor'` (dokter yang ditangguhkan otomatis menjadi `doctor_applicant`).
- Kunci Daily sudah terbukti berfungsi pada room uji (dibuat, idempoten, token valid, dihapus).

## Pendekatan yang dipertimbangkan

1. Tegakkan chat hanya di UI: ditolak, mudah dilewati lewat API.
2. DM ke dokter boleh sebagai permintaan yang disetujui dokter (B): ditolak pengguna karena dokter tetap
   menerima pesan non-konsultasi.
3. **Dipilih (A):** server menolak DM ke/dari dokter tanpa janji yang memenuhi syarat. Keluhan ditulis di form
   permintaan konsultasi sehingga tidak perlu pesan pembuka.

## Desain

### Backend
- `community_dm_service`: fungsi tunggal `chat_allowed(a, b)` yang dipakai `start` dan `send`.
  Jika tepat satu pihak dokter, izinkan hanya jika ada janji antara keduanya dengan status `confirmed`
  atau `completed` dan `slot.ends_at >= now() - 7 hari` (jendela 7 hari berlaku untuk keduanya agar janji
  `confirmed` yang tidak pernah ditutup tidak membuka chat selamanya; keputusan pembangun).
  Dokter yang ditangguhkan (`doctor_applicant` + `suspended`) tetap dihitung dokter. Dua dokter boleh
  saling DM (keputusan pembangun). Selain itu 403: "Chat dengan dokter dibuka setelah janji konsultasi disetujui".
- Respons daftar dokter menyertakan `next_slot_at` (slot terbuka terdekat, null bila kosong).
- Respons profil/thread menyertakan flag `chat_allowed` agar UI menyembunyikan tombol dengan benar.

### Kalender (domain bersama, helper di web `domain/community/schedule-calendar.ts`
dan Flutter `domain/services/schedule_calendar.dart`)
- Tampilan bulan sel besar; hari lampau dikunci; navigasi bulan; tombol "Hari ini".
- Mode dokter: klik tanggal membuka panel hari berisi slot hari itu (terbuka/dipesan/menunggu),
  tombol hapus slot terbuka, dan form tambah jam buka (jam mulai, jam selesai, durasi 15/20/30/45, jenis,
  opsi ulangi mingguan sampai tanggal tertentu) yang memakai `expandSlotStarts`. Sel menampilkan "N slot".
- Mode pasien: hanya tanggal punya slot terbuka yang berwarna dan bisa diklik; tanggal terdekat terpilih otomatis;
  chip "Terdekat"; slot dikelompokkan pagi/siang/malam dengan durasi dan jenis; ringkasan konfirmasi sebelum
  "Kirim permintaan"; setelah berhasil ada tautan ke Konsultasi Saya.

### Halaman
- Profil dokter (web `/komunitas/anggota/[id]`, Flutter `member_profile_screen`): tombol "Jadwalkan konsultasi",
  tombol "Chat" hanya jika `chat_allowed`, bagian jadwal.
- Direktori dokter: lencana "Terdekat: ..." atau "Belum ada jadwal".
- Dashboard dokter (web dan Flutter): kalender mode dokter; Flutter mencapai kesetaraan fitur dengan web.

### Perbaikan terkait
- Batas "tidak datang" dihitung relatif terhadap waktu bergabung (mulai hitung 5 menit setelah peserta
  pertama masuk, bukan jadwal + 5 menit mutlak), di web dan Flutter.
- Flutter: `_cancel`, `_act`, `_addSlot` ditangani error (tampilkan pesan, jangan diam).

## Pengujian (wajib)
- Unit: aturan chat dokter (semua kombinasi status dan batas 7 hari), helper kalender, no-show relatif.
- Backend pytest, web vitest, `flutter test` dan analyzer harus lulus.
- End-to-end lokal dengan akun uji baru (bukan rafatesting2): daftar jadi dokter, admin menyetujui,
  buat slot lewat kalender, pasien memesan, dokter menerima, join video (room Daily sungguhan lewat API),
  chat terbuka setelah terima dan tertutup tanpa janji. Data uji dihapus setelahnya.

## Diserahkan ke pembangun
Nama komponen, detail visual, dan cara membuat akun uji (pendaftaran lewat aplikasi lebih disukai daripada
menulis langsung ke tabel auth). Tidak ada commit sebelum pengguna meminta.

## Hasil verifikasi (14 Des 2026)
Backend lokal (kode terbaru) + Supabase `health-one` sungguhan + Daily sungguhan; dua akun uji dibuat lewat Admin API
(dokter di-approve lewat PATCH `community_members`; bukan lewat pendaftaran aplikasi) dan **dihapus seluruhnya** sesudahnya
(0 baris tersisa di auth.users, community_members, consultation_appointments, doctor_slots).

**API, 28/28 pemeriksaan lulus:** DM pasien↔dokter ditolak 403 tanpa janji dan saat `requested`; dibuka setelah `confirm`;
dokter bisa membalas; `chat_allowed` false→true; slot dibuat via bulk, `next_slot_at` direktori benar; slot yang dipesan
hilang dari daftar pasien; pemesanan ganda 409; join sebelum jendela 409; setelah jendela kedua pihak mendapat room+token
Daily yang sama, room terbaca lewat REST Daily lalu dihapus.
Temuan saat uji: DM ke dokter masih `pending` (butuh persetujuan kedua) → diperbaiki, thread dokter↔pasien langsung `active`
(tes backend RED→GREEN).

**UI web (Next dev + browser pane, origin terpisah dari sesi pengguna):** profil dokter menampilkan kalender, "Terdekat",
ringkasan permintaan, dan catatan chat terkunci; pasien memesan slot lewat UI (slot hilang, pesan sukses); dasbor dokter
menampilkan permintaan dan kalender sel besar, klik tanggal membuka form "Tambah jadwal — <tanggal>" (6→15 slot terbuka),
dan "Terima" mengonfirmasi permintaan.

**Belum dapat dibuktikan di lingkungan ini:** kamera/mikrofon dalam ruang video (browser pane tanpa perangkat media),
aplikasi Flutter di perangkat/emulator nyata (hanya `flutter analyze` + 545 tes unit/widget). Slot API minimal 30 menit
ke depan, sehingga jalur join diuji dengan slot yang disisipkan langsung ke DB.
