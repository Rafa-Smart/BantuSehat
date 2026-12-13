"""Characterization of SupabaseSoapRepository and its payload codec (Task 7).

Every public method and the private helpers other code reaches (codec, hash, read) are
pinned: return value or exception (type, message, cause), every PostgREST/encryptor call
in order, warning logs and the in-memory cache. Expected values were recorded from the
pre-refactor code (record_task7_expected.py).
"""

import datetime as dt
import json
import pathlib
import uuid

import pytest

import soap_repository_harness as ph
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
from soap_codec_cases import codec_snapshot

HERE = pathlib.Path(__file__).parent / "golden"
REPO = json.loads((HERE / "soap_repository.json").read_text(encoding="utf-8"))
CODEC = json.loads((HERE / "soap_codec.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("name", sorted(ph.S))
def test_repository_scenario_is_unchanged(name):
    result = ph.run_scenario(name)
    expected = REPO[name]

    assert repr(result.outcome) == expected["outcome"]
    assert repr(result.calls) == expected["calls"]
    assert repr(result.logs) == expected["logs"]
    assert repr(result.cache) == expected["cache"]


def test_expected_covers_every_scenario():
    assert set(REPO) == set(ph.S)


def test_codec_snapshot_is_unchanged():
    current = codec_snapshot(SupabaseSoapRepository())
    assert set(current) == set(CODEC)
    for key in sorted(current):
        assert current[key] == CODEC[key], key


def test_roundtrip_full_minimal_and_rich_value_payloads_are_equal_records():
    repo = SupabaseSoapRepository()
    for record in (ph.FULL, ph.MIN):
        assert repo._from_jsonable(repo._to_jsonable(record)) == record


def test_codec_keeps_dates_uuids_and_tuples_as_is():
    repo = SupabaseSoapRepository()
    record = ph.rich_value_payload()
    vitals = repo._from_jsonable(repo._to_jsonable(record)).objective.vital_signs
    assert vitals["measured_on"] == dt.date(2026, 3, 15)
    assert vitals["device"] == uuid.UUID(int=7)
    assert vitals["pair"] == [1, 2]
    assert vitals["nested"] == {"d": dt.date(2026, 1, 2), "l": [uuid.UUID(int=8)]}


def test_facade_keeps_public_surface_and_constructor():
    import inspect
    assert list(inspect.signature(SupabaseSoapRepository.__init__).parameters) == ["self", "supabase_client", "encryptor"]
    for name in ("get_patient_profile", "get_consultation_full_data", "get_consultation_data",
                 "get_patient_lab_records", "get_patient_skin_records", "get_patient_wound_records",
                 "get_latest_screening_record", "get_screening_record_by_id", "get_patient_measurements",
                 "get_measurements_by_ids", "get_patient_reminders", "save_soap_record",
                 "update_soap_record", "get_soap_record", "list_soap_records",
                 "_to_jsonable", "_from_jsonable", "_validate_soap_payload", "_calculate_integrity_hash"):
        assert callable(getattr(SupabaseSoapRepository, name)), name
    repo = SupabaseSoapRepository()
    assert repo.local_soap_records is SupabaseSoapRepository._SHARED_SOAP_RECORDS
