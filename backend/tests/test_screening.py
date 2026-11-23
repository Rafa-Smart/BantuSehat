import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.application.usecases.screening.screening_engine import ScreeningEngine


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
        assert m["review_status"] in ("draft_unreviewed", "approved_clinical")
        assert len(m["sources"]) > 0
        assert "disclaimer" in m


def test_screening_engine_next_question_flow():
    engine = ScreeningEngine()
    # Initial question
    next_q = engine.next_question(module_id="diabetes", answers={})
    assert next_q is not None
    assert next_q["id"] == "age_group"
    assert "why_asked" in next_q
    assert "text_doctor_style" in next_q

    # Intermediate question with show_if branch
    answers = {
        "age_group": "45_54",
        "waist_circumference": "high",
        "physical_activity": "no",
        "family_history": "yes_first_degree",
        "trias_symptoms": ["polyuria", "polydipsia"],
        "has_leg_wound": "yes",
    }
    next_q2 = engine.next_question(module_id="diabetes", answers=answers)
    assert next_q2 is not None
    assert next_q2["id"] == "leg_wound_severity"  # Show_if triggered because has_leg_wound == yes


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
    result = engine.evaluate_screening(module_id="diabetes", answers=answers)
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
    result = engine.evaluate_screening(module_id="dengue", answers=answers)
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
    result = engine.evaluate_screening(module_id="tbc", answers=answers)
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
    result = engine.evaluate_screening(module_id="malaria", answers=answers)
    assert result["risk_level"] == "high"
    assert "lab" in result["handoff_triggers"]
    assert "handshake" in result["handoff_triggers"]


def test_screening_router_api_endpoints():
    # 1. GET /api/v1/screening/modules
    res_list = client.get("/api/v1/screening/modules")
    assert res_list.status_code == 200
    modules = res_list.json()
    assert len(modules) >= 4

    # 2. POST /api/v1/screening/diabetes/next
    res_next = client.post(
        "/api/v1/screening/diabetes/next",
        json={"answers": {}},
    )
    assert res_next.status_code == 200
    data_next = res_next.json()
    assert data_next["next_question"]["id"] == "age_group"
    assert data_next["is_completed"] is False

    # 3. POST /api/v1/screening/diabetes/evaluate
    res_eval = client.post(
        "/api/v1/screening/diabetes/evaluate",
        json={
            "answers": {
                "age_group": "under_45",
                "waist_circumference": "normal",
                "physical_activity": "yes",
                "family_history": "none",
                "trias_symptoms": [],
                "has_leg_wound": "no",
                "has_lab_paper": "no",
            }
        },
    )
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

