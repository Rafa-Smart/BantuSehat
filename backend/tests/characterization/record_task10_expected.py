"""Regenerate the Task 10 golden file from the CURRENT code under test.

WARNING: this OVERWRITES golden/radar_medicine.json from the CURRENT code. Only run it against the
base commit (565d870, e.g. in a throwaway git worktree with these harness files copied in);
never on refactored code, or the goldens stop pinning the old behavior.

Run once against the pre-refactor code:
    PYTHONPATH=.:backend:backend/tests/characterization python3 backend/tests/characterization/record_task10_expected.py
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))

import medicine_harness as mh  # noqa: E402
import osm_gateway_harness as og  # noqa: E402
import radar_usecase_harness as rh  # noqa: E402

GOLDEN = HERE / "golden"


def build():
    return {
        "execute": {name: fn() for name, fn in rh.SCENARIOS.items()},
        "bpom": {name: rh.run_bpom(name) for name in rh.BPOM_CASES},
        "bpom_no_repo": rh.run_bpom_no_repo(),
        "normalize_medicine_name": rh.run_normalize(),
        "osm_parse": {name: og.run_parse(name) for name in og.PARSE_CASES},
        "osm_parse_filtered": {
            f"{name}|{ftype.value}": og.run_parse(name, ftype)
            for name in ("sample_response", "puskesmas_name", "amenity_case_space") for ftype in og.FILTER_TYPES if ftype
        },
        "osm_parse_default": {name: og.run_parse_default_filter(name) for name in og.PARSE_CASES},
        "osm_search": {name: og.run_search(name) for name in og.SEARCH_CASES},
        "osm_search_timeout": og.run_search("ok_first_server", 9.5),
        "osm_filters": og.run_filters(),
        "supabase_map": {name: mh.run_map(name) for name in mh.MAP_CASES},
        "supabase_repo": {name: mh.run_repo(name) for name in mh.REPO_CASES},
        "openfda_row": {name: mh.run_fda_row(name) for name in mh.FDA_CASES},
        "openfda_clean_text": mh.run_clean_text(),
        "openfda_search": {name: mh.run_fda_search(name) for name in mh.FDA_SEARCH_CASES},
        "openfda_search_timeout": mh.run_fda_search("openfda_hit_dedupes", 2.5),
    }


if __name__ == "__main__":
    GOLDEN.mkdir(exist_ok=True)
    (GOLDEN / "radar_medicine.json").write_text(
        json.dumps(build(), ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
