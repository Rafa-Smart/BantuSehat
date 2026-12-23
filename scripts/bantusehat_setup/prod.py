"""``./bantusehat setup prod``: panduan bertahap dari nol sampai produksi (Supabase cloud + HF + Vercel).

Satu sumber daftar secret produksi ada di sini. Panduan tidak pernah mencetak nilai rahasia;
hanya menandai mana yang sudah ada di .env lokal agar bisa disalin ke tempat tujuannya.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from .checks import CHECKS, INVALID, http_get
from .envfile import is_placeholder, read_env
from .wizard import Paths, UI

# (nama di tujuan, nama di .env lokal, wajib?)
Secret = tuple[str, str, bool]

HF_SECRETS: dict[str, tuple[Secret, ...]] = {
    "Inti": (
        ("GEMINI_API_KEY", "GEMINI_API_KEY", True),
        ("SUPABASE_URL", "SUPABASE_URL", True),
        ("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEY", True),
        ("SUPABASE_SECRET_KEY", "SUPABASE_SECRET_KEY", True),
        ("DATA_ENCRYPTION_KEY", "DATA_ENCRYPTION_KEY", True),
    ),
    "Telegram (bila dipakai)": (
        ("TELEGRAM_BOT_TOKEN", "TELEGRAM_BOT_TOKEN", False),
        ("TELEGRAM_BOT_USERNAME", "TELEGRAM_BOT_USERNAME", False),
        ("TELEGRAM_WEBHOOK_SECRET_TOKEN", "TELEGRAM_WEBHOOK_SECRET_TOKEN", False),
        ("TELEGRAM_DISPATCH_SECRET", "TELEGRAM_DISPATCH_SECRET", False),
        ("CONSULTATION_DISPATCH_SECRET", "CONSULTATION_DISPATCH_SECRET", False),
    ),
    "Web Push (bila dipakai)": (
        ("WEB_PUSH_VAPID_PUBLIC_KEY", "WEB_PUSH_VAPID_PUBLIC_KEY", False),
        ("WEB_PUSH_VAPID_PRIVATE_KEY", "WEB_PUSH_VAPID_PRIVATE_KEY", False),
        ("WEB_PUSH_VAPID_SUBJECT", "WEB_PUSH_VAPID_SUBJECT", False),
        ("WEB_PUSH_DISPATCH_SECRET", "WEB_PUSH_DISPATCH_SECRET", False),
    ),
    "Opsional": (
        ("GROQ_API_KEY", "GROQ_API_KEY", False),
        ("DAILY_API_KEY", "DAILY_API_KEY", False),
        ("PUBLIC_WEB_URL", "PUBLIC_WEB_URL", False),
    ),
}
VERCEL_ENV: tuple[Secret, ...] = (
    ("HEALTY_API_URL", "", True),
    ("SUPABASE_URL", "SUPABASE_URL", True),
    ("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEY", True),
    ("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL", True),
)
# GitHub Actions: HEALTY_NOTIFICATION_CRON_SECRET memakai nilai TELEGRAM_DISPATCH_SECRET
# (secret dispatch lain otomatis jatuh ke nilai itu bila kosong).
GITHUB_SECRETS: tuple[Secret, ...] = (
    ("HEALTY_NOTIFICATION_CRON_SECRET", "TELEGRAM_DISPATCH_SECRET", True),
    ("HEALTY_WEB_PUSH_DISPATCH_SECRET", "WEB_PUSH_DISPATCH_SECRET", True),
    ("HEALTY_CONSULTATION_DISPATCH_SECRET", "CONSULTATION_DISPATCH_SECRET", True),
    ("HEALTY_BACKEND_URL", "", True),
)
TOTAL_STEPS = 8
AI_PROVIDERS = ("gemini", "groq", "opencode")


@dataclass
class ProdActions:
    """Pekerjaan nyata disuntik dari CLI supaya panduan ini bisa dites tanpa Docker/jaringan."""
    migrate: Callable[[], int]
    seed: Callable[[], int]
    deploy_backend: Callable[[], int]
    deploy_web: Callable[[], int]
    status: Callable[[], int]
    # Opsional: tanpa ini langkahnya hanya menampilkan petunjuk manual.
    push_hf: Callable[[], Any] | None = None          # -> secrets_sync.SyncResult
    push_github: Callable[[], Any] | None = None      # -> secrets_sync.SyncResult
    add_key: Callable[[str], int] | None = None        # provider -> kode keluar `keys add`
    verify_keys: Callable[[], tuple[bool, str]] | None = None


def all_hf_pairs() -> list[tuple[str, str]]:
    return [(name, source) for group in HF_SECRETS.values() for name, source, _ in group]


def all_secret_names() -> set[str]:
    names = {name for group in HF_SECRETS.values() for name, _, _ in group}
    return names | {name for name, _, _ in VERCEL_ENV} | {name for name, _, _ in GITHUB_SECRETS}


def _show(ui: UI, env: dict[str, str], title: str, secrets: tuple[Secret, ...]) -> None:
    ui.out(f"  {title}")
    for name, source, required in secrets:
        have = not source or not is_placeholder(env.get(source))
        mark = ui.ok if have else (ui.fail if required else ui.dim)
        hint = "" if have else f"  → belum ada di .env ({source}); ./bantusehat setup"
        mark(f"{name}{hint}")


def _step(ui: UI, number: int, title: str) -> None:
    ui.title(f"Langkah {number} dari {TOTAL_STEPS} · {title}")


def _run(ui: UI, label: str, action: Callable[[], int]) -> bool:
    if action() == 0:
        return True
    ui.fail(f"{label} gagal. Perbaiki lalu jalankan ulang ./bantusehat setup prod "
            "(langkah yang sudah selesai aman diulang).")
    return False


def _gate(ui: UI, prompt: str, action: Callable[[], int], label: str) -> bool:
    """Tanya dulu; menolak = lewati langkah ini (bukan berhenti)."""
    if not ui.confirm(prompt, default=True):
        ui.info(f"{label} dilewati.")
        return True
    return _run(ui, label, action)


def run_prod_setup(ui: UI, paths: Paths, actions: ProdActions, get=http_get,
                   interactive: bool = True) -> int:
    if not interactive:
        ui.fail("Setup produksi butuh terminal interaktif.")
        return 1
    env = read_env(paths.env)
    steps = (_supabase, _gemini, _migrate, _seed, _backend, _ai_keys, _web, _final)
    for number, step in enumerate(steps, start=1):
        if not step(ui, number, env, actions, get):
            return 1
        env = read_env(paths.env)
    ui.out("")
    ui.ok("Selesai. Periksa kapan saja dengan ./bantusehat status --prod")
    return 0


def _supabase(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Supabase cloud")
    keys = ("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY")
    if any(is_placeholder(env.get(k)) for k in keys):
        ui.fail("Supabase belum diisi. Buat proyek di supabase.com lalu jalankan ./bantusehat setup supabase.")
        return False
    result = CHECKS["supabase"]({k: env[k] for k in keys}, get)
    if result.status == INVALID:
        ui.fail(result.detail)
        return False
    ui.ok(result.detail)
    return True


def _gemini(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Kunci Gemini (RAG dan chat AI)")
    if not is_placeholder(env.get("GEMINI_API_KEY")):
        ui.ok("GEMINI_API_KEY terisi")
        return True
    ui.warn("GEMINI_API_KEY kosong: korpus RAG tidak bisa di-seed dan fitur AI tidak berfungsi.")
    ui.info("Isi dengan ./bantusehat setup gemini (gratis).")
    return ui.confirm("Lanjut tanpa Gemini?", default=False)


def _migrate(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Skema database (migrasi)")
    ui.out("  Menerapkan scripts/migrations.txt ke Supabase cloud. Butuh connection string database.")
    return _gate(ui, "Terapkan migrasi sekarang?", actions.migrate, "Migrasi")


def _seed(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Data awal (skrining, fasilitas, RAG) + verifikasi")
    return _gate(ui, "Isi data awal sekarang?", actions.seed, "Seed data")


def _report_sync(ui: UI, result: Any, where: str) -> bool:
    if result.error:
        ui.fail(f"{where}: {result.error}")
        return False
    for name in result.sent:
        ui.ok(f"{name} dikirim ke {where}")
    for name in result.kept:
        ui.dim(f"–  {name} sudah ada di {where}; tidak ditimpa")
    for name in result.missing:
        ui.dim(f"–  {name} belum ada di .env; dilewati")
    return True


def _backend(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Backend di Hugging Face Space")
    for title, group in HF_SECRETS.items():
        _show(ui, env, title, group)
    ui.warn("Secret yang SUDAH ADA di Space tidak pernah ditimpa otomatis. DATA_ENCRYPTION_KEY produksi "
            "yang diganti membuat data medis lama tidak terbaca.")
    if actions.push_hf is not None:
        if ui.confirm("Kirim secret yang belum ada di Space sekarang (lewat hf CLI)?", default=True):
            if not _report_sync(ui, actions.push_hf(), "HF Space"):
                ui.info("Isi manual: Space → Settings → Variables and secrets, lalu ulangi langkah ini.")
                return False
    else:
        ui.out("  Isi secret di Space: Settings → Variables and secrets (nilai ada di .env Anda).")
    return _gate(ui, "Dorong kode backend ke Space sekarang?", actions.deploy_backend, "Deploy backend")


def _ai_keys(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Kunci AI untuk rotasi otomatis (tabel ai_provider_keys)")
    ui.out("  Kunci disimpan terenkripsi dengan DATA_ENCRYPTION_KEY .env; backend memutarnya bila kena limit.")
    if actions.add_key is None:
        ui.info("Tambah kapan saja: ./bantusehat keys add gemini|groq|opencode")
        return True
    added = 0
    while True:
        answer = ui.ask("  Tambah kunci untuk (gemini/groq/opencode, Enter = selesai): ").strip().lower()
        if not answer:
            break
        if answer not in AI_PROVIDERS:
            ui.warn("Pilih gemini, groq, atau opencode.")
            continue
        added += actions.add_key(answer) == 0
    if not added:
        ui.info("Tidak ada kunci baru. Backend tetap memakai GEMINI_API_KEY/GROQ_API_KEY dari secret Space.")
        return True
    if actions.verify_keys is None:
        return True
    ui.info("Memastikan backend bisa membaca kunci baru (menunggu cache ±60 detik) ...")
    ok, message = actions.verify_keys()
    (ui.ok if ok else ui.fail)(message)
    if not ok:
        ui.info("Samakan DATA_ENCRYPTION_KEY .env dengan secret Space (jangan ganti nilai di Space bila "
                "sudah ada data), lalu: ./bantusehat keys test")
    return ok


def _web(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Web di Vercel")
    ui.out("  Environment Variables di proyek Vercel (HEALTY_API_URL = URL Space + /api/v1):")
    _show(ui, env, "Vercel", VERCEL_ENV)
    return _gate(ui, "Deploy web ke Vercel sekarang?", actions.deploy_web, "Deploy web")


def _final(ui: UI, n: int, env: dict, actions: ProdActions, get) -> bool:
    _step(ui, n, "Penjadwal pengingat (GitHub Actions) dan pemeriksaan akhir")
    _show(ui, env, "GitHub Actions", GITHUB_SECRETS)
    ui.info("Tiap secret cron harus sama dengan pasangannya di Space (TELEGRAM_/WEB_PUSH_/CONSULTATION_DISPATCH_SECRET); "
            "pemeriksaan akhir membuktikannya.")
    if actions.push_github is not None:
        if ui.confirm("Pasang secret GitHub Actions sekarang (lewat gh CLI)?", default=True):
            if not _report_sync(ui, actions.push_github(), "GitHub Actions"):
                ui.info("Isi manual: Repository → Settings → Secrets and variables → Actions.")
                return False
    else:
        ui.out("  Repository → Settings → Secrets and variables → Actions.")
    return _gate(ui, "Jalankan pemeriksaan produksi sekarang?", actions.status, "Pemeriksaan produksi")
