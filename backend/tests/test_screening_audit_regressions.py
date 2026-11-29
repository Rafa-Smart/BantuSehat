"""Regressions for the 28 November screening and red-flag audit."""

import sys

import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from backend.app.main import app
from app.presentation.dependencies import get_save_screening_record_use_case
from app.presentation.patient_security import get_current_user_id
from app.application.usecases.screening.screening_engine import ScreeningEngine
from app.application.use_cases.evaluate_triage import has_emergency_red_flag
from app.domain.screening.answer_validation import ScreeningAnswersError
from app.infrastructure.database.supabase_screening_catalog_repository import SupabaseScreeningCatalogRepository
from scripts import sync_screening_to_supabase as seed


class CatalogRowsClient:
    is_configured = True

    def __init__(self, tables):
        self.tables = tables

    async def get(self, table, params=None):
        return self.tables.get(table, [])


@pytest.mark.asyncio
async def test_diabetes_seed_round_trip_preserves_risk_and_handoffs(monkeypatch, tmp_path):
    tables = {}
    monkeypatch.setattr(sys, "argv", ["sync_screening_to_supabase.py"])
    monkeypatch.setattr(seed, "load_env", lambda _root: {"SUPABASE_URL": "https://example.test", "SUPABASE_SECRET_KEY": "test"})
    monkeypatch.setattr(seed, "upsert_table", lambda _url, _key, table, rows: tables.update({table: rows}))
    seed.main()

    local = ScreeningEngine()
    remote = ScreeningEngine()
    repo = SupabaseScreeningCatalogRepository(CatalogRowsClient(tables))
    assert await remote.ensure_loaded_from_supabase(repo, force_refresh=True)
    answers = {
        "age_group": "65_plus", "waist_circumference": "high", "physical_activity": "no",
        "family_history": "yes_second_degree", "trias_symptoms": [], "has_leg_wound": "no",
        "bmi_category": "obese_over_30", "daily_produce": "not_every_day",
        "antihypertensive_meds": "yes", "history_high_glucose": "no",
        "neuropathy_vision_signs": [], "has_lab_paper": "no",
    }
    expected = local.evaluate_screening("diabetes", answers)
    actual = remote.evaluate_screening("diabetes", answers)
    assert expected["score"] == actual["score"] == 19
    assert expected["risk_level"] == actual["risk_level"] == "high"
    assert expected["handoff_triggers"] == actual["handoff_triggers"]
    assert {"handshake", "lab", "wound"}.issubset(actual["handoff_triggers"])
    assert len(tables["screening_modules"]) == 14
    sql_path = tmp_path / "screening.sql"
    seed.emit_sql_migration(sql_path, tables["screening_modules"], tables["screening_questions"],
                            tables["screening_rules"], tables["screening_outcomes"])
    sql = sql_path.read_text()
    assert "scoring = EXCLUDED.scoring" in sql
    assert "handoff_target, handoff_targets" in sql
    assert "NULL" in sql  # Point-only rules retain their absent risk_level.
    for module_id in (module["id"] for module in tables["screening_modules"]):
        source = local.get_module(module_id)
        reconstructed = remote.get_module(module_id)
        assert source["scoring"] == reconstructed["scoring"]
        for original, restored in zip(source["questions"], reconstructed["questions"], strict=True):
            for key, value in original.items():
                assert restored[key] == value
        for original, restored in zip(source["rules"], reconstructed["rules"], strict=True):
            for key in ("id", "when"):
                assert original.get(key) == restored.get(key)
            assert original.get("points", 0) == restored.get("points", 0)
            assert original.get("explanation", "") == restored.get("explanation", "")
            assert original.get("risk_level") == restored.get("risk_level")
            assert original.get("handoff", []) == restored.get("handoff", [])
        for level, outcome in source["outcomes"].items():
            assert outcome.get("handoff", []) == reconstructed["outcomes"][level].get("handoff", [])


def test_empty_and_invalid_answers_cannot_finalize():
    response = TestClient(app).post("/api/v1/screening/diabetes/evaluate", json={"answers": {}})
    assert response.status_code == 422
    assert "age_group" in response.json()["detail"]["missing_question_ids"]

    engine = ScreeningEngine()
    with pytest.raises(ScreeningAnswersError) as exc:
        engine.evaluate_screening("diabetes", {"age_group": "invented"})
    assert "age_group" in exc.value.invalid_question_ids


def test_manual_history_save_cannot_store_unanswered_low_result():
    save = MagicMock()
    save.execute = AsyncMock()
    app.dependency_overrides[get_current_user_id] = lambda: "user-1"
    app.dependency_overrides[get_save_screening_record_use_case] = lambda: save
    try:
        response = TestClient(app).post("/api/v1/screening/history", json={
            "module_id": "diabetes", "module_title": "Diabetes",
            "risk_level": "low", "score": 0, "answers": {},
        })
        assert response.status_code == 422
        save.execute.assert_not_awaited()
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize("text,expected", [
    ("Dada saya sakit", True),
    ("Saya tidak demam dan dada sakit", True),
    ("Saya tidak demam tetapi dada sakit", True),
    ("Dada saya tidak sakit", False),
    ("Saya tidak demam dan tidak sakit dada", False),
])
def test_chest_pain_negation_is_scoped_to_the_symptom(text, expected):
    assert has_emergency_red_flag(text) is expected
