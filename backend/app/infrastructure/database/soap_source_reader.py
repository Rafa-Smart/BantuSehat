from datetime import date
from typing import Any, Dict, List, Optional

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.database.soap_rows import read_rows
from app.infrastructure.database.supabase_patient_profile_repository import (
    SupabasePatientProfileRepository,
)


class SoapSourceReader:
    """Reads the clinical sources (profile, consultation, lab, skin, wound, screening,
    measurements, reminders) that feed SOAP generation."""

    def __init__(self, supabase, encryptor):
        self.supabase = supabase
        self.encryptor = encryptor

    async def _read_rows(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        return await read_rows(self.supabase, table, params)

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

    async def get_consultation_full_data(
        self, user_id: str, consultation_id: str
    ) -> Optional[Dict[str, Any]]:
        """Ambil sesi konsultasi lengkap dengan percakapan pasien dan AI (maks 100 pesan)."""
        if self.supabase is None:
            return None
        rows = await self._read_rows(
            "consultations",
            {
                "id": f"eq.{consultation_id}",
                "user_id": f"eq.{user_id}",
                "limit": "1",
            },
        )
        if not rows:
            return None
        consultation = rows[0]
        self._validate_consultation_row(consultation, user_id, consultation_id)
        message_rows = await self._read_rows(
            "consultation_messages",
            {
                "consultation_id": f"eq.{consultation_id}",
                "order": "created_at.asc",
                "limit": "100",
            },
        )
        messages: List[Dict[str, Any]] = []
        for row in message_rows:
            text = row.get("message_text")
            if not isinstance(text, str) or not text.strip():
                continue
            sender_raw = str(row.get("sender") or "").lower()
            sender_label = "pasien" if sender_raw == "user" else "AI"
            messages.append(
                {
                    "sender": sender_label,
                    "content": text.strip()[:2000],
                    "created_at": str(row.get("created_at") or ""),
                }
            )
        consultation["messages"] = messages
        consultation["patient_messages"] = [m["content"] for m in messages if m["sender"] == "pasien"]
        consultation["truncated"] = len(message_rows) >= 100
        return consultation

    @staticmethod
    def _validate_consultation_row(
        consultation: Dict[str, Any], user_id: str, consultation_id: str
    ) -> None:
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
                self._validate_consultation_row(consultation, user_id, consultation_id)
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

    @staticmethod
    def _validate_screening_record(user_id: str, record: Dict[str, Any]) -> Dict[str, Any]:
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
        return self._validate_screening_record(user_id, rows[0])

    async def get_screening_record_by_id(
        self, user_id: str, record_id: str
    ) -> Optional[Dict[str, Any]]:
        if self.supabase is None:
            return None
        rows = await self._read_rows(
            "patient_screening_records",
            {
                "id": f"eq.{record_id}",
                "user_id": f"eq.{user_id}",
                "select": "id,user_id,module_title,risk_level,score,title,summary,triggered_rules,red_flags,answers,created_at",
                "limit": "1",
            },
        )
        if not rows:
            return None
        return self._validate_screening_record(user_id, rows[0])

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

    async def get_measurements_by_ids(
        self, user_id: str, record_ids: List[str]
    ) -> List[Dict[str, Any]]:
        if self.supabase is None or not record_ids:
            return []
        return await self._read_rows(
            "patient_measurement_records",
            {
                "user_id": f"eq.{user_id}",
                "id": f"in.({','.join(record_ids)})",
                "select": "id,user_id,instrument_id,quality_status,result,measured_at",
                "order": "measured_at.desc",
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
                "patient_id": f"eq.{user_id}",
                "is_active": "eq.true",
                "select": "id,title,type:reminder_type,times:scheduled_times,instructions:dosage_instructions",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
