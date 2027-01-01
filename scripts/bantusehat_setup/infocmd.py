"""``./bantusehat info``: penjelasan lengkap setiap perintah.

Katalog di bawah adalah satu-satunya sumber penjelasan panjang. ``help`` tetap ringkas; tes menjaga
agar setiap perintah di ``DISPATCH`` dan setiap alias punya entri di sini.
"""
from __future__ import annotations

import difflib
from dataclasses import dataclass, field

from .wizard import UI


@dataclass(frozen=True)
class Entry:
    name: str                       # persis seperti diketik setelah ./bantusehat
    title: str
    summary: str                    # satu kalimat
    when: str                       # kapan dipakai
    needs: tuple[str, ...]          # prasyarat
    steps: tuple[str, ...]          # apa yang terjadi, berurutan
    changes: str                    # apa yang diubah / disentuh (lokal, cloud, produksi)
    examples: tuple[str, ...]
    options: tuple[tuple[str, str], ...] = ()
    notes: tuple[str, ...] = ()
    see: tuple[str, ...] = ()
    group: str = ""


G_START, G_RUN, G_DATA, G_KEYS, G_CHECK, G_QUALITY, G_RELEASE = (
    "Awal", "Menjalankan", "Data", "Kunci AI", "Diagnosa", "Kualitas", "Rilis")

ENTRIES: tuple[Entry, ...] = (
    # ─── Awal ────────────────────────────────────────────────────────────────
    Entry(
        "setup", "Panduan setup (pilih jalur)", group=G_START,
        summary="Titik awal: menanyakan Anda mau jalur A, B, atau C, lalu menuntun langkah yang sesuai.",
        when="Pertama kali setelah clone, atau kapan pun Anda ragu harus menjalankan apa.",
        needs=("Python 3.11+ (untuk CLI ini).",),
        steps=(
            "Menampilkan menu: 1 = Docker lokal (up), 2 = Supabase cloud (dev), 3 = produksi (setup prod).",
            "Pilihan bawaan otomatis: cloud bila .env sudah berisi Supabase cloud, selain itu Docker.",
            "Pilihan 3 langsung berpindah ke ./bantusehat setup prod.",
            "Pilihan 1/2 menjalankan setup local / setup cloud (lihat entrinya).",
        ),
        changes="Menulis .env dan web/.env.local di laptop. Tidak menyentuh cloud.",
        examples=("./bantusehat setup", "./bantusehat setup --yes --tanpa-install"),
        options=(("--yes, -y", "Tanpa pertanyaan: hanya berkas + kunci internal, API key dilewati."),
                 ("--tanpa-install", "Lewati instalasi dependensi Python/web/Flutter.")),
        notes=("Aman diulang kapan saja: nilai yang sudah ada tidak pernah ditimpa tanpa ditanya.",),
        see=("setup local", "setup cloud", "setup prod"),
    ),
    Entry(
        "setup local", "Setup jalur A (Docker lokal)", group=G_START,
        summary="Menyiapkan laptop untuk ./bantusehat up. Tidak ada API key yang wajib.",
        when="Anda ingin mencoba seluruh aplikasi di laptop tanpa akun cloud.",
        needs=("Python 3.11+.", "Docker baru dibutuhkan saat ./bantusehat up."),
        steps=(
            "Membuat .env dan web/.env.local dari template bila belum ada.",
            "Memasang dependensi Python (.venv), web (npm ci), dan Flutter (pub get) bila alatnya ada.",
            "Membuat kunci internal yang kosong: enkripsi, secret dispatch, kunci VAPID Web Push.",
            "Menawarkan API key opsional satu per satu (Gemini, Groq, Daily, Telegram, Google); Enter = lewati.",
            "Supabase cloud TIDAK ditanyakan: Docker menyediakan Supabase sendiri.",
            "Mencatat BANTUSEHAT_MODE=docker di .env.",
        ),
        changes="Hanya berkas di laptop (.env, web/.env.local, .venv, node_modules).",
        examples=("./bantusehat setup local",),
        notes=("Gemini disarankan: tanpa itu chat AI tidak aktif (korpus RAG tetap terisi dari cache embedding bawaan repo).",
               "Sebenarnya ./bantusehat up juga membuat .env sendiri; setup local berguna bila Anda mau API key."),
        see=("up", "setup gemini"),
    ),
    Entry(
        "setup cloud", "Setup jalur B (Supabase cloud)", group=G_START,
        summary="Seperti setup local, ditambah kunci Supabase cloud yang wajib untuk ./bantusehat dev.",
        when="Anda mengembangkan kode di laptop tetapi datanya di proyek Supabase cloud milik Anda.",
        needs=("Python 3.11+, Node.js 18+ (npm).", "Proyek di supabase.com (gratis): Project URL, publishable key, secret key."),
        steps=(
            "Sama dengan setup local (berkas, dependensi, kunci internal).",
            "Menanyakan Supabase: Project URL, publishable key, secret key (input tersembunyi), lalu diuji langsung.",
            "Menawarkan API key opsional lainnya.",
            "Mencatat BANTUSEHAT_MODE=cloud di .env.",
        ),
        changes="Berkas di laptop. Tidak menulis apa pun ke Supabase (migrasi/seed adalah perintah terpisah).",
        examples=("./bantusehat setup cloud",),
        notes=("Proyek Supabase baru masih kosong: jalankan db migrate --cloud lalu db seed --cloud.",),
        see=("dev", "db migrate", "db seed"),
    ),
    Entry(
        "setup prod", "Setup jalur C (produksi)", group=G_START,
        summary="Wizard 8 langkah sampai produksi hidup: Supabase cloud, data, HF Space, kunci AI, Vercel, GitHub.",
        when="Pertama kali menaikkan ke produksi, atau memeriksa ulang konfigurasi produksi.",
        needs=(
            "Terminal interaktif.",
            ".env berisi Supabase cloud dan GEMINI_API_KEY (./bantusehat setup cloud).",
            "hf CLI login dengan token Write; gh CLI login; vercel CLI login (untuk web).",
            "Connection string database Supabase (Session pooler) untuk migrasi.",
            "HF_SPACE_URL di .env bila memakai Space milik Anda sendiri.",
        ),
        steps=(
            "Supabase cloud: kunci diuji ke server.",
            "Gemini: wajib untuk embedding RAG; menolak lanjut tanpa konfirmasi.",
            "Migrasi skema ke cloud (ditanya dulu).",
            "Seed data awal + verifikasi jumlah baris (ditanya dulu).",
            "Secret HF Space: dikirim otomatis HANYA yang belum ada di Space, lalu deploy backend.",
            "Kunci AI: tambah ke tabel rotasi, lalu dibuktikan backend bisa mendekripsinya (±70 detik).",
            "Deploy web ke Vercel.",
            "Secret GitHub Actions (penjadwal pengingat) dipasang, lalu ./bantusehat status --prod.",
        ),
        changes="PRODUKSI: database Supabase cloud, secret dan kode HF Space, Vercel, secret GitHub repo.",
        examples=("./bantusehat setup prod",),
        notes=(
            "Secret yang sudah ada di Space tidak pernah ditimpa. Mengganti DATA_ENCRYPTION_KEY produksi "
            "membuat data medis lama tidak terbaca, jadi itu hanya boleh manual dan sengaja.",
            "Nilai secret dikirim lewat stdin, tidak pernah masuk argumen proses atau layar.",
            "Langkah yang gagal menghentikan wizard. Menjalankan ulang aman: langkah yang sudah selesai tidak merusak apa pun bila diulang.",
            "Menjawab 'n' pada sebuah langkah = lewati langkah itu saja.",
        ),
        see=("status --prod", "deploy backend", "keys add", "db migrate"),
    ),
    Entry(
        "setup <layanan>", "Isi/ganti satu layanan", group=G_START,
        summary="Mengisi atau mengganti kunci satu layanan saja: supabase, gemini, groq, daily, telegram, google.",
        when="Menambah kunci yang dulu dilewati, atau mengganti kunci yang bocor/kedaluwarsa.",
        needs=("Terminal interaktif.",),
        steps=("Menampilkan langkah mendapatkan kunci dari penyedianya.",
               "Meminta kunci (input tersembunyi) dan mengecek formatnya.",
               "Menguji kunci langsung ke penyedia; ditolak = boleh coba lagi atau batal.",
               "Menyimpan ke .env (dan web/.env.local untuk nilai publik Supabase)."),
        changes="Hanya .env dan web/.env.local di laptop. Secret produksi diganti terpisah (HF Space).",
        examples=("./bantusehat setup gemini", "./bantusehat setup telegram"),
        notes=("Bila offline, kunci tetap disimpan dengan peringatan.",),
        see=("setup status",),
    ),
    Entry(
        "setup status", "Ringkasan isi .env", group=G_START,
        summary="Daftar layanan yang sudah terisi dan yang dilewati, beserta perintah untuk mengisinya.",
        when="Ingin tahu kunci apa yang belum diisi.",
        needs=(),
        steps=("Membaca .env (tidak menampilkan nilai).", "Menandai aktif / dilewati / wajib per layanan sesuai mode."),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat setup status",),
        notes=("Kode keluar 1 bila layanan wajib belum diisi (berguna di skrip).",
               "Di mode docker Supabase cloud tidak dianggap wajib."),
        see=("status", "doctor"),
    ),

    # ─── Menjalankan ─────────────────────────────────────────────────────────
    Entry(
        "up", "Jalur A: semua di laptop lewat Docker", group=G_RUN,
        summary="Menyalakan Supabase lokal + migrasi + seed + backend + web dalam Docker.",
        when="Mencoba atau mendemokan aplikasi tanpa akun cloud.",
        needs=("Docker Desktop (macOS/Windows) atau Docker Engine + plugin compose (Linux), dalam keadaan berjalan.",
               "Port 3000, 8000, 54321 bebas (bisa diganti)."),
        steps=(
            "Mengecek Docker: terpasang, plugin compose, daemon berjalan, izin akses.",
            "Membuat .env + kunci internal bila belum ada (tanpa bertanya, tidak menimpa).",
            "Mengecek port bentrok.",
            "docker compose up -d --build: database, auth, REST, storage, gateway, mailpit, migrasi, seed, backend, web.",
            "Menunggu /ready backend (maks ±3 menit), lalu menampilkan alamat dan akun demo.",
        ),
        changes="Container dan volume Docker di laptop. Tidak pernah menyentuh Supabase cloud atau produksi.",
        examples=("./bantusehat up", "./bantusehat up --studio",
                  "BANTUSEHAT_WEB_PORT=3010 BANTUSEHAT_API_PORT=8010 ./bantusehat up"),
        options=(("--studio", "Tambah Supabase Studio di http://localhost:54323."),
                 ("BANTUSEHAT_WEB_PORT / BANTUSEHAT_API_PORT / BANTUSEHAT_SUPABASE_PORT", "Ganti port bila bentrok; boleh di shell atau ditulis permanen di .env (semua perintah membacanya).")),
        notes=(
            "Akun lokal: pasien.demo@example.com dan dokter.demo@example.com. Sandinya acak per laptop, disimpan di .env (BANTUSEHAT_DEMO_PASSWORD) dan dicetak di akhir up.",
            "Docker memakai kunci Supabase dan kunci enkripsi lokalnya sendiri (publik di repo), terpisah dari .env. "
            "Backend produksi menolak kunci lokal itu.",
            "Tanpa GEMINI_API_KEY: aplikasi jalan ('Backend siap tanpa AI'); chat AI mati, korpus RAG tetap terisi dari data/embedding_cache.json.",
            "Folder web/node_modules dan web/.next dibuat dulu sebagai milik Anda, agar Docker tidak membuatnya milik root.",
            "Setara dengan docker compose up (tanpa Python), tetapi dengan pemeriksaan dan pesan yang lebih jelas.",
        ),
        see=("down", "reset", "logs", "status"),
    ),
    Entry(
        "down", "Hentikan stack Docker", group=G_RUN,
        summary="Mematikan semua container ./bantusehat up; data lokal tetap tersimpan.",
        when="Selesai memakai stack lokal.",
        needs=("Docker.",),
        steps=("docker compose --profile studio down (volume tidak dihapus).",),
        changes="Menghentikan container di laptop. Data tetap.",
        examples=("./bantusehat down",),
        see=("up", "reset"),
    ),
    Entry(
        "reset", "Database lokal dari nol", group=G_RUN,
        summary="Menghapus database Docker lokal lalu membangun ulang dan seed dari awal.",
        when="Data lokal kacau, atau ingin mengulang demo dari keadaan bersih.",
        needs=("Docker berjalan.",),
        steps=("Meminta konfirmasi (kecuali --yes).", "docker compose down -v (hapus volume lokal).", "Menjalankan ./bantusehat up."),
        changes="MENGHAPUS semua data Supabase LOKAL. Cloud dan produksi tidak tersentuh.",
        examples=("./bantusehat reset", "./bantusehat reset --yes"),
        options=(("--yes, -y", "Tanpa konfirmasi."), ("--studio", "Diteruskan ke up.")),
        notes=("Tanpa terminal (skrip/CI) dan tanpa --yes: dibatalkan, tidak ada yang dihapus (kode keluar 1).",),
        see=("up",),
    ),
    Entry(
        "logs", "Ikuti log Docker", group=G_RUN,
        summary="Menampilkan 200 baris terakhir log lalu terus mengikuti (Ctrl+C untuk keluar).",
        when="Sesuatu di ./bantusehat up gagal atau lambat (misalnya seed).",
        needs=("Stack ./bantusehat up pernah dijalankan.",),
        steps=("docker compose logs -f --tail 200 [layanan]",),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat logs", "./bantusehat logs backend", "./bantusehat logs seed"),
        notes=("Nama layanan: db, auth, rest, storage, supabase-gateway, mailpit, migrate, seed, backend, web, studio.",),
        see=("up", "status"),
    ),
    Entry(
        "dev", "Jalur B: backend + web tanpa Docker", group=G_RUN,
        summary="Menjalankan FastAPI (:8000, auto-reload) dan Next.js (:3000); data dari Supabase cloud di .env.",
        when="Mengembangkan kode backend/web dengan data cloud.",
        needs=("./bantusehat setup cloud sudah dijalankan (.venv, web/node_modules, Supabase cloud).",
               "Port 8000 dan 3000 bebas."),
        steps=(
            "Mengecek .venv, uvicorn, npm, dan web/node_modules.",
            "Melengkapi kunci internal .env bila kosong.",
            "Memastikan Supabase terjangkau: kosong/placeholder atau Supabase lokal yang mati = berhenti dengan petunjuk.",
            "Menyalakan backend, lalu web yang diarahkan ke backend lokal. Ctrl+C mematikan keduanya.",
        ),
        changes="Membaca/menulis data di Supabase cloud dari .env (data nyata proyek itu).",
        examples=("./bantusehat dev", "BANTUSEHAT_API_PORT=8010 BANTUSEHAT_WEB_PORT=3010 ./bantusehat dev"),
        options=(("BANTUSEHAT_API_PORT / BANTUSEHAT_WEB_PORT", "Ganti port backend/web bila bentrok."),),
        notes=("Alias lama: ./bantusehat run.",
               "/docs menyala saat dev kecuali API_DOCS_ENABLED diatur sendiri di .env.",
               "Bila SUPABASE_URL menunjuk Supabase Docker (stack up), dev otomatis memakai kunci enkripsi "
               "lokal Docker agar profil medis terbaca.",
               "Hanya satu next dev per folder web: bila web gagal start, backend ikut dihentikan dengan pesan galat.",
               "Folder web kosong milik root (sisa Docker) dibersihkan otomatis."),
        see=("dev web", "dev api", "setup cloud"),
    ),
    Entry(
        "dev web", "Hanya tampilan web", group=G_RUN,
        summary="Next.js dev server di :3000; backend mengikuti HEALTY_API_URL di web/.env.local (bawaan: HF Space).",
        when="Hanya mengubah tampilan web dan cukup memakai backend produksi.",
        needs=("npm dan web/node_modules.",),
        steps=("Menampilkan backend tujuan lalu menyalakan npm run dev.", "Mengecek apakah backend menjawab /health."),
        changes="Tidak ada di laptop; permintaan dari web mengenai backend tujuan (bawaan: produksi).",
        examples=("./bantusehat dev web", "BANTUSEHAT_WEB_PORT=3010 ./bantusehat dev web"),
        notes=("HF Space gratis bisa tidur; bangunkan dengan ./bantusehat status --prod --wake.",),
        see=("dev",),
    ),
    Entry(
        "dev api", "Hanya backend FastAPI", group=G_RUN,
        summary="uvicorn --reload di :8000 dengan dokumentasi API di /docs.",
        when="Mengembangkan atau menguji endpoint backend saja.",
        needs=(".venv berisi uvicorn (./bantusehat setup cloud).", "Supabase terjangkau dari .env."),
        steps=("Mengecek .venv dan port.", "Melengkapi kunci internal, mengecek Supabase.", "Menyalakan uvicorn."),
        changes="Data di Supabase dari .env.",
        examples=("./bantusehat dev api", "BANTUSEHAT_API_PORT=8010 ./bantusehat dev api"),
        see=("dev",),
    ),

    # ─── Data ────────────────────────────────────────────────────────────────
    Entry(
        "db migrate", "Terapkan migrasi skema", group=G_DATA,
        summary="Menerapkan scripts/migrations.txt ke database, mencatatnya di ledger agar tidak diulang.",
        when="Proyek Supabase baru, atau ada migrasi baru setelah git pull.",
        needs=("Lokal: stack Docker berjalan.",
               "--cloud: Docker (untuk psql) + connection string Session pooler Supabase (diminta tersembunyi)."),
        steps=(
            "Menampilkan rencana: berapa migrasi tertunda.",
            "Database lama tanpa ledger: menanyakan migrasi terakhir yang sudah diterapkan (baseline), tidak menebak.",
            "Meminta konfirmasi, lalu menerapkan sisanya berurutan.",
        ),
        changes="Skema database lokal, atau dengan --cloud: database Supabase cloud (PRODUKSI bila itu proyek produksi).",
        examples=("./bantusehat db migrate", "./bantusehat db migrate --cloud"),
        options=(("--cloud", "Target Supabase di .env, bukan Docker."), ("--yes", "Tanpa konfirmasi (baseline tetap tidak ditebak).")),
        notes=("Kata sandi database tidak pernah masuk argumen perintah docker.",),
        see=("db seed", "db verify"),
    ),
    Entry(
        "db seed", "Isi data awal", group=G_DATA,
        summary="Mengisi skrining, fasilitas kesehatan, dan korpus RAG, lalu memverifikasi jumlah baris.",
        when="Setelah migrasi pada database baru, atau setelah data sumber diperbarui.",
        needs=("Migrasi sudah diterapkan.", "Grup RAG butuh GEMINI_API_KEY (embedding)."),
        steps=(
            "Memilih grup dari scripts/seed_manifest.json (semua, atau satu grup).",
            "--cloud: menampilkan host tujuan dan meminta konfirmasi; menolak bila skema belum ada.",
            "Menjalankan seeder, lalu menghitung baris tiap tabel; seed lulus hanya bila jumlahnya sesuai.",
        ),
        changes="Data di database lokal, atau dengan --cloud: Supabase cloud.",
        examples=("./bantusehat db seed", "./bantusehat db seed --cloud", "./bantusehat db seed rag --cloud"),
        options=(("[grup]", "Hanya satu grup dari seed_manifest.json."), ("--cloud", "Target Supabase di .env."),
                 ("--force", "Lokal: ulangi seed walau data tidak berubah."), ("--yes", "Tanpa konfirmasi.")),
        notes=("./bantusehat up sudah menjalankan seed otomatis untuk lokal.",
               "Tanpa GEMINI_API_KEY: korpus RAG memakai data/embedding_cache.json; bila berkas itu tidak ada, RAG dilewati dengan peringatan.",
               "Cloud, atau meminta grup RAG secara eksplisit, tanpa Gemini: ditolak (produksi wajib punya RAG).",
               "Alias lama: ./bantusehat seed (= db seed --cloud)."),
        see=("db verify", "db migrate"),
    ),
    Entry(
        "db verify", "Hitung baris hasil seed", group=G_DATA,
        summary="Memeriksa jumlah baris dan embedding tiap tabel seed tanpa mengubah apa pun.",
        when="Memastikan database lengkap setelah seed atau sebelum rilis.",
        needs=("Database terjangkau (lokal atau --cloud).",),
        steps=("Menghitung baris per tabel lewat REST.", "Menandai tabel kosong/hilang dan chunk RAG tanpa embedding."),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat db verify", "./bantusehat db verify --cloud"),
        see=("db seed",),
    ),

    # ─── Kunci AI ────────────────────────────────────────────────────────────
    Entry(
        "keys add", "Tambah kunci AI ke rotasi", group=G_KEYS,
        summary="Menyimpan kunci gemini/groq/opencode terenkripsi di tabel ai_provider_keys; backend memutarnya otomatis.",
        when="Kunci kena limit/kuota, atau ingin cadangan agar AI tidak mati.",
        needs=("Dependensi backend (./bantusehat setup).", "DATA_ENCRYPTION_KEY di .env SAMA dengan yang dipakai backend tujuan.",
               "Migrasi ai_provider_keys sudah diterapkan."),
        steps=("Meminta kunci (input tersembunyi).", "Menguji ke penyedia; ditolak = tidak disimpan (kecuali --force).",
               "Mengenkripsi (AES-GCM) dan menyimpan; duplikat ditolak lewat sidik jari."),
        changes="Tabel ai_provider_keys di Supabase .env (cloud), atau Docker dengan --local.",
        examples=("./bantusehat keys add gemini", "./bantusehat keys add groq --label cadangan", "./bantusehat keys add gemini --local"),
        options=(("--label nama", "Nama pengenal."), ("--force", "Simpan walau uji ke penyedia gagal."),
                 ("--local", "Supabase Docker (port BANTUSEHAT_SUPABASE_PORT); dienkripsi dengan kunci lokal Docker.")),
        notes=("Backend memuat ulang tabel tiap ±60 detik.", "Embedding RAG hanya memakai Gemini.",
               "Bila backend melaporkan kunci 'tidak terbaca', DATA_ENCRYPTION_KEY laptop berbeda dengan backend."),
        see=("keys list", "keys test", "setup prod"),
    ),
    Entry(
        "keys list", "Status kunci AI", group=G_KEYS,
        summary="Daftar kunci per penyedia: aktif, cooldown (sampai kapan), atau ditolak. Kunci tidak ditampilkan.",
        when="Melihat apakah ada kunci yang sedang kena limit atau ditolak.",
        needs=("Seperti keys add.",),
        steps=("Membaca tabel dan menampilkan id (awalan), label, status, waktu cooldown.",),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat keys list", "./bantusehat keys list --local"),
        see=("keys test",),
    ),
    Entry(
        "keys test", "Uji kunci AI", group=G_KEYS,
        summary="Menguji kunci ke penyedianya; yang lolos diaktifkan lagi, yang ditolak ditandai.",
        when="Setelah limit harian lewat, atau mengecek kunci yang ditandai ditolak.",
        needs=("Seperti keys add.",),
        steps=("Mendekripsi tiap kunci (atau satu id).", "Memanggil penyedia dan memperbarui status."),
        changes="Status baris di tabel ai_provider_keys.",
        examples=("./bantusehat keys test", "./bantusehat keys test 3fa2"),
        see=("keys list",),
    ),
    Entry(
        "keys disable|enable|remove", "Kelola satu kunci AI", group=G_KEYS,
        summary="Menonaktifkan, mengaktifkan, atau menghapus satu kunci berdasarkan awalan id dari keys list.",
        when="Kunci bocor (remove), atau ingin menyimpan cadangan tanpa dipakai (disable).",
        needs=("Seperti keys add.",),
        steps=("Mencari kunci dari awalan id.", "remove meminta konfirmasi (kecuali --yes)."),
        changes="Baris di tabel ai_provider_keys. Kunci di penyedia tidak dicabut; cabut sendiri di dasbor penyedia.",
        examples=("./bantusehat keys disable 3fa2", "./bantusehat keys remove 3fa2 --yes"),
        see=("keys list",),
    ),

    # ─── Diagnosa ────────────────────────────────────────────────────────────
    Entry(
        "doctor", "Periksa lingkungan laptop", group=G_CHECK,
        summary="Memeriksa alat, dependensi, Docker, isi .env dibanding .env.example, dan kunci internal.",
        when="Sesuatu tidak jalan dan Anda belum tahu sebabnya.",
        needs=(),
        steps=("Alat: Python, Node, npm, git, Flutter, Docker (dan apakah berjalan).",
               "Dependensi: .venv, web/node_modules, paket Flutter.",
               ".env wajib dan opsional (nilai disamarkan).",
               "Kunci internal dan kunci template yang belum ada."),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat doctor", "./bantusehat doctor --live"),
        options=(("--live", "Uji kunci yang terisi langsung ke Gemini/Groq/Daily/Telegram/Supabase."),),
        notes=("Di mode docker, Python/Node tidak wajib tetapi Docker wajib.", "Kode keluar 1 bila ada masalah."),
        see=("status", "setup status"),
    ),
    Entry(
        "status", "Apa yang berjalan di laptop", group=G_CHECK,
        summary="Mengecek backend, web, dan Supabase lokal yang sedang hidup beserta alamatnya.",
        when="Lupa apakah stack sedang menyala, atau di port mana.",
        needs=(),
        steps=("Web: apakah port terbuka (Next.js dev bisa lama mengompilasi permintaan pertama).",
               "Backend: /ready; 503 yang hanya karena Gemini kosong dilaporkan 'siap tanpa AI'.",
               "Supabase lokal: REST gateway."),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat status",),
        see=("status --prod", "doctor"),
    ),
    Entry(
        "status --prod", "Cek produksi", group=G_CHECK,
        summary="Memeriksa backend produksi, /ready detail, hitungan kunci AI, Supabase, webhook Telegram, dan secret GitHub.",
        when="Setelah deploy, atau saat pengguna melaporkan masalah.",
        needs=("TELEGRAM_DISPATCH_SECRET di .env sama dengan backend (untuk detail /ready).", "gh login (cek secret GitHub)."),
        steps=("Ping /health dan /ready (mode operator).", "Menampilkan kunci AI aktif/cooldown/tidak terbaca per penyedia.",
               "Menguji Supabase cloud dan token/webhook Telegram.", "Mengecek nama secret GitHub Actions."),
        changes="Tidak mengubah apa pun (--wake hanya mengirim permintaan untuk membangunkan Space).",
        examples=("./bantusehat status --prod", "./bantusehat status --prod --wake"),
        options=(("--wake", "Bangunkan HF Space yang tidur dan tunggu sampai siap."),),
        notes=("Alias lama: ./bantusehat check (= status --prod) dan ./bantusehat wake (= status --prod --wake).",),
        see=("setup prod",),
    ),

    # ─── Kualitas ────────────────────────────────────────────────────────────
    Entry(
        "test", "Semua tes (sama dengan CI)", group=G_QUALITY,
        summary="pytest backend + tes CLI, web (tokens, arsitektur, typecheck, vitest), dan Flutter.",
        when="Sebelum commit/push.",
        needs=(".venv, web/node_modules; Flutter untuk tes mobile (dilewati bila tidak ada).",),
        steps=("Menjalankan tiap bagian, lalu ringkasan: jumlah tes lulus/gagal per bagian dan total.",
               "Dengan --coverage, ringkasan juga memuat persen cakupan baris/cabang tiap bagian."),
        changes="Tidak mengubah data. Tes tidak memanggil Supabase/penyedia AI sungguhan. "
                "Dengan --coverage, alat yang kurang dipasang sekali (pytest-cov di .venv, @vitest/coverage-v8 di web/package.json) dan laporan ditulis ke folder coverage/.",
        examples=("./bantusehat test", "./bantusehat test backend", "./bantusehat test web", "./bantusehat test mobile",
                  "./bantusehat test mobile --coverage", "./bantusehat test --coverage"),
        options=(("--coverage", "Ukur cakupan kode (lebih lambat). Flutter hanya menghitung berkas yang dimuat tes."),),
        see=("lint",),
    ),
    Entry(
        "test backend", "Hanya tes backend", group=G_QUALITY,
        summary="pytest backend/tests + scripts/bantusehat_setup/tests (tes CLI ini sendiri), tanpa web dan mobile.",
        when="Hanya mengubah kode backend (FastAPI) dan ingin tes cepat.",
        needs=(".venv (./bantusehat setup).",),
        steps=("pytest backend/tests dan backend/tests/run_tests.py.",
               "pytest scripts/bantusehat_setup/tests.",
               "Menjumlahkan hasil keduanya jadi satu baris ringkasan."),
        changes="Tidak mengubah data. Dengan --coverage, laporan ditulis ke coverage/backend/.",
        examples=("./bantusehat test backend", "./bantusehat test backend --coverage"),
        notes=("Bagian dari ./bantusehat test; jalankan ini saat tidak perlu menunggu web dan mobile.",),
        see=("test", "lint"),
    ),
    Entry(
        "test web", "Hanya tes web", group=G_QUALITY,
        summary="npm run tokens:check, arch:check, typecheck, lalu vitest run — tanpa backend dan mobile.",
        when="Hanya mengubah kode web (Next.js) dan ingin tes cepat.",
        needs=("web/node_modules (./bantusehat setup).",),
        steps=("tokens:check, arch:check, typecheck berurutan; berhenti di langkah pertama yang gagal.",
               "vitest run bila ketiganya lulus."),
        changes="Tidak mengubah data. Dengan --coverage, memasang @vitest/coverage-v8 sekali "
                "(mengubah web/package.json) dan menulis laporan ke web/coverage/.",
        examples=("./bantusehat test web", "./bantusehat test web --coverage"),
        notes=("Bagian dari ./bantusehat test; jalankan ini saat tidak perlu menunggu backend dan mobile.",),
        see=("test", "lint"),
    ),
    Entry(
        "test mobile", "Hanya tes mobile", group=G_QUALITY,
        summary="flutter analyze lalu flutter test — tanpa backend dan web.",
        when="Hanya mengubah kode Flutter dan ingin tes cepat.",
        needs=("Flutter SDK terpasang; dilewati dengan peringatan bila tidak ada.",),
        steps=("flutter analyze; berhenti bila ada masalah.", "flutter test bila analyze lulus."),
        changes="Tidak mengubah data. Dengan --coverage, menulis mobile/coverage/lcov.info dan menandai "
                "berkas Dart yang belum tersentuh tes.",
        examples=("./bantusehat test mobile", "./bantusehat test mobile --coverage"),
        notes=("Bagian dari ./bantusehat test; jalankan ini saat tidak perlu menunggu backend dan web.",),
        see=("test", "lint"),
    ),
    Entry(
        "lint", "Pemeriksa gaya kode", group=G_QUALITY,
        summary="Ruff (backend), ESLint (web), flutter analyze (mobile).",
        when="Merapikan kode sebelum review.",
        needs=(".venv (ruff), web/node_modules, Flutter.",),
        steps=("Menjalankan ketiga linter lalu ringkasan.",),
        changes="Tidak mengubah berkas (tidak memakai --fix).",
        examples=("./bantusehat lint",),
        notes=("Saat ini merah karena temuan lama di Ruff/ESLint; tidak dipakai sebagai gerbang CI.",),
        see=("test",),
    ),

    # ─── Rilis ───────────────────────────────────────────────────────────────
    Entry(
        "build apk", "Build APK Android", group=G_RELEASE,
        summary="flutter build apk --release dengan URL API dan Supabase dibaca dari .env.",
        when="Membuat APK untuk dipasang atau dibagikan.",
        needs=("Flutter SDK + Android SDK.", "SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di .env.",
               "mobile/android/key.properties untuk tanda tangan rilis (tanpa itu: debug keystore)."),
        steps=("Menampilkan API URL dan Supabase tujuan (kunci disamarkan).", "flutter pub get, lalu build release.",
               "Menampilkan lokasi dan ukuran APK."),
        changes="Berkas di mobile/build/. Hanya nilai publik (publishable key) yang masuk APK.",
        examples=("./bantusehat build apk",),
        notes=("API URL: HEALTY_API_URL, atau backend produksi (HF_SPACE_URL/HEALTY_BACKEND_URL) + /api/v1.",),
        see=("deploy backend",),
    ),
    Entry(
        "deploy backend", "Dorong backend ke HF Space", group=G_RELEASE,
        summary="Menyalin backend/app dari working tree ke Space Hugging Face lalu push (Space membangun ulang).",
        when="Ada perubahan backend yang ingin dinaikkan ke produksi.",
        needs=("Akses Write ke Space (hf auth login).", "HF_SPACE_URL bila bukan Space bawaan proyek."),
        steps=("Menampilkan Space tujuan.", "deploy/huggingface/push_to_hf.sh: salin ke staging, commit, push.",
               "Space build ulang (beberapa menit)."),
        changes="PRODUKSI: kode backend di HF Space. Secret Space tidak diubah.",
        examples=("./bantusehat deploy backend",),
        notes=("Yang dikirim adalah isi folder saat ini, termasuk perubahan yang belum di-commit.",
               ("Autentikasi push: kredensial git bila ada; bila tidak, login `hf` dipakai otomatis "
                "(token tidak ditampilkan); bila keduanya tidak ada, git meminta token."),
               "Cek hasilnya: ./bantusehat status --prod --wake."),
        see=("status --prod", "setup prod"),
    ),
    Entry(
        "deploy web", "Deploy web ke Vercel", group=G_RELEASE,
        summary="vercel --prod untuk proyek web.",
        when="Ada perubahan web yang ingin dinaikkan ke produksi.",
        needs=("Vercel CLI (npm i -g vercel) yang sudah login dan tertaut ke proyek.", "Environment Variables di proyek Vercel."),
        steps=("Menjalankan vercel --prod.",),
        changes="PRODUKSI: deployment web di Vercel.",
        examples=("./bantusehat deploy web",),
        see=("setup prod",),
    ),

    # ─── Bantuan ─────────────────────────────────────────────────────────────
    Entry(
        "help", "Daftar ringkas perintah", group=G_CHECK,
        summary="Tiga jalur (A/B/C) dan daftar satu baris per perintah.",
        when="Butuh pengingat cepat.",
        needs=(), steps=("Mencetak bantuan.",), changes="Tidak mengubah apa pun.",
        examples=("./bantusehat help",), see=("info",),
    ),
    Entry(
        "info", "Penjelasan lengkap perintah", group=G_CHECK,
        summary="Halaman ini: judul, fungsi, kapan dipakai, prasyarat, langkah, apa yang diubah, opsi, dan contoh.",
        when="Ingin memahami satu perintah sebelum menjalankannya.",
        needs=(),
        steps=("Tanpa argumen: daftar semua perintah per kelompok.", "Dengan nama perintah: penjelasan lengkapnya.",
               "info semua: seluruh penjelasan sekaligus."),
        changes="Tidak mengubah apa pun.",
        examples=("./bantusehat info", "./bantusehat info setup prod", "./bantusehat info db", "./bantusehat info semua"),
        see=("help",),
    ),
)

# Nama lama yang masih diterima CLI -> entri yang menjelaskannya.
ALIASES = {"run": "dev", "check": "status --prod", "wake": "status --prod", "seed": "db seed"}
GROUP_ORDER = (G_START, G_RUN, G_DATA, G_KEYS, G_CHECK, G_QUALITY, G_RELEASE)
BY_NAME = {e.name: e for e in ENTRIES}

_PATHS = (
    ("A", "Coba semua di laptop", "./bantusehat up"),
    ("B", "Ngoding, data di cloud", "./bantusehat setup cloud → ./bantusehat dev"),
    ("C", "Produksi", "./bantusehat setup prod → ./bantusehat status --prod"),
)


def _keys_of(entry: Entry) -> set[str]:
    """``keys disable|enable|remove`` dicari dengan ``keys disable`` dsb.; ``setup <layanan>`` dengan ``setup gemini``."""
    head, _, tail = entry.name.partition(" ")
    if "|" in tail:
        return {f"{head} {t}" for t in tail.split("|")}
    return {entry.name}


def find(query: str) -> list[Entry]:
    q = " ".join(query.lower().split())
    q = ALIASES.get(q, q)
    exact = [e for e in ENTRIES if q == e.name or q in _keys_of(e)]
    if exact:
        return exact
    if q.startswith("setup ") and q.split()[1] not in ("local", "cloud", "prod", "status"):
        return [BY_NAME["setup <layanan>"]]
    prefix = [e for e in ENTRIES if e.name.split()[0] == q]  # "db" -> semua entri db
    if prefix or " " not in q:
        return prefix
    # "test backend", "logs seed": varian dijelaskan di entri induknya.
    return [e for e in ENTRIES if e.name == q.split()[0]]


def suggestions(query: str) -> list[str]:
    names = sorted({k for e in ENTRIES for k in _keys_of(e)} | set(ALIASES))
    return difflib.get_close_matches(query.lower(), names, n=3, cutoff=0.5)


def render_index(ui: UI) -> None:
    ui.title("Pilih jalur dulu")
    for letter, label, cmds in _PATHS:
        ui.out(f"  {letter}  {label:<26} {cmds}")
    for group in GROUP_ORDER:
        ui.title(group)
        for e in (x for x in ENTRIES if x.group == group):
            ui.out(f"  {e.name:<28} {e.title}")
    ui.out("")
    ui.info("Detail: ./bantusehat info <perintah>   ·   contoh: ./bantusehat info setup prod")
    ui.info("Semua penjelasan sekaligus: ./bantusehat info semua")


def render_entry(ui: UI, e: Entry) -> None:
    ui.title(f"{e.name} · {e.title}")
    ui.out(f"  {e.summary}")
    sections = (
        ("Kapan dipakai", (e.when,)),
        ("Yang dibutuhkan", e.needs or ("Tidak ada.",)),
        ("Yang terjadi", tuple(f"{i}. {s}" for i, s in enumerate(e.steps, 1))),
        ("Yang diubah", (e.changes,)),
        ("Opsi", tuple(f"{flag:<22} {desc}" for flag, desc in e.options)),
        ("Contoh", e.examples),
        ("Catatan", e.notes),
        ("Lihat juga", tuple(f"./bantusehat info {s}" for s in e.see)),
    )
    for label, lines in sections:
        if not lines:
            continue
        ui.out("")
        ui.out(f"  {label}")
        bullet = "" if label in ("Yang terjadi", "Opsi", "Contoh", "Lihat juga") else "• "
        for line in lines:
            ui.out(f"    {bullet}{line}")


def run_info(ui: UI, args: list[str]) -> int:
    query = " ".join(args).strip()
    if not query:
        render_index(ui)
        return 0
    if query.lower() in ("semua", "all", "--semua"):
        for e in ENTRIES:
            render_entry(ui, e)
        return 0
    found = find(query)
    if not found:
        ui.fail(f"Tidak ada perintah '{query}'.")
        close = suggestions(query)
        if close:
            ui.info("Mungkin maksud Anda: " + ", ".join(f"./bantusehat info {c}" for c in close))
        ui.info("Daftar lengkap: ./bantusehat info")
        return 1
    for e in found:
        render_entry(ui, e)
    return 0
