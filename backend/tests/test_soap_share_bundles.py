import hashlib
import os
import sys
import unittest
from dataclasses import replace
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.application.use_cases.share_soap_bundle import MAX_RECORDS_PER_BUNDLE, ShareSoapBundleUseCase
from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.domain.entities.soap_record import AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData


def sample_record(record_id: str, user_id: str = "patient-1") -> SoapMedicalRecord:
    return SoapMedicalRecord(
        id=record_id, record_number=f"SOAP-{record_id}", user_id=user_id, consultation_id=None,
        patient_name="Pasien", patient_nik_masked="***", patient_age=30, patient_gender="female",
        created_at="2026-12-17T08:00:00Z", subjective=SubjectiveData(chief_complaint="Demam", history_of_present_illness="Demam"),
        objective=ObjectiveData(), assessment=AssessmentData(primary_diagnosis={"name": "Belum dinilai", "icd10": ""}),
        plan=PlanData(), integrity_hash_sha256="a" * 64, verification_url="", legal_disclaimer="Pratinjau",
    )


class MemoryRecords:
    def __init__(self, records):
        self.by_id = {r.id: r for r in records}

    async def get_soap_record(self, record_id):
        return self.by_id.get(record_id)


class MemoryBundles:
    def __init__(self):
        self.rows = []

    async def create(self, patient_id, token_hash, record_ids, share_options):
        row = {
            "id": f"bundle-{len(self.rows) + 1}", "patient_id": patient_id, "token_hash": token_hash,
            "record_ids": list(record_ids), "share_options": dict(share_options), "created_at": "2026-12-17T09:00:00Z",
        }
        self.rows.append(row)
        return row

    async def by_token(self, token_hash):
        return next((r for r in self.rows if r["token_hash"] == token_hash and not r.get("revoked")), None)

    async def revoke(self, bundle_id, patient_id):
        row = next((r for r in self.rows if r["id"] == bundle_id and r["patient_id"] == patient_id and not r.get("revoked")), None)
        if row is None:
            return False
        row["revoked"] = True
        return True


class MemoryShares:
    def __init__(self, doctors=("doctor-1",)):
        self.doctors = set(doctors)
        self.copies = []

    async def doctor_role(self, user_id):
        return "doctor" if user_id in self.doctors else "patient"

    async def save_copy(self, doctor_id, source_id, payload):
        copy = {"id": f"copy-{len(self.copies) + 1}", "doctor_id": doctor_id, "source_record_id": source_id, "snapshot": payload}
        self.copies.append(copy)
        return copy


class ShareSoapBundleTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.records = MemoryRecords([
            sample_record("r-lab"), sample_record("r-scan"), sample_record("r-other", user_id="patient-2"),
        ])
        self.bundles = MemoryBundles()
        self.shares = MemoryShares()
        self.single = ShareSoapRecordUseCase(self.records, self.shares)
        self.case = ShareSoapBundleUseCase(self.records, self.bundles, self.single)

    async def test_create_stores_all_selected_records_and_returns_token(self):
        token, bundle = await self.case.create(["r-lab", "r-scan", "r-lab"], "patient-1")

        self.assertEqual(bundle["record_ids"], ["r-lab", "r-scan"])
        self.assertEqual(bundle["token_hash"], hashlib.sha256(token.encode()).hexdigest())
        self.assertNotIn(token, str(bundle))

    async def test_create_rejects_records_of_another_patient(self):
        with self.assertRaises(LookupError):
            await self.case.create(["r-lab", "r-other"], "patient-1")
        self.assertEqual(self.bundles.rows, [])

    async def test_create_rejects_empty_or_too_many_records(self):
        with self.assertRaises(ValueError):
            await self.case.create([], "patient-1")
        too_many = [f"r-{i}" for i in range(MAX_RECORDS_PER_BUNDLE + 1)]
        with self.assertRaises(ValueError):
            await self.case.create(too_many, "patient-1")

    async def test_view_returns_every_record_in_the_bundle(self):
        token, _ = await self.case.create(["r-lab", "r-scan"], "patient-1")

        view = await self.case.view(token)

        self.assertEqual([r.id for r in view["records"]], ["r-lab", "r-scan"])
        self.assertIsNone(view["latest_medical_profile"])

    async def test_view_rejects_unknown_or_malformed_token(self):
        with self.assertRaises(LookupError):
            await self.case.view("token-tidak-ada")
        with self.assertRaises(LookupError):
            await self.case.view("")

    async def test_save_all_stores_one_copy_per_record_for_doctor(self):
        token, _ = await self.case.create(["r-lab", "r-scan"], "patient-1")

        copies = await self.case.save_all(token, "doctor-1")

        self.assertEqual([c["source_record_id"] for c in copies], ["r-lab", "r-scan"])
        self.assertEqual(len(self.shares.copies), 2)

    async def test_revoked_bundle_link_stops_working(self):
        token, bundle = await self.case.create(["r-lab"], "patient-1")
        await self.case.revoke(bundle["id"], "patient-1")
        with self.assertRaises(LookupError):
            await self.case.view(token)

    async def test_revoke_is_refused_for_another_patient(self):
        token, bundle = await self.case.create(["r-lab"], "patient-1")
        with self.assertRaises(LookupError):
            await self.case.revoke(bundle["id"], "patient-2")
        self.assertEqual((await self.case.view(token))["records"][0].id, "r-lab")

    async def test_save_all_is_refused_for_patient_accounts(self):
        token, _ = await self.case.create(["r-lab"], "patient-1")
        with self.assertRaises(PermissionError):
            await self.case.save_all(token, "patient-1")
        self.assertEqual(self.shares.copies, [])


if __name__ == "__main__":
    unittest.main()
