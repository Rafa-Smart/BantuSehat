"""Regenerate the Task 8 golden file from the CURRENT code under test.

WARNING: this OVERWRITES golden/scanner.json from the CURRENT code. Only run it against the base
commit (a81cf45, e.g. in a throwaway git worktree with these harness files copied in); never on
refactored code, or the goldens stop pinning the old behavior.

Run once against the pre-refactor code:  PYTHONPATH=.:backend python3 backend/tests/characterization/record_task8_expected.py
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))

import scanner_first_aid_harness as fa  # noqa: E402
import scanner_gateway_harness as gw  # noqa: E402
import scanner_usecase_harness as uc  # noqa: E402

GOLDEN = HERE / "golden"


def _gateway(table, runner):
    return {name: vars(runner(name)) for name in table}


def main():
    GOLDEN.mkdir(exist_ok=True)
    data = {
        "first_aid": {name: fa.run_first_aid(name) for name in fa.SCENARIOS},
        "skin_use_case": {name: vars(uc.run_skin(name)) for name in uc.SKIN_SCENARIOS},
        "wound_use_case": {name: vars(uc.run_wound(name)) for name in uc.WOUND_SCENARIOS},
        "gemini_skin": _gateway(gw.GEMINI_SKIN, gw.run_gemini_skin),
        "gemini_wound": _gateway(gw.GEMINI_WOUND, gw.run_gemini_wound),
        "groq_skin": _gateway(gw.GROQ_SKIN, gw.run_groq_skin),
        "groq_wound": _gateway(gw.GROQ_WOUND, gw.run_groq_wound),
    }
    (GOLDEN / "scanner.json").write_text(json.dumps(data, indent=1, ensure_ascii=False, sort_keys=True), encoding="utf-8")
    print({k: len(v) for k, v in data.items()})


if __name__ == "__main__":
    main()
