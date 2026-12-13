"""Regenerate the Task 12 golden files from the CURRENT code under test.

WARNING: this OVERWRITES golden/screening_triage_profile.json and golden/screening_modules.json from
the CURRENT code. Only run it against the base commit (009ed3c, e.g. in a throwaway git worktree
with these harness files copied in); never on refactored code, or the goldens stop pinning the old
behavior.

Run once against the pre-refactor code:
    PYTHONPATH=.:backend:backend/tests/characterization python3 backend/tests/characterization/record_task12_expected.py
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))

import composition_harness as comp  # noqa: E402
import screening_harness as sh  # noqa: E402
import triage_profile_harness as th  # noqa: E402

GOLDEN = HERE / "golden"

SECTIONS = {
    "catalog_load_all_modules": sh.CATALOG_CASES,
    "triage_execute": th.TRIAGE_CASES,
    "triage_repo_save": th.TRIAGE_REPO_CASES,
    "profile_get": th.PROFILE_GET_CASES,
    "profile_save": th.PROFILE_SAVE_CASES,
    "storage_list_owned": th.STORAGE_CASES,
    "wound_map_row": th.WOUND_CASES,
}


def build():
    out = {section: {name: fn() for name, fn in cases.items()} for section, cases in SECTIONS.items()}
    out["evaluate_condition"] = {name: sh.run_condition(name) for name in sh.condition_cases()}
    out["evaluate_condition_structure"] = {name: sh.run_structural(name) for name in sh.STRUCTURAL_CASES}
    out["screening_synthetic"] = {name: sh.run_synthetic(name) for name in sh.SYNTHETIC_CASES}
    out["validate_instrument_result"] = {name: sh.run_instrument(name) for name in sh.INSTRUMENT_CASES}
    out["composition"] = {name: comp.describe(name) for name in comp.PROVIDERS}
    return out


def build_modules():
    return {module_id: sh.run_module(module_id) for module_id in sh.MODULE_IDS}


def _write(name, data):
    (GOLDEN / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    GOLDEN.mkdir(exist_ok=True)
    _write("screening_triage_profile.json", build())
    _write("screening_modules.json", build_modules())
