import sys
import unittest
from uuid import uuid4
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.entities.skin_record import LesionRiskLevel, SkinScanRecord
from app.domain.entities.wound_record import WoundHealingPhase, WoundScanRecord
from app.infrastructure.database.supabase_lab_repository import SupabaseLabRepository
from app.infrastructure.database.supabase_skin_repository import SupabaseSkinRepository
from app.infrastructure.database.supabase_wound_repository import SupabaseWoundRepository
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository


class PersistenceFailClosedTests(unittest.IsolatedAsyncioTestCase):
    def test_wound_estimate_migration_clears_unvalidated_single_photo_predictions(self):
        root = Path(__file__).resolve().parents[2]
        sql = (root / "scripts/migration_wound_healing_estimates_unknown.sql").read_text().lower()
        self.assertIn("alter column healing_phase drop not null", sql)
        self.assertIn("alter column estimated_healing_min_days drop not null", sql)
        self.assertIn("alter column estimated_healing_max_days drop not null", sql)
        self.assertIn("set healing_phase = null", sql)
        self.assertIn("estimated_healing_min_days = null", sql)
        self.assertIn("estimated_healing_max_days = null", sql)

    def test_skin_unknown_risk_migration_supports_unknown_abcde_state(self):
        root = Path(__file__).resolve().parents[2]
        sql = (root / "scripts/migration_skin_unknown_risk.sql").read_text().lower()
        self.assertIn("alter type public.lesion_risk_level", sql)
        self.assertIn("add value if not exists 'unknown'", sql)

    def test_wound_assessment_migration_preserves_legacy_unknowns(self):
        root = Path(__file__).resolve().parents[2]
        migration = (root / "scripts/migration_wound_assessment_persistence.sql").read_text().lower()
        self.assertIn("add column if not exists tetanus_risk boolean", migration)
        self.assertIn("add column if not exists emergency_level text", migration)
        self.assertIn("add column if not exists clinical_summary text", migration)
        self.assertNotIn("update public.wound_records", migration)
        setup = (root / "scripts/setup_supabase_db.sql").read_text().lower()
        for column in ("tetanus_risk boolean", "emergency_level text", "clinical_summary text"):
            self.assertIn(column, setup)

    async def test_lab_does_not_return_local_ids_when_database_returns_no_rows(self):
        client = type("Client", (), {"post": AsyncMock(return_value=[])})()
        repository = SupabaseLabRepository(client)
        item = LabTestItem("Hemoglobin", "718-7", 12.0, "g/dL", 12.0, 15.0, LabValueStatus.NORMAL)
        with self.assertRaises(ThirdPartyServiceError):
            await repository.save_lab_records("user", None, [item])

    async def test_skin_and_wound_do_not_return_local_ids(self):
        client = type("Client", (), {"post": AsyncMock(return_value=[])})()
        skin = SupabaseSkinRepository(client)
        wound = SupabaseWoundRepository(client)
        skin_record = SkinScanRecord("user", "Nevus", 0.8, LesionRiskLevel.LOW)
        wound_record = WoundScanRecord("user", "Cut", WoundHealingPhase.INFLAMMATORY, 1, 5)
        with self.assertRaises(ThirdPartyServiceError):
            await skin.save_skin_record(skin_record)
        with self.assertRaises(ThirdPartyServiceError):
            await wound.save_wound_record(wound_record)

    async def test_wound_repository_saves_assessment_metadata_to_database(self):
        client = SimpleNamespace(
            post=AsyncMock(return_value=[{"id": "wound-saved"}]),
        )
        record = WoundScanRecord(
            "patient", "Luka tusuk", None, None, None,
            tetanus_risk=True, emergency_level="yellow",
            clinical_summary="Perlu dinilai tenaga kesehatan.",
        )
        result = await SupabaseWoundRepository(client).save_wound_record(record)
        self.assertEqual(result, "wound-saved")
        payload = client.post.await_args.args[1]
        self.assertTrue(payload["tetanus_risk"])
        self.assertEqual(payload["emergency_level"], "yellow")
        self.assertEqual(payload["clinical_summary"], "Perlu dinilai tenaga kesehatan.")

    async def test_soap_preview_sources_never_turn_database_outage_into_missing_history(self):
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=TimeoutError("private connection detail")),
        )
        repository = SupabaseSoapRepository(client)

        read_operations = (
            ("profile", lambda: repository.get_patient_profile("patient")),
            ("consultation", lambda: repository.get_consultation_data("patient", "consultation")),
            ("lab", lambda: repository.get_patient_lab_records("patient")),
            ("skin", lambda: repository.get_patient_skin_records("patient")),
            ("wound", lambda: repository.get_patient_wound_records("patient")),
            ("soap", lambda: repository.get_soap_record(f"missing-{uuid4()}")),
        )
        for name, operation in read_operations:
            with self.subTest(operation=name):
                with self.assertRaises(ThirdPartyServiceError) as raised:
                    await operation()
                self.assertNotIn("private connection detail", str(raised.exception))

    async def test_unconfigured_soap_database_does_not_create_blank_preview_inputs(self):
        repository = SupabaseSoapRepository(SimpleNamespace(is_configured=False))

        with self.assertRaises(ThirdPartyServiceError):
            await repository.get_patient_lab_records("patient")

    async def test_lab_history_rejects_missing_status_and_database_outage(self):
        invalid_row_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "test_name": "Hemoglobin",
                "loinc_code": "718-7",
                "extracted_value": 12.5,
                "unit": "g/dL",
                "ref_min": 12.0,
                "ref_max": 16.0,
                "created_at": "2026-11-10T10:00:00+00:00",
            }]),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseLabRepository(invalid_row_client).get_user_lab_history("patient")

        outage_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=TimeoutError("private connection detail")),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseLabRepository(outage_client).get_user_lab_history("patient")

    async def test_skin_history_rejects_unknown_risk_and_database_outage(self):
        invalid_row_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "skin-1",
                "user_id": "patient",
                "predicted_class": "Lesion",
                "confidence": 0.8,
                "risk_level": "unrecognized",
            }]),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseSkinRepository(invalid_row_client).list_user_skin_records("patient")

        outage_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=TimeoutError("private connection detail")),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseSkinRepository(outage_client).list_user_skin_records("patient")

    async def test_wound_history_requires_saved_infection_status(self):
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "wound-1",
                "user_id": "patient",
                "wound_type": "Luka sayat",
                "healing_phase": "inflammatory",
                "estimated_healing_min_days": 2,
                "estimated_healing_max_days": 5,
                "first_aid_steps": [],
            }]),
        )

        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseWoundRepository(client).list_user_wound_records("patient")

    async def test_valid_lab_skin_and_wound_history_preserve_persisted_values(self):
        created_at = "2026-11-10T10:00:00+00:00"
        lab_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "lab-1",
                "user_id": "patient",
                "consultation_id": "consult-1",
                "test_name": "Hemoglobin",
                "loinc_code": "718-7",
                "extracted_value": 7.0,
                "unit": "g/dL",
                "ref_min": 12.0,
                "ref_max": 16.0,
                "status": "panic",
                "created_at": created_at,
            }]),
        )
        lab = (await SupabaseLabRepository(lab_client).get_user_lab_history("patient"))[0]
        self.assertEqual(lab.items[0].status, LabValueStatus.PANIC)
        self.assertTrue(lab.has_panic_alert)
        self.assertEqual(lab.consultation_id, "consult-1")

        skin_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "skin-1",
                "user_id": "patient",
                "consultation_id": "consult-1",
                "predicted_class": "Melanoma",
                "confidence": 0.91,
                "risk_level": "high",
                "created_at": created_at,
            }]),
        )
        skin = (await SupabaseSkinRepository(skin_client).list_user_skin_records("patient"))[0]
        self.assertEqual(skin.risk_level, LesionRiskLevel.HIGH)
        self.assertEqual(skin.confidence, 0.91)

        wound_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "wound-1",
                "user_id": "patient",
                "consultation_id": "consult-1",
                "wound_type": "Luka terinfeksi",
                "healing_phase": None,
                "estimated_healing_min_days": None,
                "estimated_healing_max_days": None,
                "infection_signs": True,
                "first_aid_steps": [],
                "created_at": created_at,
            }]),
        )
        wound = (await SupabaseWoundRepository(wound_client).list_user_wound_records("patient"))[0]
        self.assertTrue(wound.infection_signs)
        self.assertIsNone(wound.healing_phase)
        self.assertIsNone(wound.estimated_healing_min_days)
        self.assertIsNone(wound.estimated_healing_max_days)

    async def test_wound_history_preserves_tetanus_and_urgency_assessment(self):
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "wound-assessed", "user_id": "patient", "wound_type": "Luka tusuk",
                "healing_phase": None, "estimated_healing_min_days": None,
                "estimated_healing_max_days": None, "infection_signs": False,
                "first_aid_steps": [], "tetanus_risk": True, "emergency_level": "yellow",
                "clinical_summary": "Perlu dinilai tenaga kesehatan.",
            }]),
        )
        wound = (await SupabaseWoundRepository(client).list_user_wound_records("patient"))[0]
        self.assertTrue(wound.tetanus_risk)
        self.assertEqual(wound.emergency_level, "yellow")
        self.assertEqual(wound.clinical_summary, "Perlu dinilai tenaga kesehatan.")

    async def test_wound_history_rejects_invalid_persisted_assessment_metadata(self):
        for override in ({"tetanus_risk": "true"}, {"emergency_level": "urgent"},
                         {"clinical_summary": []}):
            row = {
                "id": "wound-invalid", "user_id": "patient", "wound_type": "Luka",
                "healing_phase": None, "estimated_healing_min_days": None,
                "estimated_healing_max_days": None, "infection_signs": False,
                "first_aid_steps": [],
            }
            row.update(override)
            client = SimpleNamespace(is_configured=True, get=AsyncMock(return_value=[row]))
            with self.subTest(override=override), self.assertRaises(ThirdPartyServiceError):
                await SupabaseWoundRepository(client).list_user_wound_records("patient")


if __name__ == "__main__":
    unittest.main()
