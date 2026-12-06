"""Boundary and emergency-override tests for Wave 2 screening modules."""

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
    for q in mod["questions"]:
        show_if = q.get("show_if")
        if show_if and not engine.evaluate_condition(show_if, ans):
            ans.pop(q["id"], None)
    return ans


def test_wave2_modules_approved_and_sourced():
    engine = ScreeningEngine()
    wave2 = (
        "epds",
        "isi",
        "ipss",
        "frailty_frail",
        "gerd_gerdq",
        "copd_capture",
        "hepatitis_risk",
        "hiv_sti_risk",
    )
    for mod_id in wave2:
        mod = engine.get_module(mod_id)
        assert mod["review_status"] == "approved_clinical", mod_id
        assert len(mod["sources"]) >= 3, mod_id


def test_epds_cutoff_and_item10_override():
    engine = ScreeningEngine()
    ans_9 = _base_answers("epds", engine, {"epds_1": "d", "epds_2": "d", "epds_3": "d"})
    res_9 = engine.evaluate_screening("epds", ans_9)
    assert res_9["score"] == 9
    assert res_9["risk_level"] == "medium"

    ans_10 = _base_answers("epds", engine, {"epds_1": "d", "epds_2": "d", "epds_3": "d", "epds_4": "b"})
    res_10 = engine.evaluate_screening("epds", ans_10)
    assert res_10["score"] == 10
    assert res_10["risk_level"] == "high"

    item10 = _base_answers("epds", engine, {"epds_10": "b"})
    assert engine.evaluate_screening("epds", item10)["risk_level"] == "emergency"


def test_isi_ipss_frail_gerdq_capture_cutoffs():
    engine = ScreeningEngine()

    assert engine.evaluate_screening("isi", _base_answers("isi", engine, {"isi_1": "very_severe", "isi_2": "very_severe"}))["risk_level"] == "medium"
    assert engine.evaluate_screening("isi", _base_answers("isi", engine, {"isi_1": "very_severe", "isi_2": "very_severe", "isi_3": "very_severe", "isi_4": "very_dissat"}))["risk_level"] == "high"

    assert engine.evaluate_screening("ipss", _base_answers("ipss", engine, {"ipss_1": "5", "ipss_2": "3"}))["risk_level"] == "medium"
    assert engine.evaluate_screening("ipss", _base_answers("ipss", engine, {"ipss_retention": "yes"}))["risk_level"] == "emergency"

    assert engine.evaluate_screening("frailty_frail", _base_answers("frailty_frail", engine, {"frail_f": "yes"}))["risk_level"] == "medium"
    assert engine.evaluate_screening("frailty_frail", _base_answers("frailty_frail", engine, {"frail_f": "yes", "frail_r": "yes", "frail_a": "yes"}))["risk_level"] == "high"

    # GerdQ: item 3 & 4 adalah 0 hari = 3 poin masing-masing (total 6 -> ubah ke '3' agar 0 poin)
    gerd_base = _base_answers("gerd_gerdq", engine, {"gerd_3": "3", "gerd_4": "3"})
    assert engine.evaluate_screening("gerd_gerdq", gerd_base)["risk_level"] == "low"
    assert engine.evaluate_screening("gerd_gerdq", {**gerd_base, "gerd_alarm": "yes"})["risk_level"] == "emergency"

    assert engine.evaluate_screening("copd_capture", _base_answers("copd_capture", engine, {"cap_1": "yes", "cap_2": "yes"}))["risk_level"] == "medium"
    assert engine.evaluate_screening("copd_capture", _base_answers("copd_capture", engine, {"copd_redflag": "yes"}))["risk_level"] == "emergency"


def test_hepatitis_and_hiv_risk_triggers():
    engine = ScreeningEngine()
    hep = engine.evaluate_screening("hepatitis_risk", _base_answers("hepatitis_risk", engine, {"hep_needle": "yes"}))
    assert hep["risk_level"] == "medium"
    assert "lab" in hep["handoff_triggers"]

    hiv = engine.evaluate_screening("hiv_sti_risk", _base_answers("hiv_sti_risk", engine, {"hiv_acute": "yes"}))
    assert hiv["risk_level"] == "high"
    assert "radar" in hiv["handoff_triggers"]
