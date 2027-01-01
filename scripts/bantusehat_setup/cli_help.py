"""Bantuan ./bantusehat: jalur, daftar perintah, dan alias nama lama."""

from .cli_common import BOLD, CYN, DIM, GRN, R, banner


# Tiga jalur yang saling lepas. Urutan perintah di sini = urutan yang benar.
PATHS = [
    ("A  Coba semua di laptop",   "./bantusehat up",
     "Docker saja. Tanpa akun cloud dan tanpa API key; Gemini opsional (chat AI & RAG)."),
    ("B  Ngoding, data di cloud", "./bantusehat setup cloud  →  ./bantusehat dev",
     "Python + Node di laptop, Supabase cloud milik Anda. Tanpa Docker."),
    ("C  Produksi",              "./bantusehat setup prod  →  ./bantusehat status --prod",
     "Supabase cloud + HF Space + Vercel + GitHub Actions. Butuh hf, gh, vercel CLI yang sudah login."),
]


HELP_GROUPS = [
    ("Awal (sekali)", [
        ("setup",           "Tanya dulu: A Docker lokal, B Supabase cloud, atau C produksi; lalu panduan yang sesuai"),
        ("setup local",     "Jalur A: dependensi + kunci internal; tidak ada API key yang wajib (untuk up)"),
        ("setup cloud",     "Jalur B: seperti local, plus Supabase cloud (untuk dev)"),
        ("setup <layanan>", "Isi/ganti satu layanan: supabase, gemini, groq, daily, telegram, google"),
        ("setup prod",      "Jalur C: Supabase cloud, migrasi, seed, secret HF + deploy, kunci AI, Vercel, secret GitHub"),
        ("setup status",    "Ringkasan isi .env per layanan — beda dari status (itu untuk proses yang berjalan)"),
    ]),
    ("Menjalankan", [
        ("up",              "Jalur A. Docker: Supabase lokal + migrasi + seed + backend + web; .env dibuat otomatis"),
        ("up --studio",     "Sama, ditambah Supabase Studio di http://localhost:54323"),
        ("up --ports", "Port ditanyakan saat pertama kali (Enter = bawaan) dan disimpan di .env; ulangi dengan up --ports"),
        ("dev",             "Jalur B. Backend + web tanpa Docker, Supabase cloud dari .env (setup cloud dulu)"),
        ("dev web",         "Hanya tampilan (Next.js :3000); backend mengikuti web/.env.local (bawaan: HF Space)"),
        ("dev api",         "Hanya backend FastAPI lokal di :8000 (ganti: BANTUSEHAT_API_PORT=8010)"),
        ("down",            "Hentikan stack Docker (data lokal tetap)"),
        ("reset",           "Hapus database lokal lalu bangun ulang dari nol"),
        ("logs [layanan]",  "Ikuti log Docker: backend, web, seed, migrate, db, auth, ..."),
    ]),
    ("Data", [
        ("db migrate",      "Terapkan migrasi ke Supabase lokal (Docker); --cloud untuk Supabase di .env"),
        ("db seed [grup]",  "Isi data awal (skrining, fasilitas, RAG) lalu verifikasi jumlah baris; --cloud untuk cloud"),
        ("db verify",       "Hitung baris hasil seed tanpa mengubah apa pun; --cloud untuk cloud"),
    ]),
    ("Kunci AI", [
        ("keys add <penyedia>", "Tambah kunci gemini|groq|opencode ke tabel (terenkripsi, input tersembunyi); backend memutarnya otomatis"),
        ("keys list",       "Status kunci: aktif / cooldown / ditolak (tidak menampilkan kunci)"),
        ("keys test [id]",  "Uji kunci ke penyedia; kunci yang lolos diaktifkan lagi"),
        ("keys disable|enable|remove <id>", "Kelola satu kunci; --local untuk Supabase Docker"),
    ]),
    ("Diagnosa", [
        ("info [perintah]", "Penjelasan lengkap: fungsi, prasyarat, langkah, yang diubah, opsi, contoh (info semua)"),
        ("doctor",          "Periksa tools, dependensi, .env dibanding .env.example, dan kunci internal"),
        ("doctor --live",   "Sama, ditambah uji kunci langsung ke Gemini/Groq/Daily/Telegram/Supabase"),
        ("status",          "Apa yang sedang berjalan di laptop ini"),
        ("status --prod",   "Cek produksi: backend, /ready, Supabase, webhook Telegram, secret GitHub; --wake bangunkan Space"),
    ]),
    ("Kualitas", [
        ("test",            "Semua tes, sama dengan CI; ringkasan akhir memuat jumlah tes (tambah --coverage untuk persen cakupan)"),
        ("test backend",    "Hanya pytest backend/tests/"),
        ("test web",        "Hanya tokens + arch:check + typecheck + vitest"),
        ("test mobile",     "Hanya flutter analyze + flutter test"),
        ("lint",            "Ruff (backend) + ESLint (web) + flutter analyze (mobile); ruff backend hijau; ESLint web masih 1 temuan lama"),
    ]),
    ("Rilis", [
        ("build apk",       "Build release APK (--dart-define dibaca otomatis dari .env)"),
        ("deploy backend",  "Push backend ke Hugging Face Space (HF_SPACE_URL untuk Space lain)"),
        ("deploy web",      "Deploy web ke Vercel (butuh Vercel CLI)"),
    ]),
]


# Nama lama tetap jalan, diarahkan ke perintah baru.
ALIASES = {
    "run":   ["dev"],
    "check": ["status", "--prod"],
    "wake":  ["status", "--prod", "--wake"],
    "seed":  ["db", "seed", "--cloud"],
}


def cmd_help(_args):
    banner()
    print(f"  {BOLD}Penggunaan:{R}  ./bantusehat <perintah> [opsi]\n")
    print(f"  {BOLD}{CYN}Pilih jalur dulu{R}")
    for label, cmds, note in PATHS:
        print(f"    {BOLD}{label:<30}{R} {GRN}{cmds}{R}")
        print(f"    {'':<30} {DIM}{note}{R}")
    print(f"    {DIM}Tidak yakin? Jalankan ./bantusehat setup — ia bertanya lalu menuntun.{R}")
    print(f"    {DIM}Penjelasan lengkap tiap perintah: ./bantusehat info <perintah>{R}\n")
    for group, cmds in HELP_GROUPS:
        print(f"  {BOLD}{CYN}{group}{R}")
        for name, desc in cmds:
            print(f"    {GRN}{name:<22}{R} {DIM}{desc}{R}")
        print()
    print(f"  {DIM}Cek: status (laptop) · status --prod (produksi) · doctor (diagnosa lengkap){R}")
    print(f"  {DIM}Pakai asisten AI? Suruh ia membaca docs/SETUP_DENGAN_AI_AGENT.md.{R}\n")
