"""Kirim secret dari .env ke HF Space dan GitHub Actions, aman untuk diulang.

Aturan yang dijaga di sini:
- nilai tidak pernah masuk argumen proses atau dicetak: dikirim lewat stdin;
- secret yang SUDAH ADA di Space tidak pernah ditimpa. Menimpa DATA_ENCRYPTION_KEY produksi
  membuat semua data medis lama tidak terbaca, jadi ganti nilai lama hanya boleh manual;
- nilai placeholder/kosong tidak dikirim;
- kecocokan secret laptop vs backend dibuktikan lewat /ready mode operator, bukan ditebak.
"""
from __future__ import annotations

import json
import subprocess
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field

from .envfile import is_placeholder

Run = Callable[..., subprocess.CompletedProcess]
HttpGet = Callable[[str, dict], tuple[int, bytes]]

# Tidak pernah dikirim otomatis bila Space sudah punya nilainya (lihat docstring modul).
NEVER_OVERWRITE = frozenset({"DATA_ENCRYPTION_KEY", "DATA_ENCRYPTION_KEYS", "DATA_ENCRYPTION_ACTIVE_KEY_ID"})


def space_id(git_url: str) -> str:
    """``https://huggingface.co/spaces/owner/name(.git)`` -> ``owner/name``."""
    tail = git_url.strip().rstrip("/").removesuffix(".git").split("/spaces/", 1)
    return tail[1] if len(tail) == 2 else ""


def space_host(space: str) -> str:
    """``owner/name`` -> ``https://owner-name.hf.space`` (aturan subdomain HF: huruf kecil, . dan _ jadi -)."""
    if "/" not in space:
        return ""
    slug = space.lower().replace("/", "-").replace("_", "-").replace(".", "-")
    return f"https://{slug}.hf.space"


def hf_secret_names(run: Run, space: str) -> set[str] | None:
    """Nama secret yang sudah ada di Space; None bila hf tidak terpasang/belum login/Space tak bisa dibaca."""
    try:
        result = run(["hf", "spaces", "secrets", "ls", space], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    if result.returncode != 0:
        return None
    names = set()
    for line in result.stdout.splitlines():
        first = line.split("\t")[0].split(" ")[0].strip()
        if first and first.isupper() and first.replace("_", "").isalnum():
            names.add(first)
    return names


@dataclass
class SyncResult:
    sent: list[str] = field(default_factory=list)
    kept: list[str] = field(default_factory=list)      # sudah ada di tujuan, tidak disentuh
    missing: list[str] = field(default_factory=list)   # belum ada di .env
    error: str = ""

    @property
    def ok(self) -> bool:
        return not self.error


def plan_hf(env: dict[str, str], wanted: Iterable[tuple[str, str]], existing: set[str]) -> SyncResult:
    """Tentukan apa yang dikirim. ``wanted`` = (nama di Space, nama di .env)."""
    plan = SyncResult()
    for target, source in wanted:
        if target in existing:
            plan.kept.append(target)
        elif is_placeholder(env.get(source)):
            plan.missing.append(target)
        else:
            plan.sent.append(target)
    return plan


def push_hf(run: Run, space: str, env: dict[str, str], wanted: list[tuple[str, str]]) -> SyncResult:
    existing = hf_secret_names(run, space)
    if existing is None:
        return SyncResult(error="hf CLI tidak tersedia atau belum login (jalankan: hf auth login, token Write)")
    plan = plan_hf(env, wanted, existing)
    if not plan.sent:
        return plan
    sources = dict(wanted)
    body = "".join(f"{name}={env[sources[name]]}\n" for name in plan.sent)
    try:
        result = run(["hf", "spaces", "secrets", "add", space, "--secrets-file", "-"],
                     input=body, capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.SubprocessError) as exc:
        return SyncResult(error=f"hf gagal dijalankan ({type(exc).__name__})")
    if result.returncode != 0:
        return SyncResult(error="hf menolak penambahan secret (izin token harus Write)")
    return plan


def push_github(run: Run, pairs: list[tuple[str, str]]) -> SyncResult:
    """``pairs`` = (nama secret, nilai). Secret GitHub boleh ditimpa: nilainya selalu dari .env/URL."""
    done = SyncResult()
    for name, value in pairs:
        if not value or is_placeholder(value):
            done.missing.append(name)
            continue
        try:
            result = run(["gh", "secret", "set", name], input=value, capture_output=True, text=True, timeout=60)
        except (OSError, subprocess.SubprocessError) as exc:
            return SyncResult(sent=done.sent, error=f"gh gagal dijalankan ({type(exc).__name__})")
        if result.returncode != 0:
            return SyncResult(sent=done.sent, error="gh menolak (jalankan: gh auth login, dan pastikan repo GitHub benar)")
        done.sent.append(name)
    return done


# ─── bukti kecocokan laptop vs backend ────────────────────────────────────────

def operator_ready(get: HttpGet, base: str, dispatch_secret: str) -> tuple[int, dict | None, bool]:
    """(kode HTTP, payload, secret cocok?). Backend hanya membuka ``schema_checks`` bagi secret yang benar."""
    code, body = get(f"{base}/api/v1/ready", {"X-Cron-Secret": dispatch_secret} if dispatch_secret else {})
    try:
        payload = json.loads(body.decode("utf-8"))
    except (ValueError, AttributeError):
        return code, None, False
    if not isinstance(payload, dict):
        return code, None, False
    return code, payload, bool(dispatch_secret) and "schema_checks" in payload


def wait_keys_readable(get: HttpGet, base: str, dispatch_secret: str, sleep=time.sleep,
                       attempts: int = 8, interval: float = 10.0) -> tuple[bool, str]:
    """Pastikan tidak ada kunci tabel yang gagal didekripsi backend.

    Backend memuat ulang tabel tiap ±60 dtk, jadi "lulus" baru sah setelah masa itu lewat
    (``attempts * interval`` > 60). Gagal didekripsi = langsung berhenti dengan penjelasan.
    """
    seen = False
    for attempt in range(attempts):
        _, payload, matched = operator_ready(get, base, dispatch_secret)
        if payload is not None and not matched:
            return False, "TELEGRAM_DISPATCH_SECRET laptop berbeda dari backend; hitungan kunci tidak bisa dibaca"
        counts = (payload or {}).get("ai_keys")
        if isinstance(counts, dict):
            seen = True
            broken = {p: c.get("undecryptable", 0) for p, c in counts.items() if c.get("undecryptable")}
            if broken:
                return False, ("kunci tidak terbaca di backend: "
                               + ", ".join(f"{p}={n}" for p, n in broken.items())
                               + ". DATA_ENCRYPTION_KEY laptop BERBEDA dari secret HF Space")
        if attempt < attempts - 1:
            sleep(interval)
    if not seen:
        return False, "backend belum melaporkan ai_keys (versi backend lama? jalankan ./bantusehat deploy backend)"
    return True, "semua kunci di tabel terbaca oleh backend"
