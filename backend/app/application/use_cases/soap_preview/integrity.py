"""SOAP preview step 7: record metadata, NIK masking (UU PDP No. 27/2022) and the SHA-256 integrity hash."""

import hashlib
import json
import uuid
from dataclasses import asdict
from datetime import datetime, timezone
from typing import Any, Dict

from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.soap_preview.subjective import PatientProfile
from app.domain.entities.soap_record import (
    AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData,
)

MASKED_NIK = "Belum tersedia"

LEGAL_DISCLAIMER = (
    "PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, "
    "belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. "
    "Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang."
)


def integrity_hash(integrity_payload: Dict[str, Any]) -> str:
    hash_payload = json.dumps(
        integrity_payload, sort_keys=True,
        separators=(",", ":"), ensure_ascii=False,
    )
    return hashlib.sha256(hash_payload.encode("utf-8")).hexdigest()


def build_soap_record(
    inp: GenerateSoapInput,
    profile: PatientProfile,
    subjective: SubjectiveData,
    objective: ObjectiveData,
    assessment: AssessmentData,
    plan: PlanData,
) -> SoapMedicalRecord:
    record_id = str(uuid.uuid4())
    date_str = datetime.now().strftime("%Y%m%d")
    record_number = f"RM-{date_str}-{record_id[:6].upper()}"
    # created_at disimpan sebagai ISO 8601 (UTC); klien memformat tampilannya sendiri.
    now_iso = datetime.now(timezone.utc).isoformat()

    # NIK Masking (UU PDP No. 27/2022): the preview never carries the NIK itself.
    masked_nik = MASKED_NIK

    record_hash = integrity_hash({
        "user_id": inp.user_id, "record_number": record_number,
        "patient_name": profile.full_name, "patient_nik_masked": masked_nik,
        "patient_age": profile.age, "patient_gender": profile.gender, "created_at": now_iso,
        "subjective": asdict(subjective),
        "objective": asdict(objective),
        "assessment": asdict(assessment),
        "plan": asdict(plan),
    })

    # A local hash is only a fingerprint; no public verification endpoint,
    # facility signature, or electronic attestation is wired into this app.
    return SoapMedicalRecord(
        id=record_id,
        record_number=record_number,
        user_id=inp.user_id,
        consultation_id=inp.consultation_id,
        patient_name=profile.full_name,
        patient_nik_masked=masked_nik,
        patient_age=profile.age,
        patient_gender=profile.gender,
        created_at=now_iso,
        subjective=subjective,
        objective=objective,
        assessment=assessment,
        plan=plan,
        integrity_hash_sha256=record_hash,
        verification_url="",
        legal_disclaimer=LEGAL_DISCLAIMER,
    )
