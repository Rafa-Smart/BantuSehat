import asyncio
from typing import Optional

from app.domain.entities.soap_record import ObjectiveData, SoapMedicalRecord
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.application.dtos.soap_dtos import GenerateSoapInput, SoapPreviewDTO
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.use_cases.soap_preview.assessment_plan import (
    build_assessment, build_plan, find_referral_facility, reminder_care_steps,
)
from app.application.use_cases.soap_preview.integrity import build_soap_record
from app.application.use_cases.soap_preview.measurement_summary import summarize_measurements
from app.application.use_cases.soap_preview.objective_labs import collect_lab_findings
from app.application.use_cases.soap_preview.objective_scans import (
    collect_skin_finding, collect_wound_finding,
)
from app.application.use_cases.soap_preview.subjective import (
    calculate_age, collect_subjective, load_patient_profile,
)


class GenerateSoapPreviewUseCase:
    """
    Fat Use Case:
    1. Mengumpulkan data multimodal lintas modul (Chatbot, LabScan, DermaScan, WoundScan).
    2. Menghubungkan ke Radar Faskes GPS untuk faskes rujukan & obat BPOM.
    3. Menyusun dokumen berstruktur formal S-O-A-P Permenkes No. 24/2022.
    4. Menghasilkan hash kriptografis SHA-256 dan link QR verifikasi keaslian.
    5. Menyamarkan data privasi (UU PDP No. 27/2022) untuk pratinjau aman.
    """

    def __init__(
        self,
        soap_repository: BaseSoapRepository,
        radar_use_case: Optional[FindNearbyFacilitiesUseCase] = None
    ):
        self.soap_repo = soap_repository
        self.radar_use_case = radar_use_case

    async def execute(self, inp: GenerateSoapInput) -> SoapPreviewDTO:
        # 1. Profil dulu (dipakai Subjective), lalu semua query independen berjalan paralel.
        profile = await load_patient_profile(self.soap_repo, inp.user_id, self._calculate_age)
        # Radar (jaringan, paling lambat) ikut paralel kecuali SOAP wajib punya data klinis:
        # saat itu radar baru dipanggil setelah data terbukti ada.
        radar_in_parallel = not inp.require_clinical_data
        (
            subjective, (lab_records, lab_findings), (skin_records, skin_finding),
            (wound_records, wound_finding, first_aid_steps), measurement_rows, reminder_rows,
            *parallel_referral,
        ) = await asyncio.gather(
            collect_subjective(self.soap_repo, inp, profile),
            collect_lab_findings(self.soap_repo, inp),
            collect_skin_finding(self.soap_repo, inp),
            collect_wound_finding(self.soap_repo, inp),
            self.soap_repo.get_patient_measurements(inp.user_id),
            self.soap_repo.get_patient_reminders(inp.user_id),
            *([find_referral_facility(self.radar_use_case, inp)] if radar_in_parallel else []),
        )
        vital_signs = summarize_measurements(measurement_rows)
        first_aid_steps.extend(reminder_care_steps(reminder_rows))

        if inp.require_clinical_data and not (
            subjective.consultation or subjective.screening_record or lab_records or skin_records
            or wound_records or measurement_rows or subjective.manual_note
        ):
            raise ValueError("Belum ada hasil skrining, pemindaian, pengukuran, catatan, atau konsultasi untuk disusun menjadi SOAP.")
        referral_facility = (
            parallel_referral[0] if radar_in_parallel
            else await find_referral_facility(self.radar_use_case, inp)
        )

        objective_data = ObjectiveData(
            vital_signs=vital_signs,
            lab_findings=lab_findings,
            skin_findings=skin_finding,
            wound_findings=wound_finding
        )

        # 5. Assessment (Sintesis Klinis & ICD-10)
        assessment_data = build_assessment(subjective.urgency, subjective.is_emergency, subjective.cited_sources)

        # 6. Plan (Farmakoterapi BPOM, Tindakan Non-Farmakologi, & Radar Faskes)
        plan_data = build_plan(first_aid_steps, referral_facility)

        # 7. Metadata, Kriptografi SHA-256 & Privacy Masking
        soap_record = build_soap_record(
            inp, profile, subjective.data, objective_data, assessment_data, plan_data
        )

        # Simpan ke repositori
        await self.soap_repo.save_soap_record(soap_record)

        return _to_preview_dto(soap_record, subjective.duration_days)

    def _calculate_age(self, birth_date_str: str) -> Optional[int]:
        return calculate_age(birth_date_str)


def _to_preview_dto(soap_record: SoapMedicalRecord, duration_days: Optional[int]) -> SoapPreviewDTO:
    return SoapPreviewDTO(
        record_id=soap_record.id,
        record_number=soap_record.record_number,
        patient_name=soap_record.patient_name,
        patient_nik_masked=soap_record.patient_nik_masked,
        patient_age=soap_record.patient_age,
        patient_gender=soap_record.patient_gender,
        created_at=soap_record.created_at,
        subjective={
            "chief_complaint": soap_record.subjective.chief_complaint,
            "history_of_present_illness": soap_record.subjective.history_of_present_illness,
            "duration_days": duration_days,
            "allergies": soap_record.subjective.allergies,
            "chronic_conditions": soap_record.subjective.chronic_conditions,
            "pain_scale": soap_record.subjective.pain_scale
        },
        objective={
            "vital_signs": soap_record.objective.vital_signs,
            "lab_findings": soap_record.objective.lab_findings,
            "skin_findings": soap_record.objective.skin_findings,
            "wound_findings": soap_record.objective.wound_findings
        },
        assessment={
            "primary_diagnosis": soap_record.assessment.primary_diagnosis,
            "differential_diagnoses": soap_record.assessment.differential_diagnoses,
            "triage_urgency": soap_record.assessment.triage_urgency,
            "is_emergency": soap_record.assessment.is_emergency,
            "clinical_summary": soap_record.assessment.clinical_summary,
            "cited_guidelines": soap_record.assessment.cited_guidelines
        },
        plan={
            "prescribed_medications": soap_record.plan.prescribed_medications,
            "first_aid_and_care": soap_record.plan.first_aid_and_care,
            "referral_facility": soap_record.plan.referral_facility,
            "doctor_instructions": soap_record.plan.doctor_instructions
        },
        integrity_hash_sha256=soap_record.integrity_hash_sha256,
        verification_url=soap_record.verification_url,
        legal_disclaimer=soap_record.legal_disclaimer
    )
