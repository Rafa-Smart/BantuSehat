# Desain: Sinkronisasi penuh fitur web ke Android

Tanggal: 2026-12-11 · Status: menunggu persetujuan rafa

## 1. Tujuan dan alasan

rafa ingin aplikasi Android BantuSehat punya **semua fitur web, sama sampai ke logika di baliknya**, bukan cuma tampilannya. Contoh yang disebut: sistem scan yang "sistematis banget" di web dan sistem chat yang rumit di web harus berperilaku sama di Android. Target: sinkron 100%. Semua kode yang ditulis atau disentuh harus clean architecture.

## 2. Sasaran, bukan sasaran, dan yang dianggap gagal

**Sasaran**
- 12 celah di bagian 5 tertutup.
- Satu sapuan analisa ulang (Fase 0) atas fitur lain untuk mencari beda logika yang belum ketahuan; temuan masuk daftar yang sama.
- Kesamaan logika dibuktikan oleh tes yang membaca contoh data yang sama di web dan Android.

**Bukan sasaran**
- Merombak kode Android lama yang tidak disentuh (keputusan rafa, 2026-12-11). `HealtyAppState` dan layar lama tetap, kecuali bagian yang harus diubah untuk fitur ini.
- Mengubah backend atau perilaku web. Web hanya mendapat tes baru (dan ekspor fungsi mapper bila perlu agar bisa dites).
- Fitur yang memang khusus web: web push, landing page, `/internal/uikit`.

**Dianggap gagal walau "jalan"**
- Android menampilkan fitur yang sama tapi hasil parsing, validasi, atau prompt-nya berbeda dari web.
- Logika baru ditaruh di layar atau ditambahkan ke `HealtyAppState`.
- Fitur lama yang sudah jalan jadi rusak (tes Flutter yang ada harus tetap hijau).
- Konten klinis berstatus `draft_unreviewed` ditandai disetujui.

## 3. Batasan

- Kode sumber: folder lokal `/home/rafasmart/Projects/personal/PROJECTS/HEALTY` (lebih baru dari GitHub main).
- Android: Flutter, ChangeNotifier + `core/di/service_locator.dart`, tanpa provider/bloc. Struktur per lapisan: `lib/domain`, `lib/data`, `lib/presentation`.
- Batas arsitektur sudah dijaga tes: `mobile/test/architecture_boundary_test.dart` (domain murni Dart; presentation tidak impor `data/` atau `package:http`) dan `web/scripts/check-architecture.mjs`.
- Tes yang ada: web `vitest` (`tests/unit`, `tests/contract`), Flutter `flutter test` (sekitar 50 file di `mobile/test`).
- Semua request Android lewat `core/network/api_client.dart` dan `medical_remote_datasource.dart`; endpoint di `api_endpoints.dart`.

## 4. Pendekatan

| Pendekatan | Untung | Rugi |
|---|---|---|
| 1. Porting per fitur | Paling cepat | Kesamaan hanya dicek manual, mudah melenceng saat web berubah |
| **2. Porting + contoh data bersama (dipilih rafa)** | Kesamaan logika dibuktikan tes di kedua sisi; perubahan sepihak langsung ketahuan | Kerja tambahan di awal untuk folder contoh dan serializer tes |
| 3. Pindahkan logika ke backend | Duplikasi paling sedikit | Harus ubah dan deploy backend produksi dan web; risiko besar untuk tujuan yang hanya menyamakan Android |

## 5. Daftar celah yang ditutup

**Scan**
1. **Umur pasien di LabScan.** Android tidak mengirim `patient_age_years`. Tambahkan input umur (opsional, bilangan bulat 0 sampai 120) seperti web.
2. **Rujukan scan ke chat.** Web membuat prompt terstruktur dan label rujukan (`buildSkinChatHandoff`, `buildWoundChatHandoff`, `buildLabChatHandoff`, `buildEarlyDetectionChatHandoff` di `web/src/data/scanner/scan-chat-handoff.ts`), berlaku 15 menit, dipakai sekali. Android saat ini hanya `prepareChatDraft(summary)`. Teks prompt harus identik huruf per huruf.
3. **Validasi file di use case.** Batas 10 MB, file kosong, ekstensi lab (`pdf, docx, xlsx, png, jpg, jpeg`) dan gambar (`png, jpg, jpeg, webp`), catatan dipotong 2000 karakter, pesan error sama persis dengan `web/src/domain/usecases/scan-medical-document.ts`. Pindahkan dari `scanner_hub_screen.dart` ke use case domain.

**Chat**
4. **Tombol saran AI lengkap.** Web memodelkan `kind` (`quick_reply`, `navigate`, `open_parameters`, `emergency_call`), `tone`, `patch_pain_scale`, `patch_duration_days`, `href` aman (`/app/...` atau `tel:119`). Android menebak `target` dari href, sehingga `open_parameters` dan `emergency_call` hilang. Samakan model dan aturan filternya dengan `web/src/data/chat/chat-mappers.ts`; `open_parameters` membuka dialog parameter nyeri/durasi, `emergency_call` menelepon 119.
5. **Krisis dan darurat.** `crisis_detected` memicu panel SOS krisis seperti web; `is_emergency` ikut di daftar riwayat percakapan.

**Dari audit sebelumnya**
6. **Simpan ke SOAP** dari skrining, scanner, detak jantung, dan chat: pratinjau bukti (`/soap/evidence/preview`), mode buat baru atau tambahkan ke SOAP lama (`/soap/save`), catatan manual, peringatan kelengkapan. Rujukan: `save-to-soap-dialog.tsx`, `soap-client.ts`.
7. **Wizard profil medis.** Arahkan otomatis saat `needs_onboarding`, 7 langkah, bisa lewati per langkah atau seluruhnya (`/profile/medical/skip`), saran isian dari `/profile/suggestions?kind=allergy|condition|medication`.
8. **Status pengajuan dokter.** Tampilan ditolak beserta catatan admin dan ajukan ulang, pemberitahuan ditangguhkan, ubah `display_name` dan bio.
9. **Admin.** Filter pengajuan yang ditolak.
10. **Komunitas.** Cari posting (`q=`), salin tautan cerita, muat pesan DM lama.
11. **Layar SOAP.** Unduh atau bagikan berkas, salin teks polos dan hash, catatan manual saat menyusun, lencana mode cadangan saat AI tidak tersedia.
12. **Halaman Panduan.** Isi disamakan dengan `web/src/app/panduan/page.tsx`.

**Fase 0 (sebelum 1 sampai 12):** bandingkan mapper, use case, dan payload untuk radar, pengingat, SOS, skrining, deteksi dini, komunitas, konsultasi, dan handshake dokter. Setiap beda logika ditambahkan sebagai poin 13 dan seterusnya, lalu dilaporkan ke rafa sebelum dikerjakan.

## 6. Keputusan yang sudah diambil rafa

- Cakupan clean architecture: kode baru dan yang disentuh saja.
- Pendekatan: porting + contoh data bersama.
- Web adalah sumber kebenaran perilaku.

## 7. Rancangan teknis

### 7.1 Contoh data bersama
- Folder baru di akar repo: `contracts/parity/<fitur>/<kasus>.json`.
- Setiap file berisi `{ "description", "input", "expected" }`. `input` bisa berupa respons backend mentah (untuk mapper), hasil scan (untuk prompt rujukan), atau data file (nama, ukuran) untuk validasi. `expected` adalah hasil yang sudah dinormalisasi dalam JSON netral snake_case, atau pesan error yang persis.
- Web: `web/tests/contract/parity/*.test.ts` membaca folder ini dengan `fs`, menjalankan mapper/use case web, membandingkan dengan `expected`.
- Android: `mobile/test/parity/*_test.dart` membaca folder yang sama (dengan pencarian jalur seperti `_resolveLibDir` yang ada) dan membandingkan dengan cara yang sama.
- Tiap sisi punya fungsi tes kecil `toParityJson(entity)` agar entity TypeScript dan Dart bisa dibandingkan dengan `expected` yang sama.
- Minimal kasus per fitur: satu sukses, satu batas, satu gagal (misalnya respons chat dengan `emergency_call`, href tidak aman yang harus dibuang, file 10 MB + 1 byte).

### 7.2 Kode Android baru
- Tetap memakai struktur per lapisan yang ada.
- **Domain:** entity, interface repository, use case, dan layanan murni (misalnya `ScanChatHandoffBuilder`) di `lib/domain`. Validasi dan pembuatan prompt ada di sini.
- **Data:** implementasi repository dan mapper murni di `lib/data/mappers`, sehingga mapper bisa dites langsung dengan contoh data.
- **Presentation:** satu controller ChangeNotifier per fitur di `lib/presentation/controllers/`, didaftarkan lewat `service_locator`. Tidak ada state baru di `HealtyAppState`; bila layar lama perlu memanggil fitur baru, ia memanggil controller.
- Layar baru atau bagian layar yang disentuh hanya menampilkan state controller.
- Bila sebuah bagian lama harus diubah (misalnya pemetaan tombol saran di `chat_repository_impl.dart`), bagian itu dipindahkan ke mapper bersih sekaligus; sisanya dibiarkan.

### 7.3 Urutan pengerjaan
1. Fase 0 analisa ulang + kerangka folder contoh data dan pembaca tes di kedua sisi.
2. Scan (poin 1 sampai 3).
3. Chat (poin 4 dan 5).
4. Simpan ke SOAP dan layar SOAP (poin 6 dan 11).
5. Wizard profil medis (poin 7).
6. Komunitas, dokter, admin (poin 8 sampai 10).
7. Panduan (poin 12) dan poin hasil Fase 0.

Setiap tahap selesai bila tes paritas kedua sisi, `flutter test`, `flutter analyze`, dan `npm run verify` hijau.

## 8. Keputusan yang saya ambil (boleh dikoreksi)

- "Cetak" di web menjadi **unduh atau bagikan PDF lewat menu berbagi Android**, karena Android tidak punya dialog cetak browser.
- Rujukan scan ke chat di Android disimpan di memori controller (bukan disk), dengan batas 15 menit dan sekali pakai seperti web.
- Teks Panduan disalin ke Android; paritasnya dijaga dengan tes yang membandingkan daftar judul bagian, bukan seluruh isi.
- Folder contoh data di akar repo (bukan di dalam `web/` atau `mobile/`) agar milik kedua sisi.
- Fungsi mapper web yang belum diekspor boleh diekspor agar bisa dites; perilaku tidak berubah.
- Tidak menaikkan versi APK atau merilis; itu langkah terpisah setelah rafa mengecek.

## 9. Diserahkan ke pembuat planning

- Nama file dan kelas persis, pembagian tugas per commit.
- Desain visual layar baru, selama mengikuti komponen Android yang ada (`frosted_glass_card`, `screening_flow_shell`, dll).
- Cara menjalankan uji di perangkat asli (kamera, telepon 119, berbagi PDF) lewat sesi di laptop rafa.
