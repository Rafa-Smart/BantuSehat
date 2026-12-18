import os
import sys
import unittest
from dataclasses import replace
from types import SimpleNamespace
from unittest.mock import AsyncMock
from pydantic import ValidationError

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.domain.services.soap_wording import ICD10_NOT_ASSIGNED
from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.schemas.soap_schemas import SoapPreviewRequest


class SoapNoFabricationTests(unittest.IsolatedAsyncioTestCase):
    async def test_soap_scan_sources_are_requested_newest_first(self):
        client = SimpleNamespace(is_configured=True, get=AsyncMock(return_value=[]))
        repository = SupabaseSoapRepository(client)

        await repository.get_patient_lab_records("patient")
        await repository.get_patient_skin_records("patient")
        await repository.get_patient_wound_records("patient")

        self.assertEqual(
            [call.args[1]["order"] for call in client.get.await_args_list],
            ["created_at.desc"] * 3,
        )

    async def test_soap_can_request_explicit_scan_ids_without_mixing_consultation_rows(self):
        client = SimpleNamespace(is_configured=True, get=AsyncMock(return_value=[]))
        repository = SupabaseSoapRepository(client)

        await repository.get_patient_lab_records(
            "patient", "consultation-1", ["lab-1", "lab-2"]
        )

        params = client.get.await_args.args[1]
        self.assertEqual(params["user_id"], "eq.patient")
        self.assertEqual(params["id"], "in.(lab-1,lab-2)")
        self.assertNotIn("consultation_id", params)

    def test_soap_rejects_unsafe_scan_record_ids(self):
        with self.assertRaises(ValidationError):
            SoapPreviewRequest(lab_record_ids=["id),user_id.neq.patient"])

    async def test_soap_rejects_malformed_profile_instead_of_fabricating_unknown_fields(self):
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{
                "id": "patient",
                "full_name": "Pasien",
                "birth_date": "1990-01-01",
                "gender": "female",
                "allergies": "penicillin",
                "chronic_conditions": [],
            }]),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseSoapRepository(client).get_patient_profile("patient")

    async def test_soap_rejects_invalid_consultation_values(self):
        consultation_id = "consultation"
        consultation = {
            "id": consultation_id,
            "user_id": "patient",
            "chief_complaint": "Demam",
            "urgency": "yellow",
            "is_emergency": "false",
            "duration_days": 2,
            "pain_scale": 4,
            "cited_sources": [],
        }
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=[[consultation], []]),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseSoapRepository(client).get_consultation_data(
                "patient", consultation_id
            )

    def test_soap_gps_requires_a_valid_coordinate_pair(self):
        self.assertIsNone(SoapPreviewRequest().patient_latitude)
        self.assertEqual(
            SoapPreviewRequest(patient_latitude=-6.2, patient_longitude=106.8).patient_longitude,
            106.8,
        )
        for payload in (
            {"patient_latitude": -6.2},
            {"patient_latitude": 91, "patient_longitude": 106.8},
            {"patient_latitude": -6.2, "patient_longitude": 181},
            {"patient_latitude": float("nan"), "patient_longitude": 106.8},
        ):
            with self.subTest(payload=payload), self.assertRaises(ValidationError):
                SoapPreviewRequest(**payload)

    def test_invalid_birth_date_does_not_invent_an_age(self):
        repository = SupabaseSoapRepository()
        self.assertIsNone(GenerateSoapPreviewUseCase(repository)._calculate_age("not-a-date"))

    async def test_empty_records_remain_unknown_in_preview_and_export(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        result = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient-with-no-profile")
        )

        self.assertEqual(result.patient_name, "Belum tercatat")
        self.assertIsNone(result.patient_age)
        self.assertIsNone(result.patient_gender)
        self.assertEqual(result.patient_nik_masked, "Belum tersedia")
        self.assertEqual(result.verification_url, "")
        self.assertIn("bukan rekam medis resmi", result.legal_disclaimer)
        self.assertEqual(result.subjective["chief_complaint"], "Belum tercatat")
        self.assertEqual(result.subjective["allergies"], ["Belum tercatat"])
        self.assertIsNone(result.subjective["pain_scale"])
        self.assertEqual(result.objective["vital_signs"], {})
        self.assertEqual(result.assessment["triage_urgency"], "not_assessed")
        self.assertEqual(result.assessment["primary_diagnosis"]["icd10"], ICD10_NOT_ASSIGNED)
        self.assertEqual(result.assessment["cited_guidelines"], [])
        self.assertEqual(result.plan["prescribed_medications"], [])
        self.assertEqual(result.plan["first_aid_and_care"], [])

        record = repository.local_soap_records[result.record_id]
        html = MedicalDocumentRenderer.render_html_document(record)
        self.assertIn("BELUM DINILAI", html)
        self.assertIn("Belum tercatat", html)
        self.assertIn("Belum tersedia", html)
        self.assertNotIn("120/80 mmHg", html)
        self.assertNotIn("Parasetamol 500 mg", html)
        self.assertNotIn("317101", html)
        self.assertNotIn("KEDARURATAN MEDIS / IGD 119", html)

    async def test_community_referral_does_not_claim_verified_emergency_or_fake_phone(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        facility = SimpleNamespace(
            name="RS Data Komunitas", type="hospital", address="Jalan Uji",
            phone_number=None, distance_km=1.2, google_maps_url="https://maps.example/route",
            has_emergency_room=True,
            source="OpenStreetMap (data komunitas; periksa ulang informasi penting)",
        )

        class Radar:
            async def execute(self, _query):
                return SimpleNamespace(facilities=[facility])

        preview = await GenerateSoapPreviewUseCase(repository, Radar()).execute(
            GenerateSoapInput(user_id="patient", patient_latitude=-6.2, patient_longitude=106.8)
        )

        referral = preview.plan["referral_facility"]
        self.assertIsNone(referral["phone"])
        self.assertFalse(referral["is_emergency_room"])
        self.assertIn("OpenStreetMap", referral["source"])
        html = MedicalDocumentRenderer.render_html_document(
            repository.local_soap_records[preview.record_id]
        )
        self.assertIn("Telepon faskes: Belum tersedia", html)
        self.assertIn("Status IGD belum terverifikasi", html)
        self.assertIn("OpenStreetMap", html)

    async def test_soap_does_not_invent_wound_phase_duration_or_diagnose_infection(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )
        record = repository.local_soap_records[preview.record_id]
        record = replace(
            record,
            objective=replace(
                record.objective,
                wound_findings={
                    "wound_type": "Pola luka yang perlu dinilai",
                    "healing_phase": "Belum dinilai",
                    "estimated_days": "Belum diperkirakan",
                    "infection_signs": False,
                },
            ),
        )

        html = MedicalDocumentRenderer.render_html_document(record)

        self.assertIn("Belum dapat dinilai dari foto", html)
        self.assertIn("Belum diketahui", html)
        self.assertIn("Model tidak melihat tanda pada foto", html)
        self.assertNotIn("Est. Sembuh: 3-7", html)
        self.assertNotIn("Tanda infeksi tidak terdeteksi", html)

    async def test_soap_export_does_not_invent_normal_abcde_findings(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )
        record = repository.local_soap_records[preview.record_id]
        record = replace(
            record,
            objective=replace(
                record.objective,
                skin_findings={
                    "predicted_class": "Nevus",
                    "risk_level": "low",
                    "confidence": 0.8,
                },
            ),
        )

        html = MedicalDocumentRenderer.render_html_document(record)

        self.assertIn("Evaluasi ABCDE: Belum tercatat", html)
        self.assertNotIn("Simetris &amp; Border Teratur", html)

    async def test_soap_includes_saved_wound_first_aid_and_warnings(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()

        async def wound_records(_user_id, _consultation_id=None):
            return [{
                "user_id": "patient",
                "consultation_id": None,
                "wound_type": "Luka sayat dangkal",
                "healing_phase": None,
                "estimated_healing_min_days": None,
                "estimated_healing_max_days": None,
                "infection_signs": False,
                "tetanus_risk": True,
                "emergency_level": "yellow",
                "clinical_summary": "Perlu dinilai tenaga kesehatan.",
                "first_aid_steps": [{
                    "step_number": 1,
                    "title": "Bilas luka",
                    "instruction": "Bilas dengan air bersih mengalir.",
                    "warning": "Cari pertolongan bila perdarahan tidak berhenti.",
                    "is_do_not": False,
                }],
            }]

        repository.get_patient_wound_records = wound_records
        result = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )

        expected = (
            "Bilas luka: Bilas dengan air bersih mengalir. "
            "Peringatan: Cari pertolongan bila perdarahan tidak berhenti."
        )
        self.assertEqual(result.plan["first_aid_and_care"], [expected])
        record = repository.local_soap_records[result.record_id]
        html = MedicalDocumentRenderer.render_html_document(record)
        self.assertIn("Bilas dengan air bersih mengalir", html)
        self.assertIn("perdarahan tidak berhenti", html)
        self.assertIn("Status tetanus: Perlu penilaian tenaga kesehatan", html)
        self.assertIn("Perlu penilaian tenaga kesehatan", html)

    async def test_soap_rejects_malformed_saved_wound_first_aid(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()

        async def wound_records(_user_id, _consultation_id=None):
            return [{
                "user_id": "patient",
                "consultation_id": None,
                "first_aid_steps": [{"title": "Bilas luka"}],
            }]

        repository.get_patient_wound_records = wound_records
        with self.assertRaises(ThirdPartyServiceError):
            await GenerateSoapPreviewUseCase(repository).execute(
                GenerateSoapInput(user_id="patient")
            )

    async def test_soap_rejects_scan_rows_from_another_owner(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()

        async def foreign_wound_records(_user_id, _consultation_id=None):
            return [{
                "user_id": "someone-else",
                "consultation_id": None,
                "wound_type": "Luka",
                "infection_signs": False,
                "first_aid_steps": [],
            }]

        repository.get_patient_wound_records = foreign_wound_records
        with self.assertRaises(ThirdPartyServiceError):
            await GenerateSoapPreviewUseCase(repository).execute(
                GenerateSoapInput(user_id="patient")
            )

    async def test_soap_rejects_malformed_saved_lab_values(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()

        async def malformed_lab_records(_user_id, _consultation_id=None):
            return [{
                "user_id": "patient",
                "consultation_id": None,
                "test_name": "Hemoglobin",
                "loinc_code": "718-7",
                "extracted_value": float("nan"),
                "unit": "g/dL",
                "status": "normal",
                "ref_min": 12,
                "ref_max": 16,
            }]

        repository.get_patient_lab_records = malformed_lab_records
        with self.assertRaises(ThirdPartyServiceError):
            await GenerateSoapPreviewUseCase(repository).execute(
                GenerateSoapInput(user_id="patient")
            )

    async def test_real_consultation_values_are_preserved_without_inference(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        consultation = "consultation-from-patient"
        repository.get_consultation_data = lambda _user_id, _id: self._consultation()
        result = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient", consultation_id=consultation)
        )
        self.assertEqual(result.subjective["chief_complaint"], "Demam")
        self.assertEqual(result.assessment["triage_urgency"], "yellow")
        self.assertTrue(result.assessment["is_emergency"])
        self.assertEqual(result.assessment["primary_diagnosis"]["icd10"], ICD10_NOT_ASSIGNED)
        self.assertEqual(result.assessment["cited_guidelines"], ["Pedoman uji"])
        self.assertIn("demam sejak kemarin", result.subjective["history_of_present_illness"].lower())
        self.assertEqual(result.subjective["duration_days"], 1)
        self.assertEqual(result.subjective["pain_scale"], 4)

    async def test_consultation_and_patient_messages_are_scoped_to_owner(self):
        owner = "11111111-1111-4111-8111-111111111111"
        consultation_id = "22222222-2222-4222-8222-222222222222"
        consultation_row = {
            "id": consultation_id,
            "user_id": owner,
            "chief_complaint": "Demam",
            "urgency": "unknown",
            "is_emergency": False,
            "duration_days": 2,
            "pain_scale": 3,
            "cited_sources": [],
        }
        message_rows = [
            {"sender": "user", "message_text": "Demam sejak kemarin."},
            {"sender": "user", "message_text": "Nyeri ringan, 3 dari 10."},
        ]
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=[ [consultation_row], message_rows ]),
        )
        repository = SupabaseSoapRepository(client)

        consultation = await repository.get_consultation_data(owner, consultation_id)

        self.assertEqual(consultation["patient_messages"], [
            "Demam sejak kemarin.", "Nyeri ringan, 3 dari 10."
        ])
        self.assertEqual(consultation["duration_days"], 2)
        self.assertEqual(client.get.await_args_list[0].args[1]["user_id"], f"eq.{owner}")
        self.assertEqual(client.get.await_args_list[1].args[1]["sender"], "eq.user")

        mismatched_client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[{**consultation_row, "user_id": "other-user"}]),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseSoapRepository(mismatched_client).get_consultation_data(
                owner, consultation_id
            )

    async def test_persisted_soap_hash_is_checked_before_export(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )
        record = repository.local_soap_records[preview.record_id]
        payload = repository._to_jsonable(record)
        row = {
            "id": record.id,
            "user_id": record.user_id,
            "consultation_id": record.consultation_id,
            "record_number": record.record_number,
            "verification_url": record.verification_url,
            "integrity_hash_sha256": record.integrity_hash_sha256,
            "record_payload": payload,
        }
        repository.local_soap_records.clear()
        cloud_repository = SupabaseSoapRepository(SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[row]),
        ))

        loaded = await cloud_repository.get_soap_record(record.id)

        self.assertEqual(loaded, record)

    async def test_modified_persisted_soap_content_is_rejected(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )
        record = repository.local_soap_records[preview.record_id]
        payload = repository._to_jsonable(record)
        payload["patient_name"] = "Modified patient name"
        row = {
            "id": record.id,
            "user_id": record.user_id,
            "consultation_id": record.consultation_id,
            "record_number": record.record_number,
            "verification_url": record.verification_url,
            "integrity_hash_sha256": record.integrity_hash_sha256,
            "record_payload": payload,
        }
        repository.local_soap_records.clear()
        cloud_repository = SupabaseSoapRepository(SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[row]),
        ))

        with self.assertRaises(ThirdPartyServiceError):
            await cloud_repository.get_soap_record(record.id)

    async def test_persisted_soap_with_malformed_nested_types_is_rejected_even_with_matching_hash(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )
        original = repository.local_soap_records[preview.record_id]
        malformed_subjective = replace(original.subjective, allergies="not-a-list")
        malformed = replace(original, subjective=malformed_subjective)
        matching_hash = repository._calculate_integrity_hash(malformed)
        payload = repository._to_jsonable(replace(
            malformed, integrity_hash_sha256=matching_hash
        ))
        row = {
            "id": malformed.id,
            "user_id": malformed.user_id,
            "consultation_id": malformed.consultation_id,
            "record_number": malformed.record_number,
            "verification_url": malformed.verification_url,
            "integrity_hash_sha256": matching_hash,
            "record_payload": payload,
        }
        repository.local_soap_records.clear()
        cloud_repository = SupabaseSoapRepository(SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[row]),
        ))

        with self.assertRaises(ThirdPartyServiceError):
            await cloud_repository.get_soap_record(malformed.id)

    async def test_persisted_soap_outer_metadata_must_match_payload(self):
        repository = SupabaseSoapRepository()
        repository.local_soap_records.clear()
        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(user_id="patient")
        )
        record = repository.local_soap_records[preview.record_id]
        row = {
            "id": record.id,
            "user_id": record.user_id,
            "consultation_id": record.consultation_id,
            "record_number": record.record_number,
            "verification_url": "https://example.invalid/tampered",
            "integrity_hash_sha256": record.integrity_hash_sha256,
            "record_payload": repository._to_jsonable(record),
        }
        repository.local_soap_records.clear()
        cloud_repository = SupabaseSoapRepository(SimpleNamespace(
            is_configured=True,
            get=AsyncMock(return_value=[row]),
        ))

        with self.assertRaises(ThirdPartyServiceError):
            await cloud_repository.get_soap_record(record.id)

    async def _consultation(self):
        return {
            "chief_complaint": "Demam",
            "urgency": "yellow",
            "is_emergency": True,
            "cited_sources": ["Pedoman uji"],
            "patient_messages": ["Demam sejak kemarin."],
            "duration_days": 1,
            "pain_scale": 4,
        }

    async def test_soap_merges_measurements_reminders_screening_and_manual_note(self):
        repository = SupabaseSoapRepository()
        repository.get_patient_profile = AsyncMock(return_value={"id": "user-1", "full_name": "Pasien Uji"})
        repository.get_consultation_data = AsyncMock(return_value=await self._consultation())
        repository.get_latest_screening_record = AsyncMock(return_value={
            "id": "scr-1",
            "user_id": "user-1",
            "module_title": "Skrining Demam",
            "risk_level": "medium",
            "score": 5,
            "title": "Risiko sedang",
            "summary": "Perlu pantau suhu harian.",
            "triggered_rules": [],
            "red_flags": ["Demam > 3 hari"],
            "answers": {},
        })
        repository.get_patient_measurements = AsyncMock(return_value=[
            {"instrument_id": "heart_rate_ppg", "quality_status": "good", "result": {"bpm": 82}},
            {"instrument_id": "visual_acuity", "quality_status": "good", "result": {"right_correct": 8, "right_trials": 10, "left_correct": 9, "left_trials": 10}},
        ])
        repository.get_patient_reminders = AsyncMock(return_value=[
            {"title": "Paracetamol 500mg", "times": ["08:00", "20:00"]},
        ])
        repository.get_patient_lab_records = AsyncMock(return_value=[])
        repository.get_patient_skin_records = AsyncMock(return_value=[])
        repository.get_patient_wound_records = AsyncMock(return_value=[])

        preview = await GenerateSoapPreviewUseCase(repository).execute(
            GenerateSoapInput(
                user_id="user-1",
                consultation_id="cons-1",
                require_clinical_data=True,
                manual_note="Pusing berkurang pagi ini.",
            )
        )
        self.assertEqual(preview.objective["vital_signs"]["Detak Jantung (PPG)"], "82 bpm (kualitas: good)")
        self.assertIn("Ketajaman Penglihatan", preview.objective["vital_signs"])
        self.assertIn("Skrining Demam", preview.subjective["history_of_present_illness"])
        self.assertIn("Catatan pasien: Pusing berkurang pagi ini.", preview.subjective["history_of_present_illness"])
        self.assertTrue(any("Paracetamol 500mg" in step for step in preview.plan["first_aid_and_care"]))
