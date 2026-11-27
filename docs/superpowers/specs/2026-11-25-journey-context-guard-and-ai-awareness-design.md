# Desain: Journey Context Guard Pop-up & Screening-Aware Clinical AI Chatbot

**Tanggal:** 2026-11-25  
**Status:** Draft untuk Review User  
**Scope:** Web (`web/src/**`) + Backend (`backend/app/**`)

---

## 1. Latar Belakang & Masalah yang Diselesaikan

Saat ini fitur **Pusat Deteksi Dini (Skrining)** dan **Chatbot AI Klinis** sudah terhubung secara parsial melalui `ClinicalJourney` (`journey-storage.ts`), namun memiliki 4 celah UX dan teknis yang membuat pasien bingung apakah konteks pemeriksaannya masih tersambung dan membuat AI mengulang pertanyaan yang sudah dijawab:

1. **Tidak ada konfirmasi konteks saat keluar dari mode Skrining**: Saat pasien sudah masuk/selesai Skrining (misal Diabetes atau DBD) lalu berpindah ke Chat AI, LabScan/DermaScan/WoundScan, atau menu lain, tidak ada pop-up yang menanyakan apakah pasien masih melanjutkan konteks perjalanan klinis tersebut atau ingin mengakhirinya dan memulai sesi baru.
2. **Konteks Skrining ke Chat AI masih manual & tidak terstruktur**: `ChatScreen` hanya menampilkan `ChatJourneyAttachBar` (butuh klik manual "Lampirkan ke Chat") atau menerima `?prefill=` teks mentah di kotak input. Jawaban detail pasien (`answers`) tidak dikirim secara terstruktur ke backend.
3. **Backend Chatbot memaksa menanyakan ulang Durasi & Nyeri**: Di `ConductClinicalChatUseCase._augment_follow_up_questions`, jika `inp.duration_days is None` atau `inp.pain_scale is None`, backend otomatis menyisipkan pertanyaan *"Sudah berapa lama keluhan ini Anda rasakan?"* dan *"Apakah ada rasa nyeri yang mengganggu saat ini?"*—meskipun pasien baru saja menjawabnya di Skrining.
4. **LLM & RAG tidak sadar konteks perjalanan klinis**: `CLINICAL_SYSTEM_PROMPT`, `GeminiClinicalService`, `GroqClinicalService`, dan query RAG (`match_guidelines`) hanya membaca `inp.message` dan `history`, tanpa blok `screening_context` terstruktur dan tanpa aturan melarang pengulangan pertanyaan yang sudah dijawab di skrining. Selain itu, `_build_suggested_actions` masih bisa menyarankan modul skrining yang sama yang baru saja diselesaikan pasien.

---

## 2. Arsitektur Solusi (3 Pilar)

### Pilar 1: Journey Context Guard Pop-up & Navigasi Lintas Halaman

#### Kapan Pop-up Muncul
1. **Navigasi keluar saat Journey Aktif (`AppShell`)**:
   - Ketika `activeJourney` berstatus `'active'` (baik **sedang dalam wawancara skrining** via draft aktif maupun **sudah selesai skrining** dan punya hasil di `activeJourney.screening`), dan pasien mengklik navigasi di `AdaptiveSideNav` / `FloatingNavDock` atau tombol aksi lintas fitur menuju:
     - `/app/chat` (Chat AI)
     - `/app/scan` / `/app/pindai` (LabScan / DermaScan / WoundScan)
     - `/app/radar` atau `/app/catatan`
   - Pengecualian: tidak muncul di rute `/sos`, `/consent`, atau jika pasien sudah menekan konfirmasi pada sesi perjalanan yang sama (atau memilih *"Jangan tanya lagi untuk perjalanan ini"*).
2. **Tombol Aksi di `ScreeningResultView` & `ScreeningInterviewView`**:
   - Jika pasien sedang berada di wawancara skrining (`ScreeningInterviewView`) lalu mencoba pindah ke fitur lain, pop-up mengingatkan bahwa wawancara belum selesai.
   - Jika pasien sudah di hasil skrining (`ScreeningResultView`) lalu klik ke Chat AI atau LabScan/DermaScan/WoundScan, pop-up memastikan: *"Anda masih dalam konteks Skrining [Nama Modul]. Lanjutkan dengan membawa hasil skrining ini, atau akhiri konteks dan mulai baru?"*

#### Opsi pada Pop-up (`JourneyContextGuardModal`)
- **Judul**: `Konteks Pemeriksaan Aktif: [Nama Modul]` (disertai badge tingkat risiko jika sudah selesai, atau status *"Wawancara Sedang Berjalan"* jika masih di tengah pertanyaan).
- **Aksi Utama — "Lanjutkan dalam Konteks Ini"**:
  - Menutup pop-up dan mengarahkan ke tujuan dengan membawa `?journey=<journeyId>` (misal `/app/chat?journey=...` atau `/app/scan?tab=lab&journey=...`).
  - Konteks tetap tersimpan di `ActiveJourneyBanner` di bagian atas setiap halaman.
- **Aksi Sekunder — "Akhiri Perjalanan & Mulai Baru"**:
  - Memanggil `clearActiveJourney()` (dan membersihkan draft jika ada), lalu melanjutkan navigasi ke rute tujuan dalam keadaan bersih (tanpa `journeyId` dan tanpa `screening_context`).
- **Aksi Tersier — "Tetap di Sini / Batal"**: Menutup pop-up tanpa pindah halaman.

---

### Pilar 2: Structured `screening_context` & Ekstraksi Fakta Otomatis

#### Kontrak Data Frontend (`web/src/domain/entities/clinical-journey.ts` & `chat-repository.ts`)
1. Perluas `ScreeningJourneyRef` agar menyimpan ringkasan jawaban pasien yang aman (tanpa PII sensitif):
   - `answeredFacts?: readonly ScreeningAnsweredFact[]` (berisi `{ questionId: string; label?: string; answerSummary: string }`)
   - `knownDurationDays?: number` (hasil ekstraksi deterministik dari jawaban durasi di modul skrining, misal `< 2 hari` → `1`, `3-6 hari` → `4`, `>= 1 minggu` → `7`, atau angka langsung)
   - `knownPainScale?: number` (jika modul menanyakan skala nyeri)
2. Buat pure domain helper `extractScreeningFactsForChat(answers, questions?)` untuk menormalisasi jawaban skrining menjadi `answeredFacts`, `knownDurationDays`, dan `knownPainScale`.
3. Perluas `SendClinicalMessageParams` dan `ChatClient.postChatMessage` dengan field opsional:
   ```ts
   screeningContext?: {
     moduleId: string;
     moduleTitle: string;
     riskLevel: string;
     score: number;
     summaryHighlight: string;
     recommendedScanTab?: JourneyScanTab;
     redFlags?: readonly string[];
     triggeredRules?: readonly string[];
     answeredFacts: readonly { questionId: string; label?: string; answerSummary: string }[];
     completedScans?: readonly { tab: JourneyScanTab; highlight: string }[];
   }
   ```
4. Pada `ChatScreen`:
   - Ketika `activeJourney` aktif (dan membawa `?journey=` atau pengguna memilih melanjutkan konteks), `ChatScreen` otomatis menyertakan `screeningContext`, `durationDays` (auto-resolved dari `knownDurationDays` jika `durationDays` lokal masih `null`), dan `painScale` (auto-resolved dari `knownPainScale` jika masih `null`) pada setiap panggilan `ConductClinicalChatUseCase.execute()`.
   - Tampilkan **Context Pill** ringkas di atas composer/area pesan: *"Terhubung dengan Skrining [Nama Modul] • Data jawaban Anda sudah dibaca AI"* dengan tombol opsi *"Lepas Konteks"* jika pasien ingin chat topik lain.
   - Jika `messages.length === 1` (sesi baru dari skrining), sediakan **starter chip kontekstual** 1-ketuk seperti *"Jelaskan hasil skrining saya & langkah aman selanjutnya"* (atau langsung auto-prefill/kirim sesuai pilihan user saat konfirmasi) sehingga tidak perlu mengetik ulang.

#### Kontrak Data Backend (`backend/app/presentation/api/v1/schemas/chat_schemas.py` & `chat_dtos.py`)
1. Tambah `ScreeningContextSchema` (pada `ChatRequest.screening_context: Optional[ScreeningContextSchema] = None`) dan `ScreeningContextDTO` pada `ClinicalChatInput`.
2. Di `ConductClinicalChatUseCase.execute`:
   - Jika `inp.duration_days is None` dan `inp.screening_context` memiliki `known_duration_days`, gunakan nilai tersebut secara otomatis.
   - Jika `inp.pain_scale is None` dan `inp.screening_context` memiliki `known_pain_scale`, gunakan nilai tersebut secara otomatis.
   - Pada `_augment_follow_up_questions`:
     - Jika `inp.screening_context` ada, **jangan paksa inject** pertanyaan `duration_days` apabila `known_duration_days` sudah ada ATAU ada fakta jawaban di `answered_facts` yang membahas durasi/lama sakit.
     - **Jangan paksa inject** pertanyaan `pain_scale` apabila `known_pain_scale` sudah ada ATAU modul skrining tidak relevan dengan nyeri akut (atau sudah dijawab di `answered_facts`).
     - Batasi pertanyaan lanjutan dari AI saat datang dari skrining maksimal **2 pertanyaan** yang benar-benar belum ada di `answered_facts` (misal: obat yang sedang diminum, riwayat alergi, status hamil/menyusui, atau gejala penyerta spesifik yang belum ditanyakan).

---

### Pilar 3: Peningkatan Kualitas Jawaban AI, RAG Query, & Suggested Actions

1. **Enriched RAG Retrieval Query**:
   - Di `ConductClinicalChatUseCase.execute`, jika `inp.screening_context` tersedia, bentuk query embedding sebagai:
     `f"{inp.screening_context.module_title}. Risiko {inp.screening_context.risk_level}. {inp.message}"`
   - Ini memastikan pencarian KMK 1186/2022 tetap menemukan panduan penyakit yang tepat meskipun pasien hanya mengetik *"terus saya harus gimana dok?"*.

2. **Prompt Engineering (`CLINICAL_SYSTEM_PROMPT` & Providers)**:
   - Tambah parameter opsional `screening_context: Optional[dict] = None` pada `BaseClinicalAIService.generate_clinical_response`, `GeminiClinicalService`, dan `GroqClinicalService`.
   - Format `KONTEKS SKRINING PASIEN (JSON fakta yang sudah dijawab pasien)` ke dalam `request_text` sebelum riwayat chat.
   - Tambahkan aturan tegas di `CLINICAL_SYSTEM_PROMPT`:
     - Jika `KONTEKS SKRINING PASIEN` tersedia:
       1. Buka jawaban dengan pengakuan singkat yang hangat atas hasil & fakta skrining pasien (misal menyebut modul, tingkat risiko, dan lama keluhan yang sudah dilaporkan) tanpa perlu mengulang seluruh daftar tanya-jawab.
       2. **DILARANG mengulang pertanyaan** tentang hal yang sudah tertera di `KONTEKS SKRINING PASIEN` (misalnya durasi keluhan, gejala yang sudah dijawab Ya/Tidak, atau skala nyeri jika sudah ada).
       3. Jika semua informasi awal sudah memadai untuk memberi panduan aman, Anda boleh memberikan panduan lengkap **tanpa** `FOLLOW_UP_JSON`, atau ajukan **maksimal 1–2 pertanyaan** lanjutan yang hanya menanyakan informasi baru yang belum ada di data skrining (misal obat yang sudah diminum, alergi obat, atau kondisi penyerta khusus).
     - Berikan struktur jawaban yang rapi: ringkasan kondisi sesuai rujukan `[R#]`, langkah aman di rumah, tanda bahaya yang harus diwaspadai, dan kapan harus ke faskes.

3. **Contextual `_build_suggested_actions`**:
   - Jika `inp.screening_context` aktif:
     - **Jangan** tampilkan tombol navigasi ke modul skrining yang sama (`module_id` yang sudah diselesaikan).
     - Jika `recommended_scan_tab` tersedia (`lab`, `derma`, `wound`), tampilkan tombol aksi utama ke `/app/scan?tab=...` dengan label spesifik (misal *"Lanjut ke LabScan"*).
     - Tetap sediakan *"Dalami Gejala Lagi"*, *"Buat Ringkasan Dokter (SOAP)"* (`/app/catatan`), dan *"Cari Apotek / RS Terdekat"* (`/app/radar`).

---

## 3. Batasan & Keamanan (Safety & Clean Architecture)

- **Privacy (UU PDP)**: `screening_context` hanya membawa ID modul, skor/risiko, dan ringkasan fakta klinis terstruktur; tidak mengirim NIK, nama lengkap, atau PII ke LLM.
- **Clean Architecture (Ponytail)**:
  - Ekstraksi fakta skrining & logika filter pertanyaan berada di Domain/Application layer (`clinical-journey.ts`, `conduct_clinical_chat.py`), bukan di komponen UI atau router.
  - Router FastAPI tetap tipis (hanya validasi `ChatRequest` dan delegasi ke `ConductClinicalChatUseCase`).
  - Mematuhi `check-architecture.mjs` (tidak ada `localStorage` atau `fetch` langsung di `presentation/`).
- **Backward Compatibility**: Jika pasien langsung membuka `/app/chat` tanpa dari Skrining (`screening_context = None`), perilaku chatbot tetap bekerja normal (boleh menanyakan durasi & nyeri seperti biasa).

---

## 4. Rencana Pengujian (TDD)

1. **Backend (`pytest`)**:
   - Unit test `ConductClinicalChatUseCase`:
     - Dengan `screening_context` yang memuat durasi (`known_duration_days=1`) → `follow_up_questions` **tidak** memunculkan pertanyaan durasi ulang.
     - Tanpa `screening_context` & `duration_days=None` → tetap memunculkan pertanyaan durasi.
     - `_build_suggested_actions` dengan `screening_context` (misal `dengue` + `recommended_scan_tab="lab"`) → tidak menyarankan `screening_dengue`, melainkan menyarankan `/app/scan?tab=lab`.
     - RAG query menyertakan `module_title` ketika `screening_context` hadir.
   - Schema validation test untuk `ChatRequest` dengan `screening_context`.
2. **Web (`vitest`)**:
   - Unit test `extractScreeningFactsForChat` & `ScreeningJourneyRef` mapping.
   - Component test `JourneyContextGuardModal` & integrasi navigasi keluar saat journey aktif (`Lanjutkan` vs `Akhiri & Mulai Baru`).
   - Integration test `ChatScreen` otomatis mengirim `screeningContext` dan `durationDays` dari `activeJourney` tanpa perlu klik manual tombol lampirkan.
   - Menjalankan `npm run verify` (`tokens:check && arch:check && lint && typecheck && vitest run`) dan `pytest`.
