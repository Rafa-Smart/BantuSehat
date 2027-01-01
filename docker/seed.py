"""Seed otomatis untuk Supabase lokal (layanan `seed` di docker-compose.yml).

- Seeder asli di scripts/ dipakai apa adanya. Mereka membaca <root>/.env, jadi
  job ini bekerja di salinan repo (/work) dengan .env miliknya sendiri; .env
  developer di laptop tidak pernah disentuh.
- Setiap kelompok hanya dijalankan ulang bila data sumbernya berubah (sidik
  jari disimpan di volume /state, ikut terhapus saat `docker compose down -v`).
- Seeder korpus AI butuh GEMINI_API_KEY untuk embedding. Tanpa kunci, kelompok
  itu dilewati dengan pesan jelas; aplikasi tetap berjalan.
- Kegagalan seed tidak menghentikan stack: job selalu keluar 0 dan melapor.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

SRC, WORK, STATE = Path("/src"), Path("/work"), Path("/state")
GATEWAY = os.environ["SUPABASE_URL"].rstrip("/")
SERVICE_KEY = os.environ["SUPABASE_SECRET_KEY"]
ANON_KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]
_RAW_GEMINI = os.environ.get("GEMINI_API_KEY", "").strip()
# Nilai contoh dari .env.example (mis. "AIzaSy...") bukan kunci: anggap kosong agar korpus
# dilewati dengan jelas, bukan dicoba lalu "sebagian gagal". Penanda sama dengan backend.
_PLACEHOLDER_MARKERS = ("...", "your-", "your_", "replace-me", "changeme", "placeholder")
GEMINI_KEY = "" if any(m in _RAW_GEMINI.lower() for m in _PLACEHOLDER_MARKERS) else _RAW_GEMINI

# Kelompok seed dibaca dari scripts/seed_manifest.json, daftar yang sama dengan ./bantusehat seed.
# Setiap kelompok: (nama, butuh Gemini, [(skrip, argumen)], sumber sidik jari).
def load_groups() -> list[tuple[str, bool, list[tuple[str, list[str]]], list[str]]]:
    manifest = json.loads((SRC / "scripts" / "seed_manifest.json").read_text(encoding="utf-8"))
    return [
        (g["name"], g["needs_gemini"], [(s["script"], s["args"]) for s in g["steps"]], g["sources"])
        for g in manifest["groups"]
    ]


GROUPS = load_groups()

# Akun demo HANYA untuk Supabase lokal. Sandi tidak ada di kode: dibuat acak oleh ./bantusehat up
# (BANTUSEHAT_DEMO_PASSWORD di .env). Tanpa nilai itu, akun demo tidak dibuat.
DEMO_PASSWORD = os.environ.get("BANTUSEHAT_DEMO_PASSWORD", "")
DEMO_ACCOUNTS = [
    {"email": "pasien.demo@example.com", "name": "Pasien Demo", "doctor": False},
    {"email": "dokter.demo@example.com", "name": "dr. Demo Lokal", "doctor": True},
]


def say(msg: str) -> None:
    print(msg, flush=True)


def fingerprint(paths: list[str]) -> str:
    digest = hashlib.sha256()
    for rel in paths:
        root = SRC / rel
        files = sorted(p for p in root.rglob("*") if p.is_file()) if root.is_dir() else [root]
        for f in files:
            if "__pycache__" in f.parts:
                continue
            digest.update(str(f.relative_to(SRC)).encode())
            digest.update(f.read_bytes())
    return digest.hexdigest()


def prepare_workdir() -> None:
    if WORK.exists():
        shutil.rmtree(WORK)
    # Hanya yang dibutuhkan seeder; .venv/node_modules milik laptop tidak ikut.
    ignore = shutil.ignore_patterns("__pycache__", "*.pyc", "tests", ".venv", "node_modules")
    shutil.copytree(SRC / "scripts", WORK / "scripts", ignore=ignore)
    shutil.copytree(SRC / "backend" / "app", WORK / "backend" / "app", ignore=ignore)
    (WORK / "data").mkdir(parents=True)
    for f in (SRC / "data").glob("*.json"):
        shutil.copy2(f, WORK / "data" / f.name)
    env = {
        "SUPABASE_URL": GATEWAY,
        "SUPABASE_SECRET_KEY": SERVICE_KEY,
        "SUPABASE_PUBLISHABLE_KEY": ANON_KEY,
    }
    if GEMINI_KEY:
        env["GEMINI_API_KEY"] = GEMINI_KEY
    (WORK / ".env").write_text("".join(f"{k}={v}\n" for k, v in env.items()), encoding="utf-8")


def run_group(name: str, steps: list[tuple[str, list[str]]]) -> bool:
    ok = True
    env = {**os.environ, "PYTHONPATH": f"{WORK / 'backend'}:{WORK / 'scripts'}", "PYTHONUNBUFFERED": "1"}
    for script, args in steps:
        say(f"  → {script}")
        extra = ["--prune"] if script == "sync_screening_to_supabase.py" else []  # DB lokal harus persis JSON
        code = subprocess.run([sys.executable, str(WORK / "scripts" / script), *args, *extra],
                              cwd=WORK, env=env, check=False).returncode
        if code == 2:
            # Kode 2 = seeder menolak data yang gagal kontrak provenance (fail-closed).
            say(f"  ⚠ {script}: data ditahan gerbang provenance (URL sumber/tanggal verifikasi). Disengaja, bukan error.")
        elif code != 0:
            say(f"  ✗ {script} gagal (kode {code}).")
            ok = False
    return ok


def _request(method: str, path: str, body: dict | None = None, extra: dict | None = None) -> tuple[int, dict | list]:
    headers = {"apikey": SERVICE_KEY, "Authorization": f"Bearer {SERVICE_KEY}",
               "Content-Type": "application/json", **(extra or {})}
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{GATEWAY}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read()
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            return exc.code, json.loads(raw) if raw else {}
        except ValueError:
            return exc.code, {}


def _find_user(email: str) -> str | None:
    code, body = _request("GET", "/auth/v1/admin/users?page=1&per_page=200")
    users = body.get("users", []) if code == 200 and isinstance(body, dict) else []
    return next((u["id"] for u in users if u.get("email") == email), None)


def seed_demo_accounts() -> None:
    if not DEMO_PASSWORD:
        say("  - Akun demo dilewati (BANTUSEHAT_DEMO_PASSWORD kosong).")
        return
    for acc in DEMO_ACCOUNTS:
        user_id = _find_user(acc["email"])
        if not user_id:
            code, body = _request("POST", "/auth/v1/admin/users", {
                "email": acc["email"], "password": DEMO_PASSWORD, "email_confirm": True,
                "user_metadata": {"full_name": acc["name"]},
            })
            user_id = body.get("id") if code in (200, 201) and isinstance(body, dict) else None
            if not user_id:
                say(f"  ✗ Gagal membuat {acc['email']} (HTTP {code}).")
                continue
        if acc["doctor"]:
            username = re.sub(r"[^a-z0-9_]", "", "dr_demo_lokal")
            code, _ = _request("POST", "/rest/v1/community_members?on_conflict=user_id", {
                "user_id": user_id, "display_name": acc["name"], "username": username,
                "role": "doctor", "doctor_status": "approved", "specialty": "Dokter Umum",
                "bio": "Akun dokter demo untuk Supabase lokal.",
            }, {"Prefer": "resolution=merge-duplicates,return=minimal"})
            if code not in (200, 201, 204):
                say(f"  ⚠ Profil dokter demo belum dibuat (HTTP {code}).")
        say(f"  ✓ {acc['email']}")


def main() -> int:
    STATE.mkdir(parents=True, exist_ok=True)
    say("Seed Supabase lokal")
    prepare_workdir()
    for name, needs_gemini, steps, sources in GROUPS:
        marker = STATE / (re.sub(r"\W+", "_", name) + ".sha")
        fp = fingerprint(sources)
        if marker.exists() and marker.read_text().strip() == fp:
            say(f"✓ {name}: sudah terisi, data tidak berubah")
            continue
        if needs_gemini and not GEMINI_KEY and not (SRC / "data" / "embedding_cache.json").exists():
            say(f"– {name}: dilewati, GEMINI_API_KEY kosong (embedding butuh Gemini).")
            say("  Isi dengan ./bantusehat setup gemini lalu jalankan ulang: docker compose up -d")
            continue
        say(f"● {name}")
        if run_group(name, steps):
            marker.write_text(fp)
            say(f"✓ {name}: selesai")
        else:
            say(f"⚠ {name}: sebagian gagal; akan dicoba lagi saat docker compose up berikutnya.")
    say("● akun demo (lokal saja)")
    seed_demo_accounts()
    say("Seed selesai.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
