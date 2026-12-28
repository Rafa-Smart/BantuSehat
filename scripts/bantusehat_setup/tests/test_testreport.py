"""Parser keluaran tes dan ringkasan coverage untuk ./bantusehat test."""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from bantusehat_setup import testreport as tr  # noqa: E402


def test_pytest_summary_line():
    out = "....\n=== 4896 passed, 3 skipped, 1 failed in 120.50s (0:02:00) ===\n"
    assert tr.parse_pytest(out) == tr.Counts(4896, 1, 3)


def test_pytest_quiet_summary_with_subtests():
    out = "10 passed, 43 subtests passed in 1.42s\n"
    assert tr.parse_pytest(out).passed == 10


def test_pytest_without_summary_is_none():
    assert tr.parse_pytest("collecting ...\n") is None


def test_vitest_uses_tests_line_not_test_files():
    out = "\x1b[2m Test Files \x1b[22m 250 passed (250)\n      Tests  1761 passed | 2 skipped (1763)\n"
    assert tr.parse_vitest(out) == tr.Counts(1761, 0, 2)


def test_flutter_all_passed_with_carriage_returns():
    out = "00:01 +5: x\r00:09 +1073: All tests passed!\n"
    assert tr.parse_flutter(out) == tr.Counts(1073, 0, 0)


def test_flutter_failed_and_skipped():
    out = "00:30 +10 ~2 -3: Some tests failed.\n"
    assert tr.parse_flutter(out) == tr.Counts(10, 3, 2)


def test_pytest_cov_json(tmp_path):
    f = tmp_path / "c.json"
    f.write_text(json.dumps({"totals": {"covered_lines": 90, "num_statements": 100,
                                        "covered_branches": 30, "num_branches": 40}}))
    assert tr.read_pytest_cov(f) == tr.Coverage(90.0, 75.0)
    assert tr.read_pytest_cov(tmp_path / "none.json") is None


def test_vitest_summary_json(tmp_path):
    f = tmp_path / "s.json"
    f.write_text(json.dumps({"total": {"lines": {"pct": 81.25}, "branches": {"pct": 70}}}))
    assert tr.read_vitest_summary(f) == tr.Coverage(81.25, 70.0)


def test_lcov_totals_and_untested_files(tmp_path):
    mob = tmp_path / "mobile"
    (mob / "lib").mkdir(parents=True)
    for name in ("a.dart", "b.dart", "c.g.dart"):
        (mob / "lib" / name).write_text("")
    lcov = tmp_path / "lcov.info"
    lcov.write_text("SF:lib/a.dart\nLF:10\nLH:5\nend_of_record\nSF:lib/x.dart\nLF:10\nLH:10\nend_of_record\n")
    cov, files = tr.read_lcov(lcov)
    assert cov == tr.Coverage(75.0, None)
    assert tr.untested_dart_files(mob, files) == (1, 2)  # b.dart tak dimuat; .g.dart diabaikan


def test_summary_lines_use_indonesian_formatting():
    s = tr.Section("Web", True, tr.Counts(1761, 0, 0), tr.Coverage(81.3, None))
    assert tr.section_line(s) == "1.761 lulus · 0 gagal · cakupan baris 81,3%"
    other = tr.Section("Mobile", True, tr.Counts(1073, 0, 0))
    assert tr.total_line([s, other]) == "Total: 2.834 tes lulus · 0 gagal"
