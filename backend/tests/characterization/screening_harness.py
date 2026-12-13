"""Task 12 characterization harness: screening engine, catalog repository and instrument validators.

Inputs only; goldens are produced by record_task12_expected.py from the base commit (009ed3c).
golden/screening_sample_answers.json holds every (module_id, answers) pair that the existing test
suite passed to ScreeningEngine._evaluate_answered_subset at the base commit (captured once by
wrapping the method during a full pytest run); it is an input fixture, not an expected output.
"""

import asyncio
import copy
import hashlib
import json
import pathlib

from task11_support import Recorder, exc_info, ser

from app.application.use_cases.manage_measurements import validate_instrument_result
from app.application.use_cases.screening.screening_engine import ScreeningEngine
from app.infrastructure.database.supabase_screening_catalog_repository import (
    SupabaseScreeningCatalogRepository,
)

HERE = pathlib.Path(__file__).parent
SAMPLE_ANSWERS = json.loads((HERE / "golden" / "screening_sample_answers.json").read_text(encoding="utf-8"))

_ENGINE = None


def engine() -> ScreeningEngine:
    global _ENGINE
    if _ENGINE is None:
        _ENGINE = ScreeningEngine()
    return _ENGINE


def outcome(fn):
    try:
        return {"result": ser(fn())}
    except Exception as exc:  # noqa: BLE001 - errors are pinned behavior
        out = exc_info(exc)
        if hasattr(exc, "missing_question_ids"):
            out["missing_question_ids"] = ser(exc.missing_question_ids)
        if hasattr(exc, "invalid_question_ids"):
            # Part of this list comes from iterating a set of hidden question ids, so its order
            # depends on PYTHONHASHSEED (pre-existing); the content is pinned, sorted.
            out["invalid_question_ids_sorted"] = sorted(map(str, exc.invalid_question_ids))
        return out


# --- evaluate_condition -------------------------------------------------------------------------

_VALUES = {
    "none": None,
    "missing": "__missing__",
    "str_yes": "yes",
    "str_no": "no",
    "str_empty": "",
    "str_num": "7",
    "str_float": "7.5",
    "str_word": "abc",
    "int_0": 0,
    "int_7": 7,
    "int_10": 10,
    "float_7_5": 7.5,
    "bool_true": True,
    "bool_false": False,
    "list_empty": [],
    "list_yes": ["yes"],
    "list_yes_no": ["yes", "no"],
    "list_mixed": ["yes", 1],
    "tuple_yes": ("yes",),
    "set_yes": {"yes"},
    "dict_yes": {"yes": 1},
}

_OPERAND_CONDITIONS = {
    "equals_yes": {"equals": "yes"},
    "equals_none": {"equals": None},
    "equals_7": {"equals": 7},
    "equals_list": {"equals": ["yes"]},
    "not_equals_yes": {"not_equals": "yes"},
    "not_equals_none": {"not_equals": None},
    "in_list": {"in": ["yes", "no", 7]},
    "in_list_with_none": {"in": ["yes", None]},
    "in_str": {"in": "yesno"},
    "in_empty": {"in": []},
    "in_int": {"in": 5},
    "contains_yes": {"contains": "yes"},
    "contains_e": {"contains": "e"},
    "contains_1": {"contains": 1},
    "contains_list": {"contains": ["yes"]},
    "contains_any_yes": {"contains_any": ["yes", "zzz"]},
    "contains_any_empty": {"contains_any": []},
    "contains_any_str": {"contains_any": "yes"},
    "contains_any_int": {"contains_any": 5},
    "contains_all_yes": {"contains_all": ["yes"]},
    "contains_all_yes_no": {"contains_all": ["yes", "no"]},
    "contains_all_empty": {"contains_all": []},
    "contains_all_str": {"contains_all": "y"},
    "contains_all_int": {"contains_all": 5},
    "gte_7": {"greater_than_or_equal": 7},
    "gte_7_str": {"greater_than_or_equal": "7"},
    "gte_bad": {"greater_than_or_equal": "x"},
    "gte_none": {"greater_than_or_equal": None},
    "lte_7": {"less_than_or_equal": 7},
    "lte_7_5": {"less_than_or_equal": 7.5},
    "lte_bad": {"less_than_or_equal": "x"},
    "lte_list": {"less_than_or_equal": [1]},
    "unknown_operator": {"matches": "yes"},
    "no_operator": {},
    # Precedence when several operator keys are present (first in source order wins).
    "equals_and_in": {"equals": "no", "in": ["yes"]},
    "not_equals_and_equals": {"not_equals": "no", "equals": "no"},
    "in_and_contains": {"in": ["no"], "contains": "yes"},
    "contains_and_contains_any": {"contains": "zzz", "contains_any": ["yes"]},
    "contains_any_and_contains_all": {"contains_any": ["zzz"], "contains_all": ["yes"]},
    "contains_all_and_gte": {"contains_all": ["zzz"], "greater_than_or_equal": 0},
    "gte_and_lte": {"greater_than_or_equal": 100, "less_than_or_equal": 100},
    "unknown_and_lte": {"matches": 1, "less_than_or_equal": 100},
}

_STRUCTURAL_CONDITIONS = {
    "empty_dict": {},
    "none": None,
    "empty_list": [],
    "zero": 0,
    "no_question_id": {"equals": "yes"},
    "empty_question_id": {"question_id": "", "equals": "yes"},
    "none_question_id": {"question_id": None, "equals": "yes"},
    "zero_question_id": {"question_id": 0, "equals": "yes"},
    "int_question_id": {"question_id": 5, "equals": "yes"},
    "list_question_id": {"question_id": ["q"], "equals": "yes"},
    "all_true": {"all": [{"question_id": "q", "equals": "yes"}, {}]},
    "all_false": {"all": [{"question_id": "q", "equals": "yes"}, {"question_id": "q", "equals": "no"}]},
    "all_empty": {"all": []},
    "all_none": {"all": None},
    "any_true": {"any": [{"question_id": "q", "equals": "no"}, {"question_id": "q", "equals": "yes"}]},
    "any_empty": {"any": []},
    "any_none": {"any": None},
    "not_true": {"not": {"question_id": "q", "equals": "yes"}},
    "not_false": {"not": {"question_id": "q", "equals": "no"}},
    "not_empty": {"not": {}},
    "not_none": {"not": None},
    "all_and_any": {"all": [], "any": []},
    "any_and_not": {"any": [], "not": {}},
    "all_with_question": {"all": [{"question_id": "q", "equals": "no"}], "question_id": "q", "equals": "yes"},
    "not_with_question": {"not": {}, "question_id": "q", "equals": "yes"},
    "nested": {"all": [{"any": [{"not": {"question_id": "q", "equals": "no"}}, {}]},
                       {"question_id": "n", "greater_than_or_equal": 3}]},
    "list_condition": ["question_id"],
    "string_condition": "all",
    "all_of_strings": {"all": ["x"]},
    "sub_unknown": {"any": [{"question_id": "q", "nope": 1}]},
}

_STRUCTURAL_ANSWERS = {
    "q_yes": {"q": "yes", "n": 5},
    "q_no": {"q": "no", "n": 1},
    "q_none": {"q": None},
    "empty": {},
    "q_5": {5: "yes", 0: "yes", "": "yes"},
}


def _answers_for(value_key):
    value = _VALUES[value_key]
    if value == "__missing__":
        return {}
    return {"q": copy.deepcopy(value)}


def condition_cases():
    cases = {}
    for cname, operand in _OPERAND_CONDITIONS.items():
        for vname in _VALUES:
            condition = {"question_id": "q", **operand}
            cases[f"{cname}|{vname}"] = (condition, vname)
    return cases


def run_condition(name):
    condition, vname = condition_cases()[name]
    answers = _answers_for(vname)
    return outcome(lambda: engine().evaluate_condition(copy.deepcopy(condition), answers))


def run_structural(name):
    cname, aname = name.split("|")
    condition = _STRUCTURAL_CONDITIONS[cname]
    answers = _STRUCTURAL_ANSWERS[aname]
    return outcome(lambda: engine().evaluate_condition(copy.deepcopy(condition), dict(answers)))


STRUCTURAL_CASES = [f"{c}|{a}" for c in _STRUCTURAL_CONDITIONS for a in _STRUCTURAL_ANSWERS]


# --- 35 modules x answers -------------------------------------------------------------------------

def _option_values(question):
    return [opt.get("value") for opt in question.get("options", []) if "value" in opt]


def _pick(question, k):
    qtype = question.get("type", "single")
    values = _option_values(question)
    if qtype == "number":
        return [0, 3, 7, 14, 30, 120][k % 6]
    if not values:
        return None
    if qtype == "multi":
        return [values[k % len(values)]]
    return values[k % len(values)]


def module_answer_sets(module):
    questions = module.get("questions", [])
    widest = max([len(_option_values(q)) for q in questions] + [6])
    sets = {"empty": {}}
    for k in range(widest):
        sets[f"all_k{k}"] = {q["id"]: _pick(q, k) for q in questions}
    everything = {}
    for q in questions:
        values = _option_values(q)
        if q.get("type") == "multi":
            everything[q["id"]] = list(values)
        else:
            everything[q["id"]] = _pick(q, len(values) - 1 if values else 5)
    sets["multi_all_last"] = everything
    sets["multi_empty_k0"] = {
        q["id"]: ([] if q.get("type") == "multi" else _pick(q, 0)) for q in questions
    }
    base = sets["all_k0"]
    for q in questions:
        for value in _option_values(q):
            answers = dict(base)
            answers[q["id"]] = [value] if q.get("type") == "multi" else value
            sets[f"{q['id']}={value}"] = answers
        if q.get("type") == "number":
            for number in (0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 14, 21, 30, 60, 120):
                answers = dict(base)
                answers[q["id"]] = number
                sets[f"{q['id']}={number}"] = answers
    for i, sample in enumerate(SAMPLE_ANSWERS):
        sets[f"sample{i}:{sample['module_id']}"] = copy.deepcopy(sample["answers"])
    return sets


MODULE_IDS = sorted(p.stem for p in (pathlib.Path(__file__).resolve().parents[2]
                                    / "app" / "domain" / "screening" / "modules").glob("*.json"))


def _compact(value):
    """Long texts (outcome copy, rule explanations) are pinned by digest to keep the golden small."""
    if isinstance(value, dict):
        return {k: _compact(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_compact(v) for v in value]
    if isinstance(value, str) and len(value) > 64:
        return "sha256:" + hashlib.sha256(value.encode("utf-8")).hexdigest()[:20]
    return value


def run_module(module_id):
    eng = engine()
    module = eng.get_module(module_id)
    out = {}
    for name, answers in module_answer_sets(module).items():
        entry = {"subset": outcome(lambda: eng._evaluate_answered_subset(module_id, copy.deepcopy(answers)))}
        if not name.startswith("sample") or name.endswith(f":{module_id}"):
            # Sample answers recorded for another module only exercise the scoring primitive.
            entry["final"] = outcome(lambda: eng.evaluate_screening(module_id, copy.deepcopy(answers)))
            entry["next"] = outcome(lambda: (eng.next_question(module_id, copy.deepcopy(answers)) or {}).get("id"))
        out[name] = entry
    return _compact(out)


# --- SupabaseScreeningCatalogRepository.load_all_modules -------------------------------------------

class FakeCatalogClient:
    def __init__(self, recorder, tables, configured=True):
        self.recorder = recorder
        self.tables = tables
        if configured is not None:
            self.is_configured = configured

    async def get(self, table, params=None):
        self.recorder.log("client", "get", table, params)
        value = self.tables.get(table, [])
        if isinstance(value, Exception):
            raise value
        return copy.deepcopy(value)


_FULL_TABLES = {
    "screening_modules": [
        {"id": "m1", "title": "Modul 1", "category": "cat", "icon": "heart", "version": "2.0.0",
         "review_status": "approved_clinical", "sources": ("a", "b"), "scoring": {"thresholds": {"low": [0, 1]}},
         "disclaimer": "D"},
        {"id": "m2"},
        {"id": None, "title": "skip"},
        {"id": "", "title": "skip"},
        {"id": 7, "title": None, "category": None, "icon": "", "version": "", "review_status": "",
         "sources": None, "scoring": None, "disclaimer": None},
        {"id": "m1", "title": "Duplikat menimpa"},
    ],
    "screening_questions": [
        {"module_id": "m1", "id": "q1", "text_doctor_style": "Dok", "text_plain": "Plain", "why_asked": "Why",
         "question_type": "multi", "options": ({"value": "a"},), "is_critical_red_flag": 1,
         "show_if": {"question_id": "q0", "equals": "yes"}, "handoff": "sos"},
        {"module_id": "m1", "id": "q2", "show_if": None, "handoff": ""},
        {"module_id": "m1", "id": "q3", "show_if": {}, "handoff": None, "options": None,
         "is_critical_red_flag": None},
        {"module_id": None, "id": "skip"},
        {"module_id": "", "id": "skip"},
        {"module_id": 7, "id": "q7"},
        {"id": "no-module"},
    ],
    "screening_rules": [
        {"module_id": "m1", "id": "r1", "conditions": {"question_id": "q1", "contains": "a"},
         "risk_level": "high", "points": "3", "explanation": "E", "is_red_flag": 1,
         "handoff_targets": ["lab", "sos"]},
        {"module_id": "m1", "id": "r2", "handoff_target": "radar", "points": None},
        {"module_id": "m1", "id": "r3", "handoff_targets": [], "handoff_target": "radar", "points": 2.9},
        {"module_id": "m1", "id": "r4", "handoff_targets": None, "handoff_target": "", "conditions": None},
        {"module_id": "m2", "id": "r5", "handoff_targets": ("x",)},
        {"module_id": None, "id": "skip"},
        {"module_id": 7, "id": "r7", "points": 0},
    ],
    "screening_outcomes": [
        {"module_id": "m1", "risk_level": "low", "title": "T", "message": "M",
         "next_steps": ("s1",), "handoff_targets": ("h",)},
        {"module_id": "m1", "risk_level": "high"},
        {"module_id": "m1", "risk_level": "low", "title": "Override"},
        {"module_id": "m1", "risk_level": None, "title": "skip"},
        {"module_id": "", "risk_level": "low"},
        {"module_id": 7, "risk_level": 3},
    ],
}


def _catalog(tables, configured=True):
    recorder = Recorder()
    repo = SupabaseScreeningCatalogRepository(FakeCatalogClient(recorder, tables, configured))
    try:
        result = {"result": ser(asyncio.run(repo.load_all_modules()))}
    except Exception as exc:  # noqa: BLE001
        result = exc_info(exc)
    result["calls"] = recorder.calls
    return result


CATALOG_CASES = {
    "not_configured": lambda: _catalog(_FULL_TABLES, configured=False),
    "no_is_configured_attr": lambda: _catalog(_FULL_TABLES, configured=None),
    "no_modules": lambda: _catalog({**_FULL_TABLES, "screening_modules": []}),
    "modules_none": lambda: _catalog({**_FULL_TABLES, "screening_modules": None}),
    "full": lambda: _catalog(_FULL_TABLES),
    "modules_only": lambda: _catalog({"screening_modules": [{"id": "solo"}]}),
    "question_error": lambda: _catalog({**_FULL_TABLES, "screening_questions": RuntimeError("boom")}),
    "bad_points": lambda: _catalog({**_FULL_TABLES, "screening_rules": [{"module_id": "m1", "points": "x"}]}),
    "show_if_falsy_kept": lambda: _catalog({
        "screening_modules": [{"id": "m"}],
        "screening_questions": [{"module_id": "m", "id": "q", "show_if": False, "handoff": 0}],
    }),
}


# --- validate_instrument_result -------------------------------------------------------------------

def _va(**overrides):
    base = {"right_correct": 5, "right_trials": 10, "left_correct": 10, "left_trials": 10}
    base.update(overrides)
    return base


def _tremor(**overrides):
    base = {"rms_acceleration_m_s2": 1.5, "dominant_frequency_hz": 5.0, "sample_count": 600}
    base.update(overrides)
    return base


def _astig(**overrides):
    base = {"right_uniform": False, "left_uniform": True, "uses_corrective_lens": False,
            "right_darker_axes": [3, 9], "left_darker_axes": []}
    base.update(overrides)
    return base


NAN = float("nan")
INF = float("inf")

INSTRUMENT_CASES = {
    "hr_ok_camera": ("heart_rate_ppg", "camera_ppg", {"bpm": 72}),
    "hr_ok_manual_bounds_low": ("heart_rate_ppg", "manual", {"bpm": 30}),
    "hr_ok_bounds_high": ("heart_rate_ppg", "manual", {"bpm": 240}),
    "hr_low": ("heart_rate_ppg", "manual", {"bpm": 29}),
    "hr_high": ("heart_rate_ppg", "manual", {"bpm": 241}),
    "hr_float": ("heart_rate_ppg", "manual", {"bpm": 72.0}),
    "hr_bool": ("heart_rate_ppg", "manual", {"bpm": True}),
    "hr_missing": ("heart_rate_ppg", "manual", {}),
    "hr_bad_source": ("heart_rate_ppg", "accelerometer", {"bpm": 72}),
    "hr_bad_value_and_source": ("heart_rate_ppg", "x", {"bpm": 1}),
    "va_ok": ("visual_acuity", "tumbling_e_response", _va()),
    "va_bounds": ("visual_acuity", "tumbling_e_response", _va(right_correct=0, right_trials=1, left_trials=60, left_correct=60)),
    "va_right_trials_zero": ("visual_acuity", "tumbling_e_response", _va(right_trials=0, right_correct=0)),
    "va_left_trials_61": ("visual_acuity", "tumbling_e_response", _va(left_trials=61)),
    "va_correct_gt_trials": ("visual_acuity", "tumbling_e_response", _va(left_correct=11)),
    "va_negative": ("visual_acuity", "tumbling_e_response", _va(right_correct=-1)),
    "va_bool": ("visual_acuity", "tumbling_e_response", _va(right_correct=True)),
    "va_bool_trials": ("visual_acuity", "tumbling_e_response", _va(left_trials=True)),
    "va_float": ("visual_acuity", "tumbling_e_response", _va(right_trials=10.0)),
    "va_missing": ("visual_acuity", "tumbling_e_response", {}),
    "va_bad_source": ("visual_acuity", "manual", _va()),
    "va_bad_both": ("visual_acuity", "manual", {}),
    "tremor_ok": ("hand_tremor", "accelerometer", _tremor()),
    "tremor_bounds": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2=0, dominant_frequency_hz=25, sample_count=5000)),
    "tremor_int_rms": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2=50)),
    "tremor_rms_high": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2=50.01)),
    "tremor_rms_nan": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2=NAN)),
    "tremor_rms_inf": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2=INF)),
    "tremor_rms_bool": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2=True)),
    "tremor_rms_str": ("hand_tremor", "accelerometer", _tremor(rms_acceleration_m_s2="1")),
    "tremor_freq_neg": ("hand_tremor", "accelerometer", _tremor(dominant_frequency_hz=-0.1)),
    "tremor_freq_nan": ("hand_tremor", "accelerometer", _tremor(dominant_frequency_hz=NAN)),
    "tremor_freq_bool": ("hand_tremor", "accelerometer", _tremor(dominant_frequency_hz=False)),
    "tremor_count_low": ("hand_tremor", "accelerometer", _tremor(sample_count=299)),
    "tremor_count_high": ("hand_tremor", "accelerometer", _tremor(sample_count=5001)),
    "tremor_count_float": ("hand_tremor", "accelerometer", _tremor(sample_count=600.0)),
    "tremor_count_bool": ("hand_tremor", "accelerometer", _tremor(sample_count=True)),
    "tremor_missing": ("hand_tremor", "accelerometer", {}),
    "tremor_bad_source": ("hand_tremor", "manual", _tremor()),
    "astig_ok": ("astigmatism", "astigmatic_dial_response", _astig()),
    "astig_axes_default": ("astigmatism", "astigmatic_dial_response",
                           {"right_uniform": True, "left_uniform": True, "uses_corrective_lens": True}),
    "astig_flag_missing": ("astigmatism", "astigmatic_dial_response", _astig(uses_corrective_lens=None)),
    "astig_flag_int": ("astigmatism", "astigmatic_dial_response", _astig(right_uniform=1)),
    "astig_axes_not_list": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=(1,))),
    "astig_axes_too_many": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=list(range(1, 13)) + [1])),
    "astig_axes_12": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=list(range(1, 13)))),
    "astig_axis_zero": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=[0])),
    "astig_axis_13": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=[13])),
    "astig_axis_bool": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=[True])),
    "astig_axis_float": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=[3.0])),
    "astig_uniform_with_axes": ("astigmatism", "astigmatic_dial_response", _astig(left_darker_axes=[2])),
    "astig_left_axes_bad": ("astigmatism", "astigmatic_dial_response", _astig(left_darker_axes="12")),
    "astig_axes_none": ("astigmatism", "astigmatic_dial_response", _astig(right_darker_axes=None)),
    "astig_bad_source": ("astigmatism", "manual", _astig()),
    "unknown_instrument": ("not_an_instrument", "anything", {}),
    "empty_instrument": ("", "", {}),
    "none_instrument": (None, None, {}),
    "unhashable_instrument": (["heart_rate_ppg"], "manual", {}),
    "case_sensitive": ("Heart_Rate_PPG", "manual", {}),
    "color_ok": ("color_vision", "color_plate_response", {"plates_total": 6, "plates_correct": 5, "control_passed": True}),
    "color_bad": ("color_vision", "color_plate_response", {}),
    "color_bad_source": ("color_vision", "manual", {"plates_total": 6, "plates_correct": 5, "control_passed": True}),
    "hearing_empty": ("hearing_screening", "x", {}),
    "din_empty": ("digits_in_noise", "x", {}),
    "cognitive_empty": ("cognitive_screening", "x", {}),
    "contrast_empty": ("contrast_sensitivity", "x", {}),
    "amsler_empty": ("amsler_grid", "x", {}),
    "near_empty": ("near_vision_jaeger", "x", {}),
    "duochrome_empty": ("duochrome_balance", "x", {}),
    "visual_field_empty": ("visual_field_screening", "x", {}),
    "spiral_empty": ("spiral_drawing", "x", {}),
    "tapping_empty": ("finger_tapping", "x", {}),
    "balance_empty": ("balance_romberg", "x", {}),
    "tinnitus_empty": ("tinnitus_screening", "x", {}),
    "bp_empty": ("blood_pressure_log", "x", {}),
    "glucose_empty": ("glucose_log", "x", {}),
    "anthro_empty": ("anthropometry", "x", {}),
    "anthro_bad_source": ("anthropometry", "x", {"height_cm": 170.0, "weight_kg": 60.0}),
}


def run_instrument(name):
    instrument_id, source_type, result = INSTRUMENT_CASES[name]
    payload = copy.deepcopy(result)
    out = outcome(lambda: validate_instrument_result(instrument_id, source_type, payload))
    out["payload_after"] = json.dumps(payload, default=repr)  # text form: NaN != NaN as objects
    return out


# --- synthetic modules: scoring branches no shipped module reaches ---------------------------------

def _q(qid, qtype="single", options=(), **extra):
    return {"id": qid, "type": qtype, "options": list(options), **extra}


_SYNTHETIC = {
    "handoffs": {
        "version": "9", "disclaimer": "syn",
        "questions": [
            _q("s", options=[{"value": "a", "points": 2, "handoff": "opt_a"}, {"value": "b"},
                             {"label": "no value", "points": 50}]),
            _q("m", "multi", [{"value": "x", "points": 1.5, "handoff": "opt_x"}, {"value": "y", "points": 1}]),
            _q("h", options=[{"value": "yes"}, {"value": "no"}], handoff="q_h"),
            _q("n", "number", handoff="q_n"),
            _q("u", "weird", [{"value": "z", "points": 100}], handoff="q_u"),
            _q("g", "multi", [{"value": "x"}], show_if={"question_id": "s", "equals": "a"}),
        ],
        "rules": [
            {"id": "r_str", "when": {"question_id": "s", "equals": "a"}, "handoff": "rule_str", "points": 1},
            {"id": "r_list", "when": {"question_id": "m", "contains": "x"}, "handoff": ["rule_l1", "rule_l2"],
             "risk_level": "medium"},
            {"id": "r_unknown_level", "when": {}, "risk_level": "critical"},
            {"id": "r_high", "when": {"question_id": "h", "equals": "yes"}, "risk_level": "high", "points": 0},
            {"id": "r_low", "when": {"question_id": "h", "equals": "yes"}, "risk_level": "low"},
            {"id": "r_no_when"},
        ],
        "scoring": {"thresholds": {"low": [0, 2], "medium": [3, 4], "high": [5, 6]}},
        "outcomes": {"low": {"title": "L", "handoff": "out_str"},
                     "medium": {"title": "M", "message": "mm", "next_steps": ["n1"], "handoff": ["o1", "o2"]},
                     "high": {"title": "H", "handoff": 7}},
    },
    "red_flag": {
        "questions": [_q("r", options=[{"value": "yes", "points": 1}, {"value": "no"}])],
        "rules": [
            {"id": "flag", "when": {"question_id": "r", "equals": "yes"}, "red_flag": True, "explanation": "E!",
             "risk_level": "low"},
            {"id": "after_flag", "when": {"question_id": "r", "equals": "yes"}, "risk_level": "high"},
        ],
        "scoring": {"thresholds": {"low": [0, 0], "high": [5, 9]}},
        "outcomes": {"emergency": {"title": "EM", "handoff": ["sos"]}},
    },
    "no_outcomes": {
        "questions": [_q("p", options=[{"value": "big", "points": 20}, {"value": "neg", "points": -5},
                                       {"value": "gap", "points": 3}])],
        "rules": [],
        "scoring": {"thresholds": {"low": [0, 1], "high": [5, 9]}},
        "outcomes": {},
    },
    "no_high_threshold": {
        "questions": [_q("p", options=[{"value": "a", "points": 1}])],
        "scoring": {"thresholds": {"low": [0, 1]}},
        "outcomes": {"low": {}},
    },
    "no_scoring": {"questions": []},
}

_SYNTHETIC_ANSWERS = {
    "empty": {},
    "all_none": {"s": None, "m": None, "h": None, "n": None, "u": None, "r": None, "p": None},
    "a_x_yes": {"s": "a", "m": ["x", "y"], "h": "yes", "n": 5, "u": "z", "g": ["x"]},
    "b_y_no": {"s": "b", "m": ["y"], "h": "no", "n": 0, "u": "", "g": ["x"]},
    "unknown_values": {"s": "zz", "m": "x", "h": "none", "n": [], "u": ["z"]},
    "h_maybe": {"h": "maybe", "n": "", "u": [1]},
    "h_list": {"h": ["yes"], "m": [], "u": "none"},
    "h_int": {"h": 1, "s": "a"},
    "multi_unhashable": {"m": [["x"]]},
    "r_yes": {"r": "yes"},
    "r_no": {"r": "no"},
    "p_big": {"p": "big"},
    "p_neg": {"p": "neg"},
    "p_gap": {"p": "gap"},
    "p_a": {"p": "a"},
}


_SYNTHETIC_ENGINE = []


def _synthetic_engine():
    if not _SYNTHETIC_ENGINE:
        _SYNTHETIC_ENGINE.append(ScreeningEngine(modules_dir=pathlib.Path("/nonexistent-task12-screening-modules")))
    eng = _SYNTHETIC_ENGINE[0]
    for module_id, module in _SYNTHETIC.items():
        eng._modules_cache[module_id] = copy.deepcopy(module)
    eng._module_sources["handoffs"] = "synthetic"
    return eng


SYNTHETIC_CASES = [f"{m}|{a}" for m in _SYNTHETIC for a in _SYNTHETIC_ANSWERS]


def run_synthetic(name):
    module_id, answers_name = name.split("|")
    eng = _synthetic_engine()
    answers = copy.deepcopy(_SYNTHETIC_ANSWERS[answers_name])
    return outcome(lambda: eng._evaluate_answered_subset(module_id, answers))
