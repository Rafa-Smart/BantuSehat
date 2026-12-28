"""Characterization of the SOAP router (Task 7).

Pins the registration-ordered SOAP route table of the full app, and for every handler
the response/HTTP error, ordered collaborator calls and response headers. Expected
values were recorded from the pre-refactor code (record_task7_expected.py).
"""

import json
import pathlib

import pytest

import soap_router_harness as h

GOLDEN = json.loads((pathlib.Path(__file__).parent / "golden" / "soap_router.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module", autouse=True)
def public_url():
    restore = h.with_public_url()
    yield
    restore()


def test_route_table_is_unchanged_and_in_registration_order():
    assert repr(h.route_snapshot()) == GOLDEN["routes"]
    # 15 rute SOAP asli + 4 rute bundel berbagi (test_soap_share_bundles.py) + 5 rute grup (test_soap_groups.py)
    # + 2 rute edit catatan (test_soap_sections_and_edit.py) + 2 rute riwayat SOAP konsultasi (konsultasi ini dan riwayat pasien).
    assert len(h.route_snapshot()) == 29


def test_dependency_identities_incl_rate_limit_buckets_are_unchanged():
    snapshot = repr(h.dependency_snapshot())
    assert snapshot == GOLDEN["dependencies"]
    assert "soap_preview" in snapshot and "soap_export" in snapshot and "require_patient_consent" in snapshot


def test_openapi_contract_of_soap_routes_is_unchanged():
    assert json.dumps(h.openapi_soap_paths(), sort_keys=True) == GOLDEN["openapi"]


def test_soap_routes_stay_contiguous_between_radar_and_patient_account_routes():
    from app.main import app
    flat = []
    for route in app.routes:
        flat.extend(route.effective_route_contexts() if hasattr(route, "effective_route_contexts") else [route])
    paths = [getattr(r, "path", "") for r in flat]
    indexes = [i for i, p in enumerate(paths) if p.startswith("/api/v1/soap")]
    assert indexes == list(range(indexes[0], indexes[0] + len(indexes)))


@pytest.mark.parametrize("name", sorted(h.SCENARIOS))
def test_handler_outcome_calls_and_headers_are_unchanged(name):
    result = h.run_scenario(name)
    expected = GOLDEN["scenarios"][name]

    assert repr(result.outcome) == expected["outcome"]
    assert repr(result.calls) == expected["calls"]
    assert repr(result.headers) == expected["headers"]


def test_expected_covers_every_scenario():
    assert set(GOLDEN["scenarios"]) == set(h.SCENARIOS)


def test_every_soap_endpoint_is_exercised():
    # Rute bundel berbagi tidak punya skenario di harness ini; diuji di test_soap_share_bundles.py.
    bundle_endpoints = {"create_share_bundle", "view_share_bundle", "revoke_share_bundle", "save_share_bundle"}
    # Rute grup SOAP dicakup test_soap_groups.py, bukan skenario harness ini.
    group_endpoints = {
        "list_soap_groups", "create_soap_group", "rename_soap_group", "rename_soap_record", "move_soap_record",
    }
    # Rute edit catatan dicakup test_soap_sections_and_edit.py.
    edit_endpoints = {"edit_soap_sections", "regenerate_soap_assessment"}
    # Riwayat SOAP konsultasi (dokter/pasien) dibaca lewat use case consultation_history.
    history_endpoints = {"get_session_soap_history", "unsend_session_soap", "get_patient_soap_history"}
    bundle_endpoints = bundle_endpoints | group_endpoints | edit_endpoints | history_endpoints
    assert {s["endpoint"] for s in h.SCENARIOS.values()} == {r.name for r in h.soap_routes()} - bundle_endpoints


def test_mapper_derives_duration_days_and_v2_defaults():
    ok = h.run_scenario("save_to_soap_ok").outcome[1][1]
    assert ok["subjective"]["duration_days"] == 3
    weeks = h.run_scenario("save_to_soap_weeks_duration").outcome[1][1]
    assert weeks["subjective"]["duration_days"] is None
    legacy = h.run_scenario("save_to_soap_falsy_v2_fields").outcome[1][1]
    assert (legacy["version"], legacy["ai_status"], legacy["unified_summary"],
            legacy["regular_medications"], legacy["entries"]) == (1, "template", "", [], [])
