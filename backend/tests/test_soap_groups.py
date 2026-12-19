import asyncio
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.application.use_cases.manage_soap_groups import ManageSoapGroupsUseCase
from app.application.use_cases.soap_chat_context.group_resolver import ResolveSoapGroupChatContextUseCase
from app.core.encryption import DataEncryptor
from app.infrastructure.security.data_text_cipher import DataTextCipher
from app.domain.entities.soap_record import AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData


def make_record(record_id, created_at, complaint="Luka jatuh", emergency=False, user_id="patient-1"):
    return SoapMedicalRecord(
        id=record_id, record_number=f"RM-{record_id}", user_id=user_id, consultation_id=None,
        patient_name="Pasien", patient_nik_masked="***", patient_age=30, patient_gender="female",
        created_at=created_at,
        subjective=SubjectiveData(chief_complaint=complaint, history_of_present_illness=complaint),
        objective=ObjectiveData(),
        assessment=AssessmentData(primary_diagnosis={"name": "Belum dinilai", "icd10": ""}, is_emergency=emergency),
        plan=PlanData(), integrity_hash_sha256="a" * 64, verification_url="", legal_disclaimer="Pratinjau",
    )


class MemoryRecords:
    def __init__(self, records):
        self.by_id = {r.id: r for r in records}

    async def get_soap_record(self, record_id):
        return self.by_id.get(record_id)

    async def list_soap_records(self, user_id, limit=50):
        return [r for r in self.by_id.values() if r.user_id == user_id][:limit]


class MemoryGroups:
    def __init__(self):
        self.groups = []
        self.members = {}

    async def create_group(self, patient_id, name_ciphertext):
        row = {"id": f"g{len(self.groups) + 1}", "patient_id": patient_id,
               "name_ciphertext": name_ciphertext, "created_at": f"2026-12-17T0{len(self.groups) + 1}:00:00Z"}
        self.groups.append(row)
        return row

    async def list_groups(self, patient_id):
        return [g for g in self.groups if g["patient_id"] == patient_id]

    async def get_group(self, group_id, patient_id):
        return next((g for g in self.groups if g["id"] == group_id and g["patient_id"] == patient_id), None)

    async def rename_group(self, group_id, patient_id, name_ciphertext):
        row = await self.get_group(group_id, patient_id)
        if row is None:
            return False
        row["name_ciphertext"] = name_ciphertext
        return True

    async def list_memberships(self, patient_id):
        return [m for m in self.members.values() if m["patient_id"] == patient_id]

    async def set_membership(self, record_id, group_id, patient_id, title_ciphertext):
        row = {"record_id": record_id, "group_id": group_id, "patient_id": patient_id,
               "title_ciphertext": title_ciphertext}
        self.members[record_id] = row
        return row

    async def set_membership_title(self, record_id, patient_id, title_ciphertext):
        row = self.members.get(record_id)
        if row is None or row["patient_id"] != patient_id:
            return False
        row["title_ciphertext"] = title_ciphertext
        return True


def run(coro):
    return asyncio.run(coro)


class SoapGroupsTests(unittest.TestCase):
    def setUp(self):
        self.encryptor = DataEncryptor({"v1": bytes([9]) * 32}, active_key_id="v1")
        self.records = MemoryRecords([
            make_record("r1", "2026-12-17T08:00:00Z", "Luka jatuh"),
            make_record("r2", "2026-12-18T08:00:00Z", "Luka jatuh membaik"),
        ])
        self.groups = MemoryGroups()
        self.use_case = ManageSoapGroupsUseCase(self.groups, self.records, DataTextCipher(self.encryptor))

    def test_orphan_records_stay_ungrouped_until_the_patient_chooses(self):
        view = run(self.use_case.list_groups("patient-1"))
        self.assertEqual(view.groups, [])
        self.assertEqual({r.record_id for r in view.ungrouped}, {"r1", "r2"})
        self.assertEqual(self.groups.members, {})

    def test_group_names_are_stored_encrypted(self):
        run(self.use_case.create_group("patient-1", "Luka jatuh"))
        stored = self.groups.groups[-1]["name_ciphertext"]
        self.assertNotIn("Luka", stored)
        self.assertEqual(self.encryptor.decrypt_text(stored, aad="soap_group_name"), "Luka jatuh")

    def test_group_name_validation(self):
        with self.assertRaises(ValueError):
            run(self.use_case.create_group("patient-1", "   "))
        with self.assertRaises(ValueError):
            run(self.use_case.create_group("patient-1", "x" * 81))

    def test_assign_record_moves_to_existing_group_owned_by_patient(self):
        target = run(self.use_case.create_group("patient-1", "Luka"))
        run(self.use_case.assign_record("patient-1", "r2", target["id"], None))
        self.assertEqual(self.groups.members["r2"]["group_id"], target["id"])

    def test_assign_rejects_foreign_group_and_foreign_record(self):
        foreign = run(self.groups.create_group("patient-2", self.encryptor.encrypt_text("Lain", aad="soap_group_name")))
        with self.assertRaises(LookupError):
            run(self.use_case.assign_record("patient-1", "r1", foreign["id"], None))
        with self.assertRaises(LookupError):
            run(self.use_case.assign_record("patient-2", "r1", None, None))

    def test_rename_record_needs_membership_and_stores_encrypted_title(self):
        with self.assertRaises(LookupError):
            run(self.use_case.rename_record("patient-1", "r1", "Judul"))
        run(self.use_case.assign_record("patient-1", "r1", None, "Luka jatuh"))
        run(self.use_case.rename_record("patient-1", "r1", "Hari pertama"))
        token = self.groups.members["r1"]["title_ciphertext"]
        self.assertNotIn("Hari", token)
        self.assertEqual(self.encryptor.decrypt_text(token, aad="soap_group_record_title"), "Hari pertama")


class SoapGroupChatContextTests(unittest.TestCase):
    def setUp(self):
        self.encryptor = DataEncryptor({"v1": bytes([9]) * 32}, active_key_id="v1")
        self.records = MemoryRecords([
            make_record("r2", "2026-12-18T08:00:00Z", "Membaik", emergency=False),
            make_record("r1", "2026-12-17T08:00:00Z", "Luka parah", emergency=True),
        ])
        self.groups = MemoryGroups()
        self.manage = ManageSoapGroupsUseCase(self.groups, self.records, DataTextCipher(self.encryptor))
        self.resolver = ResolveSoapGroupChatContextUseCase(self.groups, self.records, DataTextCipher(self.encryptor))

    def test_records_are_ordered_oldest_first_so_progress_is_visible(self):
        run(self.manage.list_groups("patient-1"))
        group = run(self.manage.create_group("patient-1", "Luka jatuh"))
        run(self.manage.assign_record("patient-1", "r1", group["id"], None))
        run(self.manage.assign_record("patient-1", "r2", group["id"], None))
        ctx = run(self.resolver.execute("patient-1", [group["id"]]))
        text = ctx.summary_highlight
        self.assertLess(text.index("17/12/2026"), text.index("18/12/2026"))
        self.assertIn("Grup: Luka jatuh", text)
        self.assertEqual(ctx.context_type, "soap")
        self.assertIn("Keadaan darurat", " ".join(ctx.red_flags))

    def test_empty_selection_returns_none_and_foreign_group_is_refused(self):
        self.assertIsNone(run(self.resolver.execute("patient-1", [])))
        foreign = run(self.groups.create_group("patient-2", self.encryptor.encrypt_text("Lain", aad="soap_group_name")))
        with self.assertRaises(PermissionError):
            run(self.resolver.execute("patient-1", [foreign["id"]]))

    def test_single_records_without_group_are_included_once_and_oldest_first(self):
        group = run(self.manage.create_group("patient-1", "Luka jatuh"))
        run(self.manage.assign_record("patient-1", "r1", group["id"], None))
        ctx = run(self.resolver.execute("patient-1", [group["id"]], ["r2", "r1"]))
        text = ctx.summary_highlight
        self.assertEqual(text.count("17/12/2026"), 1)
        self.assertEqual(text.count("18/12/2026"), 1)
        self.assertLess(text.index("Grup: Luka jatuh"), text.index("Grup: Catatan pilihan"))
        self.assertLess(text.index("17/12/2026"), text.index("Grup: Catatan pilihan"))

    def test_single_record_alone_is_listed_under_catatan_pilihan(self):
        ctx = run(self.resolver.execute("patient-1", [], ["r1"]))
        self.assertIn("Grup: Catatan pilihan", ctx.summary_highlight)
        self.assertIn("17/12/2026", ctx.summary_highlight)
        self.assertNotIn("18/12/2026", ctx.summary_highlight)

    def test_foreign_single_record_is_refused(self):
        with self.assertRaises(PermissionError):
            run(self.resolver.execute("patient-2", [], ["r1"]))


if __name__ == "__main__":
    unittest.main()
