"""Pemasangan dependensi dan ./bantusehat doctor."""
import sys
import subprocess
import shutil

from .cli_common import BOLD, DIM, R, ROOT, _is_placeholder, _setup_pkg, _sh, fail, info, ok, read_env, step, warn


def _install_dependencies():
    # Python venv
    step("Backend — Python virtual environment")
    venv = ROOT / ".venv"
    if not venv.exists():
        info("Membuat .venv ...")
        _sh([sys.executable, "-m", "venv", str(venv)])
        ok(".venv dibuat")
    else:
        ok(".venv sudah ada")

    info("Memasang dependensi backend ...")
    _sh([str(venv / "bin" / "pip"), "install", "-q", "-r",
         str(ROOT / "backend" / "requirements.txt")])
    # Ruff dipakai ./bantusehat lint; tanpa ini lint backend akan terlewat diam-diam.
    _sh([str(venv / "bin" / "pip"), "install", "-q", "ruff"])
    ok("Dependensi backend terpasang")

    # Web
    step("Web — npm install")
    if shutil.which("npm"):
        from bantusehat_setup import localenv
        for problem in localenv.repair_web_mountpoints(ROOT / "web"):
            warn(problem)
        _sh(["npm", "ci", "--prefer-offline"], cwd=ROOT / "web")
        ok("Dependensi web terpasang")
    else:
        warn("npm tidak ditemukan — lewati web setup")

    # Mobile
    step("Mobile — flutter pub get")
    if shutil.which("flutter"):
        _sh(["flutter", "pub", "get"], cwd=ROOT / "mobile")
        ok("Dependensi mobile terpasang")
    else:
        warn("flutter tidak ditemukan — lewati mobile setup")


REQUIRED_ENV = [
    ("SUPABASE_URL",             "URL proyek Supabase"),
    ("SUPABASE_PUBLISHABLE_KEY", "Publishable key Supabase"),
    ("GEMINI_API_KEY",           "API key Google AI Studio"),
    ("GEMINI_MODEL",             "Model Gemini (harus: gemini-2.5-flash)"),
    ("DATA_ENCRYPTION_KEY",      "Kunci enkripsi AES-256-GCM profil medis"),
]


OPTIONAL_ENV = [
    ("DAILY_API_KEY",             "Daily.co — konsultasi video"),
    ("TELEGRAM_BOT_TOKEN",        "Telegram bot @BantuSehatBot"),
    ("WEB_PUSH_VAPID_PUBLIC_KEY", "VAPID key Web Push"),
    ("GROQ_API_KEY",              "Groq Cloud — LLM backup"),
]


def _doctor_internal(env):
    """Kunci internal dan kunci di .env.example yang belum ada di .env (peringatan, bukan galat)."""
    _setup_pkg()
    from bantusehat_setup import diagnose
    print(f"\n  {BOLD}Kunci internal dan template:{R}")
    gaps = diagnose.auto_gaps(env)
    if gaps:
        warn("Kosong, dibuat otomatis oleh ./bantusehat setup: " + ", ".join(gaps))
    else:
        ok("Kunci internal lengkap (enkripsi, secret dispatch, VAPID)")
    missing = diagnose.template_gaps(env, read_env(ROOT / ".env.example"))
    if missing:
        shown = ", ".join(missing[:8]) + (" …" if len(missing) > 8 else "")
        warn(f"{len(missing)} kunci di .env.example belum ada di .env: {shown}")


def _doctor_live(env):
    """Uji kunci yang terisi ke penyedianya. Mengembalikan True bila ada yang ditolak."""
    _setup_pkg()
    from bantusehat_setup import diagnose
    from bantusehat_setup.checks import INVALID, VALID
    print(f"\n  {BOLD}Uji kunci langsung ke penyedia (--live):{R}")
    results = diagnose.live_results(env)
    if not results:
        warn("Tidak ada kunci terisi yang bisa diuji")
    rejected = False
    for svc, res in results:
        if res.status == VALID:
            ok(f"{svc.title:<44} {DIM}{res.detail}{R}")
        elif res.status == INVALID:
            fail(f"{svc.title:<44} {res.detail}")
            rejected = True
        else:
            warn(f"{svc.title:<44} {DIM}{res.detail}{R}")
    return rejected


def cmd_doctor(args):
    step("Doctor — Pemeriksaan Lingkungan Pengembangan")
    has_errors = False
    # Jalur A (up) hanya butuh Docker; Python/Node di laptop baru wajib untuk jalur B/C.
    docker_mode = read_env().get("BANTUSEHAT_MODE", "") == "docker"
    if docker_mode:
        info("Mode: docker (./bantusehat up). Python/Node di laptop tidak wajib; Docker wajib.")

    # Tools
    print(f"\n  {BOLD}Perangkat yang dibutuhkan:{R}")
    for binary, label, min_ver in [
        ("python3", "Python 3.11+", None),
        ("node",    "Node.js 18+",  None),
        ("npm",     "npm",          None),
        ("git",     "Git",          None),
        ("flutter", "Flutter 3.x",  None),
    ]:
        found = shutil.which(binary)
        if found:
            try:
                res = _sh([binary, "--version"], capture=True, check=False)
                ver = (res.stdout or res.stderr or "").strip().splitlines()[0]
                ok(f"{label:<26} {DIM}{ver}{R}")
            except Exception:
                ok(f"{label}")
        else:
            if binary == "flutter":
                warn(f"{label:<26} {DIM}Tidak ditemukan — mobile build tidak tersedia{R}")
            elif docker_mode and binary in ("node", "npm"):
                warn(f"{label:<26} {DIM}Tidak ditemukan — hanya perlu untuk dev/test web{R}")
            else:
                fail(f"{label:<26} Tidak ditemukan")
                has_errors = True

    if sys.version_info < (3, 11):
        fail(f"Python {sys.version.split()[0]} terlalu lama; butuh 3.11+")
        has_errors = True
    _setup_pkg()
    from bantusehat_setup import localenv
    docker_issue = localenv.docker_problem(subprocess.run, shutil.which)
    if not docker_issue:
        ok(f"{'Docker + Compose':<26} {DIM}berjalan{R}")
    elif docker_mode:
        fail(f"{'Docker':<26} {docker_issue}")
        has_errors = True
    else:
        warn(f"{'Docker':<26} {DIM}{docker_issue} (./bantusehat up tidak tersedia){R}")

    # Venv & deps
    print(f"\n  {BOLD}Dependensi Terpasang:{R}")
    for path, label, fix in [
        (ROOT / ".venv",             ".venv (Python)",          "setup"),
        (ROOT / "web/node_modules/.bin/next", "web/node_modules (Next.js terpasang)", "setup"),
    ]:
        if path.exists():
            ok(f"{label}")
        elif docker_mode:
            warn(f"{label} tidak ada — tidak dibutuhkan untuk ./bantusehat up")
        else:
            fail(f"{label} tidak ada")
            warn("  Perbaiki dengan: ./bantusehat setup")
            has_errors = True

    flutter_tool = ROOT / "mobile" / ".dart_tool"
    if flutter_tool.exists():
        ok("mobile/.dart_tool (Flutter packages)")
    else:
        warn("mobile/.dart_tool belum ada — jalankan: ./bantusehat setup")

    # .env
    print(f"\n  {BOLD}Konfigurasi .env (wajib):{R}")
    env = read_env()
    if not (ROOT / ".env").exists():
        fail(".env tidak ditemukan")
        warn("Jalankan ./bantusehat setup lalu isi variabel yang diperlukan")
        has_errors = True
    else:
        for key, label in REQUIRED_ENV:
            val = env.get(key, "")
            if docker_mode and key.startswith("SUPABASE_"):
                ok(f"{key:<42} {DIM}disediakan Docker (Supabase lokal){R}")
                continue
            if docker_mode and key == "GEMINI_API_KEY" and _is_placeholder(val):
                warn(f"{key:<42} {DIM}Kosong — chat AI mati (korpus RAG tetap terisi dari cache bawaan) → ./bantusehat setup gemini{R}")
                continue
            if _is_placeholder(val):
                fail(f"{key:<42} {DIM}Belum diisi — {label} → ./bantusehat setup{R}")
                has_errors = True
            else:
                # Jangan cetak potongan awal secret; cukup 4 karakter terakhir.
                masked = val if key in ("SUPABASE_URL", "GEMINI_MODEL") else _setup_pkg()[0].mask(val)
                ok(f"{key:<42} {DIM}{masked}{R}")

        print(f"\n  {BOLD}Konfigurasi .env (opsional):{R}")
        for key, label in OPTIONAL_ENV:
            val = env.get(key, "")
            if _is_placeholder(val):
                warn(f"{key:<42} {DIM}Kosong — {label}{R}")
            else:
                ok(f"{key:<42} {DIM}✓ terisi{R}")

    # Gemini model sanity check
    gemini_model = env.get("GEMINI_MODEL", "")
    if gemini_model and gemini_model != "gemini-2.5-flash":
        warn(f"GEMINI_MODEL={gemini_model!r} — disarankan: gemini-2.5-flash")

    if (ROOT / ".env").exists():
        _doctor_internal(env)
        if "--live" in args and _doctor_live(env):
            has_errors = True

    print()
    if has_errors:
        fail(f"{BOLD}Ada masalah. Perbaiki di atas sebelum development.{R}")
        info("Jalankan ./bantusehat setup untuk memperbaiki sebagian besar masalah")
        sys.exit(1)
    else:
        ok(f"{BOLD}Semua pemeriksaan lolos! Lingkungan siap.{R}")
        info("Mulai: ./bantusehat up (semua di laptop) atau ./bantusehat dev (Supabase cloud)\n")
