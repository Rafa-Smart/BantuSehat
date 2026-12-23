"""Alur ``./bantusehat status``: apa yang hidup di laptop, atau (``--prod``) apa yang hidup di produksi."""
from __future__ import annotations

import json

import os
import shutil
import subprocess
import time
from pathlib import Path

from . import diagnose
from .checks import INVALID, VALID, http_get
from .envfile import is_placeholder, read_env
from .wizard import UI

WAKE_TRIES = 6
WAKE_PAUSE = 15


def run_status(ui: UI, root: Path, args: list[str], *, get=http_get, run=subprocess.run,
               sleep=time.sleep, port_open=None) -> int:
    flags = set(args)
    env = read_env(root / ".env")
    if "--prod" in flags or "--wake" in flags:
        return _prod(ui, root, env, "--wake" in flags, get, run, sleep)
    return _local(ui, get, port_open or _port_open, root)


def _port_open(port: str) -> bool:
    import socket
    try:
        with socket.create_connection(("127.0.0.1", int(port)), timeout=1):
            return True
    except (OSError, ValueError):
        return False


def _local(ui: UI, get, port_open=_port_open, root: Path | None = None) -> int:
    from .localenv import READY, READY_NO_AI, up_ready_state
    from .envfile import local_setting
    base = root or Path(".")
    web = local_setting(base, "BANTUSEHAT_WEB_PORT", "3000")
    api = local_setting(base, "BANTUSEHAT_API_PORT", "8000")
    sb = local_setting(base, "BANTUSEHAT_SUPABASE_PORT", "54321")
    ui.title("Status · laptop ini")
    up = 0

    # Next.js dev mengompilasi saat permintaan pertama (bisa >8 dtk): cukup cek port terbuka.
    web_url = f"http://localhost:{web}"
    if port_open(web):
        ui.ok(f"{'Web':<20} berjalan  ({web_url})")
        up += 1
    else:
        ui.dim(f"–  {'Web':<20} tidak berjalan  ({web_url})")

    ready_url = f"http://localhost:{api}/api/v1/ready"
    code, body = get(ready_url, {})
    state = up_ready_state(code, body)
    if code == 0:
        ui.dim(f"–  {'Backend':<20} tidak berjalan  ({ready_url})")
    elif code == 404:
        ui.warn(f"{'Backend':<20} port dipakai proses lain, bukan backend BantuSehat (/ready → 404)")
    elif state == READY:
        ui.ok(f"{'Backend':<20} siap  ({ready_url})")
        up += 1
    elif state == READY_NO_AI:
        ui.ok(f"{'Backend':<20} siap tanpa AI (GEMINI_API_KEY kosong)  ({ready_url})")
        up += 1
    else:
        ui.warn(f"{'Backend':<20} hidup tetapi belum siap (HTTP {code}) → ./bantusehat logs backend")
        up += 1

    sb_url = f"http://localhost:{sb}/rest/v1/"
    if get(sb_url, {})[0]:
        ui.ok(f"{'Supabase lokal':<20} berjalan  ({sb_url})")
        up += 1
    else:
        ui.dim(f"–  {'Supabase lokal':<20} tidak berjalan  ({sb_url})")
    if not up:
        ui.info("Tidak ada yang berjalan. Mulai dengan ./bantusehat up atau ./bantusehat dev")
    return 0


def _ai_keys(ui: UI, body: bytes) -> int:
    """Hitungan kunci AI per penyedia dari /ready (tanpa isi kunci). Backend lama tanpa bidang ini: dilewati."""
    try:
        counts = json.loads(body.decode("utf-8")).get("ai_keys") or {}
    except (ValueError, AttributeError):
        return 0
    problems = 0
    for provider, c in counts.items():
        line = (f"Kunci {provider}: {c.get('active', 0)} aktif, {c.get('cooling', 0)} cooldown, "
                f"{c.get('invalid', 0)} ditolak, {c.get('undecryptable', 0)} tak terbaca")
        if c.get("undecryptable"):
            ui.fail(line + " (DATA_ENCRYPTION_KEY backend beda dari saat kunci disimpan)")
            problems += 1
        elif provider == "gemini" and not c.get("active"):
            ui.fail(line + ": embedding RAG mati bila tidak ada kunci Gemini aktif")
            problems += 1
        elif c.get("active"):
            ui.ok(line)
        else:
            ui.dim(line)
    return problems


def _prod(ui: UI, root: Path, env: dict, wake: bool, get, run, sleep) -> int:
    base = diagnose.backend_url(env)
    ui.title(f"Status · produksi ({base})")
    problems = 0
    if not _backend_alive(ui, base, wake, get, sleep):
        return 1
    secret = env.get("TELEGRAM_DISPATCH_SECRET", "")
    # Detail (hitungan kunci AI, inventaris data) hanya untuk operator yang mengirim secret cron.
    code, body = get(f"{base}/api/v1/ready", {"X-Cron-Secret": secret} if secret else {})
    if code == 200:
        ui.ok("Backend siap (/ready)")
    else:
        ui.fail(f"Backend hidup tetapi /ready membalas HTTP {code}: konfigurasi atau database bermasalah")
        problems += 1
    problems += _ai_keys(ui, body)
    problems += _supabase(ui, env, get)
    problems += _telegram(ui, env, base, get)
    problems += _github(ui, root, run)
    problems += _local_gaps(ui, env)
    ui.out("")
    (ui.fail if problems else ui.ok)(
        f"{problems} masalah perlu ditangani." if problems else "Produksi tampak sehat.")
    return 1 if problems else 0


def _backend_alive(ui: UI, base: str, wake: bool, get, sleep) -> bool:
    tries = WAKE_TRIES if wake else 1
    for attempt in range(1, tries + 1):
        code, _ = get(f"{base}/api/v1/health", {})
        if 0 < code < 500:
            ui.ok(f"Backend aktif (HTTP {code})")
            return True
        if attempt < tries:
            ui.warn(f"Percobaan {attempt}/{tries}: belum merespons, menunggu {WAKE_PAUSE} detik …")
            sleep(WAKE_PAUSE)
    ui.fail("Backend tidak merespons." + ("" if wake else " HF Space gratis tidur saat sepi: coba --wake."))
    return False


def _supabase(ui: UI, env: dict, get) -> int:
    url = env.get("SUPABASE_URL", "")
    if is_placeholder(url):
        ui.warn("SUPABASE_URL belum diisi di .env; Supabase cloud tidak diperiksa.")
        return 0
    key = env.get("SUPABASE_PUBLISHABLE_KEY", "")
    code, _ = get(f"{url.rstrip('/')}/rest/v1/", {"apikey": key})
    if code == 0:
        ui.fail("Supabase cloud tidak terjangkau.")
        return 1
    ui.ok(f"Supabase cloud terjangkau (HTTP {code})")
    return 0


def _telegram(ui: UI, env: dict, base: str, get) -> int:
    token = env.get("TELEGRAM_BOT_TOKEN", "")
    if is_placeholder(token):
        ui.dim("–  Telegram: TELEGRAM_BOT_TOKEN kosong di .env laptop; webhook produksi tidak diperiksa (token di HF Space tidak terbaca dari sini)")
        return 0
    expected = env.get("TELEGRAM_WEBHOOK_PUBLIC_URL") or f"{base}/api/v1/telegram/webhook"
    result = diagnose.webhook_state(token, expected, get)
    (ui.ok if result.status == VALID else ui.fail if result.status == INVALID else ui.warn)(
        f"Telegram: {result.detail}")
    return 1 if result.status == INVALID else 0


def _github(ui: UI, root: Path, run) -> int:
    if not shutil.which("gh"):
        ui.dim("–  GitHub: gh tidak terpasang; secret cron tidak diperiksa")
        return 0
    done = run(["gh", "secret", "list"], cwd=root, capture_output=True, text=True, check=False)
    if done.returncode != 0:
        ui.dim("–  GitHub: gh belum login atau repo belum punya remote; secret cron tidak diperiksa")
        return 0
    missing = diagnose.missing_github_secrets(done.stdout or "")
    if missing:
        ui.fail("GitHub Actions belum punya secret: " + ", ".join(missing) +
                " (pengingat tidak akan terkirim)")
        return 1
    ui.ok("Secret cron GitHub Actions lengkap")
    return 0


def _local_gaps(ui: UI, env: dict) -> int:
    gaps = diagnose.auto_gaps(env)
    if gaps:
        ui.warn("Kunci internal kosong di .env (dibuat otomatis oleh ./bantusehat setup): " + ", ".join(gaps))
    return 0
