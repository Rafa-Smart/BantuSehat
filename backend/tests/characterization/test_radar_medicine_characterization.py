"""Characterization of the facility radar and medicine stack (Task 10).

Goldens in golden/radar_medicine.json were recorded from the pre-refactor code
(record_task10_expected.py, base commit 565d870). Each case pins the whole outcome object (repr of
the frozen dataclasses), every recorded collaborator/HTTP call with full arguments, and log records.
A few explicit assertions below keep the goldens from being blind (ties, fallback, BPOM links).
The Overpass transport and query expectations track the intentional Radar coverage and fallback update.
"""

import json
import pathlib
import re

import pytest

import medicine_harness as mh
import osm_gateway_harness as og
import radar_usecase_harness as rh
from record_task10_expected import build

GOLDEN = json.loads((pathlib.Path(__file__).parent / "golden" / "radar_medicine.json").read_text(encoding="utf-8"))


def _norm(value):
    return json.loads(json.dumps(value, ensure_ascii=False))


@pytest.fixture(scope="module")
def current():
    return _norm(build())


def test_golden_sections_are_complete(current):
    assert set(current) == set(GOLDEN)
    for section in GOLDEN:
        if isinstance(GOLDEN[section], dict):
            assert set(current[section]) == set(GOLDEN[section]), section


@pytest.mark.parametrize("name", sorted(rh.SCENARIOS))
def test_execute_unchanged(name):
    assert _norm(rh.SCENARIOS[name]()) == GOLDEN["execute"][name]


@pytest.mark.parametrize("name", sorted(rh.BPOM_CASES))
def test_bpom_links_unchanged(name):
    assert _norm(rh.run_bpom(name)) == GOLDEN["bpom"][name]


def test_bpom_without_repository_unchanged():
    assert _norm(rh.run_bpom_no_repo()) == GOLDEN["bpom_no_repo"]


def test_normalize_medicine_name_unchanged():
    assert rh.run_normalize() == GOLDEN["normalize_medicine_name"]


@pytest.mark.parametrize("name", sorted(og.PARSE_CASES))
def test_osm_parse_unchanged(name):
    assert _norm(og.run_parse(name)) == GOLDEN["osm_parse"][name]
    assert og.run_parse_default_filter(name) == GOLDEN["osm_parse_default"][name]


def test_osm_parse_type_filters_unchanged(current):
    assert current["osm_parse_filtered"] == GOLDEN["osm_parse_filtered"]


@pytest.mark.parametrize("name", sorted(og.SEARCH_CASES))
def test_osm_search(name):
    assert _norm(og.run_search(name)) == GOLDEN["osm_search"][name]


def test_osm_search_timeout_and_filters():
    assert _norm(og.run_search("ok_first_server", 9.5)) == GOLDEN["osm_search_timeout"]
    assert og.run_filters() == GOLDEN["osm_filters"]


@pytest.mark.parametrize("name", sorted(mh.MAP_CASES))
def test_supabase_row_mapping_unchanged(name):
    assert _norm(mh.run_map(name)) == GOLDEN["supabase_map"][name]


@pytest.mark.parametrize("name", sorted(mh.REPO_CASES))
def test_supabase_repository_unchanged(name):
    assert _norm(mh.run_repo(name)) == GOLDEN["supabase_repo"][name]


@pytest.mark.parametrize("name", sorted(mh.FDA_CASES))
def test_openfda_row_unchanged(name):
    assert _norm(mh.run_fda_row(name)) == GOLDEN["openfda_row"][name]


def test_openfda_clean_text_unchanged():
    assert _norm(mh.run_clean_text()) == GOLDEN["openfda_clean_text"]


@pytest.mark.parametrize("name", sorted(mh.FDA_SEARCH_CASES))
def test_openfda_search_unchanged(name):
    assert _norm(mh.run_fda_search(name)) == GOLDEN["openfda_search"][name]


def test_openfda_search_timeout_unchanged():
    assert _norm(mh.run_fda_search("openfda_hit_dedupes", 2.5)) == GOLDEN["openfda_search_timeout"]


# ---- explicit behavior pins (independent of the goldens) -------------------------------------------
def _re_ids(text):
    return re.findall(r"HealthcareFacilityDTO\(id='([^']+)'", text)


def test_equal_distances_keep_merge_order():
    # t-same-1/2 are equidistant; the stable sort keeps input order (local before OSM, list order).
    assert _re_ids(rh.SCENARIOS["ties_local"]()["ok"])[:2] == ["t-same-1", "t-same-2"]
    assert _re_ids(rh.SCENARIOS["ties_reverse_input"]()["ok"])[:2] == ["t-same-2", "t-same-1"]
    assert _re_ids(rh.SCENARIOS["ties_osm_only"]()["ok"]) == ["o-3", "o-1", "o-2"]


def test_osm_fallback_when_official_directory_is_empty():
    result = rh.SCENARIOS["fallback_osm_when_local_empty"]()
    assert "osm-3" in _re_ids(result["ok"])
    assert [c[0] for c in result["calls"]] == ["repo.find_facilities", "osm.search_nearby"]
    assert "Direktori resmi tidak mengembalikan" in result["ok"]


def test_bpom_links_never_carry_purchase_urls():
    for name in rh.BPOM_CASES:
        out = rh.run_bpom(name)
        if "ok" in out and out["ok"] != "[]":
            assert "k24klik_url=None, goapotik_url=None" in out["ok"]
            assert "can_purchase_online=True" not in out["ok"]
