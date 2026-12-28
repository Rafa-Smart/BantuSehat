"""Menjalankan tes backend/web/mobile, menangkap keluarannya, lalu menyusun ``Section`` untuk ringkasan.

Parser dan format ada di ``testreport``. Modul ini hanya mengurus proses dan alat coverage.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Callable

from . import testreport as tr

Say = Callable[[str], None]


def stream(cmd: list[str], cwd: Path, env: dict | None = None) -> tuple[int, str]:
    """Jalankan perintah, tampilkan keluarannya apa adanya, dan kembalikan (kode keluar, keluaran)."""
    proc = subprocess.Popen(cmd, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, errors="replace", bufsize=1)
    lines: list[str] = []
    assert proc.stdout is not None
    for line in proc.stdout:
        sys.stdout.write(line)
        sys.stdout.flush()
        lines.append(line)
    return proc.wait(), "".join(lines)


def _has_module(python: str, name: str, env: dict | None) -> bool:
    return subprocess.run([python, "-c", f"import {name}"], env=env,
                          capture_output=True).returncode == 0


def backend(root: Path, python: str, env: dict, coverage: bool, say: Say) -> tr.Section:
    cmd = [python, "-m", "pytest", "backend/tests", "backend/tests/run_tests.py", "-q", "--tb=short"]
    report = root / "coverage" / "backend" / "coverage.json"
    notes: list[str] = []
    if coverage:
        if not _has_module(python, "pytest_cov", env):
            say("Memasang pytest-cov di .venv (sekali saja)...")
            if subprocess.run([python, "-m", "pip", "install", "-q", "pytest-cov"], env=env).returncode != 0:
                return tr.Section("Backend", False, notes=("gagal memasang pytest-cov",))
        report.parent.mkdir(parents=True, exist_ok=True)
        report.unlink(missing_ok=True)
        cmd += ["--cov=app", "--cov-branch", f"--cov-report=json:{report}",
                f"--cov-report=html:{report.parent / 'html'}"]
    code_a, out_a = stream(cmd, root, env)
    code_b, out_b = stream([python, "-m", "pytest", "scripts/bantusehat_setup/tests", "-q"], root, env)
    counts = _sum(tr.parse_pytest(out_a), tr.parse_pytest(out_b))
    cov = tr.read_pytest_cov(report) if coverage else None
    if coverage and cov is None:
        notes.append("laporan coverage tidak terbaca")
    elif coverage:
        notes.append(f"laporan rinci: {report.parent / 'html' / 'index.html'}")
    return tr.Section("Backend", code_a == 0 and code_b == 0, counts, cov, tuple(notes))


def _sum(*parts: tr.Counts | None) -> tr.Counts | None:
    present = [p for p in parts if p is not None]
    if not present:
        return None
    total = tr.Counts()
    for p in present:
        total = total + p
    return total


def _vitest_version(web: Path) -> str:
    try:
        pkg = json.loads((web / "node_modules" / "vitest" / "package.json").read_text(encoding="utf-8"))
        return str(pkg["version"])
    except (OSError, KeyError, ValueError):
        return "latest"


def web(root: Path, coverage: bool, say: Say) -> tr.Section:
    web_dir = root / "web"
    code, _ = stream(["bash", "-c", "npm run tokens:check && npm run arch:check && npm run typecheck"], web_dir)
    if code != 0:
        return tr.Section("Web", False, notes=("pemeriksaan tokens/arsitektur/typecheck gagal",))
    cmd = ["npx", "vitest", "run"]
    notes: list[str] = []
    summary = web_dir / "coverage" / "coverage-summary.json"
    if coverage:
        if not (web_dir / "node_modules" / "@vitest" / "coverage-v8").exists():
            say("Memasang @vitest/coverage-v8 sebagai devDependency web (mengubah web/package.json)...")
            pin = f"@vitest/coverage-v8@{_vitest_version(web_dir)}"
            if subprocess.run(["npm", "i", "-D", "--no-audit", "--no-fund", pin], cwd=web_dir).returncode != 0:
                return tr.Section("Web", False, notes=("gagal memasang @vitest/coverage-v8",))
        summary.unlink(missing_ok=True)
        cmd += ["--coverage", "--coverage.include=src/**", "--coverage.reporter=json-summary",
                "--coverage.reporter=html", "--coverage.reporter=text-summary"]
    code, out = stream(cmd, web_dir)
    cov = tr.read_vitest_summary(summary) if coverage else None
    if coverage and cov is None:
        notes.append("laporan coverage tidak terbaca")
    elif coverage:
        notes.append(f"laporan rinci: {web_dir / 'coverage' / 'index.html'}")
    return tr.Section("Web", code == 0, tr.parse_vitest(out), cov, tuple(notes))


def mobile(root: Path, coverage: bool, say: Say) -> tr.Section:
    mob = root / "mobile"
    code, _ = stream(["flutter", "analyze"], mob)
    if code != 0:
        return tr.Section("Mobile", False, notes=("flutter analyze menemukan masalah",))
    cmd = ["flutter", "test"] + (["--coverage"] if coverage else [])
    lcov = mob / "coverage" / "lcov.info"
    if coverage:
        lcov.unlink(missing_ok=True)
    code, out = stream(cmd, mob)
    cov, notes = None, []
    if coverage:
        cov, files = tr.read_lcov(lcov)
        if cov is None:
            notes.append("lcov.info tidak terbaca")
        else:
            missing, total = tr.untested_dart_files(mob, files)
            notes.append(f"{missing} dari {total} berkas lib/ tidak dimuat satu pun tes "
                         "(Flutter tidak menghitungnya, jadi persen aslinya lebih rendah)")
            notes.append(f"lcov mentah: {lcov} (HTML: genhtml {lcov} -o coverage/html, perlu paket lcov)")
    return tr.Section("Mobile", code == 0, tr.parse_flutter(out), cov, tuple(notes))
