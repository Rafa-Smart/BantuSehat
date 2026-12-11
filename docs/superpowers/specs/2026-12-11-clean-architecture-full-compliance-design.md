# Kepatuhan Clean Architecture (Ponytail) Penuh: Backend, Web, Mobile

Tanggal: 2026-12-11. Status: menunggu persetujuan rafa.

## Maksud dan alasan

BantuSehat dinilai di lomba Transpac, dan salah satu kriterianya adalah kerapihan kode. Proyek ini sudah memakai Clean Architecture dengan gaya Ponytail (router tipis, use case gemuk, aturan dependensi satu arah, gate otomatis). Tetapi gate yang ada hanya memeriksa import, jadi pelanggaran yang masuk lewat konstruktor atau lewat file raksasa tidak tertangkap. Tujuannya: seluruh kode benar-benar patuh, dibuktikan oleh gate yang lebih ketat dan tes, tanpa mengurangi atau merusak satu fitur pun.

## Temuan audit (2026-12-11)

Backend:
- `application/services/community/*` dan `community_dm_service.py` menerima klien Supabase langsung. `screening_engine.py`, `suggest_medical_terms.py`, `check_system_readiness.py` juga menyentuh Supabase atau httpx.
- `application/use_cases/dispatch_consultation_notifications.py` dan `manage_telegram_notifications.py` memanggil `get_settings()` di tengah logika bisnis.
- `presentation/.../community/shared.py` mengimpor `httpx`. `presentation/api/v1/upload_validation.py` memakai PIL. `main.py` mengimpor `TelegramBotClient` dari infrastruktur.
- File besar: `supabase_soap_repository.py` 665, `document_extractor.py` 628, `generate_soap_preview.py` 612, `helpers_mixin.py` 557, `conduct_clinical_chat.py` 538, `container.py` 494, `manage_telegram_notifications.py` 461, `posts_mixin.py` 455, `soap_router.py` 435.

Mobile:
- 15 file di `presentation/` memakai `ServiceLocator` atau `ApiClient` langsung (controller, `healty_app_state.dart`, dan beberapa layar).
- Layar raksasa: `chat_screen.dart` 2424, `cognitive_screening_screen.dart` 2166, `scanner_hub_screen.dart` 2099, `reminder_screen.dart` 2092, `radar_screen.dart` 1933, `vision_suite_screen.dart` 1853, dan lainnya di atas 1200.

Web:
- 65 file di `presentation/` mengimpor `@/data/` langsung, tanpa lewat use case.
- Komponen raksasa: `cognitive-screening-screen.tsx` 1648, `hearing-screening-screen.tsx` 1399, `vision-suite-screen.tsx` 1334, `chat-screen.tsx` 889.
- BFF `api/auth/account-label/route.ts` 159 baris berisi logika.

## Tujuan

1. Nol pelanggaran aturan dependensi di ketiga platform, termasuk dependensi lewat konstruktor dan service locator.
2. File besar dipecah menjadi unit yang punya satu tanggung jawab.
3. Setiap perubahan perilaku-relevan dilindungi tes, ditulis sebelum refactor (characterization test).
4. Gate otomatis yang diperketat sehingga pelanggaran baru langsung gagal di CI.
5. Dokumentasi arsitektur (`ARCHITECTURE.md`, `docs/rubric/09-code-quality.md`) mencerminkan keadaan akhir.

## Bukan tujuan

- Tidak menambah fitur, tidak mengubah UI, teks, kontrak API, skema database, atau migrasi SQL.
- Tidak mengganti framework atau library.
- Tidak memperbaiki bug yang sudah ada (dicatat saja, kecuali bug itu menghalangi refactor).
- Tidak memperbaiki 9 tes web yang sudah gagal sebelum pekerjaan ini (baseline). Keadaannya hanya tidak boleh bertambah buruk.

## Anti-tujuan (dianggap gagal walau secara teknis jalan)

- Perilaku berubah, sekecil apa pun, walau gate hijau.
- Gate dilonggarkan, tes dihapus atau di-skip supaya hijau.
- Abstraksi berlebihan: port atau lapisan baru yang tidak punya alasan nyata hanya demi lolos gate.
- Satu commit raksasa yang tidak bisa ditinjau atau di-revert per bagian.

## Batasan

- Cabang kerja: `claude/determined-wright-6e29sk`. Tidak ada PR kecuali diminta.
- Backend: tes bisa dijalankan di sini setelah `pip install -r backend/requirements.txt`.
- Web: `npm install` lalu `vitest`. Baseline 9 tes gagal dicatat di awal dan dibandingkan di akhir.
- Mobile: Flutter belum terpasang di sini. Langkah pertama tahap mobile adalah mencoba memasangnya. Kalau tidak bisa, perubahan mobile tetap dikerjakan dengan perubahan sekecil dan semekanis mungkin (pindah kode, bukan tulis ulang), dan rafa menjalankan `flutter analyze && flutter test` di mesinnya sebelum merge. Itu dinyatakan jelas di laporan akhir.
- Aturan Ponytail yang sudah ada tetap berlaku: handler router maksimal 40 baris, domain tanpa import framework, application tanpa import infrastructure/presentation.

## Pendekatan yang dipertimbangkan

- A. Perbaikan terarah: hanya titik pelanggaran yang sudah ditemukan plus gate lebih ketat. Cepat, tapi file raksasa tetap ada. Ditolak karena tidak memenuhi "seluruh kode".
- B. Refactor penuh per lapisan dengan tes pengaman dulu, gate diperketat bertahap lewat daftar pengecualian yang menyusut ke nol. Dipilih rafa.
- C. Backend penuh, web dan mobile hanya pelanggaran lapisan. Ditolak karena file raksasa web dan mobile adalah bagian yang paling terlihat berantakan.

Yang dipilih: B, dikerjakan bertahap dan tiap tahap di-commit dalam keadaan hijau.

## Desain

### Urutan tahap

1. **Persiapan:** pasang dependensi, catat baseline tes tiap platform (jumlah lulus/gagal), simpan di `docs/superpowers/parity/`-style catatan baseline.
2. **Gate dulu (ratchet):** perluas gate di tiap platform untuk menangkap kelas pelanggaran baru, dengan daftar pengecualian berisi semua pelanggaran saat ini. Gate hijau di hari pertama, daftar pengecualian hanya boleh menyusut.
   - Backend: tambah aturan (a) application tidak boleh mengimpor `httpx`, `supabase`, `PIL`, `app.core.config`; (b) konstruktor use case/service di application tidak boleh bertipe klien infrastruktur; (c) presentation tidak boleh mengimpor `httpx`/`PIL` di luar `dependencies`; (d) `main.py` hanya lewat composition root; (e) batas ukuran file (angka awal 400 baris, daftar pengecualian untuk yang lebih besar).
   - Web: tambah aturan presentation hanya boleh mengimpor use case/hook dari lapisan di bawahnya, bukan `@/data/*` langsung (dengan daftar pengecualian 65 file); batas ukuran komponen.
   - Mobile: tambah aturan presentation tidak boleh mengimpor `service_locator`/`core/network`/`data/`; batas ukuran file.
3. **Backend:**
   - Perkenalkan port untuk akses data komunitas dan DM (`application/ports/`), implementasi Supabase di `infrastructure/`, dirakit di `composition/container.py`. Service komunitas menerima port, bukan klien.
   - Pindahkan `get_settings()` keluar dari use case: nilai (misalnya `PUBLIC_WEB_URL`) diinjeksi lewat konstruktor dari composition root.
   - Terjemahan error httpx pindah ke infrastruktur (gateway mengubahnya menjadi error aplikasi), `shared.py` hanya menerjemahkan error aplikasi ke HTTP. Validasi gambar (PIL) pindah ke gateway/validator di infrastruktur lewat port.
   - `main.py` mendapatkan `TelegramBotClient` dari composition root.
   - Pecah file besar menurut tanggung jawab (contoh: `generate_soap_preview.py` menjadi pembangun evidence, penyusun narasi, dan orkestrator; `supabase_soap_repository.py` per agregat; `soap_router.py` menjadi beberapa router bertema).
4. **Web:** tambahkan use case/hook di `domain/usecases` dan `data` sesuai kebutuhan, ganti import `@/data/*` di presentation dengan pemanggilan lewat use case yang dirakit di satu composition root web. Pecah komponen raksasa menjadi subkomponen dan hook per tanggung jawab. BFF `account-label` dipindah ke modul data/use case dan route-nya menjadi tipis.
5. **Mobile:** ganti pemakaian `ServiceLocator`/`ApiClient` di presentation dengan dependensi yang disuntikkan lewat konstruktor (controller menerima interface domain). Pecah layar raksasa menjadi widget dan controller per tanggung jawab tanpa mengubah tampilan.
6. **Penutup:** daftar pengecualian gate harus kosong, dokumentasi diperbarui, laporan akhir berisi perbandingan baseline vs hasil dan daftar hal yang hanya bisa diverifikasi rafa.

### Aturan kerja tiap langkah

- Tulis characterization test dulu untuk perilaku yang akan dipindahkan dan lihat hijau terhadap kode lama. Setelah refactor, tes yang sama harus tetap hijau tanpa diubah (selain import path).
- Satu commit per unit refactor yang bermakna, pesan commit menjelaskan alasan.
- Setelah tiap langkah, jalankan seluruh suite platform terkait dan gate arsitekturnya. Merah berarti berhenti dan perbaiki, bukan lanjut.
- Snapshot kontrak (fixture `contracts/parity/`) tidak boleh berubah.

## Diserahkan ke pelaksana

- Pembagian tepat file besar menjadi modul, nama modul, dan angka batas ukuran file yang final.
- Bentuk persis port komunitas (satu port besar atau beberapa kecil).
- Urutan pengerjaan di dalam tiap platform.

## Risiko

- Mobile tidak bisa diverifikasi di sini bila Flutter tidak terpasang. Mitigasi: perubahan mekanis, `flutter analyze && flutter test` dijalankan rafa, dinyatakan jelas.
- Cakupan sangat besar. Mitigasi: tahap independen, tiap tahap hijau dan bisa dihentikan di titik mana pun tanpa meninggalkan keadaan rusak.
- Refactor file raksasa berisiko mengubah perilaku halus. Mitigasi: characterization test dan aturan "tes lama tidak diubah".

## Keputusan hasil pemeriksaan pembaca (builder check)

Keputusan yang saya ambil sendiri (rafa bisa mengoreksi):

- **Tes web yang sudah merah (9):** "tidak lebih buruk" berarti 9 tes yang sama gagal dengan alasan yang sama. Jika salah satunya menyentuh komponen yang harus dipecah, perilaku saat ini (termasuk kegagalannya) dikunci dengan characterization test terpisah, dan tes merah aslinya tidak diubah.
- **Kedalaman characterization test komponen web raksasa:** tes render dan interaksi utama (state awal, alur utama, kondisi galat), bukan snapshot piksel dan bukan semua kombinasi. Tes baru yang saya tulis untuk komponen sebelum dipecah boleh disesuaikan import path-nya setelah pemecahan, isinya tidak berubah.
- **Kontrak API backend:** memecah `soap_router.py` dan memindah terjemahan error httpx diperbolehkan selama path, status code, dan isi error identik. Sebelum memecah, saya tambahkan tes kontrak (snapshot route dan respons galat) untuk endpoint yang belum tercakup fixture paritas.
- **Tes komunitas/DM backend:** sudah memakai fake store (`FakeDmStore`, `FakeSocialStore`), jadi tidak perlu Supabase hidup. Fake yang sama dipakai ulang untuk port baru.
- **Push:** setelah tiap tahap hijau, di-push ke `claude/determined-wright-6e29sk` agar tiap tahap bisa di-revert terpisah. Tidak ada PR kecuali diminta.

## Keputusan yang menunggu rafa

- Jika Flutter tidak bisa dipasang di sini, apakah layar mobile raksasa tetap dipecah tanpa compiler (risiko rusak diam-diam lebih tinggi, rafa yang memverifikasi), atau di tahap mobile hanya pelanggaran lapisan yang diperbaiki (service locator/ApiClient keluar dari presentation) dan pemecahan layar ditunda sampai bisa diverifikasi? Jawaban ini juga menentukan apakah daftar pengecualian gate mobile bisa benar-benar kosong di akhir.
