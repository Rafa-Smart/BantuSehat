"""Space Hugging Face milik pengguna sendiri: dibaca dari .env, atau dibuat lewat API bila belum ada.

Tidak ada Space bawaan proyek: tanpa ini deploy orang lain akan menimpa Space pemilik repo.
Token dibaca dari HF_TOKEN atau login CLI ``hf`` dan hanya dikirim ke huggingface.co (lewat header).
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import urllib.error
import urllib.request
from collections.abc import Callable

from .envfile import is_placeholder, read_env, update_env

API = "https://huggingface.co/api"
DEFAULT_NAME = "bantusehat-backend"
_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{1,95}")

Http = Callable[[str, str, str, dict | None], tuple[int, dict]]


def git_url(space: str) -> str:
    return f"https://huggingface.co/spaces/{space}"


def hf_token(env: dict[str, str], run=subprocess.run) -> str:
    """HF_TOKEN dari shell/.env, atau token login CLI ``hf auth token``; kosong bila tidak ada."""
    explicit = os.environ.get("HF_TOKEN") or env.get("HF_TOKEN", "")
    if not is_placeholder(explicit):
        return explicit.strip()
    try:
        out = run(["hf", "auth", "token"], capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.SubprocessError):
        return ""
    return out.stdout.strip() if out.returncode == 0 else ""


def http_json(method: str, url: str, token: str, body: dict | None = None) -> tuple[int, dict]:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": "bantusehat-setup",
    })
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as exc:
        try:
            return exc.code, json.loads(exc.read() or b"{}")
        except ValueError:
            return exc.code, {}
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return 0, {}


def configured_url(env: dict[str, str]) -> str:
    value = os.environ.get("HF_SPACE_URL") or env.get("HF_SPACE_URL", "")
    return "" if is_placeholder(value) else value.strip()


def create_space(name: str, token: str, http: Http = http_json) -> tuple[bool, str]:
    """Buat Space Docker/Gradio kosong; 409 (sudah ada) dianggap berhasil agar aman diulang."""
    code, body = http("POST", f"{API}/repos/create", token,
                      {"type": "space", "name": name, "sdk": "gradio", "private": False})
    if code in (200, 201, 409):
        return True, ""
    return False, (body.get("error") if isinstance(body, dict) else "") or f"HTTP {code}"


def ensure_space(root, ask: Callable[[str], str] | None, say: Callable[[str], None], http: Http = http_json,
                 run=subprocess.run) -> str:
    """Kembalikan URL git Space milik pengguna ("" bila belum bisa); simpan ke .env agar tidak ditanya lagi."""
    env_path = root / ".env"
    env = read_env(env_path)
    existing = configured_url(env)
    if existing:
        return existing
    if ask is None:
        say("HF_SPACE_URL belum diisi. Isi di .env (https://huggingface.co/spaces/<akun>/<nama>) "
            "atau jalankan ./bantusehat deploy backend di terminal interaktif agar Space dibuatkan.")
        return ""
    token = hf_token(env, run)
    if not token:
        say("Belum ada token Hugging Face. Login: hf auth login   (atau isi HF_TOKEN di .env; "
            "buat token Write di https://huggingface.co/settings/tokens)")
        return ""
    code, who = http("GET", f"{API}/whoami-v2", token, None)
    owner = who.get("name", "") if isinstance(who, dict) else ""
    if code != 200 or not owner:
        say("Token Hugging Face ditolak. Buat token Write baru lalu login ulang: hf auth login")
        return ""
    name = ask(f"  Nama Space yang akan dibuat di akun '{owner}' [{DEFAULT_NAME}]: ").strip() or DEFAULT_NAME
    if not _NAME.fullmatch(name):
        say("Nama Space hanya boleh huruf, angka, titik, garis bawah, atau tanda minus.")
        return ""
    created, why = create_space(name, token, http)
    if not created:
        say(f"Space tidak bisa dibuat: {why}")
        return ""
    url = git_url(f"{owner}/{name}")
    update_env(env_path, {"HF_SPACE_URL": url})
    say(f"Space siap: {url} (disimpan ke .env sebagai HF_SPACE_URL)")
    return url
