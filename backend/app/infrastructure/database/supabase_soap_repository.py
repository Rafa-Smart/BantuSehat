import hashlib
import hmac
import json
import logging
import math
from datetime import date
import re
from dataclasses import asdict, is_dataclass
from enum import Enum
from typing import Dict, Any, List, Optional
from app.core.encryption import DataEncryptor, EncryptionError
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.infrastructure.database.supabase_patient_profile_repository import (
    SupabasePatientProfileRepository,
)

logger = logging.getLogger("healty.supabase_soap_repo")

class SupabaseSoapRepository(BaseSoapRepository):
    """
    Repositori pengumpul data multimodal (Profil, Konsultasi, Lab, Kulit, Luka)
    dari Supabase PostgREST. Penyimpanan in-memory hanya untuk adapter test yang
    dibuat eksplisit tanpa client; runtime aplikasi selalu memasang SupabaseClient.
    """
    _SHARED_SOAP_RECORDS: Dict[str, SoapMedicalRecord] = {}

    def __init__(self, supabase_client=None, encryptor: Optional[DataEncryptor] = None):
        self.supabase = supabase_client
        self.encryptor = encryptor
        self.local_soap_records = self._SHARED_SOAP_RECORDS

    async def _read_rows(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        if self.supabase is None or not getattr(self.supabase, "is_configured", True):
            raise ThirdPartyServiceError("Data rekam medis sementara tidak tersedia.")
        try:
            rows = await self.supabase.get(table, params)
        except Exception as exc:
            logger.warning("Pembacaan %s gagal (%s).", table, type(exc).__name__)
            raise ThirdPartyServiceError("Data rekam medis sementara tidak tersedia.") from exc
        if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
            raise ThirdPartyServiceError("Respons data rekam medis tidak valid.")
        return rows

    async def get_patient_profile(self, user_id: str) -> Dict[str, Any]:
        if self.supabase is not None:
            profile_repo = SupabasePatientProfileRepository(self.supabase, self.encryptor)
            profile = await profile_repo.get_medical_profile(user_id)
            if profile.birth_date is not None:
                try:
                    date.fromisoformat(profile.birth_date)
                except ValueError as exc:
                    raise ThirdPartyServiceError("Tanggal lahir pada profil pasien tidak valid.") from exc
            return {
                "id": user_id,
                "full_name": profile.full_name,
                "birth_date": profile.birth_date,
                "gender": profile.gender,
                "address": profile.address,
                "phone": profile.phone,
                "emergency_contact": profile.emergency_contact,
                "allergies": profile.allergies,
                "chronic_conditions": profile.chronic_conditions,
                "regular_medications": profile.regular_medications,
                "nik": profile.nik,
                "medical_profile_updated_at": profile.medical_profile_updated_at,
            }

        return {"id": user_id}

    async def get_consultation_data(
        self, user_id: str, consultation_id: str
    ) -> Optional[Dict[str, Any]]:
        if self.supabase is not None:
            rows = await self._read_rows(
                "consultations",
                {
                    "id": f"eq.{consultation_id}",
                    "user_id": f"eq.{user_id}",
                    "limit": "1",
                },
            )
            if rows:
                consultation = rows[0]
                urgency = consultation.get("urgency")
                emergency = consultation.get("is_emergency")
                duration_days = consultation.get("duration_days")
                pain_scale = consultation.get("pain_scale")
                cited_sources = consultation.get("cited_sources", [])
                if (
                    consultation.get("id") != consultation_id
                    or consultation.get("user_id") != user_id
                    or not isinstance(consultation.get("chief_complaint"), str)
                    or not consultation["chief_complaint"].strip()
                    or not isinstance(urgency, str)
                    or urgency not in {"green", "yellow", "red", "unknown"}
                    or not isinstance(emergency, bool)
                    or (duration_days is not None and (type(duration_days) is not int or not 0 <= duration_days <= 365))
                    or (pain_scale is not None and (type(pain_scale) is not int or not 0 <= pain_scale <= 10))
                    or not isinstance(cited_sources, list)
                    or any(not isinstance(source, str) for source in cited_sources)
                ):
                    raise ThirdPartyServiceError("Data konsultasi tersimpan tidak valid atau bukan milik pasien.")
                message_rows = await self._read_rows(
                    "consultation_messages",
                    {
                        "consultation_id": f"eq.{consultation_id}",
                        "sender": "eq.user",
                        "order": "created_at.asc",
                        "limit": "20",
                    },
                )
                patient_messages = []
                for row in message_rows:
                    text = row.get("message_text")
                    if row.get("sender") != "user" or not isinstance(text, str) or not text.strip():
                        raise ThirdPartyServiceError("Riwayat pasien pada konsultasi tidak valid.")
                    patient_messages.append(text.strip()[:1000])
                consultation["patient_messages"] = patient_messages
                return consultation

        return None

    async def get_patient_lab_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        if self.supabase is not None:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": "20",
            }
            if record_ids:
                params["id"] = f"in.({','.join(record_ids)})"
            elif consultation_id:
                params["consultation_id"] = f"eq.{consultation_id}"
            return await self._read_rows("lab_records", params)

        return []

    async def get_patient_skin_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        if self.supabase is not None:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": "10",
            }
            if record_ids:
                params["id"] = f"in.({','.join(record_ids)})"
            elif consultation_id:
                params["consultation_id"] = f"eq.{consultation_id}"
            return await self._read_rows("skin_records", params)

        return []

    async def get_patient_wound_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        if self.supabase is not None:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": "10",
            }
            if record_ids:
                params["id"] = f"in.({','.join(record_ids)})"
            elif consultation_id:
                params["consultation_id"] = f"eq.{consultation_id}"
            return await self._read_rows("wound_records", params)

        return []

    async def get_latest_screening_record(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.supabase is None:
            return None
        rows = await self._read_rows(
            "patient_screening_records",
            {
                "user_id": f"eq.{user_id}",
                "select": "id,user_id,module_title,risk_level,score,title,summary,triggered_rules,red_flags,answers,created_at",
                "order": "created_at.desc",
                "limit": "1",
            },
        )
        if not rows:
            return None
        record = rows[0]
        if (
            record.get("user_id") != user_id
            or not isinstance(record.get("id"), str)
            or not isinstance(record.get("module_title"), str)
            or not isinstance(record.get("risk_level"), str)
            or record.get("risk_level") not in {"low", "medium", "high", "emergency"}
            or type(record.get("score")) is not int
            or not isinstance(record.get("title"), str)
            or not isinstance(record.get("summary"), str)
            or not isinstance(record.get("answers"), dict)
            or not isinstance(record.get("triggered_rules"), list)
            or not isinstance(record.get("red_flags"), list)
        ):
            raise ThirdPartyServiceError("Hasil skrining tersimpan tidak valid atau bukan milik pasien.")
        return record

    async def get_patient_measurements(
        self, user_id: str, limit: int = 20
    ) -> List[Dict[str, Any]]:
        if self.supabase is None:
            return []
        return await self._read_rows(
            "patient_measurement_records",
            {
                "user_id": f"eq.{user_id}",
                "select": "id,user_id,instrument_id,quality_status,result,measured_at",
                "order": "measured_at.desc",
                "limit": str(limit),
            },
        )

    async def get_patient_reminders(
        self, user_id: str, limit: int = 10
    ) -> List[Dict[str, Any]]:
        if self.supabase is None:
            return []
        return await self._read_rows(
            "patient_reminders",
            {
                "user_id": f"eq.{user_id}",
                "enabled": "eq.true",
                "select": "id,title,type,times,instructions",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )

    def _encrypt_soap_payload(self, record: SoapMedicalRecord) -> Dict[str, Any]:
        payload = self._to_jsonable(record)
        if self.encryptor is not None and self.encryptor.is_configured:
            try:
                return {"_encrypted": self.encryptor.encrypt_json(payload, aad=f"soap:{record.id}")}
            except EncryptionError as exc:
                raise ThirdPartyServiceError("Gagal mengenkripsi dokumen SOAP.") from exc
        return payload

    def _decrypt_soap_payload(self, record_id: str, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            raise ThirdPartyServiceError("Dokumen SOAP tersimpan tidak valid.")
        token = payload.get("_encrypted")
        if not token:
            return payload
        if self.encryptor is None or not self.encryptor.is_configured:
            raise ThirdPartyServiceError("Kunci dekripsi dokumen SOAP tidak tersedia.")
        try:
            return self.encryptor.decrypt_json(token, aad=f"soap:{record_id}")
        except EncryptionError as exc:
            raise ThirdPartyServiceError("Dokumen SOAP terenkripsi tidak dapat didekripsi.") from exc

    async def save_soap_record(self, record: SoapMedicalRecord) -> str:
        if self.supabase is None:
            # Explicit in-memory adapter for unit tests; app dependencies always inject Supabase.
            self.local_soap_records[record.id] = record
            return record.id
        try:
            rows = await self.supabase.post(
                "soap_records",
                {
                    "id": record.id,
                    "user_id": record.user_id,
                    "consultation_id": record.consultation_id,
                    "record_number": record.record_number,
                    "record_payload": self._encrypt_soap_payload(record),
                    "integrity_hash_sha256": record.integrity_hash_sha256,
                    "verification_url": record.verification_url,
                },
            )
            if isinstance(rows, list) and any(str(row.get("id")) == record.id for row in rows):
                self.local_soap_records[record.id] = record
                return record.id
            raise ThirdPartyServiceError("Pratinjau SOAP belum berhasil disimpan. Coba lagi.")
        except ThirdPartyServiceError:
            raise
        except Exception as e:
            logger.warning("Gagal menyimpan SOAP persisten (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Pratinjau SOAP belum berhasil disimpan. Coba lagi.") from e

    async def get_soap_record(self, record_id: str) -> Optional[SoapMedicalRecord]:
        record = self.local_soap_records.get(record_id)
        if record is not None:
            return record
        if self.supabase is None:
            return None

        rows = await self._read_rows(
            "soap_records", {"id": f"eq.{record_id}", "limit": "1"}
        )
        if rows:
            row = rows[0]
            payload = self._decrypt_soap_payload(record_id, row.get("record_payload"))
            try:
                record = self._from_jsonable(payload)
            except (KeyError, TypeError, ValueError) as exc:
                raise ThirdPartyServiceError("Dokumen SOAP tersimpan tidak valid.") from exc
            stored_hash = row.get("integrity_hash_sha256")
            if (
                str(row.get("id")) != record_id
                or row.get("user_id") != record.user_id
                or row.get("consultation_id") != record.consultation_id
                or row.get("record_number") != record.record_number
                or row.get("verification_url") != record.verification_url
                or stored_hash != record.integrity_hash_sha256
                or not isinstance(stored_hash, str)
                or not re.fullmatch(r"[a-fA-F0-9]{64}", stored_hash)
                or not hmac.compare_digest(stored_hash, self._calculate_integrity_hash(record))
            ):
                raise ThirdPartyServiceError("Integritas dokumen SOAP tersimpan tidak valid.")
            self.local_soap_records[record.id] = record
            return record
        return None

    async def list_soap_records(self, user_id: str, limit: int = 50) -> List[SoapMedicalRecord]:
        if not isinstance(limit, int) or not 1 <= limit <= 100:
            raise ValueError("Batas riwayat SOAP tidak valid.")
        rows = await self._read_rows(
            "soap_records",
            {
                "user_id": f"eq.{user_id}",
                "select": "id,user_id,consultation_id,record_number,record_payload,integrity_hash_sha256,verification_url,created_at",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
        records: List[SoapMedicalRecord] = []
        for row in rows:
            payload = self._decrypt_soap_payload(str(row.get("id", "")), row.get("record_payload"))
            try:
                if not isinstance(payload, dict):
                    raise ValueError
                record = self._from_jsonable(payload)
                stored_hash = row.get("integrity_hash_sha256")
                if (
                    str(row.get("user_id")) != user_id
                    or record.user_id != user_id
                    or str(row.get("id")) != record.id
                    or row.get("record_number") != record.record_number
                    or row.get("consultation_id") != record.consultation_id
                    or row.get("verification_url") != record.verification_url
                    or stored_hash != record.integrity_hash_sha256
                    or not isinstance(stored_hash, str)
                    or not re.fullmatch(r"[a-fA-F0-9]{64}", stored_hash)
                    or not hmac.compare_digest(stored_hash, self._calculate_integrity_hash(record))
                ):
                    raise ValueError
            except (KeyError, TypeError, ValueError):
                raise ThirdPartyServiceError("Riwayat SOAP tersimpan tidak valid atau gagal verifikasi integritas.") from None
            self.local_soap_records[record.id] = record
            records.append(record)
        return records

    def _to_jsonable(self, value: Any) -> Any:
        if isinstance(value, Enum):
            return value.value
        if is_dataclass(value):
            return {key: self._to_jsonable(item) for key, item in asdict(value).items()}
        if isinstance(value, dict):
            return {key: self._to_jsonable(item) for key, item in value.items()}
        if isinstance(value, (list, tuple)):
            return [self._to_jsonable(item) for item in value]
        return value

    def _from_jsonable(self, payload: Dict[str, Any]) -> SoapMedicalRecord:
        required_strings = (
            "id",
            "record_number",
            "user_id",
            "patient_name",
            "patient_nik_masked",
            "created_at",
            "integrity_hash_sha256",
            "legal_disclaimer",
        )
        if any(not isinstance(payload.get(key), str) or not payload[key].strip() for key in required_strings):
            raise ValueError("Required SOAP metadata is missing.")
        if not isinstance(payload.get("verification_url"), str):
            raise ValueError("SOAP verification URL is malformed.")
        section_keys = ("subjective", "objective", "assessment", "plan")
        if any(not isinstance(payload.get(key), dict) for key in section_keys):
            raise ValueError("SOAP sections are malformed.")
        nested_required = {
            "subjective": ("chief_complaint", "history_of_present_illness"),
            "objective": ("vital_signs", "lab_findings", "skin_findings", "wound_findings"),
            "assessment": ("primary_diagnosis", "differential_diagnoses", "triage_urgency", "clinical_summary"),
            "plan": ("prescribed_medications", "first_aid_and_care", "referral_facility", "doctor_instructions"),
        }
        if any(
            any(key not in payload[section] for key in keys)
            for section, keys in nested_required.items()
        ):
            raise ValueError("SOAP fields are missing.")
        self._validate_soap_payload(payload)
        return SoapMedicalRecord(
            id=str(payload["id"]),
            record_number=str(payload["record_number"]),
            user_id=str(payload["user_id"]),
            consultation_id=payload.get("consultation_id"),
            patient_name=str(payload.get("patient_name", "")),
            patient_nik_masked=str(payload.get("patient_nik_masked", "")),
            patient_age=payload.get("patient_age"),
            patient_gender=payload.get("patient_gender"),
            created_at=str(payload.get("created_at", "")),
            subjective=SubjectiveData(**payload.get("subjective", {})),
            objective=ObjectiveData(**payload.get("objective", {})),
            assessment=AssessmentData(**payload.get("assessment", {})),
            plan=PlanData(**payload.get("plan", {})),
            integrity_hash_sha256=str(payload.get("integrity_hash_sha256", "")),
            verification_url=str(payload.get("verification_url", "")),
            legal_disclaimer=str(payload.get("legal_disclaimer", "")),
        )

    @staticmethod
    def _validate_soap_payload(payload: Dict[str, Any]) -> None:
        def strings(value):
            return isinstance(value, list) and all(isinstance(item, str) for item in value)

        def finite_number(value):
            return (
                isinstance(value, (int, float))
                and not isinstance(value, bool)
                and math.isfinite(value)
            )

        subjective = payload["subjective"]
        objective = payload["objective"]
        assessment = payload["assessment"]
        plan = payload["plan"]
        if (
            (payload.get("patient_age") is not None and
             (type(payload["patient_age"]) is not int or payload["patient_age"] < 0))
            or (payload.get("patient_gender") is not None and
                (not isinstance(payload["patient_gender"], str) or payload["patient_gender"] not in {"male", "female"}))
            or not isinstance(payload.get("consultation_id"), (str, type(None)))
            or not isinstance(subjective.get("chief_complaint"), str)
            or not isinstance(subjective.get("history_of_present_illness"), str)
            or not strings(subjective.get("allergies", []))
            or not strings(subjective.get("chronic_conditions", []))
            or (subjective.get("onset_duration") is not None and not isinstance(subjective["onset_duration"], str))
            or (subjective.get("pain_scale") is not None and
                (type(subjective["pain_scale"]) is not int or not 0 <= subjective["pain_scale"] <= 10))
            or not isinstance(objective.get("vital_signs"), dict)
            or not isinstance(objective.get("lab_findings"), list)
            or (objective.get("skin_findings") is not None and not isinstance(objective["skin_findings"], dict))
            or (objective.get("wound_findings") is not None and not isinstance(objective["wound_findings"], dict))
            or not isinstance(assessment.get("primary_diagnosis"), dict)
            or not isinstance(assessment.get("differential_diagnoses"), list)
            or not isinstance(assessment.get("triage_urgency"), str)
            or assessment["triage_urgency"] not in {"not_assessed", "unknown", "green", "yellow", "red"}
            or (assessment.get("is_emergency") is not None and not isinstance(assessment["is_emergency"], bool))
            or not isinstance(assessment.get("clinical_summary"), str)
            or not strings(assessment.get("cited_guidelines", []))
            or not isinstance(plan.get("prescribed_medications"), list)
            or any(not isinstance(item, dict) for item in plan["prescribed_medications"])
            or not strings(plan.get("first_aid_and_care", []))
            or (plan.get("referral_facility") is not None and not isinstance(plan["referral_facility"], dict))
            or not isinstance(plan.get("doctor_instructions"), str)
        ):
            raise ValueError("SOAP sections have invalid field types.")

        for lab in objective["lab_findings"]:
            if (
                not isinstance(lab, dict)
                or any(not isinstance(lab.get(key), str) for key in ("test_name", "loinc_code", "unit", "status", "ref_range"))
                or not finite_number(lab.get("value"))
            ):
                raise ValueError("SOAP lab findings are malformed.")
        skin = objective.get("skin_findings")
        if skin is not None and (
            not isinstance(skin.get("predicted_class"), str)
            or not isinstance(skin.get("risk_level"), str)
            or skin["risk_level"] not in {"unknown", "low", "moderate", "high"}
            or not finite_number(skin.get("confidence"))
            or not 0 <= skin["confidence"] <= 1
            or not isinstance(skin.get("abcde_score"), str)
        ):
            raise ValueError("SOAP skin findings are malformed.")
        wound = objective.get("wound_findings")
        if wound is not None and (
            not isinstance(wound.get("wound_type"), str)
            or not isinstance(wound.get("healing_phase"), str)
            or not isinstance(wound.get("estimated_days"), str)
            or (wound.get("infection_signs") is not None and not isinstance(wound["infection_signs"], bool))
            or (wound.get("tetanus_risk") is not None and not isinstance(wound["tetanus_risk"], bool))
            or (wound.get("emergency_level") is not None
                and wound["emergency_level"] not in {"green", "yellow", "red"})
            or (wound.get("clinical_summary") is not None
                and not isinstance(wound["clinical_summary"], str))
        ):
            raise ValueError("SOAP wound findings are malformed.")

    def _calculate_integrity_hash(self, record: SoapMedicalRecord) -> str:
        integrity_payload = {
            "user_id": record.user_id,
            "record_number": record.record_number,
            "patient_name": record.patient_name,
            "patient_nik_masked": record.patient_nik_masked,
            "patient_age": record.patient_age,
            "patient_gender": record.patient_gender,
            "created_at": record.created_at,
            "subjective": self._to_jsonable(record.subjective),
            "objective": self._to_jsonable(record.objective),
            "assessment": self._to_jsonable(record.assessment),
            "plan": self._to_jsonable(record.plan),
        }
        serialized = json.dumps(
            integrity_payload,
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
        )
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()
