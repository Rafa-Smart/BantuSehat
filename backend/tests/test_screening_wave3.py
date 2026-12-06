"""Boundary and red-flag tests for Wave 3 screening modules."""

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
    return ans


def test_wave3_modules_approved_and_sourced():
    engine = ScreeningEngine()
    wave3 = ("ibs_rome4", "osteoporosis_osta", "cancer_awareness", "ili_covid", "dental", "eye_ear_triage")
    for mod_id in wave3:
        mod = engine.get_module(mod_id)
        assert mod["review_status"] == "approved_clinical", mod_id
        assert len(mod["sources"]) >= 3, mod_id


def test_wave3_rules_and_red_flags():
    engine = ScreeningEngine()

    ibs_m = engine.evaluate_screening("ibs_rome4", _base_answers("ibs_rome4", engine, {"ibs_onset_6m": "yes", "ibs_pain_weekly": "yes"}))
    assert ibs_m["risk_level"] == "medium"
    assert engine.evaluate_screening("ibs_rome4", _base_answers("ibs_rome4", engine, {"ibs_alarm": "yes"}))["risk_level"] == "high"

    assert engine.evaluate_screening("osteoporosis_osta", _base_answers("osteoporosis_osta", engine, {"osta_fracture": "yes"}))["risk_level"] == "high"
    assert engine.evaluate_screening("cancer_awareness", _base_answers("cancer_awareness", engine, {"ca_breast_lump": "yes"}))["risk_level"] == "high"

    assert engine.evaluate_screening("ili_covid", _base_answers("ili_covid", engine, {"ili_redflag": "yes"}))["risk_level"] == "emergency"
    assert engine.evaluate_screening("dental", _base_answers("dental", engine, {"den_emergency": "yes"}))["risk_level"] == "emergency"
    assert engine.evaluate_screening("eye_ear_triage", _base_answers("eye_ear_triage", engine, {"ee_vision_loss": "yes"}))["risk_level"] == "emergency"
