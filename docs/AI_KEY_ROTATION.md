# Rotasi kunci API AI

Kunci Gemini, Groq, dan OpenCode disimpan **terenkripsi** di tabel `ai_provider_keys`. Backend memutarnya
otomatis. Kunci baru terpakai dalam ±1 menit tanpa ubah kode atau deploy ulang.

## Pakai

```bash
./bantusehat db migrate --cloud      # sekali: membuat tabel ai_provider_keys
./bantusehat keys add groq           # input tersembunyi; ulangi untuk tiap kunci
./bantusehat keys list               # aktif / cooldown / ditolak (kunci tidak ditampilkan)
./bantusehat keys test               # uji ke penyedia; kunci yang lolos diaktifkan lagi
./bantusehat status --prod           # hitungan kunci per penyedia dari /ready
```

Jangan menambah kunci lewat Table Editor Supabase: isinya harus terenkripsi, dan baris polos tidak terbaca.
`DATA_ENCRYPTION_KEY` di laptop harus **sama** dengan secret backend produksi.

## Kemampuan dan penyedia

| Kemampuan | Penyedia (urutan bawaan) |
|---|---|
| Chat, interpretasi lab, narasi SOAP | Groq → OpenCode → Gemini |
| Gambar (kulit, luka) | Groq → Gemini |
| Embedding RAG (768-D) | **Gemini saja** (indeks pgvector dibangun dari model ini) |

Fitur yang hanya bisa Gemini tidak pernah dialihkan ke penyedia lain.

## Aturan rotasi

| Balasan penyedia | Tindakan |
|---|---|
| 429 | kunci didinginkan (Retry-After, atau 60 dtk dilipatgandakan sampai 15 menit; kuota harian 3 jam) |
| 5xx | didinginkan 30 dtk |
| 401/403 (atau 400 "API key not valid") | kunci ditandai `invalid`, tidak dicoba lagi sampai `keys test` lolos |
| 400/404/422 | salah permintaan atau model, kunci tidak dihukum |

Tabel kosong atau tak terjangkau = perilaku lama (kunci dari env). Kunci eksplisit di konstruktor tidak diputar.

## Batasan yang perlu diketahui

- OpenCode aktif hanya bila ada kunci **dan** `OPENCODE_CHAT_MODEL` diisi. Nama model, bentuk galat 429,
  dan dukungan gambar OpenCode belum diverifikasi dengan layanan nyata.
- Memutar banyak kunci gratis dari banyak akun untuk menghindari kuota dapat melanggar ketentuan penyedia.
  Gunakan kunci dari proyek milik sendiri atau tier berbayar.
- Bila `DATA_ENCRYPTION_KEY` bocor bersama dump database, kunci API ikut terbuka. Tabel ini RLS-aktif tanpa
  hak untuk `anon`/`authenticated`; hanya service role yang bisa membaca.
- Skrip seed memakai `GEMINI_API_KEY` dari `.env` (boleh beberapa kunci dipisah koma), bukan tabel.
