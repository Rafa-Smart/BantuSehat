"""Prasyarat ``up`` dan ``dev`` yang bisa dipenuhi atau diperiksa tanpa bertanya.

- ``ensure_local_env``: buat .env/web/.env.local dari template bila belum ada, lalu isi kunci internal
  yang kosong (enkripsi, secret dispatch, VAPID). Tidak pernah menimpa nilai yang sudah ada.
- ``docker_problem``: Docker tidak terpasang, plugin compose hilang, daemon mati, atau izin ditolak.
- ``cloud_supabase_problem``: ``dev`` butuh Supabase yang bisa dijangkau (cloud, atau stack ``up``).
"""
from __future__ import annotations

import json
import secrets
import subprocess
from collections.abc import Callable
from urllib.parse import urlparse

from .autogen import generate_missing
from .envfile import is_placeholder, read_env, update_env

MODE_KEY = "BANTUSEHAT_MODE"
DEMO_PASSWORD_KEY = "BANTUSEHAT_DEMO_PASSWORD"  # sandi akun demo lokal, acak per laptop


def ensure_local_env(ui, paths, mode: str = "") -> list[str]:
    """Kembalikan nama kunci yang baru dibuat. Hanya mencetak apa yang berubah."""
    for src, dst, label in ((paths.env_example, paths.env, ".env"),
                            (paths.web_env_example, paths.web_env, "web/.env.local")):
        if not dst.exists() and src.exists():
            dst.write_text(src.read_text(encoding="utf-8"), encoding="utf-8")
            ui.ok(f"{label} dibuat dari template")
    if not paths.env.exists():
        paths.env.write_text("", encoding="utf-8")
    env = read_env(paths.env)
    values, notes = generate_missing(env, paths.venv_python)
    if is_placeholder(env.get(DEMO_PASSWORD_KEY)):
        values[DEMO_PASSWORD_KEY] = secrets.token_urlsafe(12)
    if mode and env.get(MODE_KEY, "") not in ("docker", "cloud"):
        values[MODE_KEY] = mode
    if values:
        update_env(paths.env, values)
    created = [k for k in values if k != MODE_KEY]
    for key in created:
        ui.ok(f"{key} dibuat otomatis (sekali saja; tidak pernah ditimpa)")
    for note in notes:
        ui.warn(note)
    return created


def docker_problem(run: Callable[..., subprocess.CompletedProcess], which: Callable[[str], str | None]) -> str:
    """Pesan yang bisa ditindaklanjuti, atau "" bila Docker siap."""
    if not which("docker"):
        return "Docker belum terpasang. Pasang Docker Desktop (macOS/Windows) atau Docker Engine (Linux)."
    try:
        version = run(["docker", "compose", "version"], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return "Perintah docker tidak bisa dijalankan."
    if version.returncode != 0:
        return "Plugin 'docker compose' (v2) belum terpasang. Pasang docker-compose-plugin."
    try:
        info = run(["docker", "info"], capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired:
        return "Docker tidak menjawab dalam 30 detik. Mulai ulang Docker lalu coba lagi."
    except (OSError, subprocess.SubprocessError):
        return "Perintah docker tidak bisa dijalankan."
    if info.returncode != 0:
        detail = (info.stderr or "").lower()
        if "permission denied" in detail:
            return ("Akses ke Docker ditolak. Linux: sudo usermod -aG docker $USER, lalu logout/login "
                    "(atau jalankan Docker Desktop).")
        return "Docker terpasang tetapi belum berjalan. Buka Docker Desktop / jalankan: sudo systemctl start docker"
    return ""


def _secret_key(env: dict[str, str]) -> str:
    for name in ("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"):
        if not is_placeholder(env.get(name)):
            return env[name]
    return ""


def cloud_supabase_problem(env: dict[str, str], port_busy: Callable[[str], bool]) -> str:
    """``dev`` memakai Supabase dari .env. Kosong/placeholder, atau URL lokal yang tidak hidup = masalah."""
    url = env.get("SUPABASE_URL", "")
    if is_placeholder(url) or not _secret_key(env):
        return ("dev memakai Supabase dari .env, tetapi SUPABASE_URL/secret key belum diisi. "
                "Isi: ./bantusehat setup cloud — atau jalankan semuanya lokal: ./bantusehat up")
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if host in ("localhost", "127.0.0.1", "::1"):
        port = str(parsed.port or (443 if parsed.scheme == "https" else 80))
        if not port_busy(port):
            return (f"SUPABASE_URL menunjuk Supabase lokal ({host}:{port}) yang tidak berjalan. "
                    "Jalankan ./bantusehat up dulu, atau isi Supabase cloud: ./bantusehat setup cloud")
    return ""


READY, READY_NO_AI, WAITING = "ready", "ready_no_ai", "waiting"


def up_ready_state(code: int, body: bytes) -> str:
    """Arti /ready bagi ``up``. Produksi mewajibkan Gemini; jalur A tidak, jadi 503 yang hanya
    karena ``gemini: false`` berarti aplikasi sudah bisa dipakai tanpa fitur AI."""
    if code == 200:
        return READY
    try:
        checks = json.loads(body.decode("utf-8")).get("checks", {})
    except (ValueError, AttributeError, UnicodeDecodeError):
        return WAITING
    if not isinstance(checks, dict) or not checks:
        return WAITING
    failing = {name for name, ok in checks.items() if not ok}
    return READY_NO_AI if failing == {"gemini"} else WAITING


# Compose me-mount volume ke /app/node_modules dan /app/.next di dalam bind mount ./web.
# Docker lalu membuat folder kosong MILIK ROOT di laptop bila folder itu belum ada: npm/next di
# laptop (jalur B) gagal menulis, dan "web/node_modules ada" jadi bukti palsu.
WEB_MOUNTPOINTS = ("node_modules", ".next")


def prepare_web_mountpoints(web_dir) -> None:
    """Sebelum compose up: buat folder titik mount sebagai milik pengguna, bukan root."""
    for name in WEB_MOUNTPOINTS:
        (web_dir / name).mkdir(exist_ok=True)


def repair_web_mountpoints(web_dir) -> list[str]:
    """Hapus folder titik mount KOSONG yang tidak bisa ditulis (aman: kosong, induknya milik kita).
    Kembalikan pesan untuk folder tak tertulis yang berisi (butuh tindakan manual)."""
    import os
    problems = []
    for name in WEB_MOUNTPOINTS:
        path = web_dir / name
        if not path.is_dir() or os.access(path, os.W_OK):
            continue
        try:
            if any(path.iterdir()):
                problems.append(f"web/{name} milik pengguna lain (biasanya root dari Docker). "
                                f"Perbaiki: sudo chown -R $USER web/{name}")
                continue
            path.rmdir()
        except OSError as exc:
            problems.append(f"web/{name} tidak bisa diperbaiki otomatis ({exc.strerror}). "
                            f"Perbaiki: sudo rm -rf web/{name}")
    return problems


def web_deps_installed(web_dir) -> bool:
    """Folder node_modules saja tidak cukup (bisa folder kosong titik mount Docker)."""
    return (web_dir / "node_modules" / ".bin" / "next").exists()


def targets_local_docker(env: dict[str, str], compose_service_key: str) -> bool:
    """dev diarahkan ke Supabase stack ./bantusehat up (alamat lokal + service key compose)."""
    host = (urlparse(env.get("SUPABASE_URL", "")).hostname or "").lower()
    return host in ("localhost", "127.0.0.1", "::1") and _secret_key(env) == compose_service_key


def dev_encryption_overrides(env: dict[str, str], root) -> dict[str, str]:
    """Data di Supabase Docker dienkripsi dengan kunci lokal compose, bukan DATA_ENCRYPTION_KEY .env.
    Tanpa ini dev terhadap stack lokal gagal mendekripsi profil medis."""
    from . import dbops
    _, service = dbops.local_supabase(root)
    if not targets_local_docker(env, service):
        return {}
    return {"DATA_ENCRYPTION_KEY": dbops.local_encryption_key(root),
            "DATA_ENCRYPTION_KEYS": "", "DATA_ENCRYPTION_ACTIVE_KEY_ID": ""}
