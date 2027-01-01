"""Logika murni untuk ``./bantusehat db``: target, verifikasi jumlah baris, tautan migrasi.

Tidak memanggil Docker atau mengubah apa pun; semua jaringan lewat ``fetch`` yang bisa
diganti di tes. Alur yang menjalankan perintah ada di ``dbcmd.py``.
"""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import unquote, urlparse

from .envfile import is_placeholder

Fetch = Callable[[str, dict], "tuple[int, str]"]  # (status HTTP, header Content-Range)

MIGRATE_IMAGE = "supabase/postgres:17.6.1.136"


def load_groups(root: Path) -> list[dict]:
    manifest = root / "scripts" / "seed_manifest.json"
    return json.loads(manifest.read_text(encoding="utf-8"))["groups"]


def select_groups(groups: list[dict], wanted: str) -> list[dict]:
    wanted = wanted.lower().strip()
    return [g for g in groups if not wanted or wanted in g["key"] or wanted in g["label"].lower()]


def needs_gemini(groups: list[dict]) -> bool:
    return any(g.get("needs_gemini") for g in groups)


def is_local_url(url: str) -> bool:
    host = urlparse(url).hostname or ""
    return host in ("localhost", "127.0.0.1", "::1")


def host_label(url: str) -> str:
    return urlparse(url).hostname or url


# ─── kunci dan URL Supabase lokal (publik di docker-compose.yml) ──────────────

def local_supabase(root: Path, port: str | None = None) -> tuple[str, str]:
    """URL gateway lokal dan service key yang dipakai compose; tidak ada rahasia di sini.

    Port mengikuti BANTUSEHAT_SUPABASE_PORT, sama seperti yang dipublikasikan ./bantusehat up."""
    from .envfile import local_setting
    port = port or local_setting(root, "BANTUSEHAT_SUPABASE_PORT", "54321")
    text = (root / "docker-compose.yml").read_text(encoding="utf-8")
    match = re.search(r"SERVICE_ROLE_KEY: &service-key (\S+)", text)
    if not match:
        raise ValueError("SERVICE_ROLE_KEY tidak ditemukan di docker-compose.yml")
    return f"http://localhost:{port}", match.group(1)


def local_encryption_key(root: Path) -> str:
    """Kunci enkripsi yang dipakai backend Docker (override: BANTUSEHAT_LOCAL_ENCRYPTION_KEY)."""
    import os
    override = os.environ.get("BANTUSEHAT_LOCAL_ENCRYPTION_KEY", "").strip()
    if override:
        return override
    text = (root / "docker-compose.yml").read_text(encoding="utf-8")
    match = re.search(r"BANTUSEHAT_LOCAL_ENCRYPTION_KEY:-([^}\s]+)\}", text)
    if not match:
        raise ValueError("Kunci enkripsi lokal tidak ditemukan di docker-compose.yml")
    return match.group(1)


# ─── verifikasi jumlah baris ──────────────────────────────────────────────────

def fetch_count(url: str, headers: dict, timeout: float = 20.0) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={**headers, "User-Agent": "bantusehat-db"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.headers.get("Content-Range", "")
    except urllib.error.HTTPError as exc:
        return exc.code, ""
    except (urllib.error.URLError, TimeoutError, OSError):
        return 0, ""


def _auth_headers(key: str) -> dict:
    headers = {"apikey": key, "Prefer": "count=exact"}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {key}"
    return headers


def parse_total(content_range: str) -> int | None:
    match = re.search(r"/(\d+)$", content_range or "")
    return int(match.group(1)) if match else None


@dataclass(frozen=True)
class RowCheck:
    group: str
    label: str
    table: str
    count: int | None
    ok: bool
    detail: str


def count_rows(base: str, key: str, table: str, flt: str, fetch: Fetch) -> tuple[int | None, str]:
    """Jumlah baris (tanpa mengunduh isinya) atau (None, alasan)."""
    query = f"select=*&limit=0{('&' + flt) if flt else ''}"
    status, content_range = fetch(f"{base.rstrip('/')}/rest/v1/{table}?{query}", _auth_headers(key))
    if status == 0:
        return None, "tidak bisa terhubung ke Supabase"
    if status in (401, 403):
        return None, f"kunci ditolak (HTTP {status})"
    if status == 404:
        return None, "tabel belum ada: jalankan ./bantusehat db migrate"
    if status >= 400:
        return None, f"Supabase membalas HTTP {status}"
    total = parse_total(content_range)
    return (total, "") if total is not None else (None, "jumlah baris tidak terbaca dari Supabase")


def verify_groups(groups: list[dict], base: str, key: str, fetch: Fetch = fetch_count) -> list[RowCheck]:
    results: list[RowCheck] = []
    for group in groups:
        for spec in group.get("verify", []):
            total, reason = count_rows(base, key, spec["table"], spec.get("filter", ""), fetch)
            if total is None:
                results.append(RowCheck(group["key"], spec["label"], spec["table"], None, False, reason))
            elif total < spec.get("min", 1):
                results.append(RowCheck(group["key"], spec["label"], spec["table"], total, False,
                                        f"hanya {total} baris, minimal {spec.get('min', 1)}"))
            else:
                results.append(RowCheck(group["key"], spec["label"], spec["table"], total, True, ""))
    return results


def missing_tables(groups: list[dict], base: str, key: str, fetch: Fetch = fetch_count) -> list[str]:
    """Tabel yang belum ada (migrasi belum diterapkan). Seed menolak jalan bila tidak kosong."""
    seen: list[str] = []
    for group in groups:
        for spec in group.get("verify", []):
            table = spec["table"]
            if table in seen:
                continue
            seen.append(table)
    absent = []
    for table in seen:
        status, _ = fetch(f"{base.rstrip('/')}/rest/v1/{table}?select=*&limit=0", _auth_headers(key))
        if status == 404:
            absent.append(table)
    return absent


# ─── migrasi: sambungan database dan perintah Docker ─────────────────────────

def parse_db_url(url: str) -> dict[str, str]:
    """URL Postgres -> variabel PG*. Kata sandi hanya lewat lingkungan proses, tidak lewat argumen."""
    parsed = urlparse((url or "").strip())
    if parsed.scheme not in ("postgres", "postgresql"):
        raise ValueError("Harus diawali postgresql:// (salin dari Supabase → Connect → Session pooler).")
    if not parsed.hostname or not parsed.username or not parsed.password:
        raise ValueError("URL harus memuat host, user, dan kata sandi. Ganti [YOUR-PASSWORD] dengan kata sandi database.")
    if "[" in parsed.password or "YOUR-PASSWORD" in parsed.password.upper():
        raise ValueError("Kata sandi masih berupa placeholder [YOUR-PASSWORD].")
    return {
        "PGHOST": parsed.hostname,
        "PGPORT": str(parsed.port or 5432),
        "PGUSER": unquote(parsed.username),
        "PGPASSWORD": unquote(parsed.password),
        "PGDATABASE": (parsed.path or "/postgres").lstrip("/") or "postgres",
        "PGSSLMODE": "require",
    }


def migration_names(root: Path) -> list[str]:
    names = []
    for raw in (root / "scripts" / "migrations.txt").read_text(encoding="utf-8").splitlines():
        line = raw.split("#", 1)[0].strip()
        if line:
            names.append(line)
    return names


def docker_migrate_command(root: Path, mode: str, pg_env: dict[str, str], upto: str = "") -> list[str]:
    """Nilai rahasia tidak ditulis di argumen: ``-e NAMA`` mengambil dari lingkungan proses."""
    cmd = ["docker", "run", "--rm", "-v", f"{root}:/repo:ro"]
    for name in pg_env:
        cmd += ["-e", name]
    cmd += ["-e", f"MIGRATE_MODE={mode}", "-e", "MIGRATE_GUARD_EXISTING=1"]
    if upto:
        cmd += ["-e", f"MIGRATE_BASELINE_UPTO={upto}"]
    return cmd + ["--entrypoint", "sh", MIGRATE_IMAGE, "/repo/docker/migrate.sh"]


def gemini_ready(env: dict[str, str]) -> bool:
    return not is_placeholder(env.get("GEMINI_API_KEY"))


def embeddings_ready(root: Path, env: dict[str, str]) -> bool:
    """Korpus RAG bisa diisi: punya kunci Gemini, atau vektor bawaan repo (data/embedding_cache.json)."""
    return gemini_ready(env) or (root / "data" / "embedding_cache.json").exists()
