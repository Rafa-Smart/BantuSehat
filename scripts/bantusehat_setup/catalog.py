"""Katalog layanan eksternal yang dipandu oleh ``./bantusehat setup``.

Ubah teks panduan di sini saja; wizard membaca katalog ini apa adanya.
"""
from __future__ import annotations

from dataclasses import dataclass, field

_JWT = r"eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+"


@dataclass(frozen=True)
class Field:
    env: str
    label: str
    pattern: str
    example: str
    secret: bool = True


@dataclass(frozen=True)
class Service:
    key: str
    title: str
    tier: str  # "wajib" | "disarankan" | "opsional"
    purpose: str
    without: str
    steps: tuple[str, ...]
    fields: tuple[Field, ...]
    check: str | None = None
    note: str = ""
    # Kunci di web/.env.local -> kunci sumber di .env
    web_mirror: dict[str, str] = field(default_factory=dict)


SERVICES: tuple[Service, ...] = (
    Service(
        key="supabase",
        title="Supabase (database, login, penyimpanan)",
        tier="wajib",
        purpose="Menyimpan data pasien, akun login, dan file hasil scan.",
        without="Login, profil, dan semua data pasien tidak berfungsi.",
        steps=(
            "Buka https://supabase.com/dashboard lalu login (gratis).",
            "Klik \"New project\", isi nama dan password database, pilih region Singapore.",
            "Tunggu sampai proyek siap (sekitar 2 menit).",
            "Buka Project Settings → Data API, salin \"Project URL\".",
            "Buka Project Settings → API Keys, salin \"Publishable key\" dan \"Secret key\".",
        ),
        fields=(
            Field("SUPABASE_URL", "Project URL",
                  r"https://[a-z0-9]{20}\.supabase\.co/?|https?://(localhost|127\.0\.0\.1)(:\d+)?/?",
                  "https://abcdefghijklmnopqrst.supabase.co", secret=False),
            Field("SUPABASE_PUBLISHABLE_KEY", "Publishable key",
                  rf"sb_publishable_[A-Za-z0-9_-]{{10,}}|{_JWT}",
                  "sb_publishable_…", secret=False),
            Field("SUPABASE_SECRET_KEY", "Secret key (input disembunyikan)",
                  rf"sb_secret_[A-Za-z0-9_-]{{10,}}|{_JWT}",
                  "sb_secret_…"),
        ),
        check="supabase",
        note=("Proyek baru masih kosong. Setelah setup, jalankan skema dan migrasi "
              "sesuai docs/NEW_SUPABASE_PROJECT_SETUP.md."),
        web_mirror={
            "SUPABASE_URL": "SUPABASE_URL",
            "SUPABASE_PUBLISHABLE_KEY": "SUPABASE_PUBLISHABLE_KEY",
            "NEXT_PUBLIC_SUPABASE_URL": "SUPABASE_URL",
        },
    ),
    Service(
        key="gemini",
        title="Google Gemini (AI utama)",
        tier="disarankan",
        purpose="Chat klinis AI, analisis hasil lab, skrining kulit dan luka.",
        without="Aplikasi tetap jalan, tetapi fitur AI menampilkan \"layanan tidak tersedia\".",
        steps=(
            "Buka https://aistudio.google.com/apikey",
            "Login dengan akun Google.",
            "Klik \"Create API key\", lalu pilih atau buat project Google Cloud.",
            "Salin kunci yang diawali AIza.",
        ),
        fields=(
            Field("GEMINI_API_KEY", "Gemini API key (input disembunyikan)",
                  r"AIza[0-9A-Za-z_-]{35}", "AIza… (39 karakter)"),
        ),
        check="gemini",
        note="Gratis dengan batas pemakaian harian.",
    ),
    Service(
        key="groq",
        title="Groq (AI pertama, Gemini cadangan)",
        tier="opsional",
        purpose=("Bila terisi, Groq dicoba lebih dulu untuk chat klinis, tafsir lab, narasi SOAP, serta scan kulit "
                 "dan luka; Gemini otomatis dipakai bila Groq gagal. Beberapa kunci dirotasi bergantian."),
        without="Semua fitur AI memakai Gemini saja (kuotanya lebih cepat habis).",
        steps=(
            "Buka https://console.groq.com/keys lalu login.",
            "Klik \"Create API Key\" dan beri nama, misalnya bantusehat-dev.",
            "Salin kunci yang diawali gsk_ (hanya ditampilkan sekali).",
        ),
        fields=(
            Field("GROQ_API_KEY", "Groq API key (boleh beberapa, pisahkan koma; input disembunyikan)",
                  r"gsk_[A-Za-z0-9]{20,}(?:\s*[,\n]\s*gsk_[A-Za-z0-9]{20,})*", "gsk_… atau gsk_…,gsk_…"),
        ),
        check="groq",
    ),
    Service(
        key="daily",
        title="Daily.co (video konsultasi)",
        tier="opsional",
        purpose="Ruang video konsultasi antara pasien dan dokter.",
        without="Tombol masuk ruang video menampilkan \"layanan tidak tersedia\"; forum tetap jalan.",
        steps=(
            "Buka https://dashboard.daily.co lalu daftar atau login (gratis).",
            "Buka menu Developers.",
            "Salin nilai \"API key\".",
        ),
        fields=(
            Field("DAILY_API_KEY", "Daily API key (input disembunyikan)",
                  r"[A-Za-z0-9]{32,128}", "64 karakter huruf dan angka"),
        ),
        check="daily",
    ),
    Service(
        key="telegram",
        title="Telegram (bot pengingat)",
        tier="opsional",
        purpose="Pengingat obat dan jadwal lewat bot Telegram.",
        without="Pengingat hanya lewat aplikasi dan notifikasi browser.",
        steps=(
            "Buka Telegram, cari @BotFather (bercentang biru).",
            "Kirim /newbot, isi nama bot, lalu username yang diakhiri \"bot\".",
            "Salin token dengan format 123456789:AA…",
        ),
        fields=(
            Field("TELEGRAM_BOT_TOKEN", "Token bot (input disembunyikan)",
                  r"\d{6,12}:[A-Za-z0-9_-]{30,}", "123456789:AA…"),
        ),
        check="telegram",
        note=("Webhook Telegram butuh URL HTTPS publik, jadi di laptop alur /start "
              "belum bisa diuji penuh. Username bot diisi otomatis dari token."),
        web_mirror={"NEXT_PUBLIC_TELEGRAM_BOT_USERNAME": "TELEGRAM_BOT_USERNAME"},
    ),
    Service(
        key="google",
        title="Google Sign-In (login dengan Google)",
        tier="opsional",
        purpose="Tombol \"Masuk dengan Google\" di web dan aplikasi Android.",
        without="Login tetap bisa dengan email dan kata sandi.",
        steps=(
            "Buka https://console.cloud.google.com/apis/credentials",
            "Pilih atau buat project, lalu lengkapi OAuth consent screen.",
            "Create credentials → OAuth client ID → tipe \"Web application\".",
            "Salin Client ID yang berakhiran .apps.googleusercontent.com.",
            "Di Supabase: Authentication → Sign In / Providers → Google, isi Client ID dan Client Secret.",
        ),
        fields=(
            Field("GOOGLE_WEB_CLIENT_ID", "Web Client ID",
                  r"[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com",
                  "1234567890-abc….apps.googleusercontent.com", secret=False),
        ),
        note=("Client Secret cukup disimpan di dashboard Supabase, tidak di .env. "
              "Client Android: lihat docs/NEW_SUPABASE_PROJECT_SETUP.md bagian 2."),
    ),
)

# Diisi otomatis bila kosong. Nilai yang sudah ada tidak pernah ditimpa.
AUTO_SECRETS = (
    "TELEGRAM_DISPATCH_SECRET",
    "WEB_PUSH_DISPATCH_SECRET",
    "CONSULTATION_DISPATCH_SECRET",
    "TELEGRAM_WEBHOOK_SECRET_TOKEN",
)


def find_service(key: str) -> Service | None:
    key = key.strip().lower()
    return next((s for s in SERVICES if s.key == key), None)
