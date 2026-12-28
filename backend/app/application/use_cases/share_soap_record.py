import hashlib
import inspect
import secrets
from dataclasses import asdict
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app.domain.repositories.base_patient_profile_repository import BasePatientProfileRepository
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.repositories.base_soap_share_repository import BaseSoapShareRepository

DEFAULT_SHARE_OPTIONS: dict[str, bool] = {
    "include_address": False,
    "include_phone": False,
    "include_emergency_contact": False,
    "include_nik": False,
}


def normalize_share_options(raw: Any) -> dict[str, Any]:
    """Opsi bagikan. ``photo_hours`` (opsional): -1 foto tanpa batas, 0 tanpa foto, N foto hilang setelah N jam."""
    if not isinstance(raw, dict):
        return dict(DEFAULT_SHARE_OPTIONS)
    options: dict[str, Any] = {key: bool(raw.get(key, False)) for key in DEFAULT_SHARE_OPTIONS}
    hours = raw.get("photo_hours")
    if isinstance(hours, int) and not isinstance(hours, bool) and -1 <= hours <= 720:
        options["photo_hours"] = hours
    return options


def _accepts_kwarg(fn: Any, name: str) -> bool:
    try:
        sig = inspect.signature(fn)
    except (TypeError, ValueError):
        return True
    return name in sig.parameters or any(
        p.kind == inspect.Parameter.VAR_KEYWORD for p in sig.parameters.values()
    )


class ShareSoapRecordUseCase:
    def __init__(
        self,
        records: BaseSoapRepository,
        shares: BaseSoapShareRepository,
        profiles: Optional[BasePatientProfileRepository] = None,
    ):
        self.records = records
        self.shares = shares
        self.profiles = profiles

    async def create(
        self,
        record_id: str,
        patient_id: str,
        share_options: dict[str, bool] | None = None,
    ) -> tuple[str, dict[str, Any]]:
        record = await self.records.get_soap_record(record_id)
        if record is None or record.user_id != patient_id:
            raise LookupError("SOAP tidak ditemukan.")
        existing = await self.shares.active_for_record(record_id, patient_id)
        if existing:
            await self.shares.revoke(existing["id"], patient_id)
        token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        options = normalize_share_options(share_options)
        if _accepts_kwarg(self.shares.create, "share_options"):
            share = await self.shares.create(record_id, patient_id, token_hash, share_options=options)
        else:
            share = await self.shares.create(record_id, patient_id, token_hash)
        return token, share

    async def _resolve_share_and_record(self, token: str):
        if len(token) > 128 or not token:
            raise LookupError("Tautan SOAP tidak valid.")
        share = await self.shares.by_token(hashlib.sha256(token.encode()).hexdigest())
        if not share:
            raise LookupError("Tautan SOAP tidak tersedia.")
        record = await self.records.get_soap_record(share["record_id"])
        if record is None or record.user_id != share["patient_id"]:
            raise LookupError("SOAP tidak tersedia.")
        return share, record

    async def view(self, token: str):
        _, record = await self._resolve_share_and_record(token)
        return record

    async def latest_profile(self, patient_id: str, options: dict[str, bool]) -> dict[str, Any] | None:
        if self.profiles is None:
            return None
        prof = await self.profiles.get_medical_profile(patient_id)
        avatar_of = getattr(self.shares, "patient_avatar_url", None)
        return {
            "avatar_url": await avatar_of(patient_id) if avatar_of else None,
            "full_name": prof.full_name.strip() or None,
            "age_years": prof.age_years(),
            "gender": prof.gender,
            "allergies": list(prof.allergies),
            "chronic_conditions": list(prof.chronic_conditions),
            "regular_medications": list(prof.regular_medications),
            "address": prof.address if options["include_address"] else None,
            "phone": prof.phone if options["include_phone"] else None,
            "emergency_contact": prof.emergency_contact if options["include_emergency_contact"] else None,
            "nik": prof.nik if options["include_nik"] else None,
            "updated_at": prof.medical_profile_updated_at,
        }

    async def view_bundle(self, token: str) -> dict[str, Any]:
        share, record = await self._resolve_share_and_record(token)
        options = normalize_share_options(share.get("share_options"))
        latest_profile = await self.latest_profile(share["patient_id"], options)

        return {
            "soap": record,
            "share_options": options,
            "latest_medical_profile": latest_profile,
            "shared_at": share.get("created_at"),
        }

    async def _save_copy(self, doctor_id: str, source_id: str, snapshot: dict[str, Any], patient_id: str):
        if _accepts_kwarg(self.shares.save_copy, "patient_id"):
            return await self.shares.save_copy(doctor_id, source_id, snapshot, patient_id=patient_id)
        return await self.shares.save_copy(doctor_id, source_id, snapshot)

    async def ensure_doctor(self, doctor_id: str) -> None:
        if await self.shares.doctor_role(doctor_id) not in ("doctor", "doctor_applicant"):
            raise PermissionError("Akun dokter diperlukan untuk menyimpan SOAP.")

    async def copy_to_doctor(
        self,
        doctor_id: str,
        record: Any,
        latest_profile: dict[str, Any] | None,
        share_options: dict[str, bool],
    ):
        snapshot = {
            **asdict(record),
            "soap_created_at": record.created_at,
            "latest_medical_profile": latest_profile,
            "share_options": share_options,
            "snapshot_saved_at": datetime.now(timezone.utc).isoformat(),
        }
        return await self._save_copy(doctor_id, record.id, snapshot, record.user_id)

    async def save(self, token: str, doctor_id: str):
        await self.ensure_doctor(doctor_id)
        bundle = await self.view_bundle(token)
        return await self.copy_to_doctor(
            doctor_id, bundle["soap"], bundle["latest_medical_profile"], bundle["share_options"]
        )

    async def _active_appointment(self, appointment_id: str):
        appointment = await self.shares.appointment(appointment_id)
        if not appointment or appointment["status"] != "confirmed":
            raise LookupError("Konsultasi tidak aktif.")
        slot = await self.shares.slot(appointment["slot_id"])
        if not slot:
            raise LookupError("Jadwal konsultasi tidak tersedia.")
        now = datetime.now(timezone.utc)
        start = datetime.fromisoformat(slot["starts_at"].replace("Z", "+00:00"))
        end = datetime.fromisoformat(slot["ends_at"].replace("Z", "+00:00"))
        if now < start - timedelta(minutes=5) or now >= end:
            raise LookupError("Sesi konsultasi belum aktif atau sudah selesai.")
        return appointment

    async def _patient_appointment(self, appointment_id: str, patient_id: str):
        """Janji terkonfirmasi/selesai milik pasien; pengiriman dan penggantian SOAP tidak dibatasi jendela sesi."""
        appointment = await self.shares.appointment(appointment_id)
        if not appointment or appointment["patient_id"] != patient_id or appointment["status"] not in ("confirmed", "completed"):
            raise LookupError("Konsultasi tidak ditemukan.")
        return appointment

    async def unsend_private(self, appointment_id: str, record_id: str, patient_id: str) -> None:
        await self._patient_appointment(appointment_id, patient_id)
        await self.shares.remove_from_session(appointment_id, record_id, patient_id)

    async def send_private(self, appointment_id: str, record_id: str, patient_id: str):
        appointment = await self._patient_appointment(appointment_id, patient_id)
        record = await self.records.get_soap_record(record_id)
        if not record or record.user_id != patient_id:
            raise LookupError("SOAP tidak ditemukan.")
        await self.shares.send_to_session(appointment_id, record_id, patient_id, appointment["doctor_id"])

    async def private_records(self, appointment_id: str, doctor_id: str):
        appointment = await self._active_appointment(appointment_id)
        if appointment["doctor_id"] != doctor_id:
            raise LookupError("Konsultasi tidak ditemukan.")
        result = []
        for item in await self.shares.session_records(appointment_id):
            if item["patient_id"] != appointment["patient_id"] or item["doctor_id"] != doctor_id:
                continue
            record = await self.records.get_soap_record(item["record_id"])
            if record and record.user_id == item["patient_id"]:
                result.append(record)
        return result

    async def consultation_history(self, appointment_id: str, user_id: str) -> list[tuple[Any, str | None, dict[str, Any] | None]]:
        """SOAP yang dikirim pasien ke konsultasi ini; dibaca dokter atau pasien pemiliknya kapan saja setelah janji dikonfirmasi."""
        appointment = await self.shares.appointment(appointment_id)
        if not appointment or appointment["status"] not in ("confirmed", "completed"):
            raise LookupError("Konsultasi tidak ditemukan.")
        if user_id not in (appointment["doctor_id"], appointment["patient_id"]):
            raise LookupError("Konsultasi tidak ditemukan.")
        result = []
        profile = None
        for item in await self.shares.session_records(appointment_id):
            if item["patient_id"] != appointment["patient_id"] or item["doctor_id"] != appointment["doctor_id"]:
                continue
            record = await self.records.get_soap_record(item["record_id"])
            if record and record.user_id == item["patient_id"]:
                if profile is None:
                    profile = await self._identity(item["patient_id"])
                result.append((record, item.get("sent_at"), profile))
        return result

    async def _identity(self, patient_id: str) -> dict[str, Any] | None:
        """Identitas pasien terbaru untuk dokter; nama memakai profil medis, lalu nama komunitas bila kosong."""
        profile = await self.latest_profile(patient_id, normalize_share_options(None))
        if profile is not None and not profile.get("full_name"):
            profile["full_name"] = await self.shares.patient_display_name(patient_id)
        return profile

    async def _doctor_appointment(self, appointment_id: str, doctor_id: str) -> dict[str, Any]:
        """Janji terkonfirmasi/selesai milik dokter ini; tidak dibatasi jendela sesi."""
        appointment = await self.shares.appointment(appointment_id)
        if not appointment or appointment["doctor_id"] != doctor_id or appointment["status"] not in ("confirmed", "completed"):
            raise LookupError("Konsultasi tidak ditemukan.")
        return appointment

    async def saved_record_ids(self, doctor_id: str) -> set[str]:
        return await self.shares.copied_source_ids(doctor_id)

    async def patient_history(self, appointment_id: str, doctor_id: str) -> list[tuple[Any, str | None, dict[str, Any] | None, str | None]]:
        """Semua SOAP yang pasien ini kirim ke dokter di konsultasi mana pun (terbaru dulu)."""
        appointment = await self._doctor_appointment(appointment_id, doctor_id)
        patient_id = appointment["patient_id"]
        result, seen, identity = [], set(), None
        for item in await self.shares.doctor_patient_shares(doctor_id, patient_id):
            if item["record_id"] in seen:
                continue
            seen.add(item["record_id"])
            record = await self.records.get_soap_record(item["record_id"])
            if record and record.user_id == patient_id:
                identity = identity or await self._identity(patient_id)
                result.append((record, item.get("sent_at"), identity, item.get("appointment_id")))
        return result

    async def save_private(self, appointment_id: str, record_id: str, doctor_id: str):
        """Dokter menyimpan SOAP pasien ke riwayatnya, lengkap dengan nama dan profil medis; bisa kapan saja."""
        await self._doctor_appointment(appointment_id, doctor_id)
        entry = next(
            ((record, identity) for record, _sent, identity in await self.consultation_history(appointment_id, doctor_id)
             if record.id == record_id),
            None,
        )
        if not entry:
            raise LookupError("SOAP sesi tidak tersedia.")
        record, identity = entry
        snapshot = {
            **asdict(record),
            "soap_created_at": record.created_at,
            "patient_name": (identity or {}).get("full_name") or getattr(record, "patient_name", None),
            "latest_medical_profile": identity,
            "source_appointment_id": appointment_id,
            "snapshot_saved_at": datetime.now(timezone.utc).isoformat(),
        }
        return await self._save_copy(doctor_id, record.id, snapshot, record.user_id)
