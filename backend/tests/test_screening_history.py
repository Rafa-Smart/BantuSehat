import unittest
from datetime import datetime, timezone
from typing import List, Optional
from app.presentation.dependencies import get_consume_patient_rate_limit_use_case
from app.presentation.patient_security import get_current_user_id
from app.domain.entities.screening_record import ScreeningRecord, ScreeningRecordFilter
from app.domain.repositories.base_screening_repository import BaseScreeningRepository
from app.application.use_cases.screening.save_screening_record import SaveScreeningRecordUseCase
from app.application.use_cases.screening.get_screening_history import GetScreeningHistoryUseCase
from app.application.use_cases.screening.delete_screening_record import DeleteScreeningRecordUseCase


class _AllowAllPatientRateLimit:
    """Pembatas palsu untuk tes: selalu mengizinkan, tanpa database."""

    async def execute(self, *args, **kwargs):
        return 0


class FakeScreeningRepository(BaseScreeningRepository):
    def __init__(self):
        self.records: List[ScreeningRecord] = []

    async def save_record(self, record: ScreeningRecord) -> ScreeningRecord:
        # Check if exists
        self.records = [r for r in self.records if r.id != record.id]
        if not record.created_at:
            record.created_at = datetime.now(timezone.utc)
        self.records.append(record)
        return record

    async def get_records(self, filter_params: ScreeningRecordFilter) -> List[ScreeningRecord]:
        results = [r for r in self.records if r.user_id == filter_params.user_id]
        if filter_params.module_id:
            results = [r for r in results if r.module_id == filter_params.module_id]
        if filter_params.category:
            results = [r for r in results if r.category == filter_params.category]
        # Sort descending by created_at
        results.sort(key=lambda x: x.created_at or datetime.min, reverse=True)
        start = filter_params.offset
        end = start + filter_params.limit
        return results[start:end]

    async def get_record_by_id(self, record_id: str, user_id: str) -> Optional[ScreeningRecord]:
        for r in self.records:
            if r.id == record_id and r.user_id == user_id:
                return r
        return None

    async def delete_record(self, record_id: str, user_id: str) -> bool:
        initial_len = len(self.records)
        self.records = [r for r in self.records if not (r.id == record_id and r.user_id == user_id)]
        return len(self.records) < initial_len


class TestScreeningHistory(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.repo = FakeScreeningRepository()
        self.save_use_case = SaveScreeningRecordUseCase(self.repo)
        self.history_use_case = GetScreeningHistoryUseCase(self.repo)
        self.delete_use_case = DeleteScreeningRecordUseCase(self.repo)
        self.user_a = "user-123-abc"
        self.user_b = "user-456-def"

    async def test_save_record_chronic_detection(self):
        # Hipertensi should auto-classify as chronic
        record = await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="hipertensi",
            module_title="Skrining Hipertensi",
            risk_level="high",
            score=18,
            answers={"systolic": 160, "headache": "yes"},
            triggered_rules=[{"ruleId": "r1", "description": "Tensi stage 2", "scoreImpact": 10}],
            red_flags=["Sakit kepala berat tiba-tiba"],
            summary="Risiko tinggi hipertensi grade 2.",
            next_steps=["Segera periksa ke faskes terdekat"],
        )
        self.assertEqual(record.category, "chronic")
        self.assertEqual(record.risk_level, "high")
        self.assertEqual(record.user_id, self.user_a)

    async def test_save_record_mild_detection(self):
        # Common cold should auto-classify as mild
        record = await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="common_cold",
            module_title="Skrining Flu & Batuk Pilek",
            risk_level="low",
            score=2,
            answers={"fever": "no", "cough_days": 2},
            summary="Gejala flu ringan tanpa komplikasi.",
        )
        self.assertEqual(record.category, "mild")
        self.assertEqual(record.risk_level, "low")

    async def test_get_screening_history_with_aggregation(self):
        # Seed 3 records for user A
        await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="hipertensi",
            module_title="Skrining Hipertensi",
            risk_level="high",
            score=15,
            answers={},
        )
        await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="diabetes",
            module_title="Skrining Diabetes Mellitus",
            risk_level="medium",
            score=8,
            answers={},
        )
        await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="common_cold",
            module_title="Skrining Flu",
            risk_level="low",
            score=1,
            answers={},
        )
        # Seed 1 record for user B
        await self.save_use_case.execute(
            user_id=self.user_b,
            module_id="hipertensi",
            module_title="Skrining Hipertensi",
            risk_level="emergency",
            score=25,
            answers={},
        )

        # Query history for user A
        result = await self.history_use_case.execute(user_id=self.user_a)
        self.assertEqual(len(result.records), 3)
        self.assertEqual(result.summary.total_records, 3)
        self.assertEqual(result.summary.high_or_emergency_count, 1)
        self.assertEqual(result.summary.by_risk_level.get("high"), 1)
        self.assertEqual(result.summary.by_risk_level.get("medium"), 1)
        self.assertEqual(result.summary.by_risk_level.get("low"), 1)
        self.assertEqual(result.summary.by_category.get("chronic"), 2)
        self.assertEqual(result.summary.by_category.get("mild"), 1)

    async def test_filter_by_module(self):
        await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="hipertensi",
            module_title="Skrining Hipertensi",
            risk_level="high",
            score=15,
            answers={},
        )
        await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="diabetes",
            module_title="Skrining Diabetes Mellitus",
            risk_level="medium",
            score=8,
            answers={},
        )

        result = await self.history_use_case.execute(user_id=self.user_a, module_id="diabetes")
        self.assertEqual(len(result.records), 1)
        self.assertEqual(result.records[0].module_id, "diabetes")

    async def test_delete_screening_record(self):
        record = await self.save_use_case.execute(
            user_id=self.user_a,
            module_id="stroke",
            module_title="Skrining Risiko Stroke FAST",
            risk_level="emergency",
            score=30,
            answers={},
        )
        self.assertEqual(len(self.repo.records), 1)

        # User B cannot delete user A's record
        deleted = await self.delete_use_case.execute(record.id, self.user_b)
        self.assertFalse(deleted)
        self.assertEqual(len(self.repo.records), 1)

        # User A deletes their own record (UU PDP)
        deleted = await self.delete_use_case.execute(record.id, self.user_a)
        self.assertTrue(deleted)
        self.assertEqual(len(self.repo.records), 0)


class TestScreeningEvaluateRecordId(unittest.TestCase):
    def test_evaluate_screening_returns_saved_record_id_when_authenticated(self):
        from fastapi.testclient import TestClient
        from unittest.mock import AsyncMock, MagicMock, patch
        from app.main import app
        from app.presentation.dependencies import get_save_screening_record_use_case
        from app.presentation.patient_security import get_optional_user_id
        from app.presentation.patient_consent_security import require_patient_consent
        from app.application.use_cases.screening.screening_engine import ScreeningEngine

        fake_saved = ScreeningRecord(
            id="rec-uuid-999",
            user_id="user-1",
            module_id="anemia",
            module_title="Skrining Risiko Anemia",
            category="chronic",
            risk_level="high",
            score=12,
            answers={"age": "45"},
        )
        mock_save = MagicMock()
        mock_save.execute = AsyncMock(return_value=fake_saved)

        app.dependency_overrides[get_optional_user_id] = lambda: "user-1"
        app.dependency_overrides[require_patient_consent] = lambda: None
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: _AllowAllPatientRateLimit()
        app.dependency_overrides[get_current_user_id] = lambda: "11111111-1111-4111-8111-111111111111"
        app.dependency_overrides[get_save_screening_record_use_case] = lambda: mock_save
        from app.presentation.api.v1.routers.screening_router import engine as router_engine

        try:
            client = TestClient(app)
            engine = ScreeningEngine()
            answers = {}
            while (question := engine.next_question("anemia", answers)) is not None:
                if question["type"] == "multi":
                    answers[question["id"]] = []
                else:
                    answers[question["id"]] = min(
                        question["options"], key=lambda option: option.get("points", 0)
                    )["value"]
            # Jawaban dibuat dari definisi modul di repo; katalog live Supabase tidak boleh menggantinya.
            with patch.multiple(
                router_engine,
                ensure_loaded_from_supabase=AsyncMock(return_value=None),
                _modules_cache=dict(engine._modules_cache),
                _module_sources=dict(engine._module_sources),
                _data_source="local_fallback",
            ):
                resp = client.post("/api/v1/screening/anemia/evaluate", json={"answers": answers})
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json().get("record_id"), "rec-uuid-999")
        finally:
            app.dependency_overrides.clear()


if __name__ == "__main__":
    unittest.main()
