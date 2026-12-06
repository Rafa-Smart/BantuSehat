"""Boundary and emergency-override tests for Wave 1 screening modules."""

from app.application.use_cases.screening.screening_engine import ScreeningEngine


def _base_answers(module_id: str, engine: ScreeningEngine, override=None):
    mod = engine.get_module(module_id)
    ans = {}
    for q in mod["questions"]:
        opts = q.get("options", [])
        if q.get("type") == "multi":
            ans[q["id"]] = ["none"] if any(o["value"] == "none" for o in opts) else []
        elif opts:
            ans[q["id"]] = opts[0]["value"]
    if override:
        ans.update(override)
    # Hapus jawaban pertanyaan yang tidak aktif akibat show_if
    for q in mod["questions"]:
        show_if = q.get("show_if")
        if show_if and not engine.evaluate_condition(show_if, ans):
            ans.pop(q["id"], None)
    return ans


def test_wave1_modules_approved_with_rich_sources():
    engine = ScreeningEngine()
    wave1 = (
        "srq20",
        "phq9",
        "gad7",
        "pregnancy_danger_signs",
        "child_illness_imci",
        "diabetes_risk_findrisc",
        "sleep_apnea_stopbang",
    )
    for mod_id in wave1:
        mod = engine.get_module(mod_id)
        assert mod["review_status"] == "approved_clinical", mod_id
        assert len(mod["sources"]) >= 4, mod_id


def test_srq20_cutoff_5_vs_6_and_suicidal_override():
    engine = ScreeningEngine()
    low_ans = _base_answers("srq20", engine, {f"srq_{i}": "yes" for i in range(1, 6)})
    res_low = engine.evaluate_screening("srq20", low_ans)
    assert res_low["score"] == 5
    assert res_low["risk_level"] == "low"

    med_ans = _base_answers("srq20", engine, {f"srq_{i}": "yes" for i in range(1, 7)})
    res_med = engine.evaluate_screening("srq20", med_ans)
    assert res_med["score"] == 6
    assert res_med["risk_level"] == "medium"

    crisis_ans = _base_answers("srq20", engine, {"srq_17": "yes"})
    res_crisis = engine.evaluate_screening("srq20", crisis_ans)
    assert res_crisis["score"] == 1
    assert res_crisis["risk_level"] == "emergency"
    assert "sos" in res_crisis["handoff_triggers"]


def test_phq9_cutoffs_and_item9_emergency():
    engine = ScreeningEngine()
    ans_4 = _base_answers("phq9", engine, {"phq9_1": "more_than_half", "phq9_2": "more_than_half"})
    assert engine.evaluate_screening("phq9", ans_4)["risk_level"] == "low"

    ans_5 = _base_answers("phq9", engine, {"phq9_1": "nearly_every_day", "phq9_2": "more_than_half"})
    assert engine.evaluate_screening("phq9", ans_5)["risk_level"] == "medium"

    ans_10 = _base_answers(
        "phq9",
        engine,
        {
            "phq9_1": "nearly_every_day",
            "phq9_2": "nearly_every_day",
            "phq9_3": "nearly_every_day",
            "phq9_4": "several_days",
        },
    )
    res_10 = engine.evaluate_screening("phq9", ans_10)
    assert res_10["score"] == 10
    assert res_10["risk_level"] == "high"

    item9 = _base_answers("phq9", engine, {"phq9_9": "several_days"})
    res_item9 = engine.evaluate_screening("phq9", item9)
    assert res_item9["score"] == 1
    assert res_item9["risk_level"] == "emergency"


def test_gad7_cutoffs():
    engine = ScreeningEngine()
    ans_4 = _base_answers("gad7", engine, {"gad7_1": "more_than_half", "gad7_2": "more_than_half"})
    assert engine.evaluate_screening("gad7", ans_4)["risk_level"] == "low"

    ans_5 = _base_answers("gad7", engine, {"gad7_1": "nearly_every_day", "gad7_2": "more_than_half"})
    assert engine.evaluate_screening("gad7", ans_5)["risk_level"] == "medium"

    ans_10 = _base_answers(
        "gad7",
        engine,
        {
            "gad7_1": "nearly_every_day",
            "gad7_2": "nearly_every_day",
            "gad7_3": "nearly_every_day",
            "gad7_4": "several_days",
        },
    )
    res_10 = engine.evaluate_screening("gad7", ans_10)
    assert res_10["score"] == 10
    assert res_10["risk_level"] == "high"


def test_pregnancy_and_mtbs_danger_signs():
    engine = ScreeningEngine()
    preg = _base_answers("pregnancy_danger_signs", engine, {"emergency_signs": ["vaginal_bleeding"]})
    assert engine.evaluate_screening("pregnancy_danger_signs", preg)["risk_level"] == "emergency"

    imci = _base_answers("child_illness_imci", engine, {"general_danger": ["convulsion"]})
    assert engine.evaluate_screening("child_illness_imci", imci)["risk_level"] == "emergency"

    infant = _base_answers("child_illness_imci", engine, {"age_band": "under_2_months"})
    assert engine.evaluate_screening("child_illness_imci", infant)["risk_level"] == "high"


def test_findrisc_and_stopbang_cutoffs():
    engine = ScreeningEngine()
    low_f = _base_answers("diabetes_risk_findrisc", engine)
    assert engine.evaluate_screening("diabetes_risk_findrisc", low_f)["risk_level"] == "low"

    med_f = _base_answers(
        "diabetes_risk_findrisc",
        engine,
        {"age": "45_54", "high_glucose": "yes"},
    )
    res_med_f = engine.evaluate_screening("diabetes_risk_findrisc", med_f)
    assert res_med_f["score"] == 7
    assert res_med_f["risk_level"] == "medium"

    dka = _base_answers("diabetes_risk_findrisc", engine, {"dka_signs": "yes"})
    assert engine.evaluate_screening("diabetes_risk_findrisc", dka)["risk_level"] == "emergency"

    sb_2 = _base_answers("sleep_apnea_stopbang", engine, {"snoring": "yes", "tired": "yes"})
    assert engine.evaluate_screening("sleep_apnea_stopbang", sb_2)["risk_level"] == "low"

    sb_3 = _base_answers(
        "sleep_apnea_stopbang",
        engine,
        {"snoring": "yes", "tired": "yes", "pressure": "yes"},
    )
    assert engine.evaluate_screening("sleep_apnea_stopbang", sb_3)["risk_level"] == "medium"

    sb_drowsy = _base_answers("sleep_apnea_stopbang", engine, {"drowsy_driving": "yes"})
    assert engine.evaluate_screening("sleep_apnea_stopbang", sb_drowsy)["risk_level"] == "high"
