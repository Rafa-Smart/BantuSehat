"""./bantusehat test, lint, dan db (migrasi, seed, verifikasi)."""
import sys
import json
import subprocess
import shutil

from .cli_common import BOLD, R, ROOT, _backend_env, _python, _require_venv, _setup_pkg, _sh, _ui, fail, info, ok, step, warn


def cmd_test(args):
    coverage = "--coverage" in args
    rest = [a for a in args if a != "--coverage"]
    target = rest[0] if rest else ""
    _require_venv()
    _setup_pkg()
    from bantusehat_setup import testreport, testrun

    sections = []
    if not target or target == "backend":
        step("Test — Backend (pytest)")
        sections.append(testrun.backend(ROOT, _python(), _backend_env(), coverage, info))
    if not target or target == "web":
        step("Test — Web (tokens + arch + typecheck + vitest)")
        sections.append(testrun.web(ROOT, coverage, info))
    if not target or target == "mobile":
        if shutil.which("flutter"):
            step("Test — Mobile (flutter analyze + test)")
            sections.append(testrun.mobile(ROOT, coverage, info))
        else:
            warn("flutter tidak ditemukan — lewati mobile test")

    step("Ringkasan")
    for s in sections:
        (ok if s.ok else fail)(f"{s.label:<8} {testreport.section_line(s)}")
    if sections:
        print(f"\n  {BOLD}{testreport.total_line(sections)}{R}")
    for note in testreport.all_notes(sections):
        info(note)

    print()
    if sections and all(s.ok for s in sections):
        ok(f"{BOLD}Semua tes lulus!{R}\n")
    else:
        fail("Beberapa tes gagal. Periksa output di atas.\n")
        sys.exit(1)


def cmd_lint(_args):
    step("Lint — Semua Platform")
    _require_venv()
    results: list[tuple[str, bool]] = []

    # Ruff
    ruff = next((p for p in (ROOT / ".venv" / "bin" / "ruff", ROOT / "backend" / ".venv" / "bin" / "ruff")
                 if p.exists()), None)
    if ruff:
        info("Backend: ruff check ...")
        try:
            _sh([str(ruff), "check", "backend/app/"])
            results.append(("Backend (Ruff)", True))
            ok("Backend (Ruff) lulus")
        except subprocess.CalledProcessError:
            results.append(("Backend (Ruff)", False))
            fail("Backend (Ruff) ada pelanggaran")
    else:
        warn("ruff belum terpasang — lewati backend lint. Pasang: ./bantusehat setup (requirements.txt memuatnya)")

    # ESLint
    info("Web: eslint ...")
    try:
        _sh(["npm", "run", "lint"], cwd=ROOT / "web")
        results.append(("Web (ESLint)", True))
        ok("Web (ESLint) lulus")
    except subprocess.CalledProcessError:
        results.append(("Web (ESLint)", False))
        fail("Web (ESLint) ada pelanggaran")

    # Flutter analyze
    if shutil.which("flutter"):
        info("Mobile: flutter analyze ...")
        try:
            _sh(["flutter", "analyze"], cwd=ROOT / "mobile")
            results.append(("Mobile (flutter analyze)", True))
            ok("Mobile (flutter analyze) lulus")
        except subprocess.CalledProcessError:
            results.append(("Mobile (flutter analyze)", False))
            fail("Mobile (flutter analyze) ada masalah")

    print()
    if any(not p for _, p in results):
        sys.exit(1)


SEED_MANIFEST = ROOT / "scripts" / "seed_manifest.json"


def _seed_groups():
    """Daftar seeder dibaca dari manifest yang sama dengan docker/seed.py."""
    return json.loads(SEED_MANIFEST.read_text(encoding="utf-8"))["groups"]


def _db_run(args):
    _setup_pkg()
    from bantusehat_setup import dbcmd
    return dbcmd.run_db(_ui(), ROOT, args, python=_python())


def cmd_db(args):
    sys.exit(_db_run(args))
