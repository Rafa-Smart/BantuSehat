# Desain: Pertanyaan Balik Pilihan Ganda & Tombol Aksi Kontekstual di Chatbot Klinis

**Tanggal:** 2026-11-25  
**Status:** Disetujui untuk implementasi

## 1. Masalah
Saat pengguna mengetik keluhan awal di chatbot (misalnya *"mual-mual, muntah, mulut terasa pahit"*), [`ConductClinicalChatUseCase`](backend/app/application/use_cases/conduct_clinical_chat.py) menempelkan blok teks panjang **"Penilaian urgensi belum lengkap..."** di awal balasan AI jika `pain_scale` atau `duration_days` masih `None`. Ini membuat pengguna bingung apa yang harus dilakukan selanjutnya, terutama untuk keluhan tanpa nyeri (`pain_scale = 0`) atau baru berlangsung hari ini (`duration_days = 0`).

## 2. Solusi
Menggunakan pendekatan **Structured `suggested_actions` + Pertanyaan Balik Terpandu**:

1. **Kontrak Data (`ChatSuggestedAction`):**
   - Backend [`ClinicalChatOutput`](backend/app/application/dtos/chat_dtos.py) dan schema FastAPI di [`triage_router.py`](backend/app/presentation/api/v1/routers/triage_router.py) menambahkan `suggested_actions: List[ChatSuggestedAction] = []`.
   - Setiap action memiliki `id`, `label`, `kind` (`quick_reply` | `navigate` | `open_parameters` | `emergency_call`), `reply_text`, `patch_pain_scale`, `patch_duration_days`, `href`, dan `tone` (`primary` | `secondary` | `danger`).
2. **Pemilihan Action Deterministik & Narasi Ramah di Backend:**
   - Menghapus prefix kaku *"Penilaian urgensi belum lengkap..."* dari [`ConductClinicalChatUseCase`](backend/app/application/use_cases/conduct_clinical_chat.py).
   - Menambahkan 1 kalimat pertanyaan balik ramah di akhir balasan bila `duration_days is None` atau `pain_scale is None`.
   - Menghasilkan maksimal 4 `suggested_actions`:
     - Jika darurat: `Hubungi 119 / IGD` + `Cari IGD / Faskes Terdekat` (`/app/radar`).
     - Jika `duration_days is None`: chip pilihan ganda `Baru hari ini (< 1 hari)` (`0`), `1–2 hari` (`2`), `≥ 3 hari` (`3`).
     - Jika `duration_days is not None` dan `pain_scale is None`: chip pilihan ganda `Tidak ada nyeri` (`0`), `Nyeri ringan (1–3)` (`2`), `Nyeri sedang–berat (4–10)` (`open_parameters`).
     - Aksi rute kontekstual berbasis keyword keluhan (mis. mual/muntah/pahit → `/app/skrining?module=dyspepsia`, demam/DBD → `dengue`, diare → `diarrhea`, dll.) + `/app/radar` atau `/app/soap`.
3. **UI Interaktif di Web:**
   - [`ChatMessage`](web/src/domain/entities/chat.ts) menyimpan `suggestedActions?: ChatSuggestedAction[]`.
   - [`ChatMessageBubble`](web/src/presentation/chat/chat-message-bubble.tsx) merender tombol/chip di bawah bubble AI.
   - [`ChatScreen`](web/src/presentation/chat/chat-screen.tsx) menangani klik `quick_reply` dengan memperbarui `painScale` / `durationDays` (termasuk `0`) lalu langsung mengirim `replyText` ke backend.
