"""Tests for doctor/admin verification, doctor suspension, comment reports, appointments hydration, and complete action."""

import unittest
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from app.application.services.community_service import CommunityError, CommunityService
from backend.tests.test_community_social import FakeSocialStore


class FakeAdminStore(FakeSocialStore):
    def __init__(self):
        super().__init__()
        self.tables.update({
            "doctor_slots": [],
            "consultation_appointments": [],
            "community_audit": [],
        })

    def _match(self, row: dict, params: dict) -> bool:
        for key, value in params.items():
            if key in ("select", "order", "limit", "offset"):
                continue
            if key == "or":
                role = row.get("role")
                status = row.get("doctor_status")
                if not (role == "doctor" or (role == "doctor_applicant" and status == "suspended")):
                    return False
                continue
            if value == "is.null":
                if row.get(key) is not None:
                    return False
            elif isinstance(value, str) and value.startswith("eq."):
                if str(row.get(key)) != value[3:]:
                    return False
            elif isinstance(value, str) and value.startswith("in.(") and value.endswith(")"):
                items = set(value[4:-1].split(","))
                if str(row.get(key)) not in items:
                    return False
        return True


class CommunityDoctorAdminTests(unittest.IsolatedAsyncioTestCase):
    async def test_doctor_apply_reject_note_approve_suspend_and_audit(self):
        db = FakeAdminStore()
        svc = CommunityService(db)
        admin_id = str(uuid4())
        doc_id = str(uuid4())
        db.tables["community_members"].append({
            "user_id": admin_id,
            "display_name": "Admin Utama",
            "bio": "",
            "role": "admin",
            "doctor_status": "none",
            "specialty": "",
            "proof_path": None,
            "verification_note": "",
        })

        # Doctor applies and uploads proof
        applied = await svc.apply_doctor(doc_id, "Penyakit Dalam", "STR-123456")
        self.assertEqual(applied["doctor_status"], "pending")
        await svc.upload_doctor_proof(doc_id, b"jpeg-bytes")

        me_pending = svc.public_member(await svc.member(doc_id), include_private=True)
        self.assertTrue(me_pending["has_proof"])

        # Admin sees application with has_proof=True and rejects with note
        apps = await svc.doctor_applications(admin_id)
        self.assertEqual(len(apps), 1)
        self.assertTrue(apps[0]["has_proof"])

        rejected = await svc.review_doctor(admin_id, UUID(doc_id), False, "Foto STR kurang jelas")
        self.assertEqual(rejected["doctor_status"], "rejected")
        self.assertEqual(rejected["verification_note"], "Foto STR kurang jelas")

        # Approve -> Suspend -> Reactivate
        approved = await svc.review_doctor(admin_id, UUID(doc_id), True, "Terverifikasi KKI")
        self.assertEqual(approved["role"], "doctor")
        self.assertEqual(approved["doctor_status"], "approved")

        suspended = await svc.set_doctor_status(admin_id, UUID(doc_id), True, "Audit sementara")
        self.assertEqual(suspended["role"], "doctor_applicant")
        self.assertEqual(suspended["doctor_status"], "suspended")

        admin_docs = await svc.list_admin_doctors(admin_id)
        self.assertEqual(len(admin_docs), 1)

        reactivated = await svc.set_doctor_status(admin_id, UUID(doc_id), False, "Selesai audit")
        self.assertEqual(reactivated["role"], "doctor")
        self.assertEqual(reactivated["doctor_status"], "approved")

        logs = await svc.list_audit_logs(admin_id)
        actions = [l["action"] for l in logs]
        self.assertIn("doctor_rejected", actions)
        self.assertIn("doctor_approved", actions)
        self.assertIn("doctor_suspended", actions)
        self.assertIn("doctor_reactivated", actions)

    async def test_appointments_hydrate_names_and_doctor_can_complete(self):
        db = FakeAdminStore()
        svc = CommunityService(db)
        doc_id = str(uuid4())
        patient_id = str(uuid4())
        slot_id = str(uuid4())
        appt_id = str(uuid4())

        db.tables["community_members"].extend([
            {
                "user_id": doc_id,
                "display_name": "dr. Budi",
                "bio": "",
                "role": "doctor",
                "doctor_status": "approved",
                "specialty": "Umum",
            },
            {
                "user_id": patient_id,
                "display_name": "Siti Aminah",
                "bio": "",
                "role": "patient",
                "doctor_status": "none",
                "specialty": "",
            },
        ])
        start = datetime.now(timezone.utc) - timedelta(minutes=2)
        db.tables["doctor_slots"].append({
            "id": slot_id,
            "doctor_id": doc_id,
            "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(minutes=20)).isoformat(),
            "is_open": True,
        })
        db.tables["consultation_appointments"].append({
            "id": appt_id,
            "slot_id": slot_id,
            "patient_id": patient_id,
            "doctor_id": doc_id,
            "status": "confirmed",
            "note": "Konsultasi demam",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "doctor_slots": {
                "starts_at": start.isoformat(),
                "ends_at": (start + timedelta(minutes=20)).isoformat(),
            },
        })

        doc_appts = await svc.appointments(doc_id)
        self.assertEqual(doc_appts[0]["patient_name"], "Siti Aminah")
        self.assertEqual(doc_appts[0]["doctor_name"], "dr. Budi")

        # Patient cannot mark complete
        with self.assertRaises(CommunityError) as ctx:
            await svc.change_appointment(patient_id, UUID(appt_id), "complete")
        self.assertEqual(ctx.exception.status_code, 409)

        # Doctor can mark complete
        completed = await svc.change_appointment(doc_id, UUID(appt_id), "complete")
        self.assertEqual(completed["status"], "completed")

        # Patient cannot save doctor clinical note
        with self.assertRaises(CommunityError) as ctx:
            await svc.save_appointment_note(patient_id, UUID(appt_id), "Catatan ilegal")
        self.assertEqual(ctx.exception.status_code, 403)

        # Doctor can save clinical note on completed appointment
        noted = await svc.save_appointment_note(doc_id, UUID(appt_id), "Edukasi istirahat cukup & parasetamol.")
        self.assertEqual(noted["doctor_note"], "Edukasi istirahat cukup & parasetamol.")
        self.assertFalse(noted["doctor_note_shared"])

        # Belum dibagikan: pasien tidak melihat isi catatan, tidak bisa menyimpannya.
        self.assertEqual((await svc.appointments(patient_id))[0]["doctor_note"], "")
        with self.assertRaises(CommunityError) as ctx:
            await svc.save_note_for_patient(patient_id, UUID(appt_id), True)
        self.assertEqual(ctx.exception.status_code, 409)

        # Dokter tidak bisa membagikan catatan kosong.
        with self.assertRaises(CommunityError) as ctx:
            await svc.save_appointment_note(doc_id, UUID(appt_id), "  ", True)
        self.assertEqual(ctx.exception.status_code, 422)

        # Dibagikan: pasien membaca dan menyimpannya; dokter bukan pemilik tidak bisa menyimpan.
        await svc.save_appointment_note(doc_id, UUID(appt_id), "Edukasi istirahat cukup & parasetamol.", True)
        seen = (await svc.appointments(patient_id))[0]
        self.assertEqual(seen["doctor_note"], "Edukasi istirahat cukup & parasetamol.")
        with self.assertRaises(CommunityError) as ctx:
            await svc.save_note_for_patient(doc_id, UUID(appt_id), True)
        self.assertEqual(ctx.exception.status_code, 403)
        saved = await svc.save_note_for_patient(patient_id, UUID(appt_id), True)
        self.assertIsNotNone(saved["patient_note_saved_at"])

        # Dokter menarik pembagian: catatan kembali tersembunyi dan simpanan pasien dibersihkan.
        await svc.save_appointment_note(doc_id, UUID(appt_id), "Edukasi istirahat cukup & parasetamol.", False)
        hidden = (await svc.appointments(patient_id))[0]
        self.assertEqual(hidden["doctor_note"], "")
        self.assertIsNone(hidden["patient_note_saved_at"])

    async def test_admin_comment_report_moderation_hides_comment(self):
        db = FakeAdminStore()
        svc = CommunityService(db)
        admin_id = str(uuid4())
        author_id = str(uuid4())
        reporter_id = str(uuid4())
        db.tables["community_members"].append({
            "user_id": admin_id,
            "display_name": "Admin",
            "bio": "",
            "role": "admin",
            "doctor_status": "none",
            "specialty": "",
        })
        post = await svc.create_post(author_id, "Cerita sehat", False)
        comment = await svc.add_comment(author_id, UUID(post["id"]), "Komentar kasar")
        await svc.report_comment(reporter_id, UUID(comment["id"]), "Bahasa tidak pantas")

        open_reports = await svc.comment_reports(admin_id)
        self.assertEqual(len(open_reports), 1)
        self.assertEqual(open_reports[0]["comment_body"], "Komentar kasar")

        await svc.review_comment_report(admin_id, UUID(open_reports[0]["id"]), True)
        self.assertEqual(await svc.comment_reports(admin_id), [])
        self.assertIsNotNone(db.tables["community_comments"][0]["hidden_at"])


if __name__ == "__main__":
    unittest.main()
