"""Alur ``./bantusehat db``: migrate, seed, dan verify untuk lokal (Docker) dan cloud (.env).

Aturan yang dijaga di sini:
- migrasi selalu lebih dulu; seed menolak jalan bila tabelnya belum ada;
- apa pun yang menulis ke cloud menampilkan host tujuan dan meminta konfirmasi;
- seed tidak pernah dianggap sukses sebelum jumlah barisnya terverifikasi;
- kunci Gemini wajib untuk korpus RAG, jadi dilaporkan keras, bukan dilewati diam-diam.
"""
from __future__ import annotations

import getpass
import os
import re
import shutil
import subprocess
from collections.abc import Callable
from pathlib import Path

from . import dbops
from .envfile import is_placeholder, read_env
from .wizard import UI

USAGE = (
    "  ./bantusehat db migrate [--cloud]        Terapkan migrasi (lokal: Docker; cloud: Supabase di .env)",
    "  ./bantusehat db seed [grup] [--cloud]    Isi data awal, lalu verifikasi jumlah baris",
    "  ./bantusehat db verify [--cloud]         Hitung baris tabel hasil seed tanpa mengubah apa pun",
    "  Opsi: --yes (lewati konfirmasi), --force (lokal: ulangi seed walau data tidak berubah)",
)
_PROVENANCE_EXIT = 2  # seeder menahan data yang gagal kontrak provenance: disengaja, bukan error


def run_db(ui: UI, root: Path, args: list[str], *, python: str, run=subprocess.run,
           fetch: dbops.Fetch = dbops.fetch_count,
           ask_secret: Callable[[str], str] = getpass.getpass) -> int:
    flags = {a for a in args if a.startswith("-")}
    words = [a for a in args if not a.startswith("-")]
    action = words[0].lower() if words else ""
    cloud, yes = "--cloud" in flags, bool(flags & {"--yes", "-y"})
    env = read_env(root / ".env")
    if action == "migrate":
        return _migrate(ui, root, env, cloud, yes, run, ask_secret)
    if action == "seed":
        return _seed(ui, root, env, words[1] if len(words) > 1 else "", cloud, yes,
                     "--force" in flags, python, run, fetch)
    if action == "verify":
        return _verify(ui, root, env, cloud, dbops.load_groups(root), fetch)
    for line in USAGE:
        ui.out(line)
    return 0 if action in ("", "help") else 1


def _docker_ok(ui: UI) -> bool:
    if shutil.which("docker"):
        return True
    ui.fail("Docker belum terpasang. Pasang Docker Engine atau Docker Desktop dulu.")
    return False


# ─── migrate ──────────────────────────────────────────────────────────────────

def _migrate(ui: UI, root: Path, env: dict, cloud: bool, yes: bool, run, ask_secret) -> int:
    if not _docker_ok(ui):
        return 1
    if not cloud:
        ui.title("db migrate · lokal (Docker)")
        return run(["docker", "compose", "run", "--rm", "migrate"], cwd=root, check=False).returncode
    ui.title("db migrate · CLOUD")
    pg = _cloud_connection(ui, env, ask_secret)
    if pg is None:
        return 1
    ui.info(f"Target: {pg['PGHOST']} (database {pg['PGDATABASE']})")
    penv = {**os.environ, **pg}
    plan = run(dbops.docker_migrate_command(root, "plan", pg), env=penv, capture_output=True,
               text=True, check=False)
    ui.out((plan.stdout or "").rstrip())
    if plan.returncode == 3:
        return _baseline_then_apply(ui, root, pg, penv, yes, run)
    if plan.returncode != 0:
        ui.fail((plan.stderr or "Gagal membaca rencana migrasi.").strip())
        return 1
    return _apply(ui, root, pg, penv, yes, run, _pending_count(plan.stdout or ""))


def _cloud_connection(ui: UI, env: dict, ask_secret) -> dict | None:
    url = os.environ.get("SUPABASE_DB_URL") or env.get("SUPABASE_DB_URL") or ""
    if not url:
        ui.out("  Buka Supabase → Connect → Session pooler → URI, ganti [YOUR-PASSWORD] dengan")
        ui.out("  kata sandi database. (Pakai pooler: koneksi langsung hanya IPv6.)")
        url = ask_secret("  Connection string (input disembunyikan): ").strip()
    try:
        return dbops.parse_db_url(url)
    except ValueError as exc:
        ui.fail(str(exc))
        return None


def _pending_count(plan_output: str) -> int:
    return len(re.findall(r"^• akan dijalankan:", plan_output, flags=re.MULTILINE))


def _apply(ui: UI, root: Path, pg: dict, penv: dict, yes: bool, run, pending: int) -> int:
    if pending == 0:
        ui.ok("Skema sudah mutakhir; tidak ada migrasi yang perlu dijalankan.")
        return 0
    if not yes and not ui.confirm(f"Jalankan {pending} migrasi ke {pg['PGHOST']}? Ini mengubah skema database sungguhan."):
        ui.info("Dibatalkan.")
        return 1
    done = run(dbops.docker_migrate_command(root, "apply", pg), env=penv, check=False)
    return 0 if done.returncode == 0 else 1


def _baseline_then_apply(ui: UI, root: Path, pg: dict, penv: dict, yes: bool, run) -> int:
    names = dbops.migration_names(root)
    ui.warn("Database ini sudah berisi tabel tetapi belum punya catatan migrasi dari CLI.")
    if yes:
        ui.fail("Tidak bisa menebak migrasi mana yang sudah diterapkan. Jalankan tanpa --yes.")
        return 1
    ui.out("  Migrasi terakhir di manifest: " + ", ".join(names[-3:]))
    upto = ui.ask("  Berkas migrasi TERAKHIR yang sudah Anda terapkan manual (kosong = batal): ").strip()
    if not upto:
        ui.info("Dibatalkan.")
        return 1
    if upto not in names:
        ui.fail(f"{upto} tidak ada di scripts/migrations.txt.")
        return 1
    if not ui.confirm(f"Catat semua migrasi sampai {upto} sebagai sudah diterapkan (tanpa dijalankan)?"):
        return 1
    done = run(dbops.docker_migrate_command(root, "baseline", pg, upto), env=penv, check=False)
    if done.returncode != 0:
        return 1
    plan = run(dbops.docker_migrate_command(root, "plan", pg), env=penv, capture_output=True,
               text=True, check=False)
    ui.out((plan.stdout or "").rstrip())
    if plan.returncode != 0:
        return 1
    return _apply(ui, root, pg, penv, yes, run, _pending_count(plan.stdout or ""))


# ─── seed ─────────────────────────────────────────────────────────────────────

def _seed(ui: UI, root: Path, env: dict, wanted: str, cloud: bool, yes: bool, force: bool,
          python: str, run, fetch) -> int:
    groups = dbops.select_groups(dbops.load_groups(root), wanted)
    if not groups:
        ui.fail(f"Tidak ada grup seed yang cocok dengan '{wanted}'.")
        ui.info("Tersedia: " + ", ".join(g["key"] for g in dbops.load_groups(root)))
        return 1
    if not wanted and not cloud and not dbops.embeddings_ready(root, env) and dbops.needs_gemini(groups):
        # Jalur A (Docker, tanpa API key): sama seperti ./bantusehat up, RAG dilewati, sisanya diisi.
        skipped = [g["label"] for g in groups if g.get("needs_gemini")]
        groups = [g for g in groups if not g.get("needs_gemini")]
        ui.warn(f"GEMINI_API_KEY kosong: {', '.join(skipped)} dilewati (embedding butuh Gemini). "
                "Isi dengan ./bantusehat setup gemini lalu ulangi.")
    if dbops.needs_gemini(groups) and not dbops.embeddings_ready(root, env):
        ui.fail("Korpus RAG butuh GEMINI_API_KEY (embedding dibuat lewat API Google; gratis).")
        ui.info("Isi dengan ./bantusehat setup gemini, atau pilih grup lain: ./bantusehat db seed screening")
        return 1
    return _seed_cloud(ui, root, env, groups, yes, python, run, fetch) if cloud \
        else _seed_local(ui, root, groups, force, run, fetch)


def _seed_local(ui: UI, root: Path, groups: list[dict], force: bool, run, fetch) -> int:
    if not _docker_ok(ui):
        return 1
    ui.title("db seed · lokal (Docker)")
    cmd = ["docker", "compose", "run", "--rm", "-T", "seed"]
    if force:
        cmd += ["sh", "-c", "rm -f /state/*.sha && python /src/docker/seed.py"]
    if run(cmd, cwd=root, check=False).returncode != 0:
        ui.fail("Seed lokal gagal. Lihat log di atas.")
        return 1
    return _verify(ui, root, {}, False, groups, fetch)


def _seed_cloud(ui: UI, root: Path, env: dict, groups: list[dict], yes: bool, python: str,
                run, fetch) -> int:
    url, key = env.get("SUPABASE_URL", ""), env.get("SUPABASE_SECRET_KEY", "")
    if is_placeholder(url) or is_placeholder(key):
        ui.fail("SUPABASE_URL / SUPABASE_SECRET_KEY belum diisi. Jalankan ./bantusehat setup supabase.")
        return 1
    ui.title("db seed · CLOUD")
    ui.info(f"Target: {dbops.host_label(url)}")
    if dbops.is_local_url(url):
        ui.warn("SUPABASE_URL menunjuk ke mesin ini, bukan cloud.")
    if not yes and not ui.confirm(f"Tulis data ke {dbops.host_label(url)}? Ini database sungguhan."):
        ui.info("Dibatalkan.")
        return 1
    absent = dbops.missing_tables(groups, url, key, fetch)
    if absent:
        ui.fail("Tabel belum ada: " + ", ".join(absent))
        ui.info("Terapkan skema dulu: ./bantusehat db migrate --cloud")
        return 1
    if not _run_seeders(ui, root, env, groups, python, run):
        return 1
    return _verify(ui, root, env, True, groups, fetch)


def _run_seeders(ui: UI, root: Path, env: dict, groups: list[dict], python: str, run) -> bool:
    seeder_env = {**os.environ, **env, "PYTHONPATH": str(root)}
    all_ok = True
    for group in groups:
        ui.info(f"Menjalankan: {group['label']} …")
        for step in group["steps"]:
            script = root / "scripts" / step["script"]
            if not script.exists():
                ui.fail(f"Skrip tidak ditemukan: scripts/{step['script']}")
                all_ok = False
                continue
            code = run([python, str(script), *step["args"]], env=seeder_env, cwd=root, check=False).returncode
            if code == _PROVENANCE_EXIT:
                ui.warn(f"{step['script']}: data ditahan gerbang provenance (disengaja, bukan error).")
            elif code != 0:
                ui.fail(f"{step['script']} gagal (kode {code}).")
                all_ok = False
    return all_ok


# ─── verify ───────────────────────────────────────────────────────────────────

def _verify(ui: UI, root: Path, env: dict, cloud: bool, groups: list[dict], fetch) -> int:
    if cloud:
        base, key = env.get("SUPABASE_URL", ""), env.get("SUPABASE_SECRET_KEY", "")
        if is_placeholder(base) or is_placeholder(key):
            ui.fail("SUPABASE_URL / SUPABASE_SECRET_KEY belum diisi.")
            return 1
    else:
        base, key = dbops.local_supabase(root)
    ui.title(f"Verifikasi data · {dbops.host_label(base)}")
    results = dbops.verify_groups(groups, base, key, fetch)
    for r in results:
        if r.ok:
            ui.ok(f"{r.label:<34} {r.count}")
        else:
            ui.fail(f"{r.label:<34} {r.detail}")
    failed = [r for r in results if not r.ok]
    if failed:
        ui.fail(f"{len(failed)} pemeriksaan gagal; data belum lengkap.")
        gemini_groups = {g["key"] for g in groups if g.get("needs_gemini")}
        if is_placeholder(env.get("GEMINI_API_KEY")) and any(r.group in gemini_groups for r in failed):
            ui.info("Korpus RAG butuh embedding Gemini; GEMINI_API_KEY kosong sehingga belum diisi. "
                    "Isi: ./bantusehat setup gemini, lalu ./bantusehat db seed" + (" --cloud" if cloud else ""))
        return 1
    ui.ok("Semua data seed terverifikasi.")
    return 0
