import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.application.use_cases.screening.screening_engine import ScreeningEngine
from backend.app.application.use_cases.screening.screening_engine import ScreeningModuleUnavailable
from app.presentation.dependencies import get_consume_patient_rate_limit_use_case
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent


class _AllowAllPatientRateLimit:
    """Pembatas palsu untuk tes: selalu mengizinkan, tanpa database."""

    async def execute(self, *args, **kwargs):
        return 0


client = TestClient(app)


def test_screening_engine_loads_all_modules():
    engine = ScreeningEngine()
    modules = engine.list_modules()
    assert len(modules) >= 4
    module_ids = [m["id"] for m in modules]
    assert "diabetes" in module_ids
    assert "dengue" in module_ids
    assert "tbc" in module_ids
    assert "malaria" in module_ids

    for m in modules:
        assert m["review_status"] in (
            "draft_unreviewed",
            "evidence_reviewed_public_preview",
            "approved_clinical",
        )
        assert len(m["sources"]) > 0
        assert "disclaimer" in m


def test_screening_engine_next_question_flow():
    engine = ScreeningEngine()
    next_q = engine.next_question(module_id="diarrhea", answers={})
    assert next_q is not None
    assert next_q["id"] == "stool_frequency"
    assert "why_asked" in next_q
    assert "text_doctor_style" in next_q

    # Intermediate question with show_if branch
    answers = {"stool_frequency": "3_to_5", "diarrhea_duration": "under_3_days",
               "stool_nature": "soft_watery", "dehydration_signs": "mild_moderate"}
    next_q2 = engine.next_question(module_id="diarrhea", answers=answers)
    assert next_q2 is not None
    assert next_q2["id"] == "dehydration_detail_checklist"


def test_evidence_reviewed_preview_is_available_but_not_mislabelled_clinical():
    engine = ScreeningEngine()
    question = engine.next_question(module_id="diabetes", answers={})
    assert question is not None
    assert engine.get_module("diabetes")["review_status"] == "evidence_reviewed_public_preview"

    engine.get_module("diabetes")["review_status"] = "draft_unreviewed"
    with pytest.raises(ScreeningModuleUnavailable):
        engine.next_question(module_id="diabetes", answers={})


def test_public_preview_modules_have_traceable_primary_sources_and_preview_disclaimer():
    engine = ScreeningEngine()
    for module_id in ("diabetes", "dengue", "hypertension", "malaria"):
        module = engine.get_module(module_id)
        assert module["version"] == "2.3.0"
        assert len(module["sources"]) >= 5
        assert any("who.int" in source.lower() for source in module["sources"])
        assert any("kemkes.go.id" in source.lower() for source in module["sources"])
        assert all("https://" in source for source in module["sources"])
        assert "bukan diagnosis" in module["disclaimer"].lower()
        assert "tinjauan akhir dokter spesialis" in module["disclaimer"].lower()


def test_screening_evaluation_diabetes_high_risk():
    engine = ScreeningEngine()
    answers = {
        "age_group": "55_64",
        "waist_circumference": "high",
        "physical_activity": "no",
        "family_history": "yes_first_degree",
        "trias_symptoms": ["polyuria", "polydipsia", "polyphagia"],
        "has_leg_wound": "yes",
        "leg_wound_severity": "slow_healing",
        "has_lab_paper": "no",
    }
    result = engine._evaluate_answered_subset(module_id="diabetes", answers=answers)
    assert result["risk_level"] == "high"
    assert result["score"] >= 15
    assert "wound" in result["handoff_triggers"]
    assert "handshake" in result["handoff_triggers"]
    assert len(result["triggered_rules"]) > 0


def test_screening_evaluation_dengue_emergency_red_flag():
    engine = ScreeningEngine()
    answers = {
        "fever_day": 4,
        "headache_retro_orbital": "yes",
        "bleeding_signs": ["petechiae"],
        "critical_phase_warning": "yes",
        "shock_signs": "yes",
    }
    result = engine._evaluate_answered_subset(module_id="dengue", answers=answers)
    # Red flag must immediately elevate to emergency regardless of numerical points
    assert result["risk_level"] == "emergency"
    assert len(result["red_flags"]) > 0
    assert "sos" in result["handoff_triggers"]
    assert "radar" in result["handoff_triggers"]


def test_screening_evaluation_tbc_high_risk():
    engine = ScreeningEngine()
    answers = {
        "cough_duration": "two_weeks_or_more",
        "cough_characteristics": "phlegm",
        "night_fever": "yes",
        "night_sweats": "yes",
        "weight_loss": "yes",
        "close_contact": "yes",
        "has_chest_xray_or_sputum": "no",
    }
    result = engine._evaluate_answered_subset(module_id="tbc", answers=answers)
    assert result["risk_level"] == "high"
    assert "handshake" in result["handoff_triggers"]
    assert any("2 minggu" in rule["explanation"].lower() or "batuk" in rule["explanation"].lower()
               for rule in result["triggered_rules"])


def test_screening_evaluation_malaria_endemic_cyclic_fever():
    engine = ScreeningEngine()
    answers = {
        "travel_endemic": "yes",
        "fever_paroxysm": "yes",
        "systemic_symptoms": ["headache", "muscle_pain", "nausea"],
        "severe_signs": "no",
        "has_rdt_or_blood_smear": "no",
    }
    result = engine._evaluate_answered_subset(module_id="malaria", answers=answers)
    assert result["risk_level"] == "high"
    assert "lab" in result["handoff_triggers"]
    assert "handshake" in result["handoff_triggers"]


def test_screening_router_api_endpoints():
    from unittest.mock import AsyncMock, patch

    # app.main memasang router dari paket `app`, bukan `backend.app`.
    from app.presentation.api.v1.routers.screening_router import engine as router_engine

    local_catalog = ScreeningEngine()
    app.dependency_overrides[require_patient_consent] = lambda: None
    app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: _AllowAllPatientRateLimit()
    app.dependency_overrides[get_current_user_id] = lambda: "11111111-1111-4111-8111-111111111111"
    # Jawaban dibuat dari definisi modul di repo; katalog live Supabase tidak boleh menggantinya.
    with patch.multiple(
        router_engine,
        ensure_loaded_from_supabase=AsyncMock(return_value=None),
        _modules_cache=dict(local_catalog._modules_cache),
        _module_sources=dict(local_catalog._module_sources),
        _data_source="local_fallback",
    ):
        try:
            _test_screening_router_api_endpoints_with_consent_override()
        finally:
            app.dependency_overrides.clear()


def _test_screening_router_api_endpoints_with_consent_override():
    # 1. GET /api/v1/screening/modules
    res_list = client.get("/api/v1/screening/modules")
    assert res_list.status_code == 200
    modules = res_list.json()
    assert len(modules) >= 4

    # 2. POST /api/v1/screening/anemia/next
    res_next = client.post(
        "/api/v1/screening/anemia/next",
        json={"answers": {}},
    )
    assert res_next.status_code == 200
    data_next = res_next.json()
    assert data_next["next_question"]["id"] == "fatigue_5l_symptoms"
    assert data_next["is_completed"] is False

    # 3. POST /api/v1/screening/diabetes/evaluate
    answers = {}
    local_engine = ScreeningEngine()
    while (question := local_engine.next_question("anemia", answers)) is not None:
        if question["type"] == "multi":
            answers[question["id"]] = []
        elif question["type"] == "number":
            answers[question["id"]] = 1
        else:
            answers[question["id"]] = min(
                question["options"], key=lambda option: option.get("points", 0)
            )["value"]
    res_eval = client.post("/api/v1/screening/anemia/evaluate", json={"answers": answers})
    assert res_eval.status_code == 200
    data_eval = res_eval.json()
    assert data_eval["risk_level"] == "low"
    assert "summary" in data_eval
    assert "disclaimer" in data_eval


def test_screening_engine_string_containment():
    engine = ScreeningEngine()
    # Test contains_any when answer is passed as a string rather than a list
    cond_any = {"question_id": "bleeding_signs", "contains_any": ["petechiae", "nosebleed_or_gum"]}
    assert engine.evaluate_condition(cond_any, {"bleeding_signs": "petechiae"}) is True
    assert engine.evaluate_condition(cond_any, {"bleeding_signs": "vomit"}) is False
    assert engine.evaluate_condition(cond_any, {"bleeding_signs": ["petechiae"]}) is True

    # Test contains_all when answer is a single string vs list
    cond_all = {"question_id": "trias_symptoms", "contains_all": ["polyuria"]}
    assert engine.evaluate_condition(cond_all, {"trias_symptoms": "polyuria"}) is True
    assert engine.evaluate_condition(cond_all, {"trias_symptoms": ["polyuria"]}) is True
    assert engine.evaluate_condition(cond_all, {"trias_symptoms": "polydipsia"}) is False


def test_screening_engine_explicit_rule_never_downgrades_threshold_risk(tmp_path):
    import json

    mod = {
        "id": "monotonic_test",
        "title": "Monotonic Test",
        "category": "Test",
        "icon": "health",
        "version": "2.0.0",
        "review_status": "approved_clinical",
        "sources": ["WHO"],
        "disclaimer": "Test",
        "questions": [
            {
                "id": "q1",
                "text_doctor_style": "Q1",
                "text_plain": "Q1",
                "why_asked": "Test",
                "type": "single",
                "options": [{"value": "yes", "label": "Ya", "points": 12}],
            }
        ],
        "rules": [
            {
                "id": "r_med",
                "when": {"question_id": "q1", "equals": "yes"},
                "risk_level": "medium",
                "points": 0,
                "explanation": "Medium factor",
            }
        ],
        "scoring": {"thresholds": {"low": [0, 4], "medium": [5, 9], "high": [10, 999]}},
        "outcomes": {
            "low": {"title": "L", "message": "L", "next_steps": []},
            "medium": {"title": "M", "message": "M", "next_steps": []},
            "high": {"title": "H", "message": "H", "next_steps": []},
            "emergency": {"title": "E", "message": "E", "next_steps": []},
        },
    }
    (tmp_path / "monotonic_test.json").write_text(json.dumps(mod), encoding="utf-8")
    engine = ScreeningEngine(modules_dir=tmp_path)
    res = engine._evaluate_answered_subset("monotonic_test", {"q1": "yes"})
    assert res["risk_level"] == "high"


def _extract_condition_question_ids(cond):
    if not cond:
        return []
    ids = []
    if "question_id" in cond:
        ids.append(cond["question_id"])
    for key in ("all", "any"):
        for sub in cond.get(key, []):
            ids.extend(_extract_condition_question_ids(sub))
    if "not" in cond:
        ids.extend(_extract_condition_question_ids(cond["not"]))
    return ids


def test_all_14_screening_modules_v2_schema_and_referential_integrity():
    engine = ScreeningEngine()
    modules = engine.list_modules()
    expected_ids = {
        "common_cold",
        "dengue",
        "diabetes",
        "diarrhea",
        "dyspepsia",
        "malaria",
        "skin_allergy",
        "tbc",
        "tension_headache",
        "hypertension",
        "uti",
        "asthma",
        "typhoid",
        "anemia",
    }
    actual_ids = {m["id"] for m in modules}
    wave1_ids = {
        "srq20",
        "phq9",
        "gad7",
        "pregnancy_danger_signs",
        "child_illness_imci",
        "diabetes_risk_findrisc",
        "sleep_apnea_stopbang",
    }
    assert expected_ids.issubset(actual_ids)
    assert wave1_ids.issubset(actual_ids)
    assert len(modules) >= 21
    preview_ids = {"diabetes", "dengue", "hypertension", "malaria"}

    for mod_id in expected_ids:
        mod = engine.get_module(mod_id)
        assert isinstance(mod["version"], str) and mod["version"].count(".") == 2, mod_id
        expected_status = "evidence_reviewed_public_preview" if mod_id in preview_ids else "approved_clinical"
        assert mod["review_status"] == expected_status, mod_id
        assert len(mod["sources"]) >= 3, mod_id
        assert len(mod["questions"]) >= 10, mod_id
        assert len(mod["rules"]) >= 5, mod_id
        assert set(mod["outcomes"].keys()) == {"low", "medium", "high", "emergency"}, mod_id

        q_ids = [q["id"] for q in mod["questions"]]
        assert len(q_ids) == len(set(q_ids)), f"Duplicate question id in {mod_id}"
        q_id_set = set(q_ids)

        for q in mod["questions"]:
            assert q.get("text_doctor_style"), f"{mod_id}.{q['id']}"
            assert q.get("text_plain"), f"{mod_id}.{q['id']}"
            assert q.get("why_asked"), f"{mod_id}.{q['id']}"
            if q.get("type") in ("single", "multi"):
                opt_vals = [o["value"] for o in q.get("options", [])]
                assert len(opt_vals) >= 2, f"{mod_id}.{q['id']}"
                assert len(opt_vals) == len(set(opt_vals)), f"Duplicate option in {mod_id}.{q['id']}"
            if q.get("show_if"):
                for ref_q in _extract_condition_question_ids(q["show_if"]):
                    assert ref_q in q_id_set, f"Invalid show_if ref {ref_q} in {mod_id}.{q['id']}"

        for r in mod["rules"]:
            for ref_q in _extract_condition_question_ids(r.get("when", {})):
                assert ref_q in q_id_set, f"Invalid rule ref {ref_q} in {mod_id}.{r['id']}"


def test_new_five_primary_care_modules_clinical_scenarios():
    engine = ScreeningEngine()

    # 1. Hypertension: crisis emergency vs low risk
    ht_em = engine._evaluate_answered_subset(
        "hypertension",
        {"last_bp_reading": "crisis_180_120", "hypertensive_emergency_signs": "yes"},
    )
    assert ht_em["risk_level"] == "emergency"
    assert "sos" in ht_em["handoff_triggers"]

    ht_low = engine._evaluate_answered_subset(
        "hypertension",
        {
            "age_bracket": "under_40",
            "last_bp_reading": "normal_under_130",
            "known_hypertension_meds": "no",
            "family_hypertension_cvd": "no",
            "sodium_smoking_lifestyle": ["none"],
            "metabolic_comorbidities": ["none"],
            "target_organ_warning_symptoms": ["none"],
            "hypertensive_emergency_signs": "no",
        },
    )
    assert ht_low["risk_level"] == "low"

    # 2. UTI: pyelonephritis high vs urosepsis emergency
    uti_pyelo = engine._evaluate_answered_subset(
        "uti",
        {
            "dysuria_pain": "moderate_severe",
            "frequency_urgency": "severe",
            "pyelonephritis_upper_signs": ["fever_chills", "flank_back_pain"],
            "urosepsis_or_retention_alarm": "no",
        },
    )
    assert uti_pyelo["risk_level"] == "high"
    assert "lab" in uti_pyelo["handoff_triggers"]

    uti_em = engine._evaluate_answered_subset("uti", {"urosepsis_or_retention_alarm": "yes"})
    assert uti_em["risk_level"] == "emergency"

    # 3. Asthma: GINA uncontrolled high vs acute life-threatening emergency
    asthma_high = engine._evaluate_answered_subset(
        "asthma",
        {
            "recurrent_wheeze_tightness": "recurrent_clear",
            "gina_daytime_symptoms": "yes",
            "gina_night_waking": "yes",
            "gina_reliever_use": "yes",
            "gina_activity_limitation": "yes",
            "acute_severe_asthma_alarm": "no",
        },
    )
    assert asthma_high["risk_level"] == "high"

    asthma_em = engine._evaluate_answered_subset("asthma", {"acute_severe_asthma_alarm": "yes"})
    assert asthma_em["risk_level"] == "emergency"

    # 4. Typhoid: classic Nelwan high vs perforation emergency
    typhoid_high = engine._evaluate_answered_subset(
        "typhoid",
        {
            "fever_duration_days": "7_plus_days",
            "fever_step_ladder": "evening_step_ladder",
            "gi_symptoms_nelwan": ["constipation_or_diarrhea", "nausea_anorexia"],
            "coated_tongue_mouth": "yes",
            "typhoid_complication_alarm": "no",
        },
    )
    assert typhoid_high["risk_level"] == "high"
    assert "lab" in typhoid_high["handoff_triggers"]

    typhoid_em = engine._evaluate_answered_subset("typhoid", {"typhoid_complication_alarm": "yes"})
    assert typhoid_em["risk_level"] == "emergency"

    # 5. Anemia: pregnant + pallor high vs decompensation emergency
    anemia_high = engine._evaluate_answered_subset(
        "anemia",
        {
            "fatigue_5l_symptoms": "persistent_severe",
            "visible_pallor_iron_signs": ["pale_conjunctiva_palms"],
            "reproductive_menstrual_risk": "pregnant_or_postpartum",
            "exertional_dyspnea_palpitation": "yes",
            "severe_anemia_decompensation_alarm": "no",
        },
    )
    assert anemia_high["risk_level"] == "high"
    assert "lab" in anemia_high["handoff_triggers"]

    anemia_em = engine._evaluate_answered_subset(
        "anemia", {"severe_anemia_decompensation_alarm": "yes"}
    )
    assert anemia_em["risk_level"] == "emergency"
