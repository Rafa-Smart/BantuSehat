"""Characterization of SaveToSoapUseCase and the deterministic narrative fallback (Task 6).

Pins the whole SaveToSoapResult (record, entry, bundle), every collaborator call with
its arguments (collector, AI payloads, saved record), log records, and the whole
SoapNarrativeResult of the deterministic fallback. Time and uuid4 are frozen.
"""

import pytest

from soap_save_expected import NARRATIVE_EXPECTED, SAVE_EXPECTED
from soap_save_harness import NARRATIVE_SCENARIOS, SAVE_SCENARIOS, run_narrative_fallback, run_save
from app.domain.services.soap_integrity import calculate_soap_integrity_hash

NEW_RICH_FALLBACK_HASH = "69c6abc5695c225695ee156970d47c74a0f4a38107eca0f8b3abb70f793620f1"


@pytest.mark.parametrize("name", sorted(NARRATIVE_SCENARIOS))
def test_deterministic_fallback_narrative_is_unchanged(name):
    result, logs = run_narrative_fallback(*NARRATIVE_SCENARIOS[name])
    expected_result, expected_logs = NARRATIVE_EXPECTED[name]

    assert result == expected_result
    assert repr(result) == repr(expected_result)
    assert logs == expected_logs


@pytest.mark.parametrize("name", sorted(SAVE_SCENARIOS))
def test_save_to_soap_result_calls_and_logs_are_unchanged(name):
    result = run_save(SAVE_SCENARIOS[name])
    expected = SAVE_EXPECTED[name]

    assert result.outcome == expected.outcome
    assert result.calls == expected.calls
    assert result.logs == expected.logs
    assert repr(result.outcome) == repr(expected.outcome)
    assert repr(result.calls) == repr(expected.calls)


def test_expected_covers_every_scenario():
    assert set(NARRATIVE_EXPECTED) == set(NARRATIVE_SCENARIOS)
    assert set(SAVE_EXPECTED) == set(SAVE_SCENARIOS)


@pytest.mark.parametrize("name", [n for n in sorted(SAVE_SCENARIOS) if n.startswith("new_") and n != "new_no_items"])
def test_new_record_hash_is_self_consistent_and_saved(name):
    result = run_save(SAVE_SCENARIOS[name])
    record = result.outcome.record

    assert record.integrity_hash_sha256 == calculate_soap_integrity_hash(record)
    assert result.calls[-1] == ("repo.save_soap_record", (record,), {})
    assert record.entries == [result.outcome.entry]
    assert record.patient_nik_masked == "Belum tersedia"
    assert "3201999988887777" not in repr(result.outcome.record)


def test_new_rich_fallback_hash_is_pinned():
    record = run_save(SAVE_SCENARIOS["new_rich_fallback"]).outcome.record
    assert record.integrity_hash_sha256 == SAVE_EXPECTED["new_rich_fallback"].outcome.record.integrity_hash_sha256
    assert record.integrity_hash_sha256 == NEW_RICH_FALLBACK_HASH
