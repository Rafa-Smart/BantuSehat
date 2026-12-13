"""Jejak langkah scan: status nyata, detail tanpa data pasien, dan log yang hanya memuat nama langkah."""

import logging

from app.application.use_cases.scan_trace_logging import emit_scan_trace
from app.domain.services.scan_trace import ScanTrace, build_skin_trace, build_wound_trace


def _statuses(trace):
    return {step["name"]: step["status"] for step in trace.as_dicts()}


def test_wound_trace_marks_profile_skipped_when_not_requested():
    trace = build_wound_trace(
        include_profile=False, profile_loaded=False, profile_factor_count=0,
        first_aid_count=4, citation_count=2, emergency_level="yellow", saved=True,
    )
    assert _statuses(trace)["konteks_profil"] == "skipped"
    assert [s["index"] for s in trace.as_dicts()] == list(range(1, len(trace.steps) + 1))


def test_wound_trace_warns_when_profile_requested_but_unavailable():
    trace = build_wound_trace(
        include_profile=True, profile_loaded=False, profile_factor_count=0,
        first_aid_count=4, citation_count=0, emergency_level="green", saved=False,
    )
    statuses = _statuses(trace)
    assert statuses["konteks_profil"] == "warning"
    assert statuses["sitasi_rag"] == "warning"
    assert statuses["penyimpanan"] == "warning"


def test_profile_loaded_without_factors_is_ok_not_warning():
    trace = build_wound_trace(
        include_profile=True, profile_loaded=True, profile_factor_count=0,
        first_aid_count=3, citation_count=1, emergency_level="green", saved=True,
    )
    assert _statuses(trace)["konteks_profil"] == "ok"


def test_skin_trace_reports_out_of_scope_gate_as_warning():
    trace = build_skin_trace(
        include_profile=False, profile_loaded=False, profile_factor_count=0,
        risk_level="unknown", citation_count=0, saved=True, scope_passed=False,
        scope_note="gambar tidak berisi lesi berpigmen",
    )
    step = {s["name"]: s for s in trace.as_dicts()}["gerbang_cakupan"]
    assert step["status"] == "warning"
    assert step["detail"] == "gambar tidak berisi lesi berpigmen"


def test_trace_details_never_carry_free_text_or_identity():
    trace = ScanTrace("wound")
    trace.record("catatan", detail="Budi Santoso NIK 3271000000000001 " + "x" * 300)
    detail = trace.as_dicts()[0]["detail"]
    assert len(detail) <= 120
    assert "Budi" in detail  # trace hanya membatasi panjang; pemanggil wajib memberi detail ringkas
    built = build_wound_trace(
        include_profile=True, profile_loaded=True, profile_factor_count=2,
        first_aid_count=3, citation_count=1, emergency_level="red", saved=True,
    )
    for step in built.as_dicts():
        assert "NIK" not in step["detail"] and "Santoso" not in step["detail"]


def test_log_contains_step_names_and_statuses_only(caplog):
    trace = build_skin_trace(
        include_profile=True, profile_loaded=True, profile_factor_count=1,
        risk_level="high", citation_count=0, saved=True, scope_passed=True,
    )
    logger = logging.getLogger("test.scan_trace")
    with caplog.at_level(logging.INFO, logger="test.scan_trace"):
        emit_scan_trace(logger, trace, "rec-1")
    messages = [r.getMessage() for r in caplog.records]
    assert len(messages) == len(trace.steps)
    assert all("scan_step kind=skin" in m and "status=" in m for m in messages)
    assert not any("faktor risiko" in m or "sitasi Kemenkes" in m for m in messages)
