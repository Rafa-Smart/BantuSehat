import os
import sys
import unittest
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.domain.entities.soap_record import SoapMedicalRecord, SubjectiveData, ObjectiveData, AssessmentData, PlanData
from app.infrastructure.database.supabase_soap_share_repository import SupabaseSoapShareRepository


def sample_record():
    return SoapMedicalRecord(
        id="record-1", record_number="SOAP-1", user_id="patient-1", consultation_id=None,
        patient_name="Pasien", patient_nik_masked="***", patient_age=30, patient_gender="female",
        created_at="2026-12-06T00:00:00Z", subjective=SubjectiveData(chief_complaint="Demam", history_of_present_illness="Demam"),
        objective=ObjectiveData(), assessment=AssessmentData(primary_diagnosis={"name": "Belum dinilai", "icd10": ""}),
        plan=PlanData(), integrity_hash_sha256="a" * 64, verification_url="", legal_disclaimer="Pratinjau",
    )


class MemoryShares:
    def __init__(self):
        self.share = None
        self.copy = None
        self.sent = []
        self.appt = {"status": "confirmed", "patient_id": "patient-1", "doctor_id": "doctor-1", "slot_id": "slot-1"}
        now = datetime.now(timezone.utc)
        self.slot_data = {"starts_at": (now - timedelta(minutes=1)).isoformat(), "ends_at": (now + timedelta(minutes=19)).isoformat()}

    async def active_for_record(self, record_id, patient_id):
        return self.share if self.share and not self.share.get("revoked_at") and self.share["record_id"] == record_id and self.share["patient_id"] == patient_id else None

    async def create(self, record_id, patient_id, token_hash):
        self.share = {"id": "share-1", "record_id": record_id, "patient_id": patient_id, "token_hash": token_hash}
        return self.share

    async def by_token(self, token_hash):
        return self.share if self.share and self.share["token_hash"] == token_hash and not self.share.get("revoked_at") else None

    async def revoke(self, share_id, patient_id):
        self.share["revoked_at"] = "now"
        return True

    async def doctor_role(self, user_id):
        return "doctor_applicant" if user_id == "doctor-1" else "patient"

    async def save_copy(self, doctor_id, source_id, payload):
        if self.copy is None:
            self.copy = {"doctor_id": doctor_id, "source_record_id": source_id, "snapshot": payload}
        return self.copy

    async def appointment(self, appointment_id):
        return self.appt

    async def slot(self, slot_id):
        return self.slot_data

    async def send_to_session(self, appointment_id, record_id, patient_id, doctor_id):
        self.sent.append({"record_id": record_id, "patient_id": patient_id, "doctor_id": doctor_id})

    async def session_records(self, appointment_id):
        return self.sent


class SoapSharingTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.record = sample_record()
        self.shares = MemoryShares()
        self.records = SimpleNamespace(get_soap_record=self.get_record)
        self.case = ShareSoapRecordUseCase(self.records, self.shares)

    async def get_record(self, record_id):
        return self.record if record_id == self.record.id else None

    async def test_public_qr_only_patient_can_create_and_revoke_blocks_view(self):
        with self.assertRaises(LookupError):
            await self.case.create(self.record.id, "other-user")
        token, share = await self.case.create(self.record.id, "patient-1")
        self.assertNotEqual(token, share["token_hash"])
        self.assertEqual((await self.case.view(token)).id, self.record.id)
        await self.shares.revoke(share["id"], "patient-1")
        with self.assertRaises(LookupError):
            await self.case.view(token)

    async def test_saved_copy_is_snapshot_and_requires_doctor_role(self):
        token, _ = await self.case.create(self.record.id, "patient-1")
        with self.assertRaises(PermissionError):
            await self.case.save(token, "patient-1")
        copy = await self.case.save(token, "doctor-1")
        self.record = replace(self.record, patient_name="Changed")
        self.assertEqual(copy["snapshot"]["patient_name"], "Pasien")
        await self.shares.revoke("share-1", "patient-1")
        self.assertEqual(copy["snapshot"]["patient_name"], "Pasien")

    async def test_private_send_does_not_create_public_qr_and_ends_with_appointment(self):
        await self.case.send_private("appt-1", self.record.id, "patient-1")
        self.assertIsNone(self.shares.share)
        self.assertEqual(len(await self.case.private_records("appt-1", "doctor-1")), 1)
        with self.assertRaises(LookupError):
            await self.case.private_records("appt-1", "other-user")
        await self.case.save_private("appt-1", self.record.id, "doctor-1")
        self.shares.appt["status"] = "completed"
        with self.assertRaises(LookupError):
            await self.case.private_records("appt-1", "doctor-1")
        self.assertIsNotNone(self.shares.copy)

    async def test_rejected_applicant_cannot_save_and_existing_snapshot_is_not_overwritten(self):
        client = SimpleNamespace(is_configured=True, get=AsyncMock(), post=AsyncMock())
        repository = SupabaseSoapShareRepository(client)
        client.get.return_value = [{"role": "doctor_applicant", "doctor_status": "rejected"}]
        self.assertIsNone(await repository.doctor_role("doctor-1"))
        client.get.return_value = [{"id": "copy-1", "snapshot": {"patient_name": "Original"}}]
        existing = await repository.save_copy("doctor-1", "record-1", {"patient_name": "Changed"})
        self.assertEqual(existing["snapshot"]["patient_name"], "Original")
        client.post.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
