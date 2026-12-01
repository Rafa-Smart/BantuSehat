-- ============================================================================
-- BantuSehat — Community & Consultation Rich Demo Seed Data
-- ============================================================================
-- Cara pakai:
--   1. Pastikan migration_community_consultation.sql dan
--      migration_community_social_v2.sql sudah dijalankan terlebih dahulu.
--   2. Buka Supabase Dashboard -> SQL Editor -> tempel seluruh isi file ini -> Run.
--   3. Aman dijalankan ulang (idempoten, ON CONFLICT DO NOTHING).
--
-- Akun demo yang dibuat (password semua akun demo: BantuSehatDemo!2026):
--   Dokter terverifikasi (6):
--     - dr.nadia@demo.bantusehat.id   (dr. Nadia Kusuma, Sp.PD — Penyakit Dalam)
--     - dr.reza@demo.bantusehat.id    (dr. Reza Pratama, Sp.JP — Jantung & Pembuluh Darah)
--     - dr.aulia@demo.bantusehat.id   (dr. Aulia Rahmawati, Sp.A — Kesehatan Anak)
--     - dr.hendra@demo.bantusehat.id  (dr. Hendra Wijaya, Sp.KK — Kulit & Kelamin)
--     - dr.clara@demo.bantusehat.id   (dr. Clara Susanto, Sp.GK — Gizi Klinik)
--     - dr.fajar@demo.bantusehat.id   (dr. Fajar Nugroho — Dokter Umum)
--   Calon dokter menunggu verifikasi admin (2):
--     - dr.sinta@demo.bantusehat.id   (dr. Sinta Dewi, Sp.M — Kesehatan Mata)
--     - dr.dimas@demo.bantusehat.id   (dr. Dimas Kurniawan, Sp.KJ — Kesehatan Jiwa)
--   Pasien / anggota aktif (10):
--     - rina.marlina@demo.bantusehat.id, budi.santoso@demo.bantusehat.id, dst.
-- ============================================================================

begin;

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Seed Auth Users (wajib agar FK community_members.user_id -> auth.users.id valid)
-- ----------------------------------------------------------------------------
with demo_accounts(id, email, full_name) as (
  values
    -- 6 Dokter Terverifikasi
    ('10000000-0000-4000-8000-000000000001'::uuid, 'dr.nadia@demo.bantusehat.id',   'dr. Nadia Kusuma, Sp.PD'),
    ('10000000-0000-4000-8000-000000000002'::uuid, 'dr.reza@demo.bantusehat.id',    'dr. Reza Pratama, Sp.JP'),
    ('10000000-0000-4000-8000-000000000003'::uuid, 'dr.aulia@demo.bantusehat.id',   'dr. Aulia Rahmawati, Sp.A'),
    ('10000000-0000-4000-8000-000000000004'::uuid, 'dr.hendra@demo.bantusehat.id',  'dr. Hendra Wijaya, Sp.KK'),
    ('10000000-0000-4000-8000-000000000005'::uuid, 'dr.clara@demo.bantusehat.id',   'dr. Clara Susanto, Sp.GK'),
    ('10000000-0000-4000-8000-000000000006'::uuid, 'dr.fajar@demo.bantusehat.id',   'dr. Fajar Nugroho'),
    -- 2 Calon Dokter (Pending Verifikasi Admin)
    ('10000000-0000-4000-8000-000000000007'::uuid, 'dr.sinta@demo.bantusehat.id',   'dr. Sinta Dewi, Sp.M'),
    ('10000000-0000-4000-8000-000000000008'::uuid, 'dr.dimas@demo.bantusehat.id',   'dr. Dimas Kurniawan, Sp.KJ'),
    -- 10 Pasien / Anggota Komunitas
    ('10000000-0000-4000-8000-000000000011'::uuid, 'rina.marlina@demo.bantusehat.id',   'Rina Marlina'),
    ('10000000-0000-4000-8000-000000000012'::uuid, 'budi.santoso@demo.bantusehat.id',   'Budi Santoso'),
    ('10000000-0000-4000-8000-000000000013'::uuid, 'siti.nurhaliza@demo.bantusehat.id', 'Siti Nurhaliza'),
    ('10000000-0000-4000-8000-000000000014'::uuid, 'agus.setiawan@demo.bantusehat.id',  'Agus Setiawan'),
    ('10000000-0000-4000-8000-000000000015'::uuid, 'dewi.lestari@demo.bantusehat.id',   'Dewi Lestari'),
    ('10000000-0000-4000-8000-000000000016'::uuid, 'hendra.gunawan@demo.bantusehat.id', 'Hendra Gunawan'),
    ('10000000-0000-4000-8000-000000000017'::uuid, 'putri.ayu@demo.bantusehat.id',      'Putri Ayu'),
    ('10000000-0000-4000-8000-000000000018'::uuid, 'rizky.ramadhan@demo.bantusehat.id', 'Rizky Ramadhan'),
    ('10000000-0000-4000-8000-000000000019'::uuid, 'novi.anggraini@demo.bantusehat.id', 'Novi Anggraini'),
    ('10000000-0000-4000-8000-000000000020'::uuid, 'dedi.saputra@demo.bantusehat.id',   'Dedi Saputra')
)
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
select
  '00000000-0000-0000-0000-000000000000'::uuid,
  a.id,
  'authenticated',
  'authenticated',
  a.email,
  crypt('BantuSehatDemo!2026', gen_salt('bf')),
  now() - interval '30 days',
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', a.full_name),
  now() - interval '30 days',
  now() - interval '30 days',
  '',
  '',
  '',
  ''
from demo_accounts a
on conflict (id) do nothing;

-- Sinkronkan auth.identities agar akun demo dapat login langsung dengan email & password
insert into auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  u.id,
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email),
  'email',
  u.id::text,
  now() - interval '1 day',
  now() - interval '30 days',
  now() - interval '30 days'
from auth.users u
where u.email like '%@demo.bantusehat.id'
on conflict do nothing;

-- Perbarui full_name pada public.profiles (jika tabel profiles ada)
update public.profiles p
set full_name = coalesce(u.raw_user_meta_data->>'full_name', p.full_name)
from auth.users u
where p.id = u.id
  and u.email like '%@demo.bantusehat.id';

-- ----------------------------------------------------------------------------
-- 2. Seed Community Members (Dokter Terverifikasi, Calon Dokter, dan Pasien)
-- ----------------------------------------------------------------------------
insert into public.community_members (
  user_id, display_name, bio, role, doctor_status, specialty, license_reference, verification_note, created_at
)
values
  -- 6 Dokter Terverifikasi
  (
    '10000000-0000-4000-8000-000000000001'::uuid,
    'dr. Nadia Kusuma, Sp.PD',
    'Dokter Spesialis Penyakit Dalam. Fokus edukasi hipertensi, diabetes melitus, gangguan lambung (GERD), dan pencegahan penyakit metabolik.',
    'doctor', 'approved', 'Penyakit Dalam', 'STR-3121401324190011 / SIP-JKT-2026-01',
    'Dokumen STR dan SIP terverifikasi.', now() - interval '28 days'
  ),
  (
    '10000000-0000-4000-8000-000000000002'::uuid,
    'dr. Reza Pratama, Sp.JP',
    'Spesialis Jantung & Pembuluh Darah. Membantu pasien memahami faktor risiko kardiovaskular, olahraga aman, dan pemantauan detak jantung.',
    'doctor', 'approved', 'Jantung & Pembuluh Darah', 'STR-3111402324190022 / SIP-BDG-2026-04',
    'Dokumen STR dan SIP terverifikasi.', now() - interval '27 days'
  ),
  (
    '10000000-0000-4000-8000-000000000003'::uuid,
    'dr. Aulia Rahmawati, Sp.A',
    'Dokter Spesialis Anak. Mendampingi orang tua seputar tumbuh kembang balita, jadwal imunisasi Kemenkes, dan pertolongan pertama demam anak.',
    'doctor', 'approved', 'Kesehatan Anak', 'STR-3121403324190033 / SIP-SBY-2026-09',
    'Dokumen STR dan SIP terverifikasi.', now() - interval '26 days'
  ),
  (
    '10000000-0000-4000-8000-000000000004'::uuid,
    'dr. Hendra Wijaya, Sp.KK',
    'Spesialis Kulit & Kelamin. Edukasi dermatitis, infeksi jamur kulit, jerawat, dan perawatan luka rumahan yang aman berbasis bukti.',
    'doctor', 'approved', 'Kulit & Kelamin', 'STR-3111404324190044 / SIP-YGY-2026-02',
    'Dokumen STR dan SIP terverifikasi.', now() - interval '25 days'
  ),
  (
    '10000000-0000-4000-8000-000000000005'::uuid,
    'dr. Clara Susanto, Sp.GK',
    'Dokter Spesialis Gizi Klinik. Edukasi pola makan seimbang Isi Piringku, diet rendah natrium, dan manajemen nutrisi diabetes/kolesterol.',
    'doctor', 'approved', 'Gizi Klinik', 'STR-3121405324190055 / SIP-JKT-2026-15',
    'Dokumen STR dan SIP terverifikasi.', now() - interval '24 days'
  ),
  (
    '10000000-0000-4000-8000-000000000006'::uuid,
    'dr. Fajar Nugroho',
    'Dokter Umum layanan primer. Siap membantu konsultasi keluhan harian, penggunaan obat rasional, dan persiapan rujukan faskes.',
    'doctor', 'approved', 'Dokter Umum', 'STR-3111100324190066 / SIP-SMG-2026-08',
    'Dokumen STR dan SIP terverifikasi.', now() - interval '23 days'
  ),

  -- 2 Calon Dokter Menunggu Verifikasi Admin (untuk menguji Dashboard Admin)
  (
    '10000000-0000-4000-8000-000000000007'::uuid,
    'dr. Sinta Dewi, Sp.M',
    'Spesialis Mata. Tertarik mengedukasi kesehatan penglihatan digital, astigmatisme, dan skrining dini katarak/glaukoma.',
    'doctor_applicant', 'pending', 'Kesehatan Mata', 'STR-3121406324190077 / SIP-BDG-2026-19',
    '', now() - interval '2 days'
  ),
  (
    '10000000-0000-4000-8000-000000000008'::uuid,
    'dr. Dimas Kurniawan, Sp.KJ',
    'Spesialis Kedokteran Jiwa. Fokus pada gangguan tidur (insomnia), manajemen stres kerja, dan kesehatan mental remaja-dewasa.',
    'doctor_applicant', 'pending', 'Kesehatan Jiwa', 'STR-3111407324190088 / SIP-JKT-2026-21',
    '', now() - interval '1 day'
  ),

  -- 10 Pasien / Anggota Aktif
  ('10000000-0000-4000-8000-000000000011'::uuid, 'Rina Marlina',   'Ibu rumah tangga, sedang rutin olahraga pagi untuk menjaga tekanan darah tetap stabil.', 'patient', 'none', '', '', '', now() - interval '20 days'),
  ('10000000-0000-4000-8000-000000000012'::uuid, 'Budi Santoso',   'Pekerja kantoran 42 thn, mulai memperbaiki pola makan setelah hasil MCU kolesterol tinggi.', 'patient', 'none', '', '', '', now() - interval '19 days'),
  ('10000000-0000-4000-8000-000000000013'::uuid, 'Siti Nurhaliza', 'Ibu dari 1 balita aktif. Senang belajar info kesehatan anak yang valid dari dokter.', 'patient', 'none', '', '', '', now() - interval '18 days'),
  ('10000000-0000-4000-8000-000000000014'::uuid, 'Agus Setiawan',  'Desainer grafis, banyak di depan layar & suka bersepeda akhir pekan.', 'patient', 'none', '', '', '', now() - interval '17 days'),
  ('10000000-0000-4000-8000-000000000015'::uuid, 'Dewi Lestari',   'Sedang belajar memperbaiki pola tidur dan manajemen stres kerja.', 'patient', 'none', '', '', '', now() - interval '16 days'),
  ('10000000-0000-4000-8000-000000000016'::uuid, 'Hendra Gunawan', 'Pejuang diabetes tipe 2 sejak 2023. Saling semangat jaga gula darah dan rutin kontrol.', 'patient', 'none', '', '', '', now() - interval '15 days'),
  ('10000000-0000-4000-8000-000000000017'::uuid, 'Putri Ayu',      'Suka lari pagi & badminton. Punya kulit sensitif terhadap keringat berlebih.', 'patient', 'none', '', '', '', now() - interval '14 days'),
  ('10000000-0000-4000-8000-000000000018'::uuid, 'Rizky Ramadhan', 'Software engineer yang lagi belajar duduk ergonomis dan rutin peregangan.', 'patient', 'none', '', '', '', now() - interval '13 days'),
  ('10000000-0000-4000-8000-000000000019'::uuid, 'Novi Anggraini', 'Karyawan swasta, aktif memantau kebugaran keluarga lewat BantuSehat.', 'patient', 'none', '', '', '', now() - interval '12 days'),
  ('10000000-0000-4000-8000-000000000020'::uuid, 'Dedi Saputra',   'Baru mulai berhenti merokok bulan lalu, semangat hidup lebih sehat!', 'patient', 'none', '', '', '', now() - interval '11 days')
on conflict (user_id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. Seed Community Posts (14 postingan variatif: edukasi dokter, cerita pasien, & anonim)
-- ----------------------------------------------------------------------------
insert into public.community_posts (id, author_id, caption, anonymous, created_at, updated_at)
values
  (
    '20000000-0000-4000-8000-000000000001'::uuid,
    '10000000-0000-4000-8000-000000000011'::uuid,
    'Alhamdulillah, setelah 2 bulan rutin jalan cepat 30 menit tiap pagi dan benar-benar mengurangi kecap asin serta gorengan, tensi saya turun dari 150/95 ke 126/82 mmHg. Mau tanya ke dokter di sini: obat amlodipin 5 mg sebaiknya tetap diminum pagi hari atau boleh malam ya, karena kadang agak mengantuk tipis setelah minum?',
    false, now() - interval '3 hours', now() - interval '3 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid,
    '[Edukasi Penyakit Dalam] 4 Tanda Bahaya Keluhan Lambung/GERD yang Wajib Segera Diperiksa Dokter:
1. Sulit atau nyeri saat menelan makanan/minuman.
2. Muntah berulang, terutama jika berwarna gelap seperti kopi atau bercampur darah.
3. Penurunan berat badan drastis tanpa diet.
4. Nyeri ulu hati yang menjalar ke dada kiri, rahang, atau disertai keringat dingin (harus pastikan bukan serangan jantung!).

Untuk GERD ringan, coba beri jeda minimal 3 jam antara makan malam dan rebahan, tinggikan bantal 15 cm, dan kurangi kopi saat perut kosong. Ada yang masih sering kambuh di malam hari?',
    false, now() - interval '6 hours', now() - interval '6 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000003'::uuid,
    '10000000-0000-4000-8000-000000000012'::uuid,
    'Baru saja unggah hasil MCU tahunan di LabScan BantuSehat. Kolesterol total saya 248 mg/dL dan LDL 165 mg/dL, sedangkan trigliserida masih normal (120 mg/dL). Belum sempat kontrol tatap muka karena jadwal kantor padat. Kira-kira langkah pertama dari pola makan apa yang paling efektif menurunkan LDL dalam 1–2 bulan ini?',
    false, now() - interval '9 hours', now() - interval '9 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000004'::uuid,
    '10000000-0000-4000-8000-000000000013'::uuid,
    'Mohon saran dok dan bunda-bunda di sini. Anak saya usia 2 tahun 3 bulan mulai demam 38,6°C sejak tadi malam. Sudah saya beri parasetamol sesuai berat badan (12 kg) dan kompres air hangat di ketiak/lipatan paha. Anaknya masih mau minum air putih dan masih mau diajak main sebentar. Kapan batas waktunya saya harus langsung bawa ke IGD atau dokter anak?',
    false, now() - interval '12 hours', now() - interval '12 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000005'::uuid,
    '10000000-0000-4000-8000-000000000002'::uuid,
    '[Edukasi Jantung] Jantung Berdebar (Palpitasi): Kapan Wajar, Kapan Perlu EKG?
Tidak semua jantung berdebar berarti penyakit jantung serius. Kafein berlebih, begadang, dehidrasi, atau stres sering memicu detak jantung lebih cepat sesaat.

Namun segera periksa dan rekam EKG bila berdebar disertai:
- Pusing seperti mau pingsan atau pandangan gelap
- Sesak napas atau nyeri dada
- Detak terasa tidak teratur / meloncat-loncat berlangsung >15 menit saat istirahat

Tips: Anda bisa mencatat tren denyut nadi istirahat secara berkala agar dokter punya data objektif saat konsultasi.',
    false, now() - interval '18 hours', now() - interval '18 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000006'::uuid,
    '10000000-0000-4000-8000-000000000015'::uuid,
    'Izin berbagi secara anonim ya. Dua minggu terakhir saya selalu terbangun jam 3 pagi dengan dada terasa sesak ringan dan pikiran langsung memikirkan pekerjaan yang belum selesai, lalu susah tidur lagi sampai subuh. Siangnya jadi gampang lelah dan sensitif. Apakah ini insomnia biasa atau saya perlu konsultasi dokter/psikiater?',
    true, now() - interval '22 hours', now() - interval '22 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000007'::uuid,
    '10000000-0000-4000-8000-000000000014'::uuid,
    'Baru coba fitur skrining mata (buta warna + astigmatisme) di BantuSehat tadi siang. Ternyata mata kanan saya melihat garis di arah vertikal jauh lebih tajam daripada garis miring! Pantas saja belakangan sering silau banget kalau lihat lampu mobil malam hari. Akhir pekan ini mau langsung cek refraksi ke optik/dokter mata.',
    false, now() - interval '1 day 4 hours', now() - interval '1 day 4 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000008'::uuid,
    '10000000-0000-4000-8000-000000000005'::uuid,
    '[Edukasi Gizi Klinik] Benarkah Nasi Dingin Lebih Aman untuk Gula Darah?
Jawabannya: BENAR sebagian, tetapi bukan berarti boleh makan tanpa batas!
Nasi yang didinginkan di kulkas 12–24 jam lalu dihangatkan kembali memiliki kadar pati resisten (resistant starch) lebih tinggi sehingga indeks glikemiknya sedikit lebih rendah.

Kunci utamanya tetap di porsi & urutan makan:
1. Mulai dari sayur berserat + protein (telur/ikan/tempe/ayam) lebih dulu.
2. Batasi karbohidrat sekitar 1/4 piring (prinsip Isi Piringku).
3. Hindari minuman manis pendamping makan.',
    false, now() - interval '1 day 10 hours', now() - interval '1 day 10 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000009'::uuid,
    '10000000-0000-4000-8000-000000000017'::uuid,
    'Dok, di lengan bawah saya muncul bercak kemerahan agak melingkar dengan tepi sedikit lebih merah dan gatal banget terutama kalau habis badminton dan berkeringat. Teman menyarankan salep kortikosteroid, tapi saya baca-baca kalau itu jamur malah bisa makin meluas ya? Sebaiknya bagaimana langkah awalnya?',
    false, now() - interval '2 days 2 hours', now() - interval '2 days 2 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000010'::uuid,
    '10000000-0000-4000-8000-000000000016'::uuid,
    'Sharing kecil buat sesama pejuang diabetes tipe 2: HbA1c saya berhasil turun dari 8,4% ke 6,7% dalam 4 bulan. Yang paling terasa dampaknya ternyata bukan diet ekstrem, tapi konsisten minum metformin tepat waktu pakai pengingat di HP, jalan santai 15 menit setelah makan malam, dan cek telapak kaki setiap malam sebelum tidur. Semangat terus semuanya!',
    false, now() - interval '2 days 8 hours', now() - interval '2 days 8 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000011'::uuid,
    '10000000-0000-4000-8000-000000000003'::uuid,
    '[Edukasi Anak] Tenang Ayah & Bunda, Demam Ringan Pasca Imunisasi Itu Tanda Sistem Imun Bekerja!
Setelah imunisasi (misalnya DPT-HB-Hib), wajar bila bayi sedikit rewel atau hangat selama 24–48 jam.
Yang perlu dilakukan di rumah:
- Berikan ASI / cairan lebih sering
- Pakaikan baju tipis dan nyaman
- Kompres hangat pada area bekas suntikan jika bengkak
- Berikan parasetamol sesuai dosis berat badan bila anak tampak tidak nyaman

Jangan lupa catat tanggal imunisasi berikutnya agar tidak terlewat ya!',
    false, now() - interval '3 days 1 hour', now() - interval '3 days 1 hour'
  ),
  (
    '20000000-0000-4000-8000-000000000012'::uuid,
    '10000000-0000-4000-8000-000000000018'::uuid,
    'Ada yang sama tidak? Setiap sore jam 4 setelah 7–8 jam coding di depan laptop, leher belakang terasa kaku lalu menjalar jadi sakit kepala seperti diikat. Biasanya hilang setelah tidur, tapi besoknya balik lagi. Ada tips peregangan cepat atau tanda kapan perlu cek ke dokter?',
    false, now() - interval '3 days 9 hours', now() - interval '3 days 9 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000013'::uuid,
    '10000000-0000-4000-8000-000000000004'::uuid,
    '[Edukasi Perawatan Luka] Masih Banyak yang Salah Kaprah: Jangan Oles Alkohol 70% atau Pasta Gigi ke Luka!
Alkohol 70% pada luka terbuka justru merusak jaringan sehat di tepi luka dan memperlambat penyembuhan. Untuk luka lecet atau sayatan ringan:
1. Cuci tangan terlebih dahulu.
2. Bilas luka dengan air mengalir bersih atau cairan NaCl 0,9%.
3. Keringkan tepi luka dengan kasa steril, oleskan salep pelembap/petroleum jelly tipis, lalu tutup plester steril.
4. Segera ke faskes bila luka dalam, kotor berkarat, atau bernanah.',
    false, now() - interval '4 days 2 hours', now() - interval '4 days 2 hours'
  ),
  (
    '20000000-0000-4000-8000-000000000014'::uuid,
    '10000000-0000-4000-8000-000000000019'::uuid,
    'Mau tanya secara anonim dok. Usia saya 34 tahun, belakangan ibu jari sampai jari tengah tangan kanan sering kesemutan waktu bangun tidur, harus dikibas-kibaskan dulu baru enakan. Orang tua bilang itu asam urat, tapi apakah bisa karena hal lain seperti saraf kejepit di pergelangan tangan?',
    true, now() - interval '4 days 11 hours', now() - interval '4 days 11 hours'
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 4. Seed Nested Threaded Comments (depth 0 -> depth 1 -> depth 2)
--    Menampilkan komunikasi nyata antar dokter terverifikasi dan pasien!
-- ----------------------------------------------------------------------------
-- Depth 0 (komentar tingkat pertama)
insert into public.community_comments (id, post_id, author_id, parent_id, depth, body, created_at)
values
  -- Post 1 (Rina - Hipertensi & Amlodipin)
  (
    '30000000-0000-4000-8000-000000000001'::uuid,
    '20000000-0000-4000-8000-000000000001'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid, -- dr. Nadia Sp.PD
    null, 0,
    'Luar biasa progresnya Bu Rina! Penurunan dari 150/95 ke 126/82 membuktikan perubahan gaya hidup sangat membantu kerja obat. Amlodipin memiliki masa kerja panjang (24 jam), sehingga pada prinsipnya boleh diminum malam hari jika pagi hari terasa mengantuk, selama diminum di jam yang konsisten tiap hari. Jangan menghentikan obat mendadak tanpa evaluasi dokter yang meresepkan ya Bu.',
    now() - interval '2 hours 35 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000002'::uuid,
    '20000000-0000-4000-8000-000000000001'::uuid,
    '10000000-0000-4000-8000-000000000020'::uuid, -- Dedi Saputra
    null, 0,
    'Keren banget Bu Rina! Saya juga baru mulai kurangi makanan instan dan berhenti merokok bulan ini, tensi pelan-pelan mulai turun dari 145 ke 132. Jadi makin semangat baca cerita Ibu.',
    now() - interval '1 hour 50 minutes'
  ),

  -- Post 2 (dr. Nadia - GERD)
  (
    '30000000-0000-4000-8000-000000000003'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000018'::uuid, -- Rizky
    null, 0,
    'Dok, kalau kopi susu dingin diminum setelah sarapan roti gandum apakah tetap berisiko memicu asam lambung naik pada penderita GERD?',
    now() - interval '5 hours 10 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000004'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000011'::uuid, -- Rina
    null, 0,
    'Terima kasih dok edukasinya! Sejak ikut saran tidur miring ke kiri dan berhenti makan jam 7 malam, keluhan tenggorokan pahit waktu bangun pagi jauh berkurang.',
    now() - interval '4 hours 20 minutes'
  ),

  -- Post 3 (Budi - Kolesterol LDL 165)
  (
    '30000000-0000-4000-8000-000000000005'::uuid,
    '20000000-0000-4000-8000-000000000003'::uuid,
    '10000000-0000-4000-8000-000000000005'::uuid, -- dr. Clara Sp.GK
    null, 0,
    'Halo Pak Budi! Untuk menurunkan LDL 165 mg/dL, fokus utama di 6–8 minggu pertama adalah: (1) pangkas lemak jenuh & lemak trans (gorengan, santan kental, kulit ayam, daging berlemak, pastry), (2) tambah serat larut 10–15 g/hari seperti oatmeal, alpukat, apel, tempe, dan kacang-kacangan, (3) ganti minyak goreng berulang dengan cara kukus/panggang/tumis ringan. Kombinasikan dengan olahraga aerobik 150 menit/minggu.',
    now() - interval '8 hours 15 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000006'::uuid,
    '20000000-0000-4000-8000-000000000003'::uuid,
    '10000000-0000-4000-8000-000000000002'::uuid, -- dr. Reza Sp.JP
    null, 0,
    'Menambahkan dari sisi kardiovaskular: selain perbaikan pola makan yang disampaikan dr. Clara, dokter nanti juga akan menghitung risiko jantung 10 tahun Bapak (melihat tekanan darah, riwayat merokok, gula darah, dan usia) untuk menentukan apakah cukup gaya hidup dulu atau perlu terapi statin. Silakan jadwalkan konsultasi video jika ingin berdiskusi hasil lab lengkapnya.',
    now() - interval '7 hours 40 minutes'
  ),

  -- Post 4 (Siti - Demam anak 2 tahun)
  (
    '30000000-0000-4000-8000-000000000007'::uuid,
    '20000000-0000-4000-8000-000000000004'::uuid,
    '10000000-0000-4000-8000-000000000003'::uuid, -- dr. Aulia Sp.A
    null, 0,
    'Langkah awal Ibu Siti sudah tepat sekali! Selama anak masih mau minum, buang air kecil rutin (popok basah tiap 4–6 jam), dan masih responsif, ibu boleh pantau di rumah sambil tetap beri cairan dan parasetamol bila tidak nyaman. Segera ke IGD bila muncul tanda bahaya: kejang, napas cepat/tarikan dinding dada, anak tampak sangat lemas/mengantuk terus, muntah hebat, ruam merah yang tidak hilang saat ditekan, atau demam tidak turun setelah 72 jam.',
    now() - interval '11 hours 20 minutes'
  ),

  -- Post 5 (dr. Reza - Palpitasi)
  (
    '30000000-0000-4000-8000-000000000008'::uuid,
    '20000000-0000-4000-8000-000000000005'::uuid,
    '10000000-0000-4000-8000-000000000014'::uuid, -- Agus
    null, 0,
    'Dok, kalau detak jantung istirahat saya di fitur ukur detak jantung BantuSehat rata-rata 68–74 bpm, apakah itu termasuk normal untuk usia 31 tahun?',
    now() - interval '16 hours'
  ),

  -- Post 6 (Dewi - Anonim Insomnia & Cemas jam 3 pagi)
  (
    '30000000-0000-4000-8000-000000000009'::uuid,
    '20000000-0000-4000-8000-000000000006'::uuid,
    '10000000-0000-4000-8000-000000000006'::uuid, -- dr. Fajar Umum
    null, 0,
    'Terima kasih sudah berani bercerita ya. Terbangun dini hari disertai pikiran cemas selama >=2 minggu dan mulai mengganggu aktivitas siang hari sudah sangat layak untuk dikonsultasikan ke dokter atau psikolog/psikiater — tidak perlu merasa malu. Sambil menunggu jadwal konsultasi, coba hindari melihat jam/HP saat terbangun jam 3 pagi, lakukan napas perlahan 4-7-8, dan hentikan kafein setelah jam 14.00.',
    now() - interval '20 hours 30 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000010'::uuid,
    '20000000-0000-4000-8000-000000000006'::uuid,
    '10000000-0000-4000-8000-000000000019'::uuid, -- Novi
    null, 0,
    'Peluk jauh ya kak. Aku pernah mengalami hal yang hampir persis sama tahun lalu waktu deadline kantor menumpuk. Akhirnya berani konsultasi dan belajar sleep hygiene + journaling sebelum tidur, alhamdulillah pelan-pelan membaik. Kamu tidak sendirian kok.',
    now() - interval '19 hours 15 minutes'
  ),

  -- Post 7 (Agus - Skrining Mata Astigmatisme)
  (
    '30000000-0000-4000-8000-000000000011'::uuid,
    '20000000-0000-4000-8000-000000000007'::uuid,
    '10000000-0000-4000-8000-000000000006'::uuid, -- dr. Fajar
    null, 0,
    'Bagus sekali Mas Agus memanfaatkan skrining awal! Keluhan silau saat berkendara malam (glare/halo) memang sangat khas pada astigmatisme (mata silinder). Pemeriksaan refraksi langsung di dokter mata/optometris akan memastikan ukuran silinder dan aksisnya agar mata tidak cepat lelah.',
    now() - interval '1 day 2 hours'
  ),

  -- Post 8 (dr. Clara - Nasi Dingin & Diabetes)
  (
    '30000000-0000-4000-8000-000000000012'::uuid,
    '20000000-0000-4000-8000-000000000008'::uuid,
    '10000000-0000-4000-8000-000000000016'::uuid, -- Hendra Gunawan
    null, 0,
    'Setuju banget dok! Saya sudah praktikkan makan sayur + tempe/ikan dulu sebelum nasi, hasilnya gula darah 2 jam setelah makan jauh lebih kalem dibanding langsung makan nasi banyak.',
    now() - interval '1 day 7 hours'
  ),

  -- Post 9 (Putri - Ruam melingkar gatal)
  (
    '30000000-0000-4000-8000-000000000013'::uuid,
    '20000000-0000-4000-8000-000000000009'::uuid,
    '10000000-0000-4000-8000-000000000004'::uuid, -- dr. Hendra Sp.KK
    null, 0,
    'Tepat sekali kewaspadaan Mbak Putri! Bercak melingkar dengan tepi aktif lebih merah dan gatal saat berkeringat sangat mengarah pada infeksi jamur kulit (tinea corporis). Penggunaan salep steroid tunggal pada jamur bisa memicu "tinea incognito" — gejalanya tampak samar sesaat namun jamurnya justru makin menyebar. Jaga area tetap kering, segera mandi & ganti baju setelah olahraga, jangan berbagi handuk, dan periksakan agar mendapat antijamur topikal yang tepat.',
    now() - interval '2 days 1 hour'
  ),

  -- Post 10 (Hendra Gunawan - HbA1c turun)
  (
    '30000000-0000-4000-8000-000000000014'::uuid,
    '20000000-0000-4000-8000-000000000010'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid, -- dr. Nadia Sp.PD
    null, 0,
    'Selamat Pak Hendra! Penurunan HbA1c dari 8,4% ke 6,7% adalah pencapaian klinis yang sangat bermakna untuk mencegah komplikasi ginjal, mata, dan saraf. Kebiasaan memeriksa telapak kaki setiap malam juga sudah sangat tepat. Pertahankan kontrol rutin setiap 3 bulan ya Pak.',
    now() - interval '2 days 6 hours'
  ),

  -- Post 11 (dr. Aulia - Imunisasi)
  (
    '30000000-0000-4000-8000-000000000015'::uuid,
    '20000000-0000-4000-8000-000000000011'::uuid,
    '10000000-0000-4000-8000-000000000013'::uuid, -- Siti
    null, 0,
    'Makasih banyak dr. Aulia! Dulu waktu anak pertama imunisasi DPT sempat panik banget lihat kakinya hangat, ternyata memang reaksi wajar dan membaik dalam 2 hari.',
    now() - interval '2 days 22 hours'
  ),

  -- Post 12 (Rizky - Sakit kepala tegang laptop)
  (
    '30000000-0000-4000-8000-000000000016'::uuid,
    '20000000-0000-4000-8000-000000000012'::uuid,
    '10000000-0000-4000-8000-000000000006'::uuid, -- dr. Fajar
    null, 0,
    'Keluhan seperti kepala diikat disertai tegang leher sore hari sangat khas tension-type headache akibat postur layar. Coba naikkan posisi monitor sejajar mata, terapkan aturan 20-20-20 (tiap 20 menit lihat objek 6 meter selama 20 detik), peregangan leher/bahu tiap 1 jam, dan cukupi air putih. Segera periksa bila sakit kepala mendadak sangat hebat, disertai muntah proyektil, gangguan penglihatan, atau kelemahan anggota gerak.',
    now() - interval '3 days 7 hours'
  ),

  -- Post 13 (dr. Hendra - Perawatan Luka)
  (
    '30000000-0000-4000-8000-000000000017'::uuid,
    '20000000-0000-4000-8000-000000000013'::uuid,
    '10000000-0000-4000-8000-000000000017'::uuid, -- Putri
    null, 0,
    'Baru tahu dok kalau alkohol 70% tidak bagus untuk luka terbuka! Selama ini di rumah selalu sedia alkohol buat luka jatuh. Mulai sekarang ganti stok NaCl 0,9% dan kasa steril deh.',
    now() - interval '3 days 21 hours'
  ),

  -- Post 14 (Novi - Anonim Kesemutan jari)
  (
    '30000000-0000-4000-8000-000000000018'::uuid,
    '20000000-0000-4000-8000-000000000014'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid, -- dr. Nadia Sp.PD
    null, 0,
    'Kesemutan di ibu jari, telunjuk, dan jari tengah yang membaik saat tangan dikibaskan (flick sign) justru lebih sering mengarah ke Carpal Tunnel Syndrome (penjepitan saraf medianus di pergelangan tangan), bukan asam urat! Apalagi jika sering mengetik atau menggunakan mouse berjam-jam. Sebaiknya periksa ke dokter agar bisa dicek pemeriksaan fisik sarafnya dan dievaluasi juga apakah perlu cek gula darah atau vitamin B12.',
    now() - interval '4 days 9 hours'
  )
on conflict (id) do nothing;

-- Depth 1 (balasan langsung terhadap komentar di atas)
insert into public.community_comments (id, post_id, author_id, parent_id, depth, body, created_at)
values
  (
    '30000000-0000-4000-8000-000000000101'::uuid,
    '20000000-0000-4000-8000-000000000001'::uuid,
    '10000000-0000-4000-8000-000000000011'::uuid, -- Rina balas dr. Nadia
    '30000000-0000-4000-8000-000000000001'::uuid, 1,
    'Siap dokter Nadia, terima kasih banyak penjelasannya! Nanti saya coba geser rutin jam 20.00 malam dan tetap lapor ke dokter saat kontrol bulanan minggu depan.',
    now() - interval '2 hours 10 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000102'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid, -- dr. Nadia balas Rizky
    '30000000-0000-4000-8000-000000000003'::uuid, 1,
    'Halo Mas Rizky! Minum setelah makan memang lebih ringan dibanding saat perut kosong, tapi kafein tetap bisa melemahkan katup esofagus bawah dan susu full-cream cukup tinggi lemak yang memperlambat pengosongan lambung. Jika ingin lebih aman, pilih kopi rendah asam/decaf, porsi kecil, dan pakai susu rendah lemak atau oat milk.',
    now() - interval '4 hours 45 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000103'::uuid,
    '20000000-0000-4000-8000-000000000003'::uuid,
    '10000000-0000-4000-8000-000000000012'::uuid, -- Budi balas dr. Clara
    '30000000-0000-4000-8000-000000000005'::uuid, 1,
    'Terima kasih dr. Clara! Mulai besok sarapan nasi uduk + gorengan saya ganti oatmeal + buah potong dan tempe panggang. Semoga 2 bulan lagi LDL bisa turun di bawah 130.',
    now() - interval '7 hours 50 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000104'::uuid,
    '20000000-0000-4000-8000-000000000004'::uuid,
    '10000000-0000-4000-8000-000000000013'::uuid, -- Siti balas dr. Aulia
    '30000000-0000-4000-8000-000000000007'::uuid, 1,
    'Alhamdulillah lega baca penjelasan dr. Aulia. Tadi baru saja cek suhu sudah turun ke 37,5°C dan barusan pipis banyak. Saya pantau terus sampai besok ya dok.',
    now() - interval '10 hours 30 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000105'::uuid,
    '20000000-0000-4000-8000-000000000005'::uuid,
    '10000000-0000-4000-8000-000000000002'::uuid, -- dr. Reza balas Agus
    '30000000-0000-4000-8000-000000000008'::uuid, 1,
    'Sangat normal Mas Agus! Rentang denyut jantung istirahat dewasa sehat adalah 60–100 bpm. Angka 68–74 bpm menunjukkan kebugaran jantung yang baik, apalagi Mas Agus rutin bersepeda.',
    now() - interval '15 hours 15 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000106'::uuid,
    '20000000-0000-4000-8000-000000000006'::uuid,
    '10000000-0000-4000-8000-000000000015'::uuid, -- Dewi balas dr. Fajar
    '30000000-0000-4000-8000-000000000009'::uuid, 1,
    'Terima kasih banyak dr. Fajar, saya memang punya kebiasaan langsung buka HP begitu terbangun jam 3 pagi. Malam ini saya taruh HP di luar jangkauan tempat tidur dan minggu ini saya jadwalkan konsultasi.',
    now() - interval '19 hours 40 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000107'::uuid,
    '20000000-0000-4000-8000-000000000009'::uuid,
    '10000000-0000-4000-8000-000000000017'::uuid, -- Putri balas dr. Hendra
    '30000000-0000-4000-8000-000000000013'::uuid, 1,
    'Untung banget saya tanya dulu sebelum beli salep sembarangan! Terima kasih dr. Hendra, besok saya booking jadwal konsultasi video dengan dokter supaya bisa dilihat langsung ruamnya.',
    now() - interval '1 day 22 hours'
  ),
  (
    '30000000-0000-4000-8000-000000000108'::uuid,
    '20000000-0000-4000-8000-000000000012'::uuid,
    '10000000-0000-4000-8000-000000000018'::uuid, -- Rizky balas dr. Fajar
    '30000000-0000-4000-8000-000000000016'::uuid, 1,
    'Makasih dok! Memang selama ini posisi laptop saya terlalu rendah jadi leher terus menunduk. Hari ini langsung pakai laptop stand dan pasang timer peregangan tiap jam.',
    now() - interval '3 days 5 hours'
  ),
  (
    '30000000-0000-4000-8000-000000000109'::uuid,
    '20000000-0000-4000-8000-000000000014'::uuid,
    '10000000-0000-4000-8000-000000000019'::uuid, -- Novi balas dr. Nadia
    '30000000-0000-4000-8000-000000000018'::uuid, 1,
    'Wah baru paham dok soal Carpal Tunnel Syndrome! Memang seharian saya pegang mouse tanpa wrist rest. Terima kasih banyak dr. Nadia, saya akan periksakan minggu ini.',
    now() - interval '4 days 6 hours'
  )
on conflict (id) do nothing;

-- Depth 2 (balasan tingkat ke-3 untuk thread diskusi mendalam)
insert into public.community_comments (id, post_id, author_id, parent_id, depth, body, created_at)
values
  (
    '30000000-0000-4000-8000-000000000201'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000018'::uuid, -- Rizky balas dr. Nadia (depth 2)
    '30000000-0000-4000-8000-000000000102'::uuid, 2,
    'Noted dok! Pantas kalau pakai susu full-cream rasanya langsung begah. Terima kasih tips oat milk dan porsi kecilnya.',
    now() - interval '4 hours 10 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000202'::uuid,
    '20000000-0000-4000-8000-000000000003'::uuid,
    '10000000-0000-4000-8000-000000000005'::uuid, -- dr. Clara balas Budi (depth 2)
    '30000000-0000-4000-8000-000000000103'::uuid, 2,
    'Semangat Pak Budi! Jangan lupa ulang profil lipid 8 minggu ke depan agar progresnya terukur jelas ya.',
    now() - interval '7 hours 25 minutes'
  ),
  (
    '30000000-0000-4000-8000-000000000203'::uuid,
    '20000000-0000-4000-8000-000000000009'::uuid,
    '10000000-0000-4000-8000-000000000004'::uuid, -- dr. Hendra balas Putri (depth 2)
    '30000000-0000-4000-8000-000000000107'::uuid, 2,
    'Silakan Mbak Putri, pastikan pencahayaan ruangan terang saat panggilan video nanti agar warna dan tepi ruamnya terlihat jelas.',
    now() - interval '1 day 20 hours'
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 5. Seed Post Likes (trigger otomatis meng-update community_posts.like_count)
-- ----------------------------------------------------------------------------
insert into public.community_likes (post_id, user_id, created_at)
values
  -- Post 1 (9 likes)
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '2 hours'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, now() - interval '2 hours'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '2 hours'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '2 hours'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '1 hour'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '1 hour'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '1 hour'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '45 minutes'),
  ('20000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '30 minutes'),

  -- Post 2 - Edukasi GERD (12 likes - Top/Hot candidate)
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, now() - interval '5 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, now() - interval '5 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '5 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '4 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '4 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '4 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '3 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '3 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '3 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '2 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '2 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '1 hour'),

  -- Post 3 (6 likes)
  ('20000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, now() - interval '8 hours'),
  ('20000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '7 hours'),
  ('20000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '6 hours'),
  ('20000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '6 hours'),
  ('20000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '5 hours'),
  ('20000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '4 hours'),

  -- Post 4 (5 likes)
  ('20000000-0000-4000-8000-000000000004'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, now() - interval '11 hours'),
  ('20000000-0000-4000-8000-000000000004'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '10 hours'),
  ('20000000-0000-4000-8000-000000000004'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '9 hours'),
  ('20000000-0000-4000-8000-000000000004'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '8 hours'),
  ('20000000-0000-4000-8000-000000000004'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '7 hours'),

  -- Post 5 - Edukasi Jantung (10 likes)
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '17 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '16 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '16 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '15 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '15 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '14 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '14 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '13 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '12 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '10 hours'),

  -- Post 6 - Anonim Insomnia (8 likes)
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '20 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '19 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '19 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '18 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '17 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '16 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '15 hours'),
  ('20000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '14 hours'),

  -- Post 7 (4 likes)
  ('20000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '1 day 2 hours'),
  ('20000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '1 day 1 hour'),
  ('20000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '23 hours'),
  ('20000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '20 hours'),

  -- Post 8 - Edukasi Nasi Dingin (11 likes)
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '1 day 8 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '1 day 7 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '1 day 7 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '1 day 6 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '1 day 6 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '1 day 5 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '1 day 5 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '1 day 4 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '1 day 3 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '1 day 2 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '1 day 1 hour'),

  -- Post 9 (5 likes)
  ('20000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000004'::uuid, now() - interval '2 days'),
  ('20000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '1 day 23 hours'),
  ('20000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '1 day 22 hours'),
  ('20000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '1 day 20 hours'),
  ('20000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '1 day 18 hours'),

  -- Post 10 - HbA1c turun (13 likes - Top leader!)
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '2 days 6 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, now() - interval '2 days 6 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, now() - interval '2 days 5 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '2 days 5 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '2 days 4 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '2 days 4 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '2 days 3 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '2 days 3 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '2 days 2 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '2 days 1 hour'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '2 days'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '1 day 22 hours'),
  ('20000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '1 day 20 hours'),

  -- Post 11 (7 likes)
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '2 days 20 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '2 days 20 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '2 days 18 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '2 days 16 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '2 days 14 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '2 days 12 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '2 days 10 hours'),

  -- Post 12 (4 likes)
  ('20000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '3 days 5 hours'),
  ('20000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '3 days 4 hours'),
  ('20000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '3 days 2 hours'),
  ('20000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '3 days'),

  -- Post 13 - Edukasi Luka (9 likes)
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, now() - interval '3 days 22 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '3 days 20 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '3 days 18 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '3 days 16 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '3 days 14 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '3 days 12 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '3 days 10 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '3 days 8 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '3 days 6 hours'),

  -- Post 14 (6 likes)
  ('20000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '4 days 8 hours'),
  ('20000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '4 days 7 hours'),
  ('20000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '4 days 6 hours'),
  ('20000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '4 days 5 hours'),
  ('20000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '4 days 4 hours'),
  ('20000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '4 days 3 hours')
on conflict (post_id, user_id) do nothing;

-- ----------------------------------------------------------------------------
-- 6. Seed Comment Likes (agar komentar terbaik dari dokter naik di sort=best)
-- ----------------------------------------------------------------------------
insert into public.community_comment_likes (comment_id, user_id, created_at)
values
  ('30000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000020'::uuid, now() - interval '30 minutes'),

  ('30000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '7 hours'),
  ('30000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '6 hours'),
  ('30000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '6 hours'),
  ('30000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '5 hours'),

  ('30000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '7 hours'),
  ('30000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '6 hours'),

  ('30000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '10 hours'),
  ('30000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '9 hours'),
  ('30000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '8 hours'),

  ('30000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '19 hours'),
  ('30000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '18 hours'),
  ('30000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '17 hours'),

  ('30000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000015'::uuid, now() - interval '18 hours'),
  ('30000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '17 hours'),

  ('30000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '1 day 22 hours'),
  ('30000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '1 day 20 hours'),
  ('30000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '1 day 18 hours'),

  ('30000000-0000-4000-8000-000000000018'::uuid, '10000000-0000-4000-8000-000000000019'::uuid, now() - interval '4 days 6 hours'),
  ('30000000-0000-4000-8000-000000000018'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '4 days 5 hours'),
  ('30000000-0000-4000-8000-000000000018'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '4 days 4 hours'),

  ('30000000-0000-4000-8000-000000000102'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '4 hours'),
  ('30000000-0000-4000-8000-000000000102'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '3 hours')
on conflict (comment_id, user_id) do nothing;

-- ----------------------------------------------------------------------------
-- 7. Seed Saved Posts & Follows
-- ----------------------------------------------------------------------------
insert into public.community_saves (post_id, user_id, created_at)
values
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '4 hours'),
  ('20000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000018'::uuid, now() - interval '3 hours'),
  ('20000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000014'::uuid, now() - interval '15 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000012'::uuid, now() - interval '1 day 6 hours'),
  ('20000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000016'::uuid, now() - interval '1 day 5 hours'),
  ('20000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000013'::uuid, now() - interval '2 days 20 hours'),
  ('20000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000017'::uuid, now() - interval '3 days 20 hours')
on conflict (post_id, user_id) do nothing;

insert into public.community_follows (follower_id, followed_id, created_at)
values
  ('10000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '10 days'),
  ('10000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, now() - interval '9 days'),
  ('10000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, now() - interval '9 days'),
  ('10000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, now() - interval '8 days'),
  ('10000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, now() - interval '8 days'),
  ('10000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, now() - interval '7 days'),
  ('10000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '7 days'),
  ('10000000-0000-4000-8000-000000000015'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, now() - interval '6 days'),
  ('10000000-0000-4000-8000-000000000016'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '6 days'),
  ('10000000-0000-4000-8000-000000000016'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, now() - interval '5 days'),
  ('10000000-0000-4000-8000-000000000017'::uuid, '10000000-0000-4000-8000-000000000004'::uuid, now() - interval '5 days'),
  ('10000000-0000-4000-8000-000000000018'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '4 days'),
  ('10000000-0000-4000-8000-000000000019'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, now() - interval '4 days'),
  ('10000000-0000-4000-8000-000000000020'::uuid, '10000000-0000-4000-8000-000000000011'::uuid, now() - interval '2 days')
on conflict (follower_id, followed_id) do nothing;

-- ----------------------------------------------------------------------------
-- 8. Seed Open Doctor Consultation Slots (18 jadwal 20 menit untuk 6 dokter)
--    Semua jadwal dibuat di masa depan (besok s.d. 3 hari lagi) agar langsung
--    bisa dipesan dari Direktori Dokter tanpa memakan kuota Daily bulanan.
-- ----------------------------------------------------------------------------
with base_time as (
  select date_trunc('hour', now()) + interval '1 day' as t0
),
slot_defs(id, doctor_id, offset_interval) as (
  values
    -- dr. Nadia Kusuma, Sp.PD
    ('40000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, interval '1 hour'),
    ('40000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, interval '2 hours'),
    ('40000000-0000-4000-8000-000000000003'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, interval '1 day 1 hour'),
    -- dr. Reza Pratama, Sp.JP
    ('40000000-0000-4000-8000-000000000004'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, interval '1 hour 30 minutes'),
    ('40000000-0000-4000-8000-000000000005'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, interval '3 hours'),
    ('40000000-0000-4000-8000-000000000006'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, interval '1 day 2 hours'),
    -- dr. Aulia Rahmawati, Sp.A
    ('40000000-0000-4000-8000-000000000007'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, interval '2 hours'),
    ('40000000-0000-4000-8000-000000000008'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, interval '4 hours'),
    ('40000000-0000-4000-8000-000000000009'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, interval '1 day 3 hours'),
    -- dr. Hendra Wijaya, Sp.KK
    ('40000000-0000-4000-8000-000000000010'::uuid, '10000000-0000-4000-8000-000000000004'::uuid, interval '2 hours 30 minutes'),
    ('40000000-0000-4000-8000-000000000011'::uuid, '10000000-0000-4000-8000-000000000004'::uuid, interval '5 hours'),
    ('40000000-0000-4000-8000-000000000012'::uuid, '10000000-0000-4000-8000-000000000004'::uuid, interval '2 days 1 hour'),
    -- dr. Clara Susanto, Sp.GK
    ('40000000-0000-4000-8000-000000000013'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, interval '3 hours'),
    ('40000000-0000-4000-8000-000000000014'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, interval '1 day 1 hour'),
    ('40000000-0000-4000-8000-000000000015'::uuid, '10000000-0000-4000-8000-000000000005'::uuid, interval '2 days 2 hours'),
    -- dr. Fajar Nugroho (Dokter Umum)
    ('40000000-0000-4000-8000-000000000016'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, interval '1 hour'),
    ('40000000-0000-4000-8000-000000000017'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, interval '3 hours 30 minutes'),
    ('40000000-0000-4000-8000-000000000018'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, interval '2 days 3 hours')
)
insert into public.doctor_slots (id, doctor_id, starts_at, ends_at, is_open)
select
  s.id,
  s.doctor_id,
  b.t0 + s.offset_interval,
  b.t0 + s.offset_interval + interval '20 minutes',
  true
from slot_defs s
cross join base_time b
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 9. Sinkronkan ulang counter like_count & comment_count (aman untuk rerun)
-- ----------------------------------------------------------------------------
update public.community_posts p
set
  like_count = (
    select count(*)::integer from public.community_likes l where l.post_id = p.id
  ),
  comment_count = (
    select count(*)::integer from public.community_comments c
    where c.post_id = p.id and c.hidden_at is null and c.deleted_at is null
  );

update public.community_comments c
set
  like_count = (
    select count(*)::integer from public.community_comment_likes cl where cl.comment_id = c.id
  );

update public.community_posts
set image_path = 'posts/' || id::text || '/seed.jpg'
where id::text like '20000000-0000-4000-8000-0000000000%'
  and image_path is null;

commit;

-- Ringkasan hasil seed (akan tampil di tab Results Supabase SQL Editor)
select
  (select count(*) from public.community_members where role = 'doctor') as total_dokter_aktif,
  (select count(*) from public.community_members where role = 'doctor_applicant') as total_calon_dokter_pending,
  (select count(*) from public.community_members where role = 'patient') as total_pasien,
  (select count(*) from public.community_posts where hidden_at is null) as total_postingan,
  (select count(*) from public.community_comments where hidden_at is null) as total_komentar,
  (select count(*) from public.community_likes) as total_suka_postingan,
  (select count(*) from public.community_comment_likes) as total_suka_komentar,
  (select count(*) from public.doctor_slots where is_open = true and starts_at > now()) as total_slot_konsultasi_terbuka;
