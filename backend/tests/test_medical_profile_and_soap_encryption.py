"""Integration tests for encrypted medical profile, SOAP encryption, QR share options, and account cleanup."""

import os
import sys
import unittest
from dataclasses import replace
from types import SimpleNamespace
from unittest.mock import AsyncMock

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.application.use_cases.delete_patient_account import DeletePatientAccountUseCase
from app.application.use_cases.manage_medical_profile import ManageMedicalProfileUseCase
from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.core.encryption import DataEncryptor
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.infrastructure.database.supabase_patient_profile_repository import SupabasePatientProfileRepository
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
from app.infrastructure.database.supabase_soap_share_repository import SupabaseSoapShareRepository

PATIENT_ID = "11111111-1111-4111-8111-111111111111"
DOCTOR_ID = "22222222-2222-4222-8222-222222222222"


class FakeSupabaseClient:
    def __init__(self):
        self.is_configured = True
        self.tables = {
            "profiles": [],
            "soap_records": [],
            "soap_shares": [],
            "doctor_soap_copies": [],
            "community_members": [{"user_id": DOCTOR_ID, "role": "doctor", "doctor_status": "approved"}],
        }
        self.deleted_calls = []

    async def get(self, table, params=None):
        rows = list(self.tables.get(table, []))
        for k, v in (params or {}).items():
            if k in ("select", "order", "limit"):
                continue
            if isinstance(v, str) and v.startswith("eq."):
                target = v[3:]
                rows = [r for r in rows if str(r.get(k)) == target]
            elif v == "is.null":
                rows = [r for r in rows if r.get(k) is None]
        return rows

    async def post(self, table, payload):
        row = dict(payload)
        row.setdefault("id", f"{table}-{len(self.tables[table]) + 1}")
        row.setdefault("created_at", "2026-12-06T10:00:00+00:00")
        row.setdefault("saved_at", "2026-12-06T10:05:00+00:00")
        self.tables.setdefault(table, []).append(row)
        return [row]

    async def upsert(self, table, payload, on_conflict=None):
        rows = self.tables.setdefault(table, [])
        for idx, existing in enumerate(rows):
            if existing.get("id") == payload.get("id"):
                rows[idx] = {**existing, **payload}
                return [rows[idx]]
        return await self.post(table, payload)

    async def patch(self, table, filters, payload):
        updated = []
        for row in self.tables.get(table, []):
            match = True
            for k, v in filters.items():
                if isinstance(v, str) and v.startswith("eq.") and str(row.get(k)) != v[3:]:
                    match = False
                elif v == "is.null" and row.get(k) is not None:
                    match = False
            if match:
                row.update(payload)
                updated.append(row)
        return updated

    async def delete(self, table, filters):
        self.deleted_calls.append((table, filters))
        rows = self.tables.get(table, [])
        kept = []
        for row in rows:
            if all(str(row.get(k)) == v[3:] for k, v in filters.items() if isinstance(v, str) and v.startswith("eq.")):
                continue
            kept.append(row)
        self.tables[table] = kept
        return []


def _sample_soap(record_id: str, repo: SupabaseSoapRepository) -> SoapMedicalRecord:
    rec = SoapMedicalRecord(
        id=record_id,
        record_number="RM-2026-001",
        user_id=PATIENT_ID,
        consultation_id=None,
        patient_name="Siti Aminah",
        patient_nik_masked="3171********0001",
        patient_age=28,
        patient_gender="female",
        created_at="2026-12-01T08:00:00+00:00",
        subjective=SubjectiveData(
            chief_complaint="Demam 3 hari",
            history_of_present_illness="Demam sejak 3 hari lalu.",
            allergies=["Penisilin"],
            chronic_conditions=[],
        ),
        objective=ObjectiveData(vital_signs={}, lab_findings=[]),
        assessment=AssessmentData(
            primary_diagnosis={"name": "Observasi febris"},
            differential_diagnoses=[],
            triage_urgency="yellow",
            is_emergency=False,
            clinical_summary="Pantau suhu tubuh.",
            cited_guidelines=[],
        ),
        plan=PlanData(
            prescribed_medications=[],
            first_aid_and_care=["Minum cukup"],
            referral_facility=None,
            doctor_instructions="Kontrol jika memburuk",
        ),
        integrity_hash_sha256="",
        verification_url="https://example.test/verify",
        legal_disclaimer="Pratinjau non-diagnostik",
    )
    return replace(rec, integrity_hash_sha256=repo._calculate_integrity_hash(rec))


class MedicalProfileAndSoapEncryptionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.db = FakeSupabaseClient()
        self.enc = DataEncryptor({"v1": bytes([7]) * 32}, active_key_id="v1")
        self.profile_repo = SupabasePatientProfileRepository(self.db, self.enc)
        self.profile_uc = ManageMedicalProfileUseCase(self.profile_repo)
        self.soap_repo = SupabaseSoapRepository(self.db, encryptor=self.enc)
        self.share_repo = SupabaseSoapShareRepository(self.db, encryptor=self.enc)
        self.share_uc = ShareSoapRecordUseCase(self.soap_repo, self.share_repo, profiles=self.profile_repo)

    async def test_profile_skip_and_encrypted_update_preserve_empty_medical_state(self):
        initial = await self.profile_uc.get(PATIENT_ID)
        self.assertTrue(initial.needs_onboarding())
        skipped = await self.profile_uc.skip_onboarding(PATIENT_ID)
        self.assertFalse(skipped.needs_onboarding())
        self.assertIsNone(skipped.medical_profile_updated_at)

        saved = await self.profile_uc.update(
            PATIENT_ID,
            {
                "full_name": "Siti Aminah",
                "birth_date": "1998-05-10",
                "gender": "female",
                "address": "Jl. Merdeka No. 1",
                "phone": "081234567890",
                "emergency_contact": "Budi - 0811111111",
                "allergies": ["Penisilin"],
                "chronic_conditions": [],
                "regular_medications": ["Parasetamol"],
                "nik": "3171012345670001",
            },
        )
        self.assertEqual(saved.full_name, "Siti Aminah")
        self.assertEqual(saved.masked_nik(), "3171********0001")
        raw_row = self.db.tables["profiles"][0]
        self.assertNotIn("Siti Aminah", raw_row["encrypted_medical_profile"])
        self.assertNotIn("3171012345670001", raw_row["encrypted_medical_profile"])
        self.assertEqual(raw_row["full_name"], "")
        self.assertIsNone(raw_row["birth_date"])

    async def test_soap_encryption_fail_closed_and_hash_preserved(self):
        rec = _sample_soap("soap-1", self.soap_repo)
        await self.soap_repo.save_soap_record(rec)
        stored_payload = self.db.tables["soap_records"][0]["record_payload"]
        self.assertIn("_encrypted", stored_payload)
        self.assertNotIn("Demam 3 hari", str(stored_payload))

        # Clear in-memory cache so read goes through DB decryption
        self.soap_repo.local_soap_records.clear()
        loaded = await self.soap_repo.get_soap_record("soap-1")
        self.assertIsNotNone(loaded)
        self.assertEqual(loaded.subjective.chief_complaint, "Demam 3 hari")

        # Missing key fails closed
        self.soap_repo.local_soap_records.clear()
        broken_repo = SupabaseSoapRepository(self.db, encryptor=DataEncryptor())
        with self.assertRaises(ThirdPartyServiceError):
            await broken_repo.get_soap_record("soap-1")

    async def test_qr_share_options_live_profile_and_encrypted_doctor_copy(self):
        await self.profile_uc.update(
            PATIENT_ID,
            {
                "full_name": "Siti Aminah",
                "birth_date": "1998-05-10",
                "gender": "female",
                "address": "Jl. Merdeka No. 1",
                "phone": "081234567890",
                "emergency_contact": "Budi",
                "allergies": ["Penisilin"],
                "chronic_conditions": [],
                "regular_medications": [],
                "nik": "3171012345670001",
            },
        )
        rec = _sample_soap("soap-2", self.soap_repo)
        await self.soap_repo.save_soap_record(rec)

        # Share with only NIK checked; address/phone/emergency remain unchecked
        token, _ = await self.share_uc.create(
            "soap-2",
            PATIENT_ID,
            share_options={"include_nik": True},
        )
        # Patient updates profile after QR creation -> active QR reflects latest profile
        await self.profile_uc.update(
            PATIENT_ID,
            {
                "full_name": "Siti Aminah",
                "birth_date": "1998-05-10",
                "gender": "female",
                "address": "Jl. Baru No. 9",
                "phone": "081234567890",
                "emergency_contact": "Budi",
                "allergies": ["Penisilin", "Sulfa"],
                "chronic_conditions": ["Asma"],
                "regular_medications": ["Salbutamol"],
                "nik": "3171012345670001",
            },
        )
        bundle = await self.share_uc.view_bundle(token)
        self.assertEqual(bundle["soap"].subjective.allergies, ["Penisilin"])  # Historical SOAP unchanged
        latest = bundle["latest_medical_profile"]
        self.assertEqual(latest["allergies"], ["Penisilin", "Sulfa"])
        self.assertEqual(latest["regular_medications"], ["Salbutamol"])
        self.assertEqual(latest["nik"], "3171012345670001")
        self.assertIsNone(latest["address"])
        self.assertIsNone(latest["phone"])
        self.assertIsNone(latest["emergency_contact"])

        # Doctor saves copy -> encrypted snapshot + patient_id stored
        saved_copy = await self.share_uc.save(token, DOCTOR_ID)
        self.assertEqual(saved_copy["patient_id"], PATIENT_ID)
        raw_copy = self.db.tables["doctor_soap_copies"][0]["snapshot"]
        self.assertIn("_encrypted", raw_copy)
        listed = await self.share_repo.list_copies(DOCTOR_ID)
        self.assertEqual(listed[0]["snapshot"]["latest_medical_profile"]["allergies"], ["Penisilin", "Sulfa"])

    async def test_account_deletion_removes_qr_and_doctor_copies(self):
        repo = SimpleNamespace(
            list_medical_scan_paths=AsyncMock(return_value=[]),
            delete_medical_scan_paths=AsyncMock(),
            delete_soap_shares_and_doctor_copies=AsyncMock(),
            delete_auth_user=AsyncMock(),
        )
        uc = DeletePatientAccountUseCase(repo)
        await uc.execute(PATIENT_ID)
        repo.delete_soap_shares_and_doctor_copies.assert_awaited_once_with(PATIENT_ID)
        repo.delete_auth_user.assert_awaited_once_with(PATIENT_ID)
