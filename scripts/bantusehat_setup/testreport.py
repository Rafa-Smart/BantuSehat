"""Ringkasan hasil tes dan coverage untuk ``./bantusehat test``.

Semua fungsi di sini murni: membaca keluaran pytest/vitest/flutter dan berkas laporan coverage,
lalu menyusun kalimat ringkasan. Proses tes dijalankan di ``testrun``.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

_ANSI = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")
_PYTEST_TOKEN = re.compile(r"(\d+) (passed|failed|skipped|errors?|xfailed|xpassed)")
_PYTEST_FINAL = re.compile(r"\bin [\d.]+s\b")
_VITEST_LINE = re.compile(r"^\s*Tests\s+(.+)$", re.MULTILINE)
_VITEST_TOKEN = re.compile(r"(\d+) (passed|failed|skipped|todo)")
_FLUTTER_FINAL = re.compile(r"\+(\d+)((?: [~-]\d+)*): (?:All tests passed|Some tests failed)")


@dataclass(frozen=True)
class Counts:
    passed: int = 0
    failed: int = 0
    skipped: int = 0

    def __add__(self, other: "Counts") -> "Counts":
        return Counts(self.passed + other.passed, self.failed + other.failed, self.skipped + other.skipped)


@dataclass(frozen=True)
class Coverage:
    lines: float | None = None      # persen baris (0-100)
    branches: float | None = None   # persen cabang (0-100), None bila tidak diukur


@dataclass(frozen=True)
class Section:
    label: str
    ok: bool
    counts: Counts | None = None
    coverage: Coverage | None = None
    notes: tuple[str, ...] = ()


def clean_output(text: str) -> str:
    """Buang kode warna dan ubah carriage return (progres Flutter) menjadi baris baru."""
    return _ANSI.sub("", text).replace("\r\n", "\n").replace("\r", "\n")


def _pytest_counts(line: str) -> Counts:
    found = {kind: int(n) for n, kind in _PYTEST_TOKEN.findall(line)}
    return Counts(
        passed=found.get("passed", 0),
        failed=found.get("failed", 0) + found.get("error", 0) + found.get("errors", 0),
        skipped=found.get("skipped", 0) + found.get("xfailed", 0),
    )


def parse_pytest(output: str) -> Counts | None:
    """Baca baris ringkasan terakhir pytest, mis. ``4896 passed, 3 skipped in 120.5s``."""
    for line in reversed(clean_output(output).splitlines()):
        if _PYTEST_FINAL.search(line) and _PYTEST_TOKEN.search(line):
            return _pytest_counts(line)
    return None


def parse_vitest(output: str) -> Counts | None:
    """Baca baris ``Tests  1761 passed (1761)`` (bukan baris ``Test Files``)."""
    matches = _VITEST_LINE.findall(clean_output(output))
    if not matches:
        return None
    found = {kind: int(n) for n, kind in _VITEST_TOKEN.findall(matches[-1])}
    return Counts(found.get("passed", 0), found.get("failed", 0),
                  found.get("skipped", 0) + found.get("todo", 0))


def parse_flutter(output: str) -> Counts | None:
    """Baca penghitung akhir Flutter, mis. ``+1073: All tests passed!`` atau ``+10 ~2 -3: Some tests failed.``"""
    matches = _FLUTTER_FINAL.findall(clean_output(output))
    if not matches:
        return None
    passed, extra = matches[-1]
    skipped = re.search(r"~(\d+)", extra)
    failed = re.search(r"-(\d+)", extra)
    return Counts(int(passed), int(failed.group(1)) if failed else 0, int(skipped.group(1)) if skipped else 0)


def _percent(covered: int, total: int) -> float | None:
    return round(covered * 100 / total, 1) if total > 0 else None


def read_pytest_cov(path: Path) -> Coverage | None:
    """Laporan JSON dari ``pytest --cov-report=json:...`` (cakupan baris + cabang)."""
    try:
        totals = json.loads(path.read_text(encoding="utf-8"))["totals"]
        return Coverage(
            _percent(int(totals["covered_lines"]), int(totals["num_statements"])),
            _percent(int(totals.get("covered_branches", 0)), int(totals.get("num_branches", 0))),
        )
    except (OSError, KeyError, ValueError, TypeError):
        return None


def read_vitest_summary(path: Path) -> Coverage | None:
    """``coverage-summary.json`` dari reporter ``json-summary`` Vitest."""
    try:
        total = json.loads(path.read_text(encoding="utf-8"))["total"]
        return Coverage(float(total["lines"]["pct"]), float(total["branches"]["pct"]))
    except (OSError, KeyError, ValueError, TypeError):
        return None


def read_lcov(path: Path) -> tuple[Coverage | None, set[str]]:
    """``lcov.info`` Flutter: kembalikan cakupan dan himpunan berkas yang dimuat tes."""
    totals = {"LF": 0, "LH": 0, "BRF": 0, "BRH": 0}
    files: set[str] = set()
    try:
        text = path.read_text(encoding="utf-8")
    except OSError:
        return None, files
    for raw in text.splitlines():
        key, _, value = raw.partition(":")
        if key == "SF":
            files.add(value.strip())
        elif key in totals and value.strip().isdigit():
            totals[key] += int(value)
    if not files:
        return None, files
    return Coverage(_percent(totals["LH"], totals["LF"]), _percent(totals["BRH"], totals["BRF"])), files


def untested_dart_files(mobile_dir: Path, covered: set[str]) -> tuple[int, int]:
    """(berkas lib/ yang tak dimuat tes, total berkas lib/). Berkas hasil generator tidak dihitung."""
    seen: set[str] = set()
    for item in covered:
        p = Path(item)
        try:
            seen.add((p.relative_to(mobile_dir) if p.is_absolute() else p).as_posix())
        except ValueError:
            seen.add(p.as_posix())
    files = [p.relative_to(mobile_dir).as_posix() for p in (mobile_dir / "lib").rglob("*.dart")
             if not p.name.endswith((".g.dart", ".freezed.dart"))]
    return sum(1 for f in files if f not in seen), len(files)


def fmt_int(n: int) -> str:
    return f"{n:,}".replace(",", ".")


def fmt_pct(value: float) -> str:
    return f"{value:.1f}".replace(".", ",") + "%"


def coverage_text(cov: Coverage) -> str:
    parts = []
    if cov.lines is not None:
        parts.append(f"baris {fmt_pct(cov.lines)}")
    if cov.branches is not None:
        parts.append(f"cabang {fmt_pct(cov.branches)}")
    return "cakupan " + ", ".join(parts) if parts else ""


def section_line(section: Section) -> str:
    """Satu baris ringkasan: jumlah tes, lalu cakupan bila diukur."""
    if section.counts is None:
        parts = ["jumlah tes tidak terbaca dari keluaran"]
    else:
        c = section.counts
        parts = [f"{fmt_int(c.passed)} lulus", f"{fmt_int(c.failed)} gagal"]
        if c.skipped:
            parts.append(f"{fmt_int(c.skipped)} dilewati")
    if section.coverage is not None and coverage_text(section.coverage):
        parts.append(coverage_text(section.coverage))
    return " · ".join(parts)


def total_line(sections: list[Section]) -> str:
    total = Counts()
    for s in sections:
        if s.counts is not None:
            total = total + s.counts
    return f"Total: {fmt_int(total.passed)} tes lulus · {fmt_int(total.failed)} gagal"


def all_notes(sections: list[Section]) -> list[str]:
    return [f"{s.label}: {note}" for s in sections for note in s.notes]
