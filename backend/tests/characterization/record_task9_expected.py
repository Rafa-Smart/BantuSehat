"""Regenerate the Task 9 golden file from the CURRENT code under test.

WARNING: this OVERWRITES golden/lab_ocr_ai.json from the CURRENT code. Only run it against the
base commit (04be1b9, e.g. in a throwaway git worktree with these harness files copied in);
never on refactored code, or the goldens stop pinning the old behavior.

Run once against the pre-refactor code:
    PYTHONPATH=.:backend:backend/tests/characterization python3 backend/tests/characterization/record_task9_expected.py
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))

import gemini_groq_harness as gg  # noqa: E402
import lab_parser_harness as lp  # noqa: E402
import lab_usecase_harness as lu  # noqa: E402
import ocr_pipeline_harness as ocr  # noqa: E402

GOLDEN = HERE / "golden"


def build():
    return {
        "parse_lab_text": {name: lp.run(name) for name in lp.SCENARIOS},
        "parse_lab_text_keywords": lp.run_keyword_call(),
        "convert": {name: ocr.run(name) for name in ocr.SCENARIOS},
        "extractor_constructor": {name: ocr.run_constructor(name) for name in ocr.CONSTRUCTOR_CASES},
        "gemini_formatters": gg.run_formatters(),
        "gemini_constructor": {name: gg.run_constructor(*args) for name, args in gg.CONSTRUCTOR_CASES.items()},
        "gemini_clinical": {
            f"{case}|{resp}": gg.run_gemini_clinical(case, resp)
            for case in gg.CLINICAL_CASES for resp in gg.CLINICAL_RESPONSES
            if resp == "ok_text" or case in ("plain", "none_chunks_values")
        },
        "gemini_clinical_no_key": {"plain": gg.run_gemini_clinical("plain", "ok_text", api_key="")},
        "gemini_lab": {
            **{f"{items}|ok": gg.run_gemini_lab(items, "ok", [gg.chunk(1), gg.chunk(2)]) for items in gg.LAB_ITEMS_CASES},
            **{f"mixed|{resp}": gg.run_gemini_lab("mixed", resp, [gg.chunk(1)]) for resp in gg.LAB_RESPONSES},
            **{f"object_panic|{resp}": gg.run_gemini_lab("object_panic", resp) for resp in gg.LAB_RESPONSES},
            **{f"{items}|no_key": gg.run_gemini_lab(items, "ok", api_key="") for items in gg.LAB_ITEMS_CASES},
            "dict_low|404_all_fallback": gg.run_gemini_lab("dict_low", "404_all_fallback"),
            "dict_low|no_context": gg.run_gemini_lab("dict_low", "ok", None),
            "dict_low|empty_context": gg.run_gemini_lab("dict_low", "ok", []),
        },
        "gemini_soap": {resp: gg.run_gemini_soap(resp) for resp in gg.SOAP_RESPONSES},
        "gemini_soap_no_key": gg.run_gemini_soap("ok", api_key=""),
        "gemini_embedding": {resp: gg.run_gemini_embedding(resp) for resp in gg.EMBEDDING_RESPONSES},
        "gemini_embedding_no_key": gg.run_gemini_embedding("ok", api_key=""),
        "groq_call_chat": {f"{case}|{resp}": gg.run_groq_call_chat(case, resp)
                           for case in gg.GROQ_CASES for resp in gg.GROQ_RESPONSES
                           if resp == "ok" or case in ("plain", "all_together")},
        "groq_public": {f"{case}|{resp}": gg.run_groq_public(case, resp)
                        for case in ("plain", "all_together") for resp in gg.GROQ_RESPONSES},
        "groq_public_no_key": gg.run_groq_public("plain", "ok", api_key=""),
        "groq_lab": {f"{items}|{script}|{key}": gg.run_groq_lab(items, script, key)
                     for items in gg.LAB_ITEMS_JSON for script in ("ok", "fail", "malformed") for key in ("gk1", "")},
        "groq_soap": {f"{script}|{key}": gg.run_groq_soap(script, key)
                      for script in ("ok", "fail", "bad_json") for key in ("gk1", "")},
        "groq_embedding": gg.run_groq_embedding(),
        "use_case": {name: lu.run_use_case(name) for name in lu.SCENARIOS},
        "use_case_safe_summary": lu.run_safe_summary_direct(),
        "lab_history": {name: lu.run_history(name) for name in lu.REPO_SCENARIOS},
        "lab_save": {name: lu.run_save(name) for name in lu.SAVE_SCENARIOS},
    }


def main():
    GOLDEN.mkdir(exist_ok=True)
    data = build()
    (GOLDEN / "lab_ocr_ai.json").write_text(
        json.dumps(data, indent=1, ensure_ascii=False, sort_keys=True), encoding="utf-8")
    print({key: (len(value) if isinstance(value, dict) else 1) for key, value in data.items()})


if __name__ == "__main__":
    main()
