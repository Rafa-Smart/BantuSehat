"""Characterization of GenerateSoapPreviewUseCase.execute (Task 6 safety net).

Pins, per scenario, the whole SoapPreviewDTO (or the raised error), every repository
and radar call with its arguments (including the saved SoapMedicalRecord), and the
log records. Time and uuid4 are frozen, so the SHA-256 integrity hash is exact.
"""

import hashlib
import json
from dataclasses import asdict

import pytest

from soap_preview_expected import EXPECTED
from soap_preview_harness import FULL_PROFILE, SCENARIOS, full_scenario, run_preview
from app.application.dtos.soap_dtos import SoapPreviewDTO
from app.domain.services.soap_integrity import NEW_OBJECTIVE_KEYS, NEW_SUBJECTIVE_KEYS, section_payload

FULL_DATA_HASH = "8c5f1ac2485925ebee68bc24e15f3272996649ca86dd09bcb4a705ecf5d0a5f3"


@pytest.mark.parametrize("name", sorted(SCENARIOS))
def test_preview_output_calls_and_logs_are_unchanged(name):
    result = run_preview(SCENARIOS[name])
    expected = EXPECTED[name]

    assert result.outcome == expected.outcome
    _assert_calls_unchanged(result, expected)
    assert result.logs == expected.logs
    # repr also pins dict key order, which == ignores (it shapes the JSON response).
    assert repr(result.outcome) == repr(expected.outcome)


def _assert_calls_unchanged(result, expected):
    """Sukses: urutan panggilan persis sama. Gagal: pengambilan data berjalan paralel,
    jadi query baca lain boleh ikut terkirim sebelum error muncul, tetapi tidak ada penyimpanan."""
    if "repo.save_soap_record" in [c[0] for c in expected.calls]:
        assert repr(result.calls) == repr(expected.calls)
        return
    assert result.calls[: len(expected.calls)] == expected.calls
    assert "repo.save_soap_record" not in [c[0] for c in result.calls]


def test_expected_covers_every_scenario():
    assert set(EXPECTED) == set(SCENARIOS)


def test_full_data_hash_is_exact_and_matches_saved_record():
    result = run_preview(full_scenario())

    assert isinstance(result.outcome, SoapPreviewDTO)
    assert result.outcome.integrity_hash_sha256 == FULL_DATA_HASH
    saved = result.calls[-1][1][0]
    assert result.calls[-1][0] == "repo.save_soap_record"
    payload = {
        "user_id": saved.user_id, "record_number": saved.record_number,
        "patient_name": saved.patient_name, "patient_nik_masked": saved.patient_nik_masked,
        "patient_age": saved.patient_age, "patient_gender": saved.patient_gender,
        "created_at": saved.created_at,
        "subjective": section_payload(saved.subjective, NEW_SUBJECTIVE_KEYS),
        "objective": section_payload(saved.objective, NEW_OBJECTIVE_KEYS),
        "assessment": asdict(saved.assessment), "plan": asdict(saved.plan),
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    assert hashlib.sha256(encoded.encode("utf-8")).hexdigest() == FULL_DATA_HASH
    assert saved.integrity_hash_sha256 == FULL_DATA_HASH


@pytest.mark.parametrize("name", ["full_data", "no_consultation_location_or_lab", "screening_only_emergency"])
def test_identical_input_gives_identical_hash(name):
    first = run_preview(SCENARIOS[name])
    second = run_preview(SCENARIOS[name])

    assert first.outcome.integrity_hash_sha256 == second.outcome.integrity_hash_sha256
    assert first.outcome == second.outcome


def test_nik_is_masked_and_never_leaves_the_use_case():
    result = run_preview(full_scenario())

    assert result.outcome.patient_nik_masked == "Belum tersedia"
    assert result.calls[-1][1][0].patient_nik_masked == "Belum tersedia"
    for secret in (FULL_PROFILE["nik"], FULL_PROFILE["phone"]):
        assert secret not in repr(result.outcome)
        assert secret not in repr(result.calls)


@pytest.mark.parametrize("name", [
    "radar_repository_error_is_non_blocking", "radar_timeout_is_non_blocking",
    "radar_runtime_error_is_non_blocking", "radar_malformed_result_is_non_blocking",
    "radar_facility_without_source_is_non_blocking",
])
def test_radar_failure_does_not_fail_the_preview(name):
    result = run_preview(SCENARIOS[name])

    assert isinstance(result.outcome, SoapPreviewDTO)
    assert result.outcome.plan["referral_facility"] is None
    assert [c[0] for c in result.calls][-2:] == ["radar.execute", "repo.save_soap_record"]
    assert result.logs and result.logs[0][:2] == ("healty.generate_soap_preview", "WARNING")


def test_require_clinical_data_without_data_raises_before_saving():
    result = run_preview(SCENARIOS["require_clinical_data_without_data"])

    assert result.outcome == (
        "error", "ValueError",
        "Belum ada hasil skrining, pemindaian, pengukuran, catatan, atau konsultasi untuk disusun menjadi SOAP.",
    )
    assert "repo.save_soap_record" not in [c[0] for c in result.calls]


def test_review_focus_4_without_consultation_location_or_lab():
    result = run_preview(SCENARIOS["no_consultation_location_or_lab"])

    assert result.outcome.subjective["chief_complaint"] == "Belum tercatat"
    assert result.outcome.objective["lab_findings"] == []
    assert result.outcome.plan["referral_facility"] is None
    assert "repo.get_consultation_data" not in [c[0] for c in result.calls]


@pytest.mark.parametrize("name", [
    "no_consultation_radar_present_but_no_location", "radar_longitude_without_latitude",
    "radar_location_without_radar_use_case", "require_clinical_data_without_data_radar_not_called",
])
def test_radar_is_not_called_without_full_location_use_case_or_clinical_data(name):
    result = run_preview(SCENARIOS[name])

    assert "radar.execute" not in [c[0] for c in result.calls]
