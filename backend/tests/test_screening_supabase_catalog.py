import pytest
from pathlib import Path
from app.application.use_cases.screening.screening_engine import ScreeningEngine
from app.infrastructure.database.supabase_screening_catalog_repository import (
    SupabaseScreeningCatalogRepository,
)


class _FakeSupabaseCatalogClient:
    def __init__(self, configured=True, tables=None, should_fail=False):
        self.is_configured = configured
        self.tables = tables or {}
        self.should_fail = should_fail

    async def get(self, table, params=None):
        if self.should_fail:
            raise RuntimeError("Supabase unreachable")
        return self.tables.get(table, [])


@pytest.mark.asyncio
async def test_catalog_repository_assembles_modules_from_supabase():
    fake_client = _FakeSupabaseCatalogClient(
        configured=True,
        tables={
            "screening_modules": [
                {
                    "id": "demo_flu",
                    "title": "Skrining Flu Supabase",
                    "category": "Respiratori",
                    "icon": "air",
                    "version": "1.2.0",
                    "review_status": "approved_clinical",
                    "sources": ["KMK 1186"],
                    "scoring": {"thresholds": {"low": [0, 1], "medium": [2, 4], "high": [5, 99]}},
                    "disclaimer": "Disclaimer resmi.",
                }
            ],
            "screening_questions": [
                {
                    "id": "q1",
                    "module_id": "demo_flu",
                    "text_doctor_style": "Apakah ada demam?",
                    "text_plain": "Apakah ada demam?",
                    "why_asked": "Evaluasi infeksi",
                    "question_type": "single",
                    "options": [{"label": "Ya", "value": "yes", "score": 2}],
                    "is_critical_red_flag": False,
                }
            ],
            "screening_rules": [
                {
                    "id": "rule_1",
                    "module_id": "demo_flu",
                    "conditions": {"question_id": "q1", "equals": "yes"},
                    "risk_level": "medium",
                    "points": 2,
                    "explanation": "Ada demam.",
                    "is_red_flag": False,
                }
            ],
            "screening_outcomes": [
                {"module_id": "demo_flu", "risk_level": level, "title": level, "message": level}
                for level in ("low", "high", "emergency")
            ] + [
                {
                    "module_id": "demo_flu",
                    "risk_level": "medium",
                    "title": "Risiko Sedang",
                    "message": "Pantau kondisi Anda.",
                    "next_steps": ["Istirahat cukup"],
                    "handoff_targets": ["chat"],
                }
            ],
        },
    )

    repo = SupabaseScreeningCatalogRepository(client=fake_client)
    modules = await repo.load_all_modules()

    assert "demo_flu" in modules
    mod = modules["demo_flu"]
    assert mod["title"] == "Skrining Flu Supabase"
    assert len(mod["questions"]) == 1
    assert mod["questions"][0]["id"] == "q1"
    assert len(mod["rules"]) == 1
    assert mod["outcomes"]["medium"]["title"] == "Risiko Sedang"


@pytest.mark.asyncio
async def test_screening_engine_uses_supabase_first_and_falls_back_gracefully():
    engine = ScreeningEngine(modules_dir=Path("/nonexistent-dir"))
    assert engine.list_modules() == []

    # 1. Load from Supabase succeeds
    fake_client = _FakeSupabaseCatalogClient(
        configured=True,
        tables={
            "screening_modules": [
                {
                    "id": "supa_mod",
                    "title": "Modul Dari Supabase",
                    "category": "Prioritas",
                    "icon": "health",
                    "version": "1.0.0",
                    "review_status": "approved_clinical",
                    "sources": [],
                    "scoring": {"thresholds": {"low": [0, 1], "medium": [2, 4], "high": [5, 99]}},
                    "disclaimer": "Info",
                }
            ],
            "screening_questions": [
                {
                    "id": "q1",
                    "module_id": "supa_mod",
                    "text_doctor_style": "Pertanyaan 1",
                    "text_plain": "Pertanyaan 1",
                    "why_asked": "Test",
                    "question_type": "single",
                    "options": [{"label": "Ya", "value": "yes"}],
                }
            ],
            "screening_rules": [],
            "screening_outcomes": [
                {"module_id": "supa_mod", "risk_level": level, "title": level, "message": level}
                for level in ("low", "medium", "high", "emergency")
            ],
        },
    )
    repo = SupabaseScreeningCatalogRepository(client=fake_client)
    loaded = await engine.ensure_loaded_from_supabase(catalog_repo=repo, force_refresh=True)

    assert loaded is True
    assert engine._data_source == "supabase"
    assert engine.list_modules()[0]["id"] == "supa_mod"

    # 2. Fallback preserves existing cache if Supabase fails on refresh
    failing_repo = SupabaseScreeningCatalogRepository(
        client=_FakeSupabaseCatalogClient(configured=True, should_fail=True)
    )
    refreshed = await engine.ensure_loaded_from_supabase(catalog_repo=failing_repo, force_refresh=True)
    assert refreshed is False
    assert engine.list_modules()[0]["id"] == "supa_mod"
