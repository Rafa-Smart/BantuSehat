"""Characterization of the lab/OCR/AI stack (Task 9).

Goldens in golden/lab_ocr_ai.json were recorded from the pre-refactor code
(record_task9_expected.py, base commit 04be1b9). Each case pins the whole outcome object, every
recorded subprocess / HTTP call (command, env, URL, headers, full payload incl. prompt text), log
records and captured stdout.
"""

import json
import pathlib

import pytest

import gemini_groq_harness as gg
import lab_parser_harness as lp
import lab_usecase_harness as lu
import ocr_pipeline_harness as ocr
from record_task9_expected import build

GOLDEN = json.loads((pathlib.Path(__file__).parent / "golden" / "lab_ocr_ai.json").read_text(encoding="utf-8"))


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


@pytest.mark.parametrize("name", sorted(lp.SCENARIOS))
def test_parse_lab_text_unchanged(name):
    assert _norm(lp.run(name)) == GOLDEN["parse_lab_text"][name]


def test_parse_lab_text_keyword_call_unchanged():
    assert lp.run_keyword_call() == GOLDEN["parse_lab_text_keywords"]


@pytest.mark.parametrize("name", sorted(ocr.SCENARIOS))
def test_convert_document_unchanged(name):
    assert _norm(ocr.run(name)) == GOLDEN["convert"][name]


@pytest.mark.parametrize("name", ocr.CONSTRUCTOR_CASES)
def test_extractor_constructor_unchanged(name):
    assert ocr.run_constructor(name) == GOLDEN["extractor_constructor"][name]


def test_gemini_formatters_and_system_prompt_unchanged():
    assert _norm(gg.run_formatters()) == GOLDEN["gemini_formatters"]


@pytest.mark.parametrize("name", sorted(gg.CONSTRUCTOR_CASES))
def test_gemini_constructor_unchanged(name):
    assert gg.run_constructor(*gg.CONSTRUCTOR_CASES[name]) == GOLDEN["gemini_constructor"][name]


# The remaining sections are compared whole-section against one build, key by key for readable diffs.
SECTIONS = [
    "gemini_clinical", "gemini_clinical_no_key", "gemini_lab", "gemini_soap", "gemini_soap_no_key",
    "gemini_embedding", "gemini_embedding_no_key", "groq_call_chat", "groq_public", "groq_public_no_key",
    "groq_lab", "groq_soap", "groq_embedding", "use_case", "use_case_safe_summary", "lab_history", "lab_save",
]


def _cases():
    for section in SECTIONS:
        value = GOLDEN[section]
        if section in ("gemini_clinical_no_key", "gemini_soap_no_key", "gemini_embedding_no_key",
                       "groq_public_no_key", "groq_embedding"):
            yield section, None
        else:
            for key in value:
                yield section, key


@pytest.mark.parametrize(("section", "key"), list(_cases()))
def test_ai_lab_outcomes_unchanged(current, section, key):
    if key is None:
        assert current[section] == GOLDEN[section]
    else:
        assert current[section][key] == GOLDEN[section][key]


def test_gemini_clinical_prompt_is_sent_verbatim_to_each_model():
    result = gg.run_gemini_clinical("all_together", "404_all_fail")
    payloads = [call["payload"] for call in result["http"]]
    assert len(payloads) == 2 and payloads[0] == payloads[1]
    prompt = payloads[0]["contents"][0]["parts"][0]["text"]
    assert "MODE: DEEPEN (Ronde pendalaman ke-2)" in prompt
    assert "[R3]" not in prompt and '"citation_id": "R3"' in prompt


def test_goldens_exercise_error_and_success_paths():
    errors = [k for k, v in GOLDEN["convert"].items() if "error" in v]
    values = [k for k, v in GOLDEN["convert"].items() if "value" in v]
    assert len(errors) > 30 and len(values) > 25
