> **Catatan audit 10 November 2026:** checklist historis di bawah belum membuktikan kesiapan produksi.
> Perbaikan audit sudah mencakup autentikasi/otorisasi pasien, penghapusan data klinis fiktif
> dari SOAP, parser lab yang menolak hasil ambigu, penguncian obat tanpa klasifikasi katalog,
> perbaikan quality gate foto dan embedding retrieval, serta penghapusan klaim Grad-CAM yang
> tidak didukung model.
> API dan aplikasi masih perlu dirilis bersama setelah migrasi Supabase; lihat
> [panduan setup autentikasi](security/PATIENT_AUTH_SETUP.md). Evaluasi klinis dan integrasi
> cloud nyata masih terbuka.

### Web Subsystem: Layar Catatan RME, SOAP & Ekspor Dokumen Medis (/app/catatan, Plan 9) — 23 November 2026

- **Domain Entities, Use Cases & Formatters (`src/domain/entities/soap.ts`, `src/domain/repositories/*`, `src/domain/usecases/*`)**:
  - `PatientProfile`: Normalisasi profil identitas pasien dengan NIK tersamar (*Masked NIK*, e.g., `3171**********01`) sesuai mandat UU PDP No. 27/2022.
  - `SoapRecord`: Entitas 4 pilar sintesis klinis Permenkes No. 24/2022 (Subjective, Objective, Assessment, Plan) dilengkapi nomor RME unik, stempel digital kriptografis SHA-256 64-hex, tautan verifikasi SatuSehat, dan penafian hukum UU Kesehatan No. 17/2023.
  - `GetSoapPreviewUseCase`: Fat usecase pengambilan pratinjau rekam medis SOAP dengan validasi integritas payload, format tanggal Indonesia, dan koordinat GPS pengguna.
  - `ExportSoapDocumentUseCase`: Fat usecase ekspor dokumen resmi berformat HTML terstandarisasi kop rumah sakit/faskes dengan validasi tipe konten (`<!doctype html`), MIME `text/html`, dan mitigasi path traversal.
  - Helper & Formatter: `formatSoapDateIndonesian`, `isSha256Valid`, `formatPainScaleLabel`, dan `formatSoapFullText` untuk formatting teks lengkap rekam medis ke clipboard.
- **Data Layer, Mappers & Network Client (`src/data/soap/*`)**:
  - `soap-mappers.ts`: Parser respons API BFF (`/api/healty/soap/preview` dan `/api/healty/soap/export`), pemetaan temuan LabScan LOINC, DermaScan ABCDE, dan WoundScan infeksi/tetanus.
  - `soap-client.ts`: Abstraksi HTTP client BFF terstandar dengan penanganan error terjemahan Bahasa Indonesia.
  - `soap-repository-impl.ts`: Implementasi `ISoapRepository` murni TypeScript.
- **Komponen Presentasi Layar SOAP RME (`src/presentation/soap/*`)**:
  - `SoapHeader`: Header klinis terstandarisasi dengan eyebrow `REKAM MEDIS ELEKTRONIK (RME)`, judul, deskripsi, glyph `⌗`, dan tombol aksi perbarui dengan animasi putar.
  - `PatientMetaBanner`: Kartu identitas pasien lengkap dengan badge NIK tersamarkan (ikon gembok), status *Pratinjau Otomatis*, nomor RME, usia, jenis kelamin, dan tanggal pembuatan terformat lokal.
  - `SoapSubjectiveCard` (S): Kartu keluhan utama, durasi keluhan, skala nyeri visual (0-10) dengan label semantik tingkat nyeri, dan ringkasan anamnesis.
  - `SoapObjectiveCard` (O): Kartu tanda vital/pemeriksaan fisik, temuan LabScan terstandardisasi LOINC, temuan skrining kulit AI (DermaScan), dan analisis luka (WoundScan).
  - `SoapAssessmentCard` (A): Kartu diagnosis primer, kesan klinis, dan badge klasifikasi pengkodean ICD-10 Kemenkes.
  - `SoapPlanCard` (P): Kartu rekomendasi rujukan faskes terdekat, tindakan pertolongan pertama/perawatan mandiri, dan panduan obat simtomatik terverifikasi BPOM.
  - `IntegritySealCard`: Kartu stempel integritas digital SHA-256 dengan tombol salin hash 1-klik, link verifikasi eksternal portal SatuSehat Kemenkes, dan klausul disclaimer hukum Permenkes 24/2022.
  - `SoapActionToolbar`: Bilah aksi cepat untuk menyalin teks utuh SOAP ke clipboard dengan umpan balik visual dan tombol ekspor dokumen resmi.
  - `SoapExportModal`: Modal dialog pratinjau dokumen kop resmi rumah sakit dengan tab toggle (Pratinjau Sandboxed iframe & Kode Sumber HTML), tombol salin kode, tombol cetak dokumen (`window.print()`), dan tombol unduh berkas HTML.
  - `SoapScreen`: Kontainer utama stateful yang mengorkestrasi pemuatan data awal, penanganan geolokasi browser, status skeleton memuat, dan banner peringatan saat terjadi kegagalan jaringan.
- **Rute Web App Router**:
  - `/app/catatan`: Terdaftar dalam `AppShell` (tab 4) dengan metadata SEO lengkap, lolos prerendering statis Next.js 16 App Router Turbopack.
- **Verifikasi**: 391/391 tes vitest lulus (86 test files, bertambah 49 tes baru), `tokens:check` sinkron, `arch:check` bersih (151 files), `lint` bersih (0 error), `typecheck` bersih (0 error), dan `next build` berhasil mem-prerender statis seluruh 25 rute aplikasi.

### Web Subsystem: Layar Chat Klinis, Wawancara RAG, Sitasi Transparan & Fitur Suara (/app/chat, Plan 6) — 22 November 2026

- **Domain Entities, Use Cases & Data Contract (`src/domain/*`, `src/data/*`)**:
  - `TriageUrgencyLevel`: Normalisasi tingkat kegawatdaruratan triase (`unknown`, `green`, `yellow`, `red`) dengan badge warna semantik dan label Bahasa Indonesia.
  - `ClinicalCitation`: Parsing metadata sitasi transparan terakreditasi (Kemenkes KMK 1186/2022, BPOM PIONAS, WHO, MedlinePlus).
  - `ConductClinicalChatUseCase`: Fat use case sanitasi input, validasi rentang skala nyeri (0-10) dan durasi keluhan (0-365 hari), serta penanganan riwayat percakapan.
  - `ChatRepositoryImpl`: Implementasi adapter data terstandar BFF (`/api/healty/triage/chat` dan `/api/healty/triage/chat/history/latest`) dengan graceful fallback offline saat jaringan terputus.
- **Layanan Suara Native Web Speech API (`src/presentation/chat/*`)**:
  - `speech-recognition.ts`: Integrasi native browser Web Speech API SpeechRecognition (webkitSpeechRecognition) dengan pembersihan regex asteris Markdown dan penanganan izin mikrofon.
  - `speech-synthesis.ts`: Text-to-Speech (TTS) natural berbahasa Indonesia (`id-ID`) dengan sanitasi teks Markdown dan tombol batalkan pembacaan.
- **Komponen Presentasi Layar Chat (`src/presentation/chat/*`)**:
  - `ClinicalScopeBanner`: Banner penafian medis keputusan klinis CDSS non-diagnosis dengan aksi tutup.
  - `RedFlagEmergencyNotice`: Banner kegawatdaruratan triase merah dengan tombol panggil darurat 119 (`tel:119`).
  - `StarterPrompts`: Kartu rekomendasi topik keluhan awal yang responsif.
  - `ClinicalParametersDialog`: Modal slider skala nyeri 0-10 visual dan durasi keluhan (hari) dengan tombol kontrol step.
  - `ChatMessageBubble`: Balon percakapan pengguna dan asisten HEALTY dengan badge triase, sitasi akreditasi, tombol salin, tombol TTS suara, dan tombol *Jadwalkan Pengingat*.
  - `ReminderSuggestionDialog`: Modal 1-tap penjadwalan pengingat minum obat berbasis dosis dan frekuensi harian.
  - `ChatComposer`: Area input textarea auto-expanding (Enter untuk kirim, Shift+Enter untuk baris baru), shortcut parameter klinis, tombol aktivasi mikrofon suara beranimasi pulsasi, dan tombol kirim.
  - `ChatScreen`: Kontainer utama stateful dengan scrolling otomatis ke bawah, modal konfirmasi konsultasi baru, penanganan status memuat, dan deteksi kapabilitas suara via `useSyncExternalStore`.
- **Rute Web App Router**:
  - `/app/chat`: Rute utama Chat AI Klinis terintegrasi dalam `AppShell`, mendukung Server-Side Rendering awal dan Client-Side interaction.
- **Verifikasi**: 234/234 tes unit & kontrak lulus (54 test files), `tokens:check` sinkron, `arch:check` bersih (101 files), `lint` bersih (0 error, 0 warning), `typecheck` bersih (0 error), dan `next build` mem-prerender statis 21/21 rute produksi secara sempurna.

### Web Subsystem: Landing Page Publik, Panduan Pengguna & Regulasi (Plan 3) — 22 November 2026

- **Komponen Presentasi Publik (`src/presentation/landing/*`)**:
  - `PublicNavbar`: Header sticky frosted glass (`FrostedGlassCard` blur-xl), indikator status sistem ("Sistem Aktif" dot hijau), link anchor navigasi (#fitur, #cara-pakai, #keamanan, #faq, /panduan), tombol CTA ganda (*Buka Aplikasi* & *Unduh APK*), serta menu mobile drawer yang aksesibel.
  - `HeroSection`: Value proposition klinis terakreditasi KMK No. HK.01.07/MENKES/1186/2022, BPOM PIONAS, dan Permenkes 24/2022. Pratinjau visual mockup simulasi kartu triase observasi kuning lengkap dengan tanda vital dan rekomendasi faskes.
  - `ProblemSolutionSection`: Matriks 3 pilar tantangan faskes primer (antrean panjang, rekam medis tercecer, keraguan stok obat) berdampingan dengan solusi cerdas HEALTY MediCore AI.
  - `BentoFeaturesSection`: Grid bento interaktif untuk 6 modul klinis (Triase Cerdas, Scanner Hub 3-in-1, Radar Faskes & Apotek BPOM, Lembar SOAP Digital Permenkes 24/2022, Pengingat Tepat Waktu, dan Darurat 119 SOS bypass login).
  - `WorkflowSection`: Panduan alur praktis 4 langkah terstruktur dari persetujuan privasi, konsultasi/pindai, analisis radar faskes, hingga ekspor SOAP dan alarm minum obat.
  - `SecurityComplianceSection`: Kepatuhan resmi UU PDP No. 27/2022, sanitasi log zero-PII, enkripsi TLS 1.3, isolasi multitenant RLS Supabase, serta jaminan penghapusan akun berjenjang 4 tahap.
  - `FaqSection`: Accordion interaktif murni TypeScript memanfaatkan elemen semantik HTML5 `<details>` dan `<summary>` tanpa library animasi eksternal (Ponytail Architecture).
  - `PublicFooter`: Hak cipta resmi Traspac Competition 2027, link regulasi, link panduan, dan tautan repositori open-source.
- **Rute Publik Next.js App Router**:
  - `/`: Halaman landing lengkap terangkai dalam kanvas `GlassBackdrop`.
  - `/panduan`: Pusat panduan dan edukasi klinis lengkap (arti kode warna triase Merah/Kuning/Hijau, panduan 6 modul, tips pengambilan foto scanner medis LabScan/DermaScan/WoundScan, dan akses darurat 119).
  - `/privasi`: Kebijakan privasi komprehensif mengacu UU No. 27 Tahun 2022 tentang Perlindungan Data Pribadi (hak subjek data, pemrosesan data spesifik kesehatan, dan mekanisme penghapusan akun berjenjang).
  - `/disclaimer-medis`: Penafian medis resmi status Clinical Decision Support System (CDSS) non-diagnosis, batasan tanggung jawab, serta protokol kegawatdaruratan 119/IGD.
  - `/sitemap.xml`: Sitemap XML dinamis mencakup 6 rute publik.
  - `/robots.txt`: Konfigurasi perayapan mesin pencari dengan blokade rute internal `/api/` dan `/app/`.
  - `layout.tsx`: Konfigurasi metadata SEO komprehensif (title template, description, keywords, Open Graph, dan Twitter Cards summary_large_image).
- **Verifikasi**: 152/152 unit tests lulus (34 test files), `tokens:check` sinkron, `arch:check` bersih (57 files), `lint` bersih (0 error, 0 warning), `typecheck` bersih (0 error), dan `next build` berhasil mem-prerender statis seluruh 14 rute aplikasi.

### Web Subsystem: UI Kit 1:1 Paritas Mobile & App Shell (Plan 2) — 22 November 2026

- **10 Komponen Inti Porting 1:1 Flutter ke Web (Ponytail Architecture)**:
  - `GlassBackdrop`: Multi-layer optical gradient (Linear `#F4F8FB` -> `#E9F2F6` -> `#E3EDF4` + 2 radial highlights `#DDF3F0` & `#EAF1FA`) dengan fallback solid high contrast.
  - `FrostedGlassCard`: Machine-precision double-bezel outer shell (padding 3px, teal 5% fill, border ganda 1px) + inner optical frosted glass (blur 8px, shadow 24px).
  - `BentoTile`: Micro-press scale (`active:scale-[0.98]`), circular icon container, eyebrow tag pill, title & subtitle Outfit, serta mode `isFeatured` (navy800).
  - `ButtonInButton`: Island CTA pill dengan lingkaran ikon bersarang 30px, status animasi loading spinner (`aria-live="polite"`), status disabled, dan focus ring aksesibel.
  - `FloatingNavDock`: Navigasi dock bawah kaca mengambang dengan 5 menu utama (Beranda, Chat, Pindai, Radar, Catatan), highlight tab aktif `bg-sky-100`, semantik `<nav aria-label="Navigasi utama">`, dan dukungan 2 baris untuk layar sempit.
  - `GlassSegmentedControl`: Tablist taktil dengan role `tablist`/`tab`, navigasi tombol panah keyboard (ArrowLeft/ArrowRight), dan opsi vertikal saat sempit.
  - `FocusOverlayComparisonSlider`: Split-image comparison slider untuk DermaScan & WoundScan dengan keyboard slider (`role="slider"`, `aria-valuenow`, Arrow/Home/End), drag touch/mouse, dan CSS clip-path murni tanpa layout shifts.
  - `ClinicalMarkdownText`: Renderer Markdown klinis buatan sendiri (Pure TypeScript regex tokenizer & React node tree builder) tanpa library eksternal, mendukung heading, bold/italic, list, badge sitasi resmi `[KMK No. HK.01.07/MENKES/1186/2022]` & `[BPOM PIONAS]`, serta kotak bahaya darurat `> [!RED_FLAG]`.
  - `EmptyState`: Status kosong/error klinis dengan penanda tingkat keparahan (neutral, info, warning, error) dan semantik `role="alert"`.
  - `TabStateBuilder`: Helper manajemen status memuat (`isLoading`), kendala jaringan/server (`error`), data kosong (`isEmpty`), dan konten siap (`children`).
  - `AdaptiveSideNav`: Sidebar navigasi desktop & tablet (layar `>=1024px`) dengan logo MediCore AI, 5 menu, shortcut SOS, profil akun, dan tombol logout.
  - `AppShell`: Container tata letak responsif gabungan (sidebar desktop vs mobile header + floating dock bawah).
- **Galeri Showcase Internal**: Tersedia rute interaktif `/internal/uikit` untuk inspeksi visual dan fungsional berdampingan.
- **Verifikasi**: 120/120 tes unit lulus (22 test files), `tokens:check` sinkron, `arch:check` bersih (44 files), `lint` bersih (0 error, 0 warning), `typecheck` bersih, dan `next build` menghasilkan 9 rute produksi optimal.

### Verifikasi lanjutan — 16 November 2026

- Endpoint `/ready` kini memisahkan kesiapan infrastruktur dari inventaris data produk. Probe Supabase melaporkan jumlah chunk RAG yang sudah disetujui, obat dengan provenance aktif, dan fasilitas resmi yang memenuhi syarat; jumlah tersebut bukan bukti cakupan wilayah atau akurasi klinis. Skema lama tanpa `product_data_probe` tetap gagal pada pemeriksaan skema sampai readiness migration diperbarui.
- Regresi backend offline lulus **286/286** dan `dart analyze lib` bersih. Pengujian backend mematikan jaringan cloud; SQL readiness probe belum diterapkan atau diuji pada Supabase live karena backend lokal belum memiliki secret/service-role key. Parser SQL PostgreSQL juga tidak tersedia di lingkungan ini.

### Validasi terbaru workspace — 12 November 2026

- Tombol telepon Radar kini menerima hanya nomor polos yang valid (3–15 digit, satu `+` opsional di awal); skema atau ekstensi dari teks OSM tidak diteruskan menjadi URI `tel:`. Aturan yang sama diterapkan pada tautan telepon backend. Tes backend lulus, analyzer Dart untuk validator/UI test bersih, regresi offline penuh lulus **255/255**.
- Klasifikasi OSM Radar kini hanya menerima fasilitas dengan `amenity` yang diketahui (hospital/clinic/pharmacy); tag hilang atau kategori lain tidak lagi otomatis berubah menjadi klinik. Puskesmas hanya diklasifikasikan di dalam entri clinic bila namanya menyatakan Puskesmas. Tes parsing filter dan regresi offline penuh lulus **254/254**.
- Radar kini membandingkan setiap entri OSM dengan fasilitas yang sudah masuk daftar gabungan, sehingga duplikat node/area OSM dengan nama dan koordinat berdekatan tidak tampil berulang. Entri resmi tetap diprioritaskan. Tes deduplikasi berantai dan regresi backend offline penuh lulus **254/254**.
- Parser respons OSM Radar kini menolak fasilitas tanpa ID OSM numerik yang valid dan mengabaikan tipe data salah pada tag opsional telepon/alamat, sehingga respons provider yang malformed tidak dapat membuat ID `osm-None` atau merusak seluruh hasil. Tes kontrak provenance OSM dan regresi offline penuh lulus **254/254**.
- Parser tabel LabScan memilih nama tes, nilai hasil, dan satuan berdasarkan judul kolom. Header/kolom ganda atau jumlah sel yang tidak cocok kini ditolak sebagai struktur ambigu, bukan diteruskan ke parser teks bebas. Regresi variasi urutan dan format tabel lulus; regresi offline penuh lulus **254/254**.
- LabScan sebelumnya menerima PNG/JPEG tetapi meneruskannya ke konverter dokumen tanpa OCR gambar; PDF hasil scan yang tidak punya lapisan teks juga gagal diekstrak. Backend kini memakai Tesseract offline untuk gambar dan fallback OCR per halaman PDF dengan batas 10 halaman, ukuran gambar render, waktu proses, dan output; image/PDF sementara dibersihkan otomatis. Docker deployment memasang Tesseract Indonesia/Inggris dan Poppler; `/ready` sekarang gagal tertutup jika executable/data bahasa OCR belum ada. README menjelaskan batas PDF. Sembilan tes ekstraktor lulus; smoke test nyata lokal membaca `Hemoglobin 14 g/dL` dari PNG dan PDF scan. Regresi backend offline penuh lulus **254/254**, `compileall` serta `git diff --check` bersih. Batas verifikasi: lingkungan lokal hanya punya data bahasa OCR Inggris, sehingga mutu `ind+eng` belum diuji di sini; Docker build tidak dapat dijalankan karena akses daemon Docker ditolak.
- Validasi konfigurasi backend Supabase kini menolak publishable key atau string sembarang yang salah dipasang sebagai secret service role. Format secret baru `sb_secret_` tetap didukung; JWT legacy diterima hanya bila payload-nya mengklaim `service_role`, lalu operasi/RPC live tetap memvalidasi key ke Supabase. Tes fail-closed ditambahkan. Regresi backend offline penuh lulus **248/248**; `compileall` dan `git diff --check` bersih.
- Runbook proyek Supabase baru kini dijaga oleh tes manifest: daftar migration wajib mencakup setiap berkas migration tepat satu kali dan mempertahankan urutan dependensi kritis (auth → RLS, fasilitas → status tri-state, hybrid search → review gate, rate limit → readiness). Tes baru lulus; regresi backend offline penuh lulus **245/245**.
- SOAP/RME mobile kini memakai request generation untuk menolak hasil pratinjau atau ekspor yang datang terlambat setelah konsultasi berganti; memuat ulang juga membersihkan hasil ekspor lama. Tombol ekspor menunjukkan status proses dan kontrak respons mewajibkan HTML valid dengan ID rekam medis yang cocok. Audit menemukan backend sebelumnya mendokumentasikan PDF padahal selalu mengembalikan HTML; schema kini hanya menerima `html`, dengan tes regresi. Backend offline penuh lulus **244/244**; analyzer Dart untuk perubahan SOAP lulus. `flutter test` belum dapat berjalan karena launcher memerlukan tulis ke cache SDK Flutter yang read-only; `git diff --check` bersih.
- SDK Flutter berhasil dijalankan dari salinan sementara yang dapat ditulis. Verifikasi mobile kini teridentifikasi lebih tepat: `pub get` tidak dapat mencapai `pub.dev` untuk dependency yang belum ada di lock/cache (`google_sign_in`), sedangkan `flutter test --no-pub` terhalang izin sandbox untuk membuka server socket loopback. Jadi hasil widget/unit Flutter belum terverifikasi; analyzer Dart subset SOAP tetap lulus.
- Regresi backend offline penuh lulus **229/229**; `python -m compileall -q backend/app backend/tests` dan `git diff --check` bersih.
- Audit runbook Supabase menemukan urutan Google Client IDs sebelumnya menaruh Android sebelum Web. Dokumentasi dikoreksi: Web ID harus dicantumkan pertama; daftar setup proyek baru mencakup semua **22/22** file migration tepat satu kali.
- Audit auth lintas endpoint menemukan pencarian obat mobile tidak mengirim bearer token meski backend mewajibkan autentikasi dan consent. Datasource kini mengirim request terautentikasi; regression test kontrak ditambahkan. Probe Dart langsung untuk auth + query lulus dan analyzer pada datasource/Radar/test bersih. `flutter test` belum berjalan karena launcher mencoba menulis ke cache Flutter SDK yang read-only.
- LabScan mobile sebelumnya hanya memperbolehkan PDF dan gambar, sedangkan backend juga memvalidasi serta mengekstrak DOCX/XLSX. Pemilih dokumen dan instruksi layar kini menerima DOCX/XLSX sesuai kemampuan backend. Validasi upload dan ekstraksi backend terarah lulus 13/13; analyzer layar scan lulus.
- Label hasil LabScan dikoreksi agar tidak menyiratkan selalu ada 17 parameter atau sitasi PIDK saat retrieval tidak tersedia: jumlah yang terdeteksi kini dinamis, dan ringkasan diberi label skrining/non-diagnosis. Analyzer layar lulus.
- Label WoundScan dikoreksi: layar tidak lagi mengatakan menghitung fase regenerasi yang memang tidak dapat dinilai dari satu foto, dan judul panduan P3K tidak mengklaim sumber Kemenkes tanpa sitasi yang tampil. Analyzer layar lulus.
- State ketiga alur scan sekarang membersihkan hasil lama saat analisis dimulai dan memakai request generation per fitur; jika pasien mengganti file atau memulai ulang scan, hasil request lama tidak dapat menimpa hasil terbaru. Tes state untuk race/error ditambahkan dan analyzer bersih. Flutter test runner belum dapat berjalan karena SDK/cache read-only.
- Chat sekarang menolak kirim selama riwayat lama masih dipulihkan; tombol kirim/suara dinonaktifkan sementara, draft teks tetap ada, dan state menerima pesan lagi setelah pemulihan selesai. Ini mencegah pesan baru hilang saat daftar chat lama mengganti tampilan. Regression test kontrak ditambahkan; analyzer UI/state/test bersih, tetapi Flutter test runner tetap terhalang SDK/cache read-only.
- Input LabScan/DermaScan/WoundScan kini dikunci hanya selama analisis masing-masing berjalan: file tidak dapat diganti, dan parameter/catatan tidak berubah diam-diam sementara request memakai nilai sebelumnya. Analyzer layar scan dan `git diff --check` lulus.
- `.env` lokal memakai URL dan publishable key proyek Supabase baru; `SUPABASE_SECRET_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` kosong. Tidak ada secret key yang disimpan dari percakapan. Kunci yang sempat dibagikan harus dirotasi sebelum backend dikonfigurasi.
- Probe read-only `https://ygmrbyoebraipdptwloi.supabase.co/auth/v1/health` tidak mencapai DNS dari lingkungan ini, sehingga status proyek, migration, RLS, dan koneksi Auth live belum diketahui.
- Google credential yang tersedia berformat JSON top-level `installed` (Desktop), bukan Android atau Web client. Jangan gunakan untuk native Android; OAuth belum siap sampai client Android (package + SHA-1) dan Web dibuat. `flutter pub get` juga belum dapat berjalan karena Flutter SDK/cache read-only, dan `google_sign_in` belum ada di `pubspec.lock`.

## Hasil Perbaikan Audit

### Persetujuan privasi tersimpan dan ditegakkan server — 11 November 2026

- Pengguna harus membaca dan menyetujui pemberitahuan berversi sebelum masuk ke shell klinis. Persetujuan data kesehatan dan pemrosesan AI dicatat sebagai event di `patient_privacy_consents`; backend menolak endpoint chatbot/triase, scan, lokasi, dan SOAP bila persetujuan aktif tidak ada atau tidak bisa diverifikasi.
- Penarikan persetujuan disimpan sebagai event baru, mengunci fitur klinis, dan membuat aplikasi keluar. Pengguna yang menolak atau menarik persetujuan tetap dapat menghapus akun/data tanpa membuka shell klinis. Event terhapus melalui FK saat akun dihapus.
- Data notice menjelaskan jenis data, Supabase, Google Gemini, lokasi Radar, batasan skrining, penghapusan, serta retensi backup yang belum ditetapkan. Teks ini masih draft produk; pengelola perlu mengatur backup/retensi dan memperoleh persetujuan reviewer/legal sebelum rilis.
- Migration `migration_patient_privacy_consents.sql` membatasi akses tabel ke backend service role; baseline dan `/ready` juga mengenali tabel ini serta privilege minimum tabel/sequence. Tes kontrak/use case/repository/guard endpoint terarah lulus 15/15; backend regression penuh setelah rangkaian perubahan lulus 224/224. Analyzer Dart untuk layar/gate bersih. Flutter widget test gagal dikompilasi karena `google_sign_in` belum tersedia dari `pub.dev` pada sandbox.

### Sanitasi log lokasi, keluhan, dan error provider — 11 November 2026

- Exception mentah dari Gemini, Supabase, OCR/RAG, dan geocoding tidak lagi dicetak ke log; log hanya mencatat kelas exception. Pencarian Radar tidak mencetak koordinat pengguna. Pesan error Gemini tidak menyertakan URL key atau detail exception.
- Tes baru mensimulasikan error dengan alamat, koordinat, API key, dan gejala palsu lalu memastikan nilainya tidak muncul di log/respons error. Tes sanitasi terarah lulus 4/4; regresi penuh sesudah rangkaian perubahan lulus 224/224.

### Readiness Supabase harus membuktikan skema live — 11 November 2026

- `/ready` sebelumnya hanya mengecek bentuk URL dan key, sehingga bisa melaporkan siap meski proyek Supabase tidak terjangkau atau migration fitur belum diterapkan.
- Readiness kini memanggil RPC `healty_readiness_check()` secara read-only menggunakan service role. Probe melaporkan status tabel pasien/katalog, pgvector, bucket medis privat, serta RPC RAG, obat, fasilitas, dan rate limit; error koneksi atau schema mengembalikan 503 tanpa membocorkan detail kredensial.
- Definisi tersedia di baseline `setup_supabase_db.sql` dan upgrade `migration_backend_readiness_probe.sql`. Runbook proyek baru dan rollout diperbarui. Tes readiness mencakup skema lengkap/parsial, provider tak tersedia, credential placeholder, serta akses RPC yang service-role-only.
- Readiness Gemini memeriksa model yang benar-benar dibutuhkan: satu model chat yang mendukung `generateContent` (termasuk fallback runtime) dan model embedding yang mendukung `embedContent`, bukan sekadar API key diterima. Pemeriksa koneksi lokal menggunakan kontrak capability yang sama. Pemeriksaan aktual masih bergantung pada akses jaringan dan kredensial valid.

### Threat model STRIDE dan gerbang rilis — 11 November 2026

- Menambahkan `docs/security/threat-model.md` berdasarkan kontrol repo saat ini. Threat model mencakup sesi pasien, isolasi data, kebocoran key, Storage, prompt injection/ketepatan klinis, DoS, lokasi, audit, consent/penghapusan data, dan keutuhan release.
- Dokumen membedakan kontrol teruji lokal dari hal yang belum dijalankan di project cloud. Risiko paling tinggi yang tersisa: rotasi secret yang terekspos, menjalankan migration/RLS di Supabase baru, OAuth Google live, data klinis bersumber/ditelaah, rate limit, dan kebijakan/penghapusan data.

### Setup proyek Supabase baru dan login Google — 11 November 2026

- Runbook `docs/NEW_SUPABASE_PROJECT_SETUP.md` membedakan database kosong dari upgrade lama, mencantumkan baseline dan urutan seluruh migration, konfigurasi Auth, credentials backend/mobile, gerbang review RAG, data BPOM/fasilitas, serta smoke test staging.
- Login native Google ditambahkan melalui lapisan identity provider mobile dan ditukar ke sesi Supabase Auth; tombol login tersedia. Web/iOS OAuth Client ID dibaca dari `--dart-define`; logout juga membersihkan sesi Google lokal tanpa menggagalkan logout Supabase. Client secret hanya berada pada konfigurasi provider Supabase. Belum bisa dipakai sampai OAuth Google diaktifkan dan package/signing/platform callback dikonfigurasi.
- `dart format` dan `git diff --check` bersih. `dart pub get` tidak bisa menuntaskan resolve karena sandbox gagal mengakses `pub.dev`; karena itu plugin, lockfile, analyzer/test, build native, dan login Google nyata belum tervalidasi. Jalankan `flutter pub get` serta uji Android/iOS di mesin dengan akses paket.
- Dukungan API key format baru Supabase (`sb_publishable_...`/`sb_secret_...`) ditambahkan melalui alias environment lama/baru. REST service requests kini tidak mengirim secret key baru sebagai Bearer JWT, termasuk seeder dan verifikasi koneksi. Kunci secret yang dibagikan pengguna harus dirotasi di Dashboard sebelum dipasang di backend; rotasi cloud belum dilakukan.
- `.env` lokal yang diabaikan Git kini menunjuk ke project Supabase baru dan memakai publishable key yang diberikan; field secret baru/lama dikosongkan sampai secret pengganti dibuat. Pemeriksaan konfigurasi memastikan URL/key publik terbaca dan tidak ada privileged key aktif.
- Kontrak Google identity dipisahkan di domain dari adapter plugin native. Probe Dart dengan provider tiruan membuktikan pertukaran token ID/access ke sesi Supabase, penyimpanan sesi, dan logout provider; analyzer untuk kontrak/repository/probe bersih. Analyzer seluruh mobile masih hanya gagal karena paket native `google_sign_in` belum dapat diambil dari pub.dev.
- Android release tidak lagi diarahkan memakai debug signing key. Build release kini membaca `android/key.properties` lokal atau environment secrets CI dan gagal dengan instruksi jelas bila keystore belum dikonfigurasi; pola lokasi keystore/key properties ditambahkan ke `.gitignore` dan instruksi dibuat di `mobile/README.md`. Gradle belum dapat memvalidasi DSL/build di sandbox karena Gradle mencoba membuka socket lokal yang dibatasi.

### Koreksi klaim lisensi korpus RAG — 11 November 2026

- Seed medis tidak lagi menyatakan dokumen sebagai `Public Domain` hanya berdasarkan identitas penerbit. Kolom lisensi sekarang menyimpan bahwa ketentuan penggunaan belum diverifikasi, dan default skema baru mengikuti status tersebut.
- Migration `scripts/migration_unverified_knowledge_licenses.sql` mengoreksi label lama yang ditulis skrip seed, tanpa mengubah isi chunk atau status persetujuan klinis. Runbook proyek baru dan rollout mencantumkan migration ini.
- Tes guard seed/migration ditambahkan; regresi backend offline lulus 181/181 dan `git diff --check` bersih. Ketentuan penggunaan setiap dokumen tetap perlu dicek terhadap sumber dan izin yang berlaku sebelum korpus didistribusikan.

### HTTPS wajib untuk permintaan mobile produksi — 11 November 2026

- `ApiClient` kini menolak URL HTTP non-lokal sebelum mengirim request, termasuk upload multipart yang membawa token sesi dan foto/dokumen medis. Redirect HTTP tidak diikuti agar header sesi tidak diteruskan ke tujuan lain. URL Supabase yang tidak aman juga tidak dipakai untuk login atau refresh sesi.
- HTTPS diterima pada semua build; HTTP hanya untuk loopback localhost dan Android emulator saat development. Untuk perangkat fisik gunakan tunnel HTTPS.
- Analisis Dart terarah untuk policy, client, repository auth, dan tes terkait bersih; formatter dan `git diff --check` bersih. Lima assertion policy serta smoke check request HTTP non-lokal dan penolakan redirect dijalankan langsung dengan Dart dan lulus. Runner Flutter berhasil dimulai memakai cache salinan di `/tmp`, tetapi sandbox melarang pembuatan loopback server socket yang dibutuhkan `flutter_tester`; test runner dan native release belum tervalidasi di sini.

### Syarat aman penghapusan akun pasien — 11 November 2026

- Threat model diperinci memakai panduan Supabase: semua objek Storage pemilik harus dihapus sebelum Auth user; bila cleanup gagal, penghapusan Auth harus dihentikan. JWT access yang sudah terbit juga dapat tetap berlaku sampai expiry.
- Klaim `auth_time` tidak dijamin tersedia dan `iat` dapat berubah saat refresh, jadi keduanya tidak boleh dipakai sendiri sebagai bukti reautentikasi baru. Desain endpoint penghapusan harus memverifikasi bukti interaksi ulang per provider sebelum aksi destruktif.
- Endpoint dan UI hapus akun/data kini tersedia dengan konfirmasi frasa, token Supabase yang baru terautentikasi secara interaktif, pembersihan objek `medical-scans` lebih dulu, dan penghapusan Auth terakhir. Penerapan dan failure/retry flow belum diuji pada Supabase staging.
- Panduan Supabase mencatat Auth tidak menghapus user bila ia masih memiliki Storage object, dan JWT akses tetap dapat berlaku sampai expiry. Unit test memverifikasi urutan, batch, jalur gagal, AMR kedaluwarsa, kepemilikan identitas, dan rekursi path.

### Alur penghapusan akun pasien — 11 November 2026

- Backend `DELETE /api/v1/auth/me` mengambil identitas hanya dari Bearer token yang diverifikasi Supabase; menerima permintaan hanya bila `amr` menyatakan autentikasi interaktif dalam 5 menit dan body berisi konfirmasi `HAPUS AKUN`.
- Adapter Supabase menelusuri semua file di bawah prefix UUID pasien pada bucket privat `medical-scans`, menghapusnya per 100 objek, lalu menghapus Auth user. Kegagalan listing/penghapusan Storage menghentikan alur sebelum Auth; FK cascade menghapus profil dan rekam medis.
- Mobile menyediakan pilihan Hapus akun, dialog ketik ulang konfirmasi, memanggil backend dengan sesi aktif, menampilkan error aman, lalu membersihkan sesi lokal setelah sukses. Implementasi dipisah melalui kontrak repository dan use case.
- Backend regresi offline lulus 193/193, termasuk test terbaru untuk FK cascade pada semua tabel pasien, urutan cleanup, dan sesi lama. Analisis Dart terarah serta smoke contract mobile bersih. Flutter widget test tidak dapat berjalan di sandbox karena loopback socket diblokir; Supabase staging, klaim AMR untuk kedua provider, serta object data aktual belum diverifikasi.

### Perlindungan permintaan lokasi Radar — 11 November 2026

- Endpoint pencarian fasilitas dengan koordinat GPS dan geocoding alamat kini meminta token Supabase tervalidasi. Mobile mengirim bearer token pada kedua permintaan tersebut; katalog obat tetap publik karena tidak mengirim data lokasi/pasien.
- Tes backend memastikan kedua endpoint menolak permintaan anonim, dan pengujian integrasi terautentikasi tetap mencapai perilaku provider yang diharapkan. Regresi offline 175/175 lulus; `dart analyze` langsung pada SDK lulus untuk datasource serta tes auth mobile. Flutter test runner belum berjalan karena launcher mencoba menulis cache SDK di `/home/rafasmart/development/flutter/bin/cache` yang read-only.

### Deduplikasi aman hasil Radar fasilitas — 11 November 2026

- Logika lama menghapus semua hasil OSM dalam jarak 100 meter dari fasilitas resmi, walaupun fasilitas berbeda; hal ini dapat menghilangkan klinik yang berdampingan dengan RS. Logika kini hanya mendeduplikasi nama yang sama setelah normalisasi sederhana dan koordinat yang berjarak kurang dari 100 meter.
- Tes memeriksa duplikat nama dekat, klinik berbeda pada koordinat dekat, dan nama sama pada lokasi jauh. Lima belas tes provenance Radar lulus; regresi penuh dan pemeriksaan diff dijalankan setelah perubahan.

### Idempotensi impor katalog obat BPOM — 11 November 2026

- Seed katalog sebelumnya memakai `merge-duplicates` tanpa kunci konflik; NIE BPOM juga belum memiliki indeks unik. Seed ulang tidak menjamin penggabungan baris yang sama.
- Skema awal dan migrasi kini menambahkan indeks unik NIE; seed menetapkan `on_conflict=bpom_registration_number` dan menerima respons PostgREST 204. Migrasi memeriksa duplikat terlebih dahulu dan berhenti tanpa menghapus baris bila perlu rekonsiliasi.
- Empat belas tes katalog lulus, termasuk uji endpoint upsert mock dan pemeriksaan guard duplikat. Dataset obat resmi belum tersedia di workspace; proses permintaan/akses resmi tetap diperlukan sebelum katalog dapat terisi data BPOM terverifikasi.

### Kelengkapan persistensi hasil WoundScan — 11 November 2026

- Sebelumnya respons analisis langsung berisi prioritas darurat, penanda penilaian tetanus, dan ringkasan model, tetapi repository/database hanya menyimpan klasifikasi luka dan langkah pertolongan. Metadata itu sekarang disimpan dan dibaca kembali pada riwayat.
- Skema awal dan [migrasi upgrade](/home/rafasmart/Projects/personal/PROJECTS/HEALTY/scripts/migration_wound_assessment_persistence.sql) menambahkan kolom nullable; data lama tetap unknown dan tidak diisi inferensi. SOAP/RME kini membawa status tersebut ke dokumen dengan label skrining yang jelas.
- Tes mencakup payload penyimpanan, parsing riwayat valid/cacat, migrasi tanpa mengubah data lama, dan hasil end-to-end use case. Regresi offline 172/172 lulus; compileall serta `git diff --check` bersih. Migrasi belum diterapkan pada Supabase deployment.

### Perluasan tanda bahaya stroke pada triase — 11 November 2026

- Aturan pre-LLM kini mengenali kelemahan/kebas mendadak pada satu sisi tubuh, gangguan penglihatan mendadak, dan kehilangan keseimbangan/kesulitan berjalan mendadak. Polanya mengikuti tanda stroke yang dijelaskan [Kemenkes](https://keslan.kemkes.go.id/view_artikel/4465/kenali-stroke-iskemik-dan-bertindak-cepat).
- Tes mencakup variasi bahasa pasien dan memastikan keluhan nonmendadak seperti lemah setelah olahraga atau gangguan penglihatan lama tidak memicu tanda bahaya hanya karena kata kuncinya.
- Tujuh tes triase terarah dan regresi backend offline 168/168 lulus; compileall dan `git diff --check` bersih. Evaluasi klinis formal terhadap sensitivitas/spesifisitas aturan belum dilakukan.

### Penguncian approval seed RAG kulit/luka — 11 November 2026

- Audit menemukan chunk seed kulit/luka dengan halaman dan klaim klinis yang belum dicocokkan ke dokumen primer, termasuk instruksi biopsi melanoma, profilaksis tetanus, dan batas waktu penjahitan. Migrasi baru menurunkan approval lama berdasarkan 10 hash konten tanpa menghapus baris.
- Seed kulit/luka kini selalu menulis metadata review `unreviewed` ketika upsert, sehingga perubahan konten tidak dapat mewarisi approval lama; upload seed juga hanya menerima service-role key. Pesan sukses tidak lagi mengklaim konten siap klinis.
- Endpoint seed kini menetapkan `on_conflict=content_hash`, jadi header merge-duplicates benar-benar bertumpu pada kunci deduplikasi yang dimaksud. Status respons 204 juga diterima untuk upsert tanpa body.
- Lima tes gate RAG dan regresi backend offline 168/168 lulus; compileall dan `git diff --check` bersih. Migrasi Supabase belum dijalankan di proyek deployment; sebelum approval, dokter harus memverifikasi teks persis terhadap sumber primer terkini.

### Kontrak respons chatbot mobile — 11 November 2026

- Parser urgency mobile kini memetakan kode `green` dengan benar dan menolak label yang tidak dikenal, alih-alih mengubahnya menjadi `unknown`. Respons darurat harus konsisten dengan kode merah dan menyertakan instruksi; flag percakapan tersimpan harus memiliki ID konsultasi. Tes kontrak ditambahkan untuk kode hijau, urgensi cacat, instruksi darurat, serta identitas sesi. `dart analyze lib test` bersih dan probe runtime Dart lulus; Flutter test runner tetap dibatasi cache SDK read-only.

### Validasi respons LabScan mobile — 11 November 2026

- Parser kini mencocokkan `is_panic` dengan status setiap hasil, serta memvalidasi total abnormal/kritis dan flag peringatan agregat. Baris yang berkontradiksi gagal tertutup agar banner gawat tidak hilang karena field yang tidak sinkron. Sitasi resmi tetap divalidasi; chapter kosong yang sah tetap ditampilkan dengan judul dan nomor halaman. Tes kontrak baru mencakup nilai tinggi biasa, nilai kritis, flag yang bertentangan, dan hitungan abnormal. `dart analyze lib test` bersih dan probe runtime Dart lulus; Flutter test runner belum dapat dimulai karena cache SDK read-only.

### Kelengkapan ringkasan SOAP — 11 November 2026

- Parser mobile SOAP kini membaca object `skin_findings` dan `wound_findings` yang benar-benar dikirim backend, lalu menampilkan ringkasan berlabel. Penanda infeksi tetap menyebut keterbatasan foto, status tetanus unknown tidak diubah menjadi negatif, dan confidence model tidak ditampilkan sebagai probabilitas klinis. `dart analyze lib test` bersih dan probe runtime Dart untuk ringkasan valid/cacat lulus; Flutter test runner belum bisa dijalankan karena launcher mencoba menulis cache Flutter di filesystem SDK yang read-only.
- Renderer dokumen tidak lagi mengisi temuan ABCDE yang hilang dengan klaim “Simetris & Border Teratur”; ditampilkan “Belum tercatat” karena SOAP tidak menyimpan kriteria visual ABCDE per komponen. Tes render baru menjaga agar hasil DermaScan tidak memperoleh temuan normal rekaan.
- SOAP kini memasukkan langkah pertolongan pertama dan peringatan yang sudah tersimpan pada hasil WoundScan terbaru ke bagian rencana/perawatan dokumen. Struktur langkah yang rusak ditolak sebagai data rekam luka tidak valid, bukan diabaikan. Dua tes memastikan instruksi dan peringatan tampil di hasil dan HTML serta payload cacat gagal tertutup.
- Sebelum membuat ringkasan SOAP, hasil scan kini harus cocok dengan pasien dan konsultasi yang diminta. Nilai LabScan non-finite/rentang rujukan cacat, status DermaScan tidak dikenal/confidence invalid, atau data utama WoundScan yang hilang membuat proses gagal eksplisit alih-alih menyisipkan nilai default seolah data asli. Tes baru memeriksa baris asing dan nilai lab NaN.
- Adapter SOAP kini memvalidasi isi profil dan konsultasi yang dibaca: tanggal lahir ISO, gender, daftar alergi/kondisi kronis, pemilik konsultasi, complaint, urgensi, boolean darurat, skala/durasi, serta format sitasi. Payload cacat menghasilkan error data eksplisit, bukan fallback yang tampak seperti profil sah. Dua tes repositori mengunci validasi profil dan konsultasi.
- Ekspor SOAP kini memvalidasi tipe nested seluruh bagian utama sebelum membangun entitas, serta mencocokkan consultation_id dan verification_url pada kolom luar dengan payload yang di-hash. Dua tes memastikan payload nested tidak valid ditolak walau hash SHA-256 dihitung ulang, dan metadata luar yang berbeda gagal validasi.

### Pemeriksaan lanjutan upload dokumen LabScan — 11 November 2026

- Upload PDF/DOCX/XLSX tetap diperiksa berdasarkan struktur container dan batas ekstraksi. Untuk laporan LabScan berformat PNG/JPEG, validasi kini juga membuka gambar dan menerapkan batas dimensi/pixel yang sama dengan DermaScan/WoundScan sebelum konverter dipanggil. Ini menutup jalur file gambar berukuran byte kecil tetapi berdimensi ekstrem.
- Verifikasi terarah: 9 tes upload lulus, termasuk PNG valid dan PNG 42,25 megapiksel yang ditolak HTTP 413. Regresi backend penuh dan pemeriksaan struktur diff masih dijalankan.
- Radar kini memberi peringatan terpisah bila query direktori resmi berhasil tetapi tidak menghasilkan fasilitas untuk pencarian. Peringatan menjelaskan hasil OSM yang mungkin tampil tetap bersumber komunitas dan tidak membuktikan kelengkapan, status IGD, atau jam buka. Empat belas tes provenance fasilitas lulus setelah perubahan.
- Katalog obat kini membedakan baris obat kedaluwarsa/tidak terverifikasi (dikeluarkan dari hasil) dari baris yang mengaku terverifikasi tetapi gagal validasi provenance/struktur. Data rusak yang tersisa tidak lagi diam-diam menghasilkan daftar kosong; pencarian/kategori/detail mengembalikan kegagalan layanan yang eksplisit. Dua belas tes katalog obat terarah lulus.

### Audit Radar fasilitas — 10 November 2026

- Radar mempertahankan status jam buka dan IGD sebagai unknown bila sumber tidak menyediakannya. Filter “hanya IGD” hanya menerima rekaman terverifikasi Kemenkes yang masih berlaku; OpenStreetMap tetap ditandai sebagai data komunitas.
- Parser respons Overpass diperbaiki untuk filter jenis fasilitas dan data malformed. Bila satu sumber gagal, Radar tetap menampilkan hasil sumber yang hidup beserta peringatan parsial; bila semua sumber gagal, pencarian mengembalikan layanan tidak tersedia.
- Katalog fasilitas lama berisi 23 entri kini dikarantina: tidak mengklaim status 24 jam/IGD atau verifikasi palsu. Katalog resmi dapat kosong sampai data dengan provenance resmi diimpor. *(Diperbarui 21 Desember 2026: katalog lama dihapus dan diganti dataset RS Online/SIRS; lihat entri terbaru di bawah.)*
- Pemeriksaan red flag triase membatasi cakupan negasi per klausa. Kalimat seperti “tidak sesak, tapi nyeri dada berat” tetap memicu jalur darurat; frasa seperti “pasien menyangkal nyeri dada” tidak lagi memicu red flag sendirian.
- DermaScan menolak keluaran Gemini dengan boolean/string yang dapat berubah menjadi nilai truthy, angka NaN/di luar batas, warna non-list, atau koordinat fokus pecahan. Prompt juga tidak lagi menyebut model sebagai dermatopatolog/dokter. Ini memperketat kontrak data, bukan validasi klinis model.
- DermaScan/WoundScan kini benar-benar mengunggah foto hasil EXIF sanitization ke bucket privat melalui adapter storage; DermaScan juga menyimpan anotasi kotak fokus. Path lama yang sebelumnya hanya string tanpa objek dikosongkan lewat migrasi, dan upload storage dibatasi pada namespace pemilik. Tes adapter, pemanggilan use case, dan rollback upload parsial lulus; akses Storage Supabase live serta penerapan migrasi masih harus diverifikasi.
- Setup baru dan migrasi Storage lama kini sama-sama memaksa bucket `medical-scans` menjadi privat, membatasi ukuran 10 MB dan MIME JPEG/PNG, serta memiliki kebijakan baca/tulis pemilik termasuk restrictive RLS agar permissive policy lama tidak dapat memperluas akses. Adapter backend juga menolak path hapus di luar format artefak scan. Tes lokal memeriksa SQL dan adapter; penerapan Supabase live belum dijalankan.
- Konverter LabScan sekarang dijalankan di worker thread, tidak mewarisi kunci/environment rahasia backend, membuang stderr parser, menghentikan proses yang timeout atau menghasilkan teks lebih dari 200.000 byte, serta memetakan dokumen invalid ke 422 dan gangguan converter ke 503. Batas teks OCR juga diterapkan di schema dan use case; file sementara diuji terhapus pada kegagalan converter.
- Audit pedoman WoundScan menghapus perintah ATS/TT otomatis dalam 24 jam dan salep antibiotik dari klasifikasi foto. Panduan luka bakar kini menyebut air sejuk mengalir, menjaga tubuh tetap hangat, balutan bersih, serta rujukan untuk luka berat; keputusan tetanus diserahkan ke tenaga kesehatan berdasarkan luka dan riwayat imunisasi. Fase dan rentang pemulihan kini null karena tidak dapat disimpulkan dari satu foto; migrasi mengosongkan semua nilai lama. Lihat [rujukan keselamatan WoundScan](woundscan-safety-sources.md).
- Radar tidak lagi mengubah jarak garis lurus menjadi waktu berkendara dengan asumsi kecepatan konstan. Field waktu tempuh sekarang null sampai hasil routing jalan tersedia; mapper mobile menerima nilai unknown.
- DermaScan tidak meminta model mengukur lesi dalam milimeter tanpa skala atau menilai perubahan dari satu foto. Skor desimal A/B dihapus; D tetap unknown tanpa skala, sedangkan E hanya menerima jawaban riwayat langsung dari pasien (ya/tidak/belum tahu) melalui UI dan upload multipart. Catatan opsional dibatasi 2.000 karakter dan digunakan sebagai konteks retrieval, bukan sebagai prediksi model. Temuan tak lengkap tidak dinilai negatif, dan risiko hasil yang belum cukup bukti menjadi `unknown`. Skema database baru dan migrasi `migration_skin_unknown_risk.sql` mendukung status ini.
- Catatan opsional WoundScan kini juga dapat diisi di UI, dibatasi 2.000 karakter, dan dipakai sebagai konteks retrieval; catatan tidak mengubah klasifikasi foto, status infeksi, atau keputusan tetanus.
- Riwayat chatbot kini dapat dipulihkan setelah login: backend mengambil konsultasi terbaru berdasarkan pemilik token, memvalidasi isi pesan, dan hanya mengembalikan sitasi HTTPS dari domain sumber yang diizinkan. Mobile menampilkan pesan yang dipulihkan atau error bila storage tidak tersedia. Pemulihan menampilkan maksimal 12 pesan terakhir dan belum menyediakan daftar/pencarian sesi lama.
- Query obat kini memfilter status verifikasi dan masa verifikasi 90 hari sebelum menerapkan batas hasil, memvalidasi tipe baris/provider secara ketat, serta menyertakan indeks partial tanggal verifikasi. Endpoint pencarian sebelumnya tidak meneruskan nomor registrasi, URL BPOM, dan tanggal verifikasi ke mobile sehingga semua hasil tepercaya akan tersaring; provenance tersebut kini dipertahankan. Tes regresi mencakup kontrak API-mobile ini.
- Regresi backend offline **134/134 lulus** setelah perubahan upload LabScan dan Storage serta fitur audit sebelumnya. Tes khusus memeriksa pembatasan output/lingkungan subprocess, mapping 422/503, penghapusan file sementara, policy Storage pemilik, dan path penghapusan yang aman. Tes Radar mencakup hasil parsial dengan peringatan, kegagalan semua sumber, penolakan koordinat/radius tidak valid, pemetaan relation OSM, dan penolakan koordinat geocoder NaN/infinity. Analisis Dart terhadap seluruh `mobile/lib` dan `mobile/test` sekarang lulus tanpa isu; perbaikan menghapus import terlambat yang membuat `main.dart` invalid. Widget tests sebelumnya gagal memulai karena sandbox menolak socket localhost. Verifikasi langsung Supabase/Kemenkes/Storage serta evaluasi akurasi model masih memerlukan lingkungan, akses, dan data klinis yang sesuai.
- Sebelum rilis, terapkan `scripts/migration_facility_status_tristate.sql` sesudah migrasi fasilitas/provenance, lalu impor data fasilitas resmi terkini dan verifikasi setiap atribut.

- Autentikasi dan pemeriksaan kepemilikan pasien diterapkan pada endpoint klinis.
- SOAP menampilkan data yang belum tersedia sebagai belum tercatat/dinilai, tanpa diagnosis,
  tanda vital, alergi, dosis, atau identitas pasien rekaan.
- Parser LabScan memilih kolom hasil, mengabaikan kode LOINC/rentang rujukan, mengonversi
  beberapa satuan ekuivalen, serta mengabaikan nilai tanpa satuan yang dapat dikenali.
- Radar hanya membuat tautan beli untuk obat bebas/bebas terbatas yang cocok dengan katalog.
  Nama tidak dikenal, kategori rusak, dan data ambigu tidak mendapat tautan.
- DermaScan menampilkan kotak perkiraan fokus model, bukan heatmap Grad-CAM. Foto dinilai
  sebelum resize dan respons Vision produksi yang tidak lengkap/di luar rentang ditolak.
- Fallback klasifikasi deterministik DermaScan/WoundScan dihapus dari runtime, termasuk mode development;
  tanpa Gemini, fitur mengembalikan layanan tidak tersedia. Stub klasifikasi hanya dipakai langsung di test.
- Korpus RAG kini punya status telaah klinis `unreviewed` secara default; RPC vektor, hybrid search,
  dan pembacaan publik dibatasi ke row `approved`. Ini mengikuti spot-check yang menemukan ringkasan
  DBD berisi detail terapi yang tidak cocok sepenuhnya dengan halaman KMK yang disitasi. Review wajib
  dilakukan per chunk oleh klinisi sebelum data aktif; lihat `docs/clinical-rag-review.md` dan terapkan
  `scripts/migration_clinical_knowledge_review_gate.sql` pada database yang sudah berjalan.
- Chatbot sekarang membedakan “rujukan belum disetujui/tersedia” dari “layanan AI gagal” pada fallback;
  kedua kondisi tidak lagi ditampilkan dengan alasan yang sama.
- SOAP tidak lagi mengarang umur 30 tahun untuk tanggal lahir tidak valid dan tidak mengklaim QR verifikasi resmi;
  dokumen menyatakan sebagai pratinjau yang belum ditandatangani atau diverifikasi daring.
- Repositori hasil lab, kulit, luka, dan SOAP tidak lagi mengembalikan ID lokal sebagai bukti penyimpanan;
  bila database menolak/gagal, endpoint mengembalikan layanan tidak tersedia.
- Chatbot tidak lagi mengeluarkan ID sesi tiruan. Respons menyebutkan apakah riwayat tersimpan, dan mobile
  tidak memakai ID pesan lokal sebagai ID konsultasi.
- Riwayat chatbot kini menolak baris database tanpa ID/sender/teks valid, sender di luar `user`/`ai`,
  metadata sitasi rusak, serta hasil query non-list. Storage yang belum dikonfigurasi tidak lagi terlihat
  sebagai riwayat kosong. Regresi backend terkini: 95 tes offline lulus; ini belum membuktikan koneksi
  Supabase/Gemini live, validitas klinis korpus, atau akurasi model.
- Parser chatbot mobile tidak lagi membuat sitasi Kemenkes, URL, atau nomor halaman rekaan ketika payload
  sitasi rusak; dua jalur repository chatbot memvalidasi sitasi dan field wajib. Model pesan chatbot lama
  juga tidak lagi menganggap urgensi hijau sebagai nilai default. Flutter test baru belum dapat berjalan
  karena Flutter SDK di luar workspace read-only dan runner sebelumnya dibatasi socket sandbox.
- Parameter nyeri/durasi chatbot tidak lagi default ke 0 dan 1 hari. Status non-darurat tetap `unknown`
  meskipun dua parameter itu diisi, karena belum ada algoritme klinis tervalidasi untuk menyatakan
  hijau/kuning dari teks, nyeri, dan durasi saja. Red flag yang dikenali tetap diproses lebih dulu.
  Untuk database lama, terapkan `scripts/migration_triage_unknown_urgency.sql` lalu
  `scripts/migration_revoke_unverified_triage_levels.sql` sebelum deploy backend; migration kedua
  mengubah label GREEN/YELLOW historis yang belum tervalidasi menjadi UNKNOWN tanpa menghapus catatan.
  Rationale dan sumber klinis ada di [batas cakupan triase](clinical-triage-scope.md).
- Upload DermaScan/WoundScan membaca maksimal 10 MB + 1 byte sebelum menolak file berlebih;
  validasi Pillow mencocokkan container dengan ekstensi, mengecek file gambar utuh, dan menolak
  resolusi yang dapat memicu penggunaan memori berlebihan. LabScan mencocokkan signature PDF,
  OOXML, atau gambar terhadap ekstensi sebelum ekstraksi. DOCX/XLSX juga dibatasi jumlah komponen
  dan ukuran isi setelah ekstraksi, serta menolak jalur arsip yang berbahaya. Ini tidak menggantikan
  uji beban/deployment.
- Chat menerima maksimal 4.000 karakter, hanya mengambil 12 giliran terbaru, membatasi tiap pesan
  riwayat hingga 1.000 karakter, dan mengirim input/rujukan tak tepercaya ke model sebagai JSON.
  Ini membatasi beban dan menguatkan pemisahan data dari instruksi; prompt injection tetap perlu
  diuji terhadap provider live dan tidak dapat dianggap terselesaikan hanya dari unit test.
- RAG DermaScan/WoundScan membentuk embedding dari temuan scan; vektor nol tidak lagi dipakai.
- Ditambahkan audit metadata rilis LOINC yang hanya menghasilkan laporan, metrik evaluasi retrieval RAG
  tanpa menghasilkan jawaban, serta adapter SATUSEHAT FHIR yang belum dipakai route dan nonaktif secara default.
- Ditambahkan inventaris repo/dataset publik beserta lisensi dan batas penggunaan; dataset tanpa lisensi jelas,
  nonkomersial, atau konsultasi kesehatan hasil ekstraksi tidak dipakai untuk knowledge base produksi.
- Verifikasi lokal saat ini: 49 tes backend lulus melalui pytest, kompilasi Python dan
  `git diff --check` lulus, serta `dart analyze lib test` bersih.
- Offline runner mengganti jaringan eksternal dan menjalankan fungsi `asyncio.to_thread`
  inline agar shutdown executor Python 3.14 tidak menahan test runner. Karena itu hasil ini
  menguji kontrak/logika use case, bukan latensi threading atau integrasi cloud.
- Supabase/Gemini langsung, build Flutter pada perangkat, evaluasi dataset representatif,
  dan telaah klinis independen belum terverifikasi.

## Perkembangan lanjutan — 10 November 2026

- Mobile menyediakan pendaftaran, login, pemulihan kata sandi melalui deep link Android/iOS, dan form ganti kata sandi. Smoke test mencakup custom scheme Android dan path yang Flutter normalisasi pada iOS. Supabase tetap perlu mengizinkan redirect `id.healty.mobile://auth/reset-password`, mengirim email melalui template/SMTP, dan lulus uji staging nyata. Rincian ada di [panduan autentikasi](security/PATIENT_AUTH_SETUP.md).
- Analyzer Dart untuk `lib` dan `test` bersih. Smoke test Dart tanpa Flutter engine membuktikan login, refresh, recovery redirect, validasi recovery token, update kata sandi, dan transport Bearer. Untuk tes widget, SDK salinan di `/tmp` melewati hambatan cache read-only, tetapi Flutter test runner gagal membuka socket lokal karena sandbox melarang bind ke `127.0.0.1`.
- Regresi backend offline dijalankan ulang: 89 tes lulus pada 10 November 2026. Koneksi read-only Supabase dan Gemini tidak dapat dijangkau dari lingkungan ini; belum ada klaim integrasi cloud live.
- Audit lanjutan menemukan parser model mobile lama yang memberi default klinis ketika respons API kehilangan field: LabScan dianggap normal, DermaScan menjadi nevus dengan confidence 90%, WoundScan diberi estimasi 7–14 hari tanpa infeksi, dan lokasi fasilitas berubah ke koordinat 0,0. Parser tersebut sekarang menolak respons wajib yang hilang/tidak valid. Tes kontrak model ditambahkan untuk mencegah default tersebut muncul lagi.
- Audit SOAP mobile menemukan bagian SOAP yang hilang dapat diam-diam menjadi section kosong. Repository sekarang menolak respons tanpa empat section, metadata identitas minimum, disclaimer, atau hash SHA-256 64 karakter; tes kontrak respons ditambahkan.
- Pembacaan ulang SOAP dari Supabase kini memeriksa konsistensi ID/pemilik/nama record/hash envelope, struktur payload, serta menghitung ulang SHA-256 sebelum record diekspor. URL verifikasi tetap boleh kosong karena belum ada endpoint verifikasi daring. Tes valid round-trip dan perubahan isi lulus.
- Katalog obat sebelumnya mengubah kegagalan Supabase menjadi daftar kosong. Repository kini melempar error layanan dan endpoint farmasi mengembalikan 503 generik saat katalog tidak tersedia; tes memastikan gangguan tidak disajikan sebagai “tidak ada obat”. Radar tetap gagal-tertutup untuk tautan beli.
- Semua pembacaan sumber SOAP (profil, konsultasi, hasil lab/kulit/luka, dan dokumen tersimpan) kini membedakan hasil kosong yang sah dari database yang mati/konfigurasinya kosong. Kegagalan diteruskan sebagai layanan tidak tersedia, bukan dipakai menyusun ringkasan klinis yang tampak lengkap; endpoint ekspor memberi 503 saat data tak dapat dimuat.
- Pembacaan riwayat Lab/Derma/Wound kini gagal-tertutup saat database tak terkonfigurasi/gagal atau row klinis tidak lengkap. Parser tidak lagi mengarang status lab normal, risiko lesi rendah, fase luka inflamasi, estimasi 3–7 hari, atau ketiadaan infeksi. Riwayat Lab dikelompokkan berdasarkan konsultasi dan waktu tersimpan; tes valid/error meliputi ketiga repository.
- Audit SQL menemukan tabel obat membuka semua baris lewat RLS `using (true)`, sehingga klien publik dapat melewati filter repository. Setup baru dan migrasi provenance kini membatasi SELECT ke produk dengan sumber BPOM + klinis resmi, verifikasi ≤90 hari, dan klasifikasi resep yang konsisten. Fungsi `SECURITY DEFINER` radar memakai search path kosong, kualifikasi schema, dan grant eksplisit; migrasi ini belum diterapkan/diverifikasi pada proyek Supabase live.
- Audit ulang data lokal menunjukkan 0/45 seed obat dan 0/23 fasilitas memiliki provenance lengkap. Filter produksi menolak data tersebut, sehingga katalog tepercaya bisa kosong sampai dataset resmi diverifikasi dan diimpor. SATUSEHAT MSI memerlukan akses mitra yang disetujui Kemenkes. *(Diperbarui 21 Desember 2026: kedua dataset sudah dibangun ulang dari sumber resmi; lihat entri terbaru di bawah.)*
- Mapper mobile katalog obat sekarang menolak klasifikasi yang tidak dikenal/bertentangan, sumber non-BPOM, dan provenance yang hilang/kedaluwarsa. Radar tidak membuat koordinat fasilitas darurat bernilai nol saat respons rusak, dan hanya menerima tipe serta koordinat yang valid.
- Katalog mobile/backend kini memperlakukan BPOM hanya sebagai bukti registrasi produk: dosis, indikasi, dan kontraindikasi dari payload katalog tidak ditampilkan sebagai bukti klinis; tautan beli juga tidak diteruskan sebelum provenance PSEF diverifikasi. URL produk BPOM harus menuju halaman produk HTTPS tanpa userinfo atau port nonstandar.
- Hasil kulit/luka sekarang memberi peringatan eksplisit bahwa itu skrining AI yang belum tervalidasi klinis; label HAM10000 dan “probabilitas” yang tidak dikirim provider tidak lagi ditampilkan sebagai hasil terukur.
- Parser mobile kulit/luka menolak respons provider yang tidak lengkap atau tidak konsisten (nilai ABCDE, confidence, fase, rentang hari, status infeksi/tetanus, langkah P3K); gambar anotasi rusak tidak ditampilkan.
- LabScan meminta pilihan acuan laki-laki/perempuan sebelum unggah. Default lama yang diam-diam memakai rentang laki-laki telah dihapus dari kontrak mobile/API/parser; permintaan tanpa pilihan ditolak. Tiga tes mencakup perbedaan rentang, input tidak dikenal, dan request API tanpa pilihan.
- Radar kini mengembalikan 503 jika provider fasilitas gagal, alih-alih mengklaim tidak ada fasilitas. Kegagalan provider geocoding untuk alamat tidak dikenal juga menghasilkan error eksplisit; kota fallback diberi label perkiraan.
- Pemeriksaan terbaru: `dart analyze lib test` bersih; smoke test Dart menerima produk BPOM dengan provenance dan menolak kelas tak dikenal/sumber non-BPOM. Uji Flutter widget tetap belum dijalankan di lingkungan ini.
- Smoke runner Dart tanpa Flutter berhasil menguji penolakan field wajib yang hilang pada model Lab, Derma/ABCDE, Wound, dan Radar. Tes Flutter penuh untuk kontrak model dan SOAP masih belum jalan karena batas socket sandbox.
- Tes unit Flutter baru untuk parser respons Lab/Derma/Wound/Radar dan kontrak SOAP masih menunggu Flutter test runner yang berfungsi di lingkungan lokal.

> Checklist fase di bawah adalah catatan historis, bukan sertifikasi kualitas klinis/produksi.
> Integrasi cloud, validasi dataset representatif, dan evaluasi model independen belum dibuktikan
> oleh regresi offline.

# 📊 MediCore AI — Task Progress & Milestone Tracker
> **Status Pelaksanaan Proyek (Tracker historis; belum diaudit ulang penuh)**
> **Standar Arsitektur:** target Clean Architecture & Ponytail Architecture ([docs/CODING_STANDARDS.md](CODING_STANDARDS.md)); kepatuhan penuh belum terbukti.
> **Target:** Traspac Competition 2027 (Solo Developer / ~68 Hari)

## Verifikasi lanjutan — 12 November 2026

- Regresi backend offline terbaru lulus **284/284**. Ini menguji kontrak lokal dengan jaringan cloud dimatikan; tidak membuktikan integrasi Supabase/Gemini live atau kelayakan klinis.
- `compileall` backend/scripts dan `git diff --check` lulus. Pemeriksaan Gemini readiness kini memakai model embedding tetap `gemini-embedding-001`, selaras dengan implementasi runtime dan filter RAG 768 dimensi; opsi env yang sebelumnya memberi kesan model dapat diganti telah dihapus.
- Analyzer Dart langsung menemukan dependency `google_sign_in` tidak ada di `pubspec.lock`/cache. `dart pub get` gagal menghubungi `pub.dev`, sehingga analyzer/tes mobile belum berhasil; jangan anggap implementasi login Google siap build sampai dependency terselesaikan dan tes mobile lulus.
- Data korpus RAG/obat/fasilitas resmi dan telaah klinis tetap belum diverifikasi atau diimpor ke proyek Supabase baru. Katalog dapat kosong karena penyaringan provenance memang menolak seed tanpa bukti; jangan menandai data itu sebagai produksi.
- Percobaan ulang `dart pub get` menggunakan cache Pub normal juga gagal mengakses `pub.dev` (socket error saat resolusi `flutter_map`), sehingga lockfile mobile tidak berubah. Pemeriksaan lokal tanpa mencetak isi secret memastikan `.env` belum memiliki Supabase secret/service-role key; koneksi Supabase authenticated dan endpoint `/ready` belum dapat diuji dari konfigurasi saat ini.
- Seeder katalog obat kini menolak dataset kosong/NIE duplikat, memvalidasi credential sebelum meminta embedding, dan mengembalikan exit code gagal bila ada batch gagal, sehingga job parsial tidak dilaporkan sukses. Tes mencakup credential, duplikasi, dan kegagalan batch.
- Seeder fasilitas kini menerima hanya provenance Kemenkes HTTPS spesifik yang diverifikasi paling lama 180 hari, koordinat/jenis/alamat valid, dan key service-role; impor parsial mengembalikan exit code gagal. Katalog bawaan 23 baris tetap ditolak karena provenance belum lengkap. Tes mencakup URL/flag/tanggal/koordinat palsu dan impor parsial.
- Seeder korpus medis kini memvalidasi semua metadata dan URL sumber resmi sebelum meminta embedding, memeriksa panjang serta nilai finite embedding, melakukan upsert dengan conflict target `content_hash`, dan melaporkan exit gagal untuk impor parsial. Semua row tetap berstatus `unreviewed` oleh default database; pipeline tidak menyetujui konten klinis otomatis. Tes kontrak manifest, idempotensi, dan kegagalan parsial ditambahkan.
- Gate sumber RAG yang sama diterapkan pada korpus tambahan dan pedoman lab. Audit mendapati sejumlah dataset tambahan hanya menunjuk ke homepage Kemenkes/PIONAS, jadi seeder sekarang menolaknya sebelum API dipanggil sampai URL dokumen spesifik dipulihkan; URL tersebut sengaja tidak ditebak. Setiap upsert RAG juga menulis eksplisit `clinical_review_status='unreviewed'` agar metadata yang berubah tidak mempertahankan persetujuan lama.
- Provenance korpus tambahan (`seed_extended_medical_knowledge.json`, 16 chunk) dan multi-sumber (`seed_multisource_medical_knowledge.json`, 17 chunk) dipulihkan; keduanya kini lolos `validate_knowledge_dataset`. Setiap chunk ditulis ulang hanya dari teks dokumen yang dibuka langsung, dan klaim yang tidak tercantum di sumber dihapus. Beberapa isi lama bertentangan dengan sumber, misalnya setirizin yang disebut aman untuk kehamilan padahal PIONAS mencantumkan kehamilan sebagai kontraindikasi, dan target tekanan darah PGK yang ditulis <130/80 padahal KMK 1634/2023 menyebut sistolik <120 mmHg. Sumber yang dipakai: PDF Kemenkes (KMK 304/2026 stroke, yang menggantikan KMK 394/2019 yang sudah dicabut; KMK 755/2019 TB; KMK 1634/2023 PGK; KMK 4801/2021 gagal jantung dari daftar produk hukum Keslan; KMK 556/2019 malaria; KMK 1928/2022 stunting; Buku Saku GHPR), Buku Bagan MTBS 2015, monografi PIONAS/IONI (situs PIONAS sedang 503, jadi isinya diverifikasi dari arsip web.archive.org dengan tanggal yang dicatat di `source_chapter`), MedlinePlus, dan lembar fakta WHO. PDF KMK 1186/2022 tidak tersedia di domain Kemenkes yang dapat dijangkau (JDIH hanya memuat amandemen KMK 1936/2022), sehingga topik FKTP terkait memakai MedlinePlus/WHO. Chunk statin, kortikosteroid, dan tiroid dipecah per obat atau per kondisi agar setiap chunk menunjuk satu halaman sumber. Seluruh row tetap `unreviewed` sampai ditinjau klinisi.
- Seeder obat kini memerlukan `is_verified is True` (bukan sekadar nilai truthy), data produk lengkap, NIE unik, sumber BPOM dan klinis yang spesifik, timestamp verifikasi dengan zona waktu dalam 90 hari terakhir, serta status izin edar belum kedaluwarsa sebelum memanggil provider. Dataset lokal masih gagal gate provenance; pemeriksaan ketat ini tidak mengesahkan klaim klinis di dalamnya.
- **21 Desember 2026 — Fase A2 dan A3 katalog obat live (web dan Flutter, seed obat dipensiunkan).** Pencarian tanpa kata kunci kini menampilkan katalog awal dari Cek BPOM (`BrowseCommonMedicinesUseCase`, 12 nama generik, hanya hasil ber-NIE), di web maupun Flutter; sebelumnya kueri kosong mengembalikan daftar kosong. Detail produk tersedia di `/app/obat/[ref]` (web) dan `MedicineDetailScreen` (Flutter) lewat `GET /pharmacy/medicines/{ref}`; ref diambil hanya dari tautan resmi `cekbpom.pom.go.id` dan divalidasi di kedua klien. `seed_manifest.json`, langkah builder di `data-sync.yml`, dan perintah CLI seed obat dihapus. Tabel `medicines` di Supabase dan berkas `scripts/seed_medicines.py` serta `data/seed_medicines.json` belum dihapus: tes fail-closed masih mengimpor modul seeder itu dan 31 baris lama tetap menjadi cadangan pencarian kata kunci. Pembersihan berkas dan tabel menunggu persetujuan pemilik.
- **21 Desember 2026 — Fase A1 katalog obat live (backend).** Permintaan pencarian Cek BPOM yang identik dan bersamaan kini berbagi satu pengambilan (coalescing). Endpoint baru `GET /api/v1/pharmacy/medicines/{ref}` (ref = `PRODUCT_ID.APPLICATION_ID`, divalidasi ketat sebelum menyentuh jaringan, dan tetap di balik consent serta rate limit `pharmacy_search` yang sudah ada tanpa migrasi DB). Detail memuat NIE, nama, dan bentuk sediaan dari halaman resmi. Klien web dan Flutter, serta penghentian seed obat (A2–A3), belum dikerjakan.
- **21 Desember 2026 — empat langkah ketahanan data.**
  - *Keputusan review RAG tercatat di repo:* `data/clinical_review_decisions.json` (33 persetujuan, terikat `content_hash`) dibaca oleh ketujuh seeder RAG lewat `scripts/clinical_review_decisions.py`. Seeder tidak lagi mereset baris ke `unreviewed`. Isi chunk yang berubah otomatis kembali `unreviewed`. Persetujuan itu masih berlabel pengulas generik dan belum tanda tangan klinisi sungguhan. 14 baris yang disetujui di DB tetapi dicabut oleh migrasi repo sengaja tidak dicatat dan belum diubah di DB; menunggu keputusan pemilik.
  - *Satu daftar seeder:* `scripts/seed_manifest.json` dipakai `./bantusehat seed` dan `docker/seed.py`. Ketujuh seeder RAG (termasuk `seed_non_cancer_skin_wound_knowledge.py --apply`), obat, fasilitas, dan skrining semua tercakup; `backend/tests/test_seed_manifest.py` gagal bila ada seeder atau berkas data seed yang tidak terdaftar.
  - *Pencarian obat live Cek BPOM:* `backend/app/infrastructure/external/cekbpom_medicine_client.py` melengkapi katalog terkurasi sehingga obat terdaftar di wilayah mana pun (mis. Sumatra) tetap ditemukan. Hasil hanya data registrasi (NIE, golongan dari huruf kedua NIE, masa berlaku, URL detail, waktu ambil); indikasi dan dosis kosong. Ada cache bersama, batas konkurensi, penahan 60 detik setelah gagal, dan kembali ke OpenFDA hanya bila BPOM tidak menemukan apa pun. Matikan dengan `MEDICINE_LIVE_BPOM_ENABLED=false`. Endpoint web Cek BPOM tidak didokumentasikan sehingga dapat berubah.
  - *Keputusan pemilik (21 Des 2026):* 10 chunk kulit/luka dan 4 chunk tifoid KMK 1186/2022 sengaja diterima. Seluruh 47 persetujuan di `data/clinical_review_decisions.json` kini berlabel "Pemilik proyek (persetujuan sementara, belum diverifikasi klinisi)" dengan catatan "BELUM diverifikasi klinisi" (menggantikan label "Verified for Competition" yang menyesatkan). Migrasi pencabut `migration_revoke_stale_typhoid_guidance.sql` dan `migration_revoke_unverified_skin_wound_guidance.sql` dihapus agar repo dan database sama. Migrasi `migration_revoke_superseded_multisource_guidance.sql` dipertahankan: ia menolak 15 versi lama yang isinya bertentangan dengan sumber dan hash-nya tidak ada lagi di seed mana pun.
  - *Audit `./bantusehat`:* `test backend` gagal di klon baru (tanpa `PYTHONPATH`) dan `run backend` memakai target uvicorn yang salah; keduanya diperbaiki. `test` kini sama dengan CI, `run backend` dan `up` memeriksa port bentrok, `setup` memasang ruff, `doctor` memeriksa Docker. `backend/tests/test_bantusehat_cli.py` menjaganya. ESLint web (46 error) dan ruff backend (173 temuan) masih merah sejak sebelumnya.
  - *Sinkron mingguan:* `.github/workflows/data-sync.yml` menjalankan `fetch_sirs_hospitals.py` dan `build_medicine_dataset.py`, lalu membuka PR tanpa secret. Seed ke Supabase tetap dijalankan manual setelah PR di-merge. Perlu mengaktifkan "Allow GitHub Actions to create and approve pull requests".
- **21 Desember 2026 — data Supabase disamakan dengan repo.** Ringkasan per dataset:
  - *Fasilitas:* 41 baris lama dihapus lewat `migration_facility_source_url_unique.sql`. Rinciannya: 23 baris katalog legacy yang menunjuk beranda, dan 18 baris manual dengan URL `kemkes.go.id/faskes/...` yang 404 dan berisi nomor telepon yang tidak cocok dengan sumber. Penggantinya 3.280 RS dari RS Online (SIRS) Kemenkes (`scripts/fetch_sirs_hospitals.py` → `data/seed_healthcare_facilities.json`), di-upsert per `source_url`. Katalog Python lama `healthcare_facilities_catalog.py` dihapus.
  - *Obat:* 45 baris dengan NIE karangan diganti 31 obat dari Cek BPOM + PIONAS (`scripts/build_medicine_dataset.py`). Rinciannya ada di `docs/data-provenance-and-rollout.md`.
  - *Screening dan RAG:* screening disinkronkan ulang dan kini identik untuk semua kolom 35/293/99/140 baris. Seluruh 121 chunk RAG di repo ada di DB dengan metadata identik. Sisa 15 baris RAG lama di DB berstatus `rejected` lewat `migration_revoke_superseded_multisource_guidance.sql`.
  - *Tes:* tes dataset tidak lagi bergantung pada umur `verified_at`, karena kesegaran data dijaga oleh seeder dan RPC.

---

## 📌 Ringkasan Status Keseluruhan

| Metrik | Status |
| :--- | :--- |
| **Fase Berjalan** | **Fase 01 & 02: Fondasi, Database, & Provenance Data** |
| **Status Database** | ⚠️ Konfigurasi/migrasi cloud harus diverifikasi oleh pemilik proyek |
| **Status AI Provider** | ⚠️ Koneksi dan model live belum diuji dalam audit offline ini |
| **Kepatuhan Arsitektur**| ⚠️ Target Clean Architecture; verifikasi penuh masih berlangsung |
| **Target Scope Freeze** | **17 Desember 2026** |

---

## 🗺️ Roadmap & Checklist Tugas Terperinci

---

### FASE 01: Verifikasi Riset, Kredensial & Tooling (M1, P0)
*Fokus: Memastikan fondasi hukum, lisensi, akun, dan lingkungan kerja lokal siap.*

- [x] **T1.0 — Inisialisasi Git Repo & Aturan Keamanan:**
  - *Detail:* Setup Git monorepo, konfigurasi `.gitignore` ketat (mencegah kebocoran `.env`, private key, dan model besar), branch `main`.
  - *Layer:* Project Root
- [x] **T1.1 — Pembuatan Master Coding Standards:**
  - *Detail:* Dokumentasi panduan Clean Architecture 100% no-excuse & Ponytail di [docs/CODING_STANDARDS.md](CODING_STANDARDS.md) dan [docs/superpowers/specs/](superpowers/specs/).
  - *Layer:* Cross-Layer Governance
- [x] **T1.2 — Setup Akun Supabase Cloud & Google AI Studio:**
  - *Detail:* Registrasi Supabase PostgreSQL (`qiykgqushzfmkhxjzqbb`), perolehan URL, anon key, service_role key, serta Gemini API Key.
  - *Layer:* Infrastructure / Auth
- [x] **T1.3 — Verifikasi Tooling & Environment Lokal:**
  - *Detail:* Terverifikasi Python 3.14, Node.js v26, dan Flutter SDK di PC lokal.
  - *Layer:* Tooling
- [x] **T1.4 — Skrip Uji Konektivitas Otomatis (`scripts/verify_connections.py`):**
  - *Detail:* Menguji REST API Supabase dan endpoint Gemini tanpa library pihak ketiga (Pure Python).
  - *Layer:* Infrastructure / Automation

---

### FASE 02: Database Skema, Provenance Data & RAG (M1–M2, P0)
*Fokus: Struktur data PostgreSQL pgvector, seeding katalog obat resmi berlisensi, dan ingest KMK 1186.*

- [x] **T2.1 — Implementasi Skema PostgreSQL Supabase (`scripts/setup_supabase_db.sql`):**
  - *Detail:* 8 tabel inti (`profiles`, `consultations`, `consultation_messages`, `lab_records`, `skin_records`, `wound_records`, `medicines`, `medical_knowledge`), 5 Custom Enums, dan Stored Procedure `match_medical_guidelines`.
  - *Layer:* Infrastructure / Database
- [x] **T2.2 — Indeks Kinerja Tinggi ("Secepat Kilat" <10ms):**
  - *Detail:* Indeks HNSW (`vector_cosine_ops`, `m=16`, `ef_construction=64`), GIN Trigram untuk pencarian obat/penyakit, dan Composite B-Tree di FK.
  - *Layer:* Infrastructure / Performance
- [x] **T2.3 — Keamanan Row Level Security (RLS) & UU PDP No. 27/2022:**
  - *Detail:* Isolasi data rekam medis per user, signed URL 60 detik untuk foto scan luka/kulit, dan bucket privat `medical-scans`.
  - *Layer:* Infrastructure / Security
- [x] **T2.4 — Sumber & Seeding Katalog Obat Resmi BPOM & Fornas Kemenkes:**
  - *Detail:* Menyusun dataset 45+ obat esensial primer Indonesia lengkap dengan klasifikasi resmi BPOM (Bebas, Terbatas, Keras), merk dagang terdaftar, indikasi klinis Fornas, dosis standar, dan tautan e-pharmacy resmi. Full-Text Search (FTS) & Trigger aktif.
  - *Layer:* Infrastructure / Seed Data
  - *File Selesai:* `data/seed_medicines.json` & `scripts/seed_medicines.py` & `scripts/migration_medicines_hybrid_search.sql`
- [x] **T2.5 — Ingest Korpus RAG KMK 1186, PNPK Kemenkes, BPOM PIONAS, WHO & MedlinePlus:**
  - *Detail:* 67 chunk pengetahuan klinis mendalam (Faskes Primer KMK 1186, Pedoman Spesialistik PNPK, Monografi Farmakologi Obat BPOM, Panduan WHO, dan Ensiklopedia NIH MedlinePlus) dengan sitasi bab & halaman resmi + vektor embedding 768 dimensi Gemini di Supabase pgvector.
  - *Layer:* Infrastructure / AI Knowledge
  - *File Selesai:* `data/seed_medical_knowledge.json`, `data/seed_multisource_medical_knowledge.json`, `data/seed_extended_medical_knowledge.json`, skrip seeding, dan migrasi SQL hybrid search.

---

### FASE 03: Backend FastAPI & Multi-Model Engine (M2–M5, P0)
*Fokus: Server API performa tinggi, Clean Architecture 4-Layer, Red-Flag Triage Engine, Normalisasi Lab LOINC.*

- [x] **T3.1 — Kerangka Backend Clean Architecture (`backend/`):**
  - *Detail:* Struktur 4 lapis (Domain, Application, Infrastructure, Presentation), Thin Controllers (<40 baris), Fat Use Cases, Pure standard library.
  - *Layer:* Clean Architecture Foundation
- [x] **T3.2 — Red-Flag Emergency Triage Engine (Pre-LLM):**
  - *Detail:* Deteksi kondisi gawat darurat vital (nyeri dada menjalar, sesak napas berat, perdarahan masif, kejang) secara deterministik mengarahkan langsung ke Ambulans 119 sebelum LLM.
  - *Layer:* Application / Use Case
- [x] **T3.3 — Wawancara Klinis RAG Berbasis Sitasi Transparan:**
  - *Detail:* Endpoint `POST /api/v1/triage/chat` terintegrasi dengan RPC Supabase `match_medical_guidelines` + Gemini Flash dengan sitasi transparan `[KMK 1186/2022, Bab ..., Hal. ...]`.
  - *Layer:* Application & Infrastructure
- [x] **T3.4 — Normalisasi Hasil Lab Darah & Fuzzy Matching LOINC (LabScan):**
  - *Detail:* Arsitektur Two-Tier Edge-to-Backend Hybrid. Ekstraksi dokumen (PDF/DOCX/Excel) lokal via Microsoft MarkItDown tanpa token waste, pemetaan 17 tes darah kamus LOINC Kemenkes RI, evaluasi nilai normal/low/high/panic. Diintegrasikan langsung dengan Semantic RAG 11 chunk Pedoman Interpretasi Data Klinik (PIDK) Kemenkes RI & KMK 1186, interpretasi ringkas Gemini Flash (<200 token) dengan sitasi resmi hyperlink, serta 4 berkas sampel lab uji demo di `data/sample_scans/`.
  - *Layer:* Infrastructure, Application & Presentation
- [~] **T3.5 — Skrining Lesi Kulit AI (DermaScan):**
  - *Detail:* Jalur skrining menghasilkan kelas Gemini Vision, temuan morfologi visual kualitatif, kotak perkiraan fokus model, quality gate, dan retrieval guideline dengan embedding query. Diameter dan perubahan lesi tidak disimpulkan tanpa skala/riwayat; risiko dapat `unknown`. Kotak fokus bukan Grad-CAM dan klasifikasi belum memiliki validasi klinis independen. Integrasi Gemini/Supabase nyata dan evaluasi akurasi masih perlu dilakukan.
  - *Layer:* Infrastructure, Domain, Application & Presentation
- [~] **T3.6 — Skrining Foto Luka & Panduan Pertolongan Pertama (WoundScan):**
  - *Detail:* Klasifikasi pola visual dan panduan awal sudah terhubung, tetapi akurasi model belum tervalidasi klinis. Sistem tidak mengarang fase/waktu pemulihan dari foto tunggal dan menandai pola ulkus kaki tanpa menyimpulkan diabetes. Petunjuk obat dan profilaksis tetanus tidak ditentukan dari foto; kasus terkait diarahkan untuk dinilai tenaga kesehatan. Migration `migration_wound_healing_estimates_unknown.sql` wajib diterapkan agar data lama yang belum tervalidasi ikut dikosongkan.
  - *Layer:* Infrastructure, Domain, Application & Presentation

- [x] **T3.7 — Kompilasi Dokumen Rekam Medis Standar SOAP (Permenkes No. 24/2022) & Surat Rujukan:**
  - *Detail:* Sintesis terpadu seluruh temuan multimoda (Chatbot keluhan utama, LabScan nilai LOINC, DermaScan ABCDE, WoundScan tanda infeksi/tetanus, dan Radar faskes rujukan) ke format S-O-A-P. Dilengkapi pratinjau interaktif dua tahap (Interactive Preview -> Cetak/Ekspor Dokumen), sanitasi privasi NIK (UU PDP No. 27/2022), QR Code verifikasi integritas, stempel digital hash kriptografis SHA-256, template cetak berkop faskes resmi, dan disclaimer hukum UU Kesehatan No. 17/2023. Teruji dengan 4 unit & integration tests (28/28 tests lulus).
  - *Layer:* Domain, Application, Infrastructure (Document Renderer) & Presentation (Thin Controller <40 baris)


---

### FASE 04: Mobile Client Flutter On-Device AI (M3–M7, P0)
*Fokus: Aplikasi Android, On-Device TFLite (<100ms), ML Kit OCR Offline, Glassmorphism Medis 1:1.*

- [x] **T4.1 — Setup Flutter Clean Architecture & Glassmorphic Design Token:**
  - *Detail:* Implementasi arsitektur Clean Architecture & Ponytail di `mobile/` dengan Master Design System 100% presisi sesuai `docs/design/components.html` dan `docs/design/design.jpg`: Double-Bezel nested architecture (`FrostedGlassCard` dengan outer shell + inner core `BackdropFilter(blur: 24.0)`), Island CTA Button-in-Button (`ButtonInButton`), Bento Grid micro-press (`BentoTile`), Floating Frosted Glass Bottom Dock (`FloatingNavDock`), typografi Plus Jakarta Sans, haptic tactile feedback (`HapticFeedback.lightImpact()`), dan `BouncingScrollPhysics` di seluruh layar.
  - *Layer:* Mobile Core & Presentation
- [x] **T4.2 — Integrasi Kamera Fisik & Galeri HP:**
  - *Detail:* Pemindaian manual via Kamera Fisik (`image_picker`), Galeri Foto HP biasa, dan pemilih berkas PDF/Dokumen Laboratorium (`file_picker`) tanpa tombol mock demo gallery (sesuai instruksi ketat user).
  - *Layer:* Mobile Presentation & Data
- [~] **T4.3 — Skrining lesi kulit DermaScan:**
  - *Detail:* `XaiComparisonSlider` membandingkan foto dengan kotak perkiraan fokus model. Ini bukan saliency map atau penjelasan kausal prediksi; evaluasi model tetap terbuka.
  - *Layer:* Mobile Core Widgets & Presentation
- [~] **T4.4 — Radar Faskes Terdekat & pencarian katalog obat:**
  - *Detail:* UI GPS, peta/list OSM, geocoding, filter, deep-link peta, dan pencarian obat terhubung ke backend. Jam buka/IGD tetap unknown bila tidak ada provenance. Katalog obat hanya menampilkan produk dengan registrasi BPOM dan verifikasi berumur maksimal 90 hari; dataset seed saat ini tidak memenuhi syarat sehingga pencarian dapat kosong sampai ada data yang benar-benar diverifikasi. Belum ada data live yang diverifikasi di lingkungan ini.
  - *Layer:* Mobile Data & Presentation
- [x] **T4.5 — Lembar RME S-O-A-P (Permenkes No. 24/2022) & Cetak Surat Rujukan:**
  - *Detail:* Kartu interaktif S-O-A-P, stempel integritas kriptografis SHA-256 anti-manipulasi data, serta ekspor dokumen surat rujukan medis berstandar hukum (HTML). Teruji otomatis dengan `flutter test` dan `flutter analyze` (0 error, 0 warning).
  - *Layer:* Mobile State, Presentation & Testing

---

### FASE 05: Sistem Farmasi & Radar Faskes GPS (M6–M8, P1)
*Fokus: Deep-link e-pharmacy resmi, kunci obat keras, navigasi OpenStreetMap & Google Maps.*

- [~] **T5.1 — Katalog produk obat dengan provenance:**
  - *Detail:* Validasi backend/mobile menolak entri tanpa sumber BPOM dan tanggal verifikasi terbaru. Dataset `data/seed_medicines.json` belum memiliki provenance sehingga tidak dapat diimpor; katalog bisa tidak memberi hasil. Tautan PSEF, status ketersediaan/penjual, dosis klinis, dan rekomendasi terapi belum tersedia dan tidak boleh dipresentasikan seolah-olah sudah aktif. Perlu sumber resmi yang diizinkan, proses verifikasi produk, dan pengujian katalog terisi.
  - *Layer:* Domain, Application & Infrastructure
- [~] **T5.2 — Radar Faskes Terdekat (GPS & Spatial Engine):**
  - *Detail:* Pencarian Supabase/Overpass, geocoding Nominatim, jarak garis lurus, peta, dan deep-link navigasi tersedia. Overpass merupakan data komunitas dan dapat kosong/gagal; katalog resmi Indonesia belum diimpor. Waktu berkendara tidak dihitung secara routing engine, dan IGD/jam buka hanya dapat dipastikan dari sumber resmi terkini. Karena itu Radar belum menjamin daftar lengkap, operasional, atau selalu terkini; perlu data resmi beserta verifikasi live per wilayah.
  - *Layer:* Infrastructure, Domain, Application & Presentation (Thin Controller <40 baris)


---

### FASE 06: Evaluasi, Pitching & Demo Submission (M9–M10, P0)
*Fokus: Pengujian akurasi, uji adversarial anti-halusinasi, video demo 1st place strategy.*

- [ ] **T6.1 — Laporan Evaluasi Terbuka (`docs/eval/REPORT.md`):**
  - *Detail:* Pengukuran nyata latensi, Hit@k RAG, dan akurasi OCR lab.
  - *Layer:* Evaluation
- [ ] **T6.2 — Video Pitching & Demo Skenario Juara 1 (2,5 Menit):**
  - *Detail:* Perekaman demo offline-first on-device di smartphone nyata.
  - *Layer:* Submission

---
*File ini akan diperbarui secara otomatis setiap kali sebuah task selesai dikerjakan.*
- Radar kini memakai generation ID untuk GPS, geocoding, dan pencarian fasilitas sehingga hasil lama yang selesai belakangan tidak menimpa lokasi terbaru atau mematikan indikator loading permintaan aktif. Koordinat parsial juga ditolak. Dua tes race ditambahkan; analyzer Dart untuk state dan tes lulus. `flutter test test/radar_request_race_test.dart` belum dapat dijalankan karena Flutter mencoba menulis cache SDK read-only.
- Unggahan multipart LabScan/DermaScan/WoundScan kini dibatasi di level ASGI sebelum Starlette memproses/mem-spool `UploadFile` (10 MiB file + 1 MiB overhead); batas tetap memeriksa stream tanpa `Content-Length` dan menolak header panjang yang konflik/tidak valid. Pembacaan chunk dokumen LabScan diubah menjadi async agar tidak menahan event loop. Tes middleware dan integrasi multipart FastAPI mencakup penolakan sebelum handler, body streaming, header malformed, dan path lain; regresi backend lulus **243/243**.
- RAG retrieval evaluation kini menolak URL expected yang bukan HTTPS, memakai user-info, whitespace, atau port nonstandar; URL retrieved seperti itu dihitung invalid dan tidak dapat menghasilkan hit. Loader manifest juga menolak query nonteks, URL sumber invalid, dan `case_id` duplikat, lalu menormalkan ID/query. Tes kasus negatif ditambahkan; backend offline regression lulus **237/237**. Ini memvalidasi integritas metrik retrieval, bukan akurasi klinis atau kelayakan korpus.
- Analisis penuh mobile (`dart analyze lib test`) menunjukkan tepat 5 error, semuanya berasal dari satu dependency yang belum ter-resolve: paket `google_sign_in` tidak tersedia di `.dart_tool/package_config.json`/cache sehingga type adapter Google tidak bisa dianalisis. Tidak ditemukan error analyzer lain di `lib/` maupun `test/`. `dart pub get --offline` sebelumnya memastikan paket tidak ada di cache; langkah yang dapat menyelesaikannya adalah `flutter pub get` dengan akses `pub.dev`, lalu ulangi analyzer dan test melalui Flutter SDK yang cache-nya writable.
- Seluruh delapan seeder (`seed_*.py`) kini menyembunyikan body error provider dan exception mentah agar respons API/key yang muncul dalam URL tidak tersalin ke log terminal. Petunjuk migrasi obat tetap dipertahankan lewat status HTTP. Tes static sensitive-logging seeder ditambahkan; Python compile dan backend offline regression lulus **235/235**.
- Skrip `scripts/verify_connections.py` sebelumnya menampilkan isi respons data dan pesan error provider mentah, lalu menyimpulkan semua koneksi “100% valid” dari satu query tabel. Kini skrip memanggil RPC readiness service-role dan mensyaratkan seluruh 19 kontrak skema benar, menahan output sensitif/error mentah, serta tidak mengklaim readiness sebagai bukti data atau kesiapan klinis. Empat tes verifier ditambahkan; regresi backend offline lulus **234/234**.
- Runbook proyek Supabase baru kini menjelaskan `/ready` secara akurat: endpoint memeriksa Gemini serta menjalankan probe koneksi/skema Supabase live; status ready tidak menjamin korpus medis sudah terisi atau diverifikasi. Ditambahkan tes yang memastikan seluruh file `migration_*.sql` tercantum tepat sekali di urutan setup. Regresi backend offline lulus **230/230** setelah tes inventory migrasi.
- Audit lanjutan Google Auth menemukan balapan: pemilih akun Google yang lama dapat selesai setelah login password baru dan menggantinya. Generasi sesi kini dicatat sebelum pemilih akun dibuka, dan hasil Google lama diabaikan; tes kontrak ditambahkan. Analisis repository dan tes lulus. Verifikasi tes Flutter masih terhalang cache SDK read-only, sementara `dart pub get --offline` membuktikan `google_sign_in` belum tersedia di cache/lock dependency; analyzer khusus adapter native memberi error import yang sama sampai `flutter pub get` berhasil pada lingkungan dengan akses pub.dev. Package Android aplikasi adalah `id.healty.healty_mobile`; SHA-1 debug workspace ini dicatat di runbook, tetapi signing release tetap harus didaftarkan terpisah.
- DermaScan dan WoundScan kini mempertahankan sitasi klinis dari bentuk API (`source_title`, bab, halaman, URL) melewati parser dan repository ke entitas domain. Layar menampilkan judul sumber, bab/halaman dan tautan hanya jika API benar-benar mengirim sitasi; tautan dibatasi ke HTTPS pada domain resmi yang diizinkan. Fixture parser mencakup bentuk payload backend. Analisis Dart pada seluruh file terkait lulus tanpa temuan dan `git diff --check` bersih; eksekusi Flutter test/device belum terverifikasi di lingkungan ini.
- Integrasi SOAP kini mengambil maksimal 20 pesan pasien dari konsultasi yang sama, dibatasi berdasarkan pemilik terautentikasi dan hanya memasukkan pesan `user`; riwayat tersebut mengisi keluhan kini. Durasi gejala dan skala nyeri diteruskan dari triase/chat ke rekam konsultasi lalu SOAP dengan validasi rentang. GPS SOAP harus mengirim pasangan koordinat valid. Untuk database lama, jalankan `scripts/migration_consultation_symptom_metadata.sql` sebelum deploy backend. Tes unit memeriksa batas pemilik, sumber pesan, metadata gejala, dan validasi GPS; migrasi Supabase live masih perlu Anda terapkan.
- Chat multi-turn sebelumnya membuat baris konsultasi triase baru pada setiap pesan, sementara pesan tetap terikat ke konsultasi lama. Sekarang triase lanjutan memakai ID konsultasi yang sama dan PATCH berfilter pemilik; nilai durasi/nyeri yang tidak dikirim dipertahankan dan sesi darurat tidak diturunkan oleh pesan berikutnya. Regresi backend offline 139/139 lulus, termasuk tes tidak membuat baris baru, batas pemilik, dan status darurat yang tetap tersimpan.
- Login mobile kini memulihkan sesi setelah aplikasi dibuka ulang. Access/refresh token serta masa berlaku disimpan dengan AES-GCM dan kunci Android Keystore atau iOS Keychain; Android backup dinonaktifkan agar ciphertext tidak terpisah dari kunci perangkat. Sesi kedaluwarsa diperbarui sebelum UI membuka shell, dan riwayat chat dimuat setelahnya di latar belakang. Target desktop tetap memory-only. Probe Dart memeriksa pemulihan lintas instance; analisis seluruh Dart lulus. Build native Android/iOS dan uji perangkat tetap perlu dijalankan.
- Pemulihan sesi membedakan refresh token yang ditolak dari gangguan sementara Auth/jaringan. Token yang dicabut dibersihkan, tetapi timeout/HTTP 5xx tidak menghapus refresh token; peluncuran berikutnya dapat mencoba lagi. Probe menguji kegagalan sementara lalu pemulihan provider; verifikasi terhadap Supabase staging masih terbuka.
- Upload LabScan, DermaScan, dan WoundScan kini meneruskan `consultation_id` aktif dari state ke multipart API. Backend sudah memvalidasi kepemilikan konsultasi dan menyimpan ID tersebut agar SOAP bisa mengambil hasil scan yang terhubung ke sesi yang sama. Payload diverifikasi melalui mock transport Dart; backend offline regression lulus 139/139. Flutter test runner/device flow dan database staging belum dapat diverifikasi di sandbox.
- Versi awal `/ready` memeriksa konfigurasi saja; pembaruan pada bagian “Readiness Supabase harus membuktikan skema live” menambahkan probe Supabase/schema. Konfigurasi Gemini tetap hanya diperiksa keberadaannya.
- Chatbot kini menampilkan hanya hasil retrieval yang jawabannya rujuk dengan ID `[R#]`; ID yang tidak ada di konteks dibuang dan sitasi yang dipakai dinomori ulang agar cocok dengan daftar UI. Jawaban kosong/tanpa sitasi valid beralih ke panduan triase aman tanpa mengklaim sitasi. Backend regression 145/145 lulus termasuk kasus tanpa marker dan ID sitasi tidak dikenal. Ini mengikat metadata sitasi ke rujukan terambil, tetapi tidak membuktikan secara otomatis bahwa setiap klaim bahasa alami benar-benar didukung secara semantik; evaluasi klinis/model masih diperlukan.
- LabScan kini menolak angka dengan satu pemisah dan tiga digit akhir (misalnya `1,234` atau `1.234`) karena format desimal Indonesia dan grouping internasional tak dapat dibedakan tanpa locale laporan. Kesalahan diberi HTTP 422 di jalur OCR teks maupun dokumen, bukan diklasifikasikan diam-diam sebagai hasil normal/kritis atau menjadi 500. Tes memeriksa kreatinin ambigu, trombosit dengan pemisah ribuan ambigu, dan respons API; backend regression 146/146 lulus. Untuk laporan dengan format ambigu, unggah ulang setelah memastikan angka ditulis tanpa pemisah ribuan atau formatnya jelas.
- Direktori resmi Radar sekarang gagal secara eksplisit bila RPC menghasilkan baris yang tidak lolos validasi sumber/struktur. Ini mencegah data invalid dibuang lalu ditampilkan sebagai hasil kosong yang tampak sukses; use case dapat memberi peringatan bahwa hasil yang tersisa berasal dari OSM saja. Tes baru mencakup baris resmi invalid; backend regression 147/147 lulus.
- SOAP sekarang meminta rekam LabScan, DermaScan, dan WoundScan dengan urutan `created_at.desc`, sehingga pemilihan hasil scan paling baru tidak bergantung pada urutan bawaan PostgREST yang tidak ditentukan. Tes query-order SOAP lulus; backend regression 148/148 lulus.
- LabScan tidak lagi menandai HbA1c, panel lipid, atau asam urat sebagai nilai kritis darurat berdasarkan ambang generik yang belum punya sumber kritis tertelaah di repo. Nilai masih dibandingkan dengan rentang rujukan dan dapat ditandai tinggi/rendah; field ambang kritis ditampilkan `null`. Lima tes LabScan terarah dan regression penuh selanjutnya memverifikasi perilaku ini. Ambang kritis untuk parameter lain masih membutuhkan review sumber klinis per laboratorium/populasi.
- WoundScan mobile kini mempertahankan `emergency_level` resmi (green/yellow/red) dari API sampai entity dan layar hasil. Kuning menampilkan arahan evaluasi tenaga kesehatan; merah menampilkan prioritas IGD/darurat, termasuk pola ulkus kaki yang sebelumnya dapat lolos dari heuristik burn/infeksi/tetanus di UI. Tingkat urgensi selain enum backend ditolak. Tes kontrak adapter dan validasi model ditambahkan; analisis seluruh Dart lulus. Flutter test runner belum dapat dijalankan karena Flutter mencoba menulis cache di SDK yang read-only.
- Chatbot/triase darurat sekarang tetap mengembalikan instruksi 119 bila penyimpanan sesi gagal; hasil menyatakan `session_id=null` dan tidak membuat ID palsu. Ini mencegah gangguan database menahan instruksi darurat yang deterministik. Tes kegagalan persistensi ditambahkan dan regresi backend offline lulus 164/164. Penyimpanan audit tetap tidak tersedia saat database gagal.
- Pesan error mobile kini tidak menampilkan URL backend, exception mentah, atau body internal untuk respons 5xx; error 401/403 dan masalah input tetap memberi arahan pengguna yang relevan. Pesan gagal chatbot tidak lagi menempelkan detail teknis. Tes kontrak API ditambahkan dan analisis Dart bersih; Flutter test runner masih terhalang cache SDK read-only.
- Skrining triase deterministik kini mengenali anafilaksis dan gejala pembengkakan/penutupan jalan napas dalam variasi bahasa Indonesia, sambil menguji penyangkalan eksplisit dan alergi ringan tanpa tanda bahaya agar tidak otomatis diberi kode merah. Pola tambahan mengacu ke informasi Kemenkes; tes terarah dan regresi backend offline lulus 165/165. Ini memperluas phrase screening, tetapi tetap bukan algoritme triase lengkap atau validasi klinis sensitivitas/false-negative.
- Katalog obat kini mensyaratkan `registration_expires_at` yang masih berlaku, selain sumber BPOM, sumber klinis, dan verifikasi 90 hari. Filter diterapkan di RLS Supabase, repository, API, dan mapper mobile; tanggal berakhir izin edar juga ditampilkan. Seed lama tetap ditolak karena tidak memiliki provenance. Tes katalog backend dan regresi penuh lulus 165/165; `dart analyze` bersih. Untuk katalog data nyata, pemilik aplikasi perlu meminta akses resmi dataset/API produk obat Satu Data BPOM dan menyediakan hasil yang diizinkan.
- Karena Kemenkes menerbitkan PNPK demam tifoid dewasa yang lebih baru pada 2026, migrasi tambahan mencabut persetujuan klinis lama pada chunk tifoid KMK 1186/2022 tanpa menghapus audit record. Data kembali ke status `unreviewed` sampai klinisi meninjaunya berdasarkan usia/populasi dan panduan terbaru. Tes gate/migrasi ditambahkan; deployment Supabase existing harus menjalankan migrasi ini.
- Audit cakupan endpoint menemukan seluruh endpoint pasien/lokasi kini diuji wajib login; endpoint radar sudah meminta Bearer karena membawa koordinat/alamat. Logout mobile sekarang menghapus token perangkat terlebih dahulu lalu meminta Supabase mencabut sesi server, dengan fallback aman bila jaringan/Auth gagal. Tes untuk revoke dan dokumentasi diperbarui; verifikasi masih perlu menjalankan Flutter test suite di mesin dengan cache SDK yang dapat ditulis.
- Dashboard Hugging Face sebelumnya mengembalikan status sukses hardcoded dan menyebut API selalu siap. Callback async memakai kontrak `/ready` yang sama dengan FastAPI; probe live/schema sekarang tercatat pada bagian audit readiness di atas. Daftar endpoint dibangun dari OpenAPI app aktif; kegagalan readiness menghasilkan status tidak siap tanpa membocorkan exception/kredensial. Uji callback terisolasi dengan Gradio stub, `py_compile`, dan `git diff --check` lulus; koneksi deployment sebenarnya belum di-smoke-test.
- Skrining red flag triase diperluas untuk variasi pasien “sakit dada”, “megap-megap/ngos-ngosan”, “mulut mencong”, serta “pendarahan tidak berhenti/luka berdarah terus”. Sakit kepala sangat berat yang muncul mendadak kini juga memicu jalur darurat sesuai tanda stroke Kemenkes; sakit kepala ringan/lama dan penyangkalan eksplisit tetap tidak memicu. Tujuh tes triase lulus, lalu regresi offline penuh lulus 175/175; ini tetap skrining frasa terbatas dan belum memiliki evaluasi sensitivitas/spesifisitas oleh klinisi.
- Audit kebijakan Storage menemukan migration/setup hanya membatasi INSERT dan SELECT; policy lama yang permisif dapat tetap membuka UPDATE/DELETE untuk klien pada bucket medis. Keduanya kini menambahkan restrictive deny untuk UPDATE/DELETE oleh role anon/authenticated pada bucket `medical-scans`, sedangkan backend service-role tetap bisa membersihkan upload gagal. Enam tes adapter/migrasi terarah lulus dan `git diff --check` bersih; migrasi harus diterapkan pada Supabase live sebelum rilis.
- Verifikasi dokumentasi Supabase menemukan REST logout dapat mencabut refresh token global bila scope tidak ditentukan. Mobile kini mengirim `scope=local`, sehingga logout mencabut sesi perangkat saat ini saja dan tidak memutus perangkat pasien lain; probe Dart memeriksa query scope, analyzer bersih, dan `git diff --check` lulus. JWT akses yang telah terbit tetap berlaku sampai kedaluwarsa, tetapi setiap request backend memeriksa sesi lewat endpoint Auth `/user`.
- Audit RLS menemukan `migration_patient_auth.sql` hanya menambahkan restrictive guard ke tabel hasil scan/rekam SOAP; profil, konsultasi, dan pesan anak masih bergantung pada policy permissive setup yang dapat diperluas policy lama. Migrasi baru `migration_patient_rls_hardening.sql` mengaktifkan RLS untuk semua tabel pasien dan menambah batas pemilik restrictive pada profil, konsultasi, serta pesan berdasarkan pemilik konsultasi. Setup database baru diberi policy setara; tes migrasi dan API security terarah lulus. Migrasi live tetap harus diterapkan sebelum rilis.
- Adapter Radar mobile kini memvalidasi koordinat/radius echo, hitungan fasilitas, tipe dan field wajib setiap fasilitas; baris cacat tidak lagi hilang diam-diam dari daftar. Spotlight IGD hanya diterima bila fasilitas yang sama tercantum di hasil, berstatus IGD dan 24 jam, serta punya sumber Kemenkes. Obat tanpa provenance tetap disembunyikan dengan peringatan yang tampil di layar. Probe Dart Radar lulus, analyzer seluruh `lib/test/tool` bersih, regresi backend 177/177 lulus, dan `git diff --check` bersih.
- Verifikasi ulang keadaan sekarang: regresi backend offline terbaru lulus 224/224 dan 7 tes readiness lulus. Google Sign-In belum lolos analisis mobile karena paket `google_sign_in` tercantum di `pubspec.yaml` tetapi belum ada di `pubspec.lock` maupun cache/package config lokal; SDK Flutter read-only juga mencegah `flutter pub get`/`flutter analyze` biasa di lingkungan ini. Jalankan `flutter pub get`, `dart analyze lib test tool`, dan `flutter test` dari mesin dengan Flutter SDK writable serta akses ke pub.dev sebelum menganggap login Google tervalidasi.
- `/ready` kini gagal tertutup bila RPC mengembalikan hanya sebagian kontrak schema, walaupun semua key yang kebetulan dikembalikan bernilai true. Required contract mencakup seluruh tabel, privilege consent, pgvector, bucket privat, RPC pencarian dan rate limit. Regression menguji response parsial dan lengkap.
- Pencarian obat sekarang memerlukan pasien terautentikasi dengan persetujuan privasi aktif dan batas 30 permintaan/menit serta 180/jam. Bucket `pharmacy_search` ditambahkan ke migration rate limit; migration upgrade terpisah memperluas database yang sudah menerapkan bucket lama. Kewajiban bucket ini ikut diperiksa endpoint readiness. 47 tes keamanan/readiness/rate limit/provider lulus dan regresi offline penuh 227/227 lulus; SQL migration masih perlu dijalankan di Supabase staging sebelum deploy.
- Pemberitahuan privasi versi aktif dinaikkan setelah menambahkan penjelasan bahwa kata kunci pencarian obat diproses backend/Supabase dan penghitung kuota ditautkan ke akun. Pengguna lama harus menyetujui versi terbaru sebelum fitur kesehatan aktif. Tes notice dan integrasi terkait lulus; teks tetap perlu persetujuan legal sebelum rilis.
- Verifikasi setelah pembaruan privasi/rate limit: tes keamanan, readiness, quota, notice, dan katalog 63/63 lulus; regresi backend offline penuh 228/228 lulus. `git diff --check` dan `compileall` bersih. Parser PostgreSQL/psql tidak tersedia di lingkungan ini, sehingga migration SQL tetap perlu diuji saat dijalankan pada database Supabase staging.
- Logout mobile kini tetap mencoba mencabut sesi `local` Supabase bila penghapusan token secure-storage gagal; kegagalan kedua sisi menghasilkan error yang ditampilkan pada layar login. Respons Auth 401/403/404 diperlakukan sebagai sesi server yang sudah tidak aktif. Probe sesi mencakup error storage dan jaringan; Dart analyzer terarah lulus. Full Flutter analyzer/test masih terhambat dependency Google Sign-In yang belum terunduh.
- DermaScan tidak lagi menamai anotasi kotak fokus sebagai Grad-CAM di kontrak/domain/mobile: API menambahkan `focus_overlay_base64` dan `visualization_type=approximate_focus_box`; `gradcam_base64` tersisa sebagai field deprecated untuk kompatibilitas, dan client tetap menerima backend versi lama. Widget/DTO/interface diberi nama sesuai perilaku nyata dan README klaim offline TFLite/Grad-CAM yang tidak sesuai runtime diperbaiki. Kontrak backend lulus; regresi backend penuh 229/229 lulus, analyzer Dart untuk alur DermaScan bersih, dan probe parser mobile lulus. Akurasi model tetap belum divalidasi klinis.
- Balasan chatbot kini merender subset Markdown yang dipakai model (judul, daftar, bold, italic, dan kode) agar instruksi tidak tampil dengan penanda mentah; instruksi triase merah juga ditampilkan sebagai callout tersendiri. Analisis Dart pada widget chat dan formatter baru lulus tanpa isu. Belum ada verifikasi visual Flutter karena dependency `google_sign_in` belum terunduh di workspace.
- Pemeriksaan ulang workspace: regresi backend offline lulus 255/255, `compileall` dan `git diff --check` bersih. `dart analyze lib test tool` masih melaporkan hanya lima error import/type turunan dari `google_sign_in` yang tidak ada di cache; `dart pub get` mengonfirmasi resolver gagal menjangkau `pub.dev` (socket error), sehingga lockfile/build/test mobile dan login Google belum tervalidasi.
- Status triase sekarang ikut dipulihkan bersama riwayat chat dari baris konsultasi yang dicakup oleh ID pasien terautentikasi. UI mengembalikan banner darurat dan instruksi 119 setelah restart; bila flag `is_emergency` lama tidak selaras dengan urgensi `red`, sinyal merah tetap dipertahankan. Tes backend mencakup kepemilikan, pemulihan instruksi, mismatch lama, dan kontrak API; regresi offline lulus 257/257. Analisis Dart terarah untuk repository/state/UI dan kontrak tes lulus. Flutter test runtime dan Supabase live masih perlu verifikasi di lingkungan terhubung.
- Percobaan Flutter test terarah pada SDK salinan writable awalnya terhenti saat SDK mencoba `git fetch --tags` dari `github.com`; dengan memakai versi engine yang sudah tercache, runner mencapai tahap startup tes tetapi gagal membuat socket loopback (`Operation not permitted`). Test runtime/widget tetap belum terbukti.
- Skema baru kini memakai default triase `unknown`; migration upgrade terpisah mengubah data GREEN/YELLOW lama yang tak punya bukti validasi menjadi UNKNOWN dan memperbaiki klaim assessment SOAP terkait tanpa menghapus konsultasi. Runbook proyek baru dan upgrade diperbarui. Tes manifest/migration lulus; regresi backend offline lulus 258/258, `compileall`, serta `git diff --check` bersih. Migration belum dijalankan pada Supabase live.
- Fallback lain yang masih menyatakan triase `green` saat field hilang telah dihapus dari repository pemulihan triase dan default entitas SOAP. Nilai GREEN/YELLOW lama di pemulihan diturunkan menjadi UNKNOWN, status string seperti `"false"` ditolak, dan sinyal urgensi merah tidak dapat dibatalkan oleh flag darurat yang salah. Tiga tes kontrak baru ditambahkan; regresi backend lulus 261/261 dan tes triase/migration terarah 5/5 lulus.
- Probe `/ready` dan skrip `verify_connections.py` kini memverifikasi keberadaan enum `unknown`, default kolom urgensi `unknown`, serta tidak adanya label GREEN/YELLOW lama yang belum tervalidasi. Ini mencegah backend baru melaporkan siap bila migration triase upgrade terlewat. Regresi backend tetap lulus 261/261; tes readiness 11/11, verifier 4/4, migration manifest 2/2, `compileall`, dan `git diff --check` lulus. SQL live belum diterapkan atau dieksekusi.
- API key Gemini kini dikirim melalui header `x-goog-api-key` pada chat, interpretasi lab, DermaScan, WoundScan, semua seeder embedding, dan verifier koneksi; tidak ada lagi key Gemini dalam query URL. `/ready` kini memanggil Models API untuk membuktikan kredensial diterima tanpa menjalankan generasi konten. Mengacu pada autentikasi resmi [Gemini API](https://ai.google.dev/gemini-api/docs/api-key) dan endpoint [Models API](https://ai.google.dev/api/models). Tes provider/readiness/seeder/verifier terarah lulus; regresi backend penuh lulus 266/266; `compileall`, pemindaian tidak adanya `?key=`, dan `git diff --check` bersih. Uji kredensial Gemini live belum dilakukan.


## Web (Next.js) — Plan 1 selesai: Fondasi + Core
- Proyek `web/` (Next.js 16, TS strict, Tailwind v4, Vitest) dengan penjaga arsitektur & token desain yang dibangkitkan dari mobile.
- Lapisan jaringan + BFF proxy ke Hugging Face, auth email/kata sandi (Supabase REST) dengan cookie `httpOnly`, CSRF, allow-list path.

## Web (Next.js) — Plan 2 selesai: UI Kit & App Shell Glassmorphism Medis
- Token sinkron 1:1 dari `mobile/lib/core/theme/healty_colors.dart` ke `tokens.css`.
- Komponen visual: `GlassBackdrop`, `FrostedGlassCard` (double bezel), `ButtonInButton`, `BentoTile`, `GlassSegmentedControl`, `FocusOverlayComparisonSlider`, `ClinicalMarkdownText`, `FloatingNavDock`, `AdaptiveSideNav`, dan `AppShell`.
- Halaman katalog komponen internal `/internal/uikit`.

## Web (Next.js) — Plan 3 selesai: Public Landing Page & Panduan Pasien
- Landing page `/` (Hero, Problem-Solution, Bento Features, Workflow Stepper 4 langkah, FAQ akordeon, Security & Compliance UU PDP, Public Footer).
- Panduan Pasien `/panduan` (tab interaktif 6 fitur klinis, alur triase, hotline 119 SOS, FAQ panduan).
- Rute kebijakan: `/privasi` (UU PDP No. 27/2022) & `/disclaimer-medis` (UU Kesehatan No. 17/2023).
- SEO & Metadata: `sitemap.xml`, `robots.txt`, OpenGraph/Twitter Card, JSON-LD Schema.org.

## Web (Next.js) — Plan 4 selesai: Layar Autentikasi & Persetujuan Privasi (Consent)
- Autentikasi: `/masuk`, `/daftar`, `/lupa-sandi`, `/atur-ulang-sandi` dengan validasi email/sandi, toggle visibilitas, status banner, shortcut darurat 119 SOS.
- Persetujuan Privasi: `/consent` dengan 5 pasal pemberitahuan, 3 checkbox wajib, pemusnahan akun permanen (`HAPUS AKUN`), dan penarikan persetujuan.
- Domain & Data clean architecture: `patient-consent` use cases & `auth-client` BFF integration.
- Next.js Edge Middleware route protection: guard `/app/*` via cookie `healty_rt` / `healty_at`, redirect unauthenticated ke `/masuk?redirect=...`.
- Verifikasi lengkap: 176/176 tests lulus (41 test files), build Next.js 19/19 static pages prerendered, 0 lint warnings, 0 type errors.

## Web (Next.js) — Plan 5 selesai: Home Dashboard Pasien (`/app`)
- Eyebrow badge `RUANG KESEHATAN ANDA` dengan modal status & konfigurasi upstream server (`ServerConfigDialog`).
- Header utama: `Apa yang Anda butuhkan hari ini?` & panduan awal keluhan.
- Kartu Chat Hero dengan gradien teal, ambient orb, dan CTA Button-in-Button `Buka konsultasi` (`/app/chat`).
- Kartu Bantuan Darurat SOS red-tinted (`bg-[#FFF3F1]`) dengan shortcut panggilan 119 & profil ICE (`/sos`).
- Bagian Pemeriksaan (`ExaminationCarousel`) dengan 3 kartu layanan: `Hasil lab` (`/app/pindai?tab=lab`), `Kulit` (`/app/pindai?tab=derma`), dan `Luka` (`/app/pindai?tab=luka`).
- Kartu Radar layanan kesehatan faskes & apotek BPOM terdekat (`/app/radar`).
- Kartu Jadwal Perawatan & Obat (`HomeReminderCard`) dengan kalkulasi pengingat berikutnya dan visualizer kepatuhan 7 hari (`streak.last7Days`).
- Kartu Catatan Kesehatan SOAP & resume medis (`/app/catatan`).
- Disclaimer medis resmi UU Kesehatan No. 17/2023 pada footer.
- Rute terproteksi `/app` terbungkus `AppShell` (`activeTab="home"`) dengan adaptasi responsif mobile bottom dock dan desktop side nav.
- Verifikasi lengkap: 187/187 tests lulus (47 test files), build Next.js 20/20 static pages prerendered, 0 lint warnings, 0 type errors.
- Selesai & diverifikasi 100%.

## Web (Next.js) — Plan 6 selesai: Chat Klinis, Sitasi RAG & Fitur Suara (`/app/chat`)
- Chat AI Klinis berbasis RAG KMK No. 1186/2022 dengan sitasi transparan (`formatClinicalCitation`).
- Fitur suara dwiarah (Web Speech API STT untuk input suara & SpeechSynthesis TTS untuk membacakan pesan klinis).
- Deteksi kegawatdaruratan triase merah (Red Flag Emergency) dengan dialer 119 SOS.
- Dialog penjadwalan pengingat obat 1-tap (`ReminderSuggestionDialog`).
- Sesi konsultasi tersimpan & history auto-load.
- Verifikasi lengkap: 230/230 tests lulus (53 test files), build Next.js 21/21 static pages prerendered, 0 lint warnings, 0 type errors.

## Web (Next.js) — Plan 7 selesai: Layar Scanner Hub 3-in-1 (`/app/scan` & `/app/pindai`)
- **LabScan (OCR & LOINC Kemenkes)**:
  - Input dropzone unggah dokumen (PDF, DOCX, XLSX, PNG, JPG <= 10MB) dengan semantic file picker.
  - Choice chips seleksi acuan jenis kelamin (`male`/`female`) untuk rentang rujukan klinis.
  - Ekstraksi biomarker otomatis, pemetaan kode LOINC Kemenkes, dan perbandingan terhadap batas rujukan.
  - Banner peringatan nilai kritis (Panic Values) berwarna `rose500` dengan CTA rujukan fasilitas kesehatan (`/app/radar`).
  - Kartu ringkasan skrining klinis non-diagnosis dan sitasi pedoman terakreditasi (`formatClinicalCitation`).
- **DermaScan (Grad-CAM XAI / Focus Box)**:
  - Input foto lesi kulit (JPG, PNG, WEBP <= 10MB) dengan pratinjau thumbnail instan.
  - Choice chips riwayat evolusi lesi (ABCDE - Evolving signs: `Ya, berubah`, `Tidak berubah`, `Belum tahu`).
  - Slider interaktif perbandingan citra asli vs overlay kotak fokus (`FocusOverlayComparisonSlider`) dengan validasi PNG magic bytes.
  - Banner kegawatdaruratan risiko tinggi/segera (`PERLU DINILAI SEGERA` / `DISARANKAN PENILAIAN TENAGA KESEHATAN`).
  - Penilaian checklist 5 kriteria visual ABCDE (*Asymmetry*, *Border*, *Color*, *Diameter*, *Evolving*) dan penghitung temuan visual terdeteksi.
  - Bilah distribusi probabilitas model untuk seluruh kelas lesi HAM10000 dengan visual progress bars.
- **WoundScan (Analisis Pola Luka & First Aid)**:
  - Input foto luka (JPG, PNG, WEBP <= 10MB) dengan validasi ukuran dan keterangan observasi.
  - Triase kegawatdaruratan otomatis: Banner darurat merah dengan tombol panggilan darurat 119 (`tel:119`), banner kuning dengan tombol cari faskes (`/app/radar`).
  - Banner peringatan evaluasi risiko tetanus (*Tetanus Risk*).
  - Kartu pola luka dengan badge derajat luka bakar (*Burn Degree* 1/2/3).
  - Panduan pertolongan pertama terstruktur (*Do's & Don'ts* / Anti-Mitos) memisahkan tindakan yang dianjurkan (centang hijau) dan tindakan berbahaya yang harus dihindari (silang merah).
  - Integrasi 1-tap penjadwalan pengingat perawatan luka harian (`ReminderSuggestionDialog`) dengan tipe `'wound_care'`.
- **Rute & Shell Integration**:
  - Halaman Next.js App Router `/app/scan` dan `/app/pindai` terbungkus `AppShell` (`currentPath="/app/scan"` & `currentPath="/app/pindai"`).
  - Navigasi adaptif desktop side nav dan mobile floating dock (index 2).
- **Verifikasi Lengkap**:
  - `tokens:check`: tokens.css sinkron 1:1.
  - `arch:check`: Arsitektur OK (115 berkas Clean Architecture domain -> data -> presentation terverifikasi).
  - `lint`: 0 lint errors, 0 lint warnings.
  - `typecheck`: 0 TypeScript errors (strict mode).
  - `test`: 291/291 tests lulus (63 test files, termasuk 57 tests spesifik scanner domain, contracts, mappers, usecases, dan presentational components).
  - `build`: 23/23 static pages prerendered sukses.
- Berikutnya: Plan 8 (Radar Faskes & Apotek BPOM Terdekat `/app/radar`).

## Web (Next.js) — Plan 8 selesai: Layar Radar Faskes & Apotek BPOM Terdekat (`/app/radar`)
- **Radar Faskes (Pencarian Fasilitas Kesehatan Sekitar)**:
  - Deteksi geolokasi browser otomatis (`navigator.geolocation.getCurrentPosition`) dengan koordinat awal fallback Monas Jakarta Pusat (`-6.175392, 106.827153`).
  - Banner status lokasi interaktif (`RadarLocationBanner`) dengan indikator GPS aktif / lokasi manual, tombol deteksi ulang koordinat GPS, dan formulir pencarian manual kota/alamat berbasis geocoding nominatim Kemenkes/OSM.
  - Segmented control peralihan 2 tab kerja (`Radar Faskes` & `Direktori Obat BPOM`) dengan penghitung jumlah hasil aktif.
  - Filter choice chips kategori fasilitas kesehatan (`Semua`, `Rumah Sakit`, `Puskesmas`, `Klinik`, `Apotek`) dan selektor radius pencarian bertahap (`5 km`, `10 km`, `25 km`, `50 km`).
  - Toggle cepat fasilitas siaga `Buka 24 Jam` (ikon bulan) dan `Hanya IGD` (ikon sirene).
  - Banner gawat darurat khusus (`EmergencyFacilityBanner`) bertema gradien crimson/rose alert dengan tombol panggilan darurat IGD (`tel:...`) dan navigasi rute cepat.
  - Kartu fasilitas kesehatan (`FacilityCard`) lengkap dengan badge kategori, badge IGD 24 Jam, badge jam buka, jarak dinamis (< 1 km dalam meter, >= 1 km dalam desimal km), perkiraan waktu tempuh, telepon, dan tombol petunjuk arah Google Maps / OpenStreetMap.
  - Empty state informatif dengan tombol ekspansi radius pencarian otomatis jika tidak ada fasilitas pada radius awal.
- **Direktori Obat Resmi BPOM**:
  - Kolom pencarian instan dan debounced (350ms) dengan tombol pembersih kata kunci (`✕`).
  - Filter klasifikasi golongan obat resmi Kemenkes/BPOM: `Semua Golongan`, `Obat Bebas (Hijau)`, `Bebas Terbatas (Biru)`, `Obat Keras (Merah - K)`.
  - Kartu katalog obat resmi BPOM (`MedicineCard`) menampilkan:
    - Nama generik bahan aktif dan daftar merk dagang terdaftar.
    - Badge warna resmi golongan obat (termasuk lingkaran lambang merah K untuk obat keras).
    - Badge Nomor Izin Edar resmi (`NIE: DBL...`) dan masa berlaku registrasi BPOM.
    - Indikasi klinis terdaftar, dosis acuan standar, dan kotak peringatan hati-hati/kontraindikasi.
    - Label regulasi: `Wajib Resep Dokter` (merah) atau `Bebas Tanpa Resep` (hijau), serta indikator `Tersedia Online (PSEF)` untuk apotek berizin PSEF Kemenkes.
    - Tombol tautan eksternal rujukan resmi PIONAS BPOM.
    - Integrasi 1-tap penjadwalan pengingat minum obat harian (`handleScheduleMedicineReminder`).
- **Rute & Shell Integration**:
  - Halaman Next.js App Router `/app/radar` terbungkus `AppShell` (`currentPath="/app/radar"`).
  - Navigasi adaptif desktop side nav dan mobile floating dock (index 3).
- **Verifikasi Lengkap**:
  - `tokens:check`: tokens.css sinkron 1:1.
  - `arch:check`: Arsitektur OK (133 berkas Clean Architecture domain -> data -> presentation terverifikasi).
  - `lint`: 0 lint errors, 0 lint warnings.
  - `typecheck`: 0 TypeScript errors (strict mode).
  - `test`: 342/342 tests lulus (75 test files, bertambah 51 tests untuk radar domain, usecases, mappers, contract, dan komponen UI).
  - `build`: 24/24 static pages prerendered sukses.

## Web (Next.js) — Plan 9 & 10 selesai: Layar Bantuan Darurat SOS 119 (`/sos`) dan Pengingat Obat & Perawatan Luka (`/app/pengingat`)
- **Layar Darurat 119 SOS & Profil Medis ICE (`/sos`)**:
  - Panggilan darurat 1-tap Ambulans 119 (`tel:119`) dengan animasi detak sirene crimson/rose.
  - Deteksi geolokasi GPS presisi tinggi (`navigator.geolocation.getCurrentPosition`) menampilkan koordinat lintang/bujur dan akurasi meter untuk memandu ambulans atau tim evakuasi.
  - Profil Medis ICE (*In Case of Emergency*) tersimpan persisten di browser (`healty_ice_profile_v1`): golongan darah + rhesus, riwayat alergi, kondisi medis kronis, obat rutin, dan kontak darurat utama dengan tombol panggilan langsung (`tel:...`), WhatsApp darurat otomatis, dan SMS darurat koordinat lokasi.
  - Dialog interaktif modal pengeditan profil ICE lengkap dengan form input golongan darah, alergi, dan kontak keluarga.
  - 5 Panduan Pertolongan Pertama Gawat Darurat (P3K) standar Kemenkes/AHA: Resusitasi Jantung Paru (BHD/CPR), Tersedak (*Heimlich Maneuver*), Perdarahan Masif, Syok Anafilaksis, dan Serangan Kejang.
  - Akses publik tanpa rintangan login (`publicRoutes` di middleware).

- **Layar Pengingat & Adherence Analytics (`/app/pengingat`)**:
  - Switcher 2 mode pandangan: `Jadwal Pengingat` dan `Statistik Kepatuhan`.
  - Filter kategori pilihan: `Semua`, `Obat`, `Rawat Luka`, `Pemeriksaan Lab`.
  - Kartu pengingat harian: status aktif/non-aktif, jam alarm pill, instruksi pemakaian, tombol hapus, dan tombol `Tandai Selesai / Minum` yang mencatat log kepatuhan.
  - Dialog modal pembuatan pengingat manual baru: nama obat/perawatan, kategori, multiple jam alarm harian (tag pill selector), dan catatan aturan pakai.
  - Visualizer kepatuhan 7 hari (*7-Day Streak & Adherence Analytics*) dengan dot cards dinamis (status: `taken`, `missed`, `pending`), persentase disiplin terapi, rekor hari berturut-turut (*streak days*), dan riwayat log aktivitas terbaru.

- **Harmonisasi Data & Audit Alur Fitur 100% (Flow Integrity)**:
  - **Sinkronisasi Penyimpanan**: Penyatuan kunci storage `healty_reminders_v1` dan `healty_adherence_logs_v1` di seluruh subsistem (Chat AI, ScannerHub, Radar Apotek BPOM, Beranda Dashboard, dan Layar Pengingat).
  - **URL Query Param Sync**:
    - Scanner Hub (`/app/pindai?tab=...` & `/app/scan?tab=...`): Otomatis beralih ke Tab Lab (`tab=lab`), Tab Kulit (`tab=derma` / `tab=kulit`), atau Tab Luka (`tab=wound` / `tab=luka`) sesuai kartu yang diklik di Beranda.
    - Radar Screen (`/app/radar?tab=...`): Otomatis beralih ke Tab Faskes (`tab=faskes`) atau Tab Obat BPOM (`tab=obat` / `tab=bpom`).
  - **Fallback Interaktif Penjadwalan Pengingat**:
    - WoundScan: Tombol *Atur pengingat rawat luka* langsung menyimpan ke jadwal lokal jika tidak di-inject prop custom.
    - Radar Apotek BPOM: Tombol *Pasang Pengingat* pada kartu obat resmi langsung menyimpan ke jadwal lokal dan memunculkan toast notifikasi feedback.
  - **Distribusi Berkas Unduh**: Tautan unduh APK Android di landing page hero & navbar (`/apk/healty.apk`) terhubung langsung ke berkas rilis aplikasi.

- **Verifikasi Menyeluruh Akhir**:
  - `tokens:check`: tokens.css sinkron 1:1.
  - `arch:check`: Arsitektur OK (157 berkas Clean Architecture domain -> data -> presentation terverifikasi tanpa pelanggaran batas layer).
  - `lint`: 0 lint errors, 0 lint warnings (100% clean).
  - `typecheck`: 0 TypeScript errors (strict mode).
  - `test`: 397/397 tests lulus (88 test files, termasuk seluruh unit test untuk sos, reminders, radar, scanner, chat, soap, dan home).
  - `build`: 27/27 static pages prerendered sukses (termasuk `/sos`, `/app/pengingat`, `/app/catatan`, `/app/radar`, `/app/pindai`, `/app/scan`, `/app/chat`, `/app`, `/`, dsb).


